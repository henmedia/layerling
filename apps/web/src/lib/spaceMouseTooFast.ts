import * as THREE from "three";

/*
 * 3DxWare moves the view in one of several navigation modes, set in its own settings, and does not tell the page
 * which. Object Mode moves the view by its distance to the model; the modes that fly a camera go at a pace of their
 * own, far too fast beside a small part (#2257). `createDriverSpeedWatch` notices that from the cameras 3DxWare
 * sends, before the page's own speed setting, and the notice (SpaceMouseTooFastNotice) names the setting.
 *
 * Two signs, either is enough. A flying mode has no pivot: 3DxWare hides it while it moves the view, and the view does
 * not turn about the model. That shows at once and at any distance. The other is the speed itself.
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

/** How long the view moves without a pivot, and without turning about the model, before the notice. */
const FLYING_MS = 500;
/** The turn in degrees (the last second's counts most) from which its path tells whether the view goes round the model. */
const ORBIT_TURN = 3;
/** The share of a turn about the target that the camera's path holds: 1 goes round it, 0 turns on the spot. */
const ORBIT_SHARE = 0.5;

export type DriverCamera = { position: THREE.Vector3; rotation: THREE.Quaternion };

/**
 * Takes 3DxWare's steps one by one; `step` answers true once it flies the camera, or was too fast for a whole stretch. The turn's own
 * share of the path does not count: about its target, about the pivot or on the spot, whichever leaves the least.
 */
export function createDriverSpeedWatch() {
  let steps: { at: number; share: number }[] = [];
  let since = 0;
  const flying = { ms: 0, turn: 0, along: 0, round: 0 };
  /** Whether 3DxWare flies the camera: its pivot hidden for long enough, and no sign of a turn about the target. */
  const fliesCamera = (from: DriverCamera, to: DriverCamera, turn: THREE.Quaternion, target: THREE.Vector3, pivotHidden: boolean, elapsed: number) => {
    if (!pivotHidden) {
      flying.ms = flying.turn = flying.along = flying.round = 0;
      return false;
    }
    const path = to.position.clone().sub(from.position);
    const orbit = from.position.clone().sub(target).applyQuaternion(turn).add(target).sub(from.position);
    const keep = 0.5 ** (elapsed / 1000);
    flying.ms += elapsed;
    flying.turn = flying.turn * keep + THREE.MathUtils.radToDeg(2 * Math.acos(Math.min(1, Math.abs(turn.w))));
    flying.along = flying.along * keep + path.dot(orbit);
    flying.round = flying.round * keep + orbit.lengthSq();
    const goesRound = flying.turn >= ORBIT_TURN && flying.along >= ORBIT_SHARE * flying.round;
    return flying.ms >= FLYING_MS && !goesRound;
  };
  return {
    reset() {
      steps = [];
    },
    step(from: DriverCamera, to: DriverCamera, target: THREE.Vector3, pivot: THREE.Vector3 | null, pivotHidden: boolean, now: number): boolean {
      const depth = from.position.distanceTo(target);
      if (!(depth > 1e-6) || !Number.isFinite(depth)) return false;
      let elapsed = steps.length ? now - steps[steps.length - 1].at : Infinity;
      if (elapsed > WATCH_GAP_MS) {
        steps = [];
        since = now;
        elapsed = 0;
      }
      const turn = to.rotation.clone().multiply(from.rotation.clone().invert());
      const beside = (about: THREE.Vector3) => from.position.clone().sub(about).applyQuaternion(turn).add(about).distanceTo(to.position);
      const slide = Math.min(from.position.distanceTo(to.position), beside(target), pivot ? beside(pivot) : Infinity);
      if (!Number.isFinite(slide)) return false;
      steps.push({ at: now, share: slide / depth });
      while (now - steps[0].at > WATCH_MS) steps.shift();
      if (fliesCamera(from, to, turn, target, pivotHidden, elapsed)) return true;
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
