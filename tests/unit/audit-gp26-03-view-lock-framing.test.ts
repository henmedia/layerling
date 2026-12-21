import { readFileSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  frameBounds,
  setCameraToViewFace,
  setViewCubeKeepsTurn,
  stopCameraTurn,
  type CameraRig,
} from "@/components/workplane/cameraRig";
import { holdView } from "@/components/workplane/viewLock";

function rig(position = new THREE.Vector3(118, 96, 118), target = new THREE.Vector3(0, 0, 0)): CameraRig {
  const camera = new THREE.PerspectiveCamera(38, 1.5, 0.1, 6000);
  camera.position.copy(position);
  camera.lookAt(target);
  const controls = {
    target: target.clone(),
    object: camera,
    enableRotate: true,
    minZoom: 0.01,
    maxZoom: 100,
    maxDistance: 9000,
    update: () => false,
  } as unknown as CameraRig["controls"];
  const renderer = { domElement: { clientWidth: 900, clientHeight: 600 } } as unknown as CameraRig["renderer"];
  return { renderer, camera, controls, needsRender: false, focusReach: null };
}

function lookDirection(view: CameraRig) {
  return view.camera.position.clone().sub(view.controls.target).normalize();
}

describe("audit gp26-03: Shift+1..6 framing with viewCubeLocksSideView: false and SecondViewWindow", () => {
  it("frames from the requested side after an unlocked setCameraToViewFace turn", () => {
    const view = rig();
    const box = new THREE.Box3(new THREE.Vector3(10, 0, -5), new THREE.Vector3(30, 20, 15));

    // Unlocked (viewCubeLocksSideView: false, and always in SecondViewWindow): enableRotate stays true.
    setCameraToViewFace(view, "front");
    expect(view.controls.enableRotate).toBe(true);
    expect(view.cameraTurn).not.toBeNull();

    frameBounds(view, box);
    expect(view.cameraTurn).toBeNull();
    expect(view.controls.enableRotate).toBe(true);
    expect(view.camera).toBeInstanceOf(THREE.PerspectiveCamera);
    expect(lookDirection(view).angleTo(new THREE.Vector3(0, 0, 1))).toBeLessThan(1e-6);
    expect(view.controls.target.distanceTo(new THREE.Vector3(20, 10, 5))).toBeLessThan(1e-6);
  });

  it("keeps the quarter turn with viewCubeKeepsTurn when Shift+5 frames Top unlocked", () => {
    // Camera turned ~80° around Y (closest quarter is +90°, +X).
    const view = rig(new THREE.Vector3(118, 96, 20));
    const box = new THREE.Box3(new THREE.Vector3(-10, 0, -10), new THREE.Vector3(10, 20, 10));
    setViewCubeKeepsTurn(true);
    try {
      setCameraToViewFace(view, "top");
      frameBounds(view, box);
      const dir = lookDirection(view);
      expect(dir.y).toBeGreaterThan(0.9999);
      expect(dir.x).toBeGreaterThan(0);
      expect(Math.abs(dir.z)).toBeLessThan(1e-6);
      expect(view.controls.enableRotate).toBe(true);
    } finally {
      setViewCubeKeepsTurn(false);
    }
  });

  it("keeps locked Shift+1..6 framing and plain stopCameraTurn working as before", () => {
    const locked = rig();
    const box = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(20, 20, 20));
    holdView(locked, null, "right");
    frameBounds(locked, box);
    expect(locked.controls.enableRotate).toBe(false);
    expect(locked.camera).toBeInstanceOf(THREE.OrthographicCamera);
    expect(lookDirection(locked).angleTo(new THREE.Vector3(1, 0, 0))).toBeLessThan(1e-6);

    // Plain stopCameraTurn on a free turn still stops where the camera stands (dragging/zooming mid-turn).
    const free = rig();
    const start = lookDirection(free);
    setCameraToViewFace(free, "front");
    stopCameraTurn(free);
    expect(free.cameraTurn).toBeNull();
    expect(lookDirection(free).angleTo(start)).toBeLessThan(1e-9);
  });

  it("does not cancel an unlocked cameraTurn in WorkplaneViewport focusSelection when nothing is selected", () => {
    const source = readFileSync(
      path.resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"),
      "utf8",
    );
    const start = source.indexOf("const focusSelection = useCallback");
    expect(start).toBeGreaterThan(-1);
    const end = source.indexOf("const resetView = useCallback", start);
    expect(end).toBeGreaterThan(start);
    const focusBody = source.slice(start, end);
    const boundsGuard = focusBody.indexOf("if (!bounds) return false;");
    expect(boundsGuard).toBeGreaterThan(-1);
    expect(focusBody.slice(0, boundsGuard)).not.toContain("stopCameraTurn");
  });
});
