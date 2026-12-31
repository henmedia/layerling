import * as THREE from "three";

/*
 * 3DxWare moves the view in one of several navigation modes, set in its own settings, and does not tell the page
 * which. Object Mode moves the view by its distance to the model; the modes that fly a camera go at a pace of their
 * own, far too fast beside a small part (#2257). `createDriverSpeedWatch` notices that from the cameras 3DxWare
 * sends, before the page's own speed setting, and the notice (SpaceMouseTooFastNotice) names the setting.
 */

/** The stretch of steady movement looked at. One hard push of the cap is shorter. */
const WATCH_MS = 1000;
/** A longer pause between two steps starts the stretch anew. */
const WATCH_GAP_MS = 100;
/**
 * How far 3DxWare may slide the view in that stretch, in distances to its target. In recordings from two computers
 * Object Mode stayed below 4.5, and a flying mode went at 10 most of the time.
 */
export const DRIVER_TOO_FAST_DISTANCES = 6;

export type DriverCamera = { position: THREE.Vector3; rotation: THREE.Quaternion };

/**
 * Takes 3DxWare's steps one by one; `step` answers true once they were too fast for a whole stretch. The turn's own
 * share of the path does not count: about its target, about the pivot or on the spot, whichever leaves the least.
 */
export function createDriverSpeedWatch() {
  let steps: { at: number; share: number }[] = [];
  let since = 0;
  return {
    reset() {
      steps = [];
    },
    step(from: DriverCamera, to: DriverCamera, target: THREE.Vector3, pivot: THREE.Vector3 | null, now: number): boolean {
      const depth = from.position.distanceTo(target);
      if (!(depth > 1e-6) || !Number.isFinite(depth)) return false;
      if (!steps.length || now - steps[steps.length - 1].at > WATCH_GAP_MS) {
        steps = [];
        since = now;
      }
      const turn = to.rotation.clone().multiply(from.rotation.clone().invert());
      const beside = (about: THREE.Vector3) => from.position.clone().sub(about).applyQuaternion(turn).add(about).distanceTo(to.position);
      const slide = Math.min(from.position.distanceTo(to.position), beside(target), pivot ? beside(pivot) : Infinity);
      if (!Number.isFinite(slide)) return false;
      steps.push({ at: now, share: slide / depth });
      while (now - steps[0].at > WATCH_MS) steps.shift();
      if (now - since < WATCH_MS) return false;
      return steps.reduce((sum, entry) => sum + entry.share, 0) > DRIVER_TOO_FAST_DISTANCES;
    },
  };
}

const OFF_KEY = "layerling:spacemouse-too-fast-off";
const listeners = new Set<() => void>();
let shown = false;
let told = false;

function show(next: boolean) {
  if (shown === next) return;
  shown = next;
  listeners.forEach((listener) => listener());
}

function switchedOff(): boolean {
  try {
    return window.localStorage.getItem(OFF_KEY) === "1";
  } catch {
    return false;
  }
}

/** 3DxWare moved the view too fast: shows the notice, once until the page is loaded again. */
export function noteSpaceMouseTooFast() {
  if (told) return;
  told = true;
  if (!switchedOff()) show(true);
}

/** Closes the notice; with `forGood` it never comes back in this browser. */
export function closeSpaceMouseTooFast(forGood = false) {
  if (forGood) {
    try {
      window.localStorage.setItem(OFF_KEY, "1");
    } catch {
      // Without storage it stays away until the page is loaded again.
    }
  }
  show(false);
}

export const spaceMouseTooFastShown = () => shown;

export function onSpaceMouseTooFastChange(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
