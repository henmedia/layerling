import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { CameraRig } from "@/components/workplane/cameraRig";
import { saveViewInSlot, showViewInSlot } from "@/components/workplane/cameraViews";
import { goBackFromHeldView, holdView } from "@/components/workplane/viewLock";
import { stepCameraTurn } from "@/components/workplane/cameraRig";

/*
 * A saved view of the flat view that differs in its zoom alone: OrbitControls reports no change, so the section that
 * moves with the camera, the second view and the design's own view did not follow (gp33-03, open).
 */

const store = new Map<string, string>();
const before = Object.getOwnPropertyDescriptor(globalThis, "window");
beforeEach(() => {
  store.clear();
  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() { return store.size; },
  };
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage } });
});
afterEach(() => {
  if (before) Object.defineProperty(globalThis, "window", before);
  else delete (globalThis as { window?: unknown }).window;
});

function rigOf(camera: THREE.PerspectiveCamera | THREE.OrthographicCamera) {
  const ownerDocument = { addEventListener() {}, removeEventListener() {} };
  const canvas = { clientWidth: 1000, clientHeight: 700, style: {}, ownerDocument, getRootNode: () => ownerDocument, addEventListener() {}, removeEventListener() {} } as unknown as HTMLCanvasElement;
  camera.position.set(118, 96, 118);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0, 0);
  controls.update();
  const rig = { renderer: { domElement: canvas }, camera, controls, needsRender: false, focusReach: null, sceneSpan: 200 } as unknown as CameraRig;
  let changes = 0;
  controls.addEventListener("change", () => { changes += 1; });
  return { rig, camera, count: () => { const seen = changes; changes = 0; return seen; } };
}

const flat = () => new THREE.OrthographicCamera(-80, 80, 56, -56, 0.1, 6000);

describe("A saved view brought back", () => {
  it("tells of a flat view that differs in its zoom alone, once", () => {
    const { rig, camera, count } = rigOf(flat());
    // Shown once first, so the frustum is the one the view brings and only the zoom differs after that.
    saveViewInSlot("p", rig, 0);
    showViewInSlot("p", rig, 0);
    count();
    camera.zoom = 2.5;
    camera.updateProjectionMatrix();
    rig.needsRender = false;
    expect(showViewInSlot("p", rig, 0)).toBeNull();
    expect(camera.zoom).toBe(1);
    expect(count()).toBe(1);
    expect(rig.needsRender).toBe(true);
  });

  it("tells once of a view from elsewhere, and nothing when it is the same", () => {
    for (const camera of [flat(), new THREE.PerspectiveCamera(38, 1000 / 700, 0.1, 6000)]) {
      const { rig, count } = rigOf(camera);
      saveViewInSlot("p", rig, 1);
      showViewInSlot("p", rig, 1);
      count();
      showViewInSlot("p", rig, 1);
      expect(count()).toBe(0);
      camera.position.x += 30;
      camera.zoom *= camera instanceof THREE.OrthographicCamera ? 2 : 1;
      rig.controls.update();
      count();
      showViewInSlot("p", rig, 1);
      expect(count()).toBe(1);
    }
  });
});

/* The twin (cross-read of round 1, no. 6): a held view let go after a zoom, looking at that side already. */
describe("A held view let go", () => {
  it.each([[false], [true]])("tells of a flat view that differs in its zoom alone, once (less motion: %s)", (reduced) => {
    (window as unknown as { matchMedia: unknown }).matchMedia = () => ({ matches: reduced });
    const { rig, camera, count } = rigOf(flat());
    camera.position.set(0, 0, 190);
    camera.lookAt(0, 0, 0);
    rig.controls.update();
    // Once there and back, so the frustum is the one the view brings and only the zoom differs after that.
    const settle = () => { if (rig.cameraTurn) stepCameraTurn(rig, Number.POSITIVE_INFINITY); rig.controls.update(); };
    goBackFromHeldView(rig, holdView(rig, null, "front"));
    settle();
    const held = holdView(rig, null, "front");
    settle();
    camera.zoom = 2.5;
    camera.updateProjectionMatrix();
    count();
    goBackFromHeldView(rig, held);
    settle();
    expect(rig.camera.zoom).toBe(1);
    expect(count()).toBe(1);
    // Nothing differs: nothing is told.
    goBackFromHeldView(rig, held);
    settle();
    expect(count()).toBe(0);
  });
});
