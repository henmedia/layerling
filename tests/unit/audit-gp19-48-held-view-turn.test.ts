import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { panCameraTo, stepCameraTurn, stopCameraTurn, type CameraRig } from "@/components/workplane/cameraRig";
import { holdView } from "@/components/workplane/viewLock";
import { createNavlibCameraModel } from "@/lib/navlibCamera";

function rig(position = new THREE.Vector3(118, 96, 118), target = new THREE.Vector3(10, 0, -5)): CameraRig {
  const camera = new THREE.PerspectiveCamera(38, 1.5, 0.1, 6000);
  camera.position.copy(position);
  camera.lookAt(target);
  const controls = {
    target: target.clone(),
    object: camera,
    enableRotate: true,
    minZoom: 0.1,
    maxZoom: 100,
    minDistance: 2,
    update: () => false,
  } as unknown as CameraRig["controls"];
  const renderer = { domElement: { clientWidth: 900, clientHeight: 600 } } as unknown as CameraRig["renderer"];
  return { renderer, camera, controls, needsRender: false, focusReach: null };
}

function lookDirection(view: CameraRig) {
  return view.camera.position.clone().sub(view.controls.target).normalize();
}

describe("held view finishes its turn before another camera move takes over (audit gp19-48)", () => {
  it("panCameraTo brings a held view to its side instead of locking it halfway", () => {
    const view = rig();
    holdView(view, null, "front");
    expect(view.cameraTurn).not.toBeNull();
    // Panning to a new pivot during the animated turn to Front must finish turning to Front first.
    panCameraTo(view, new THREE.Vector3(30, 0, 15), true);
    if (view.cameraTurn) stepCameraTurn(view, Number.POSITIVE_INFINITY);
    expect(lookDirection(view).angleTo(new THREE.Vector3(0, 0, 1))).toBeLessThan(1e-6);
    expect(view.controls.target.distanceTo(new THREE.Vector3(30, 0, 15))).toBeLessThan(1e-6);
  });

  it("3DxWare moving a held view mid-turn finishes the turn to the held side first", () => {
    const view = rig();
    holdView(view, null, "front");
    expect(view.cameraTurn).not.toBeNull();
    // Simulate the WorkplaneViewport navlib host callbacks using stopCameraTurn.
    const model = createNavlibCameraModel({
      camera: () => view.camera,
      target: () => view.controls.target,
      locked: () => view.controls.enableRotate === false,
      zoomRange: () => ({ min: 0.1, max: 100 }),
      minDistance: () => 2,
      modelBox: () => null,
      selectionBox: () => null,
      hitTest: () => null,
      pointer: () => null,
      changed: () => {
        stopCameraTurn(view);
        view.needsRender = true;
      },
      showPivot: () => undefined,
      moving: (active) => {
        if (active) stopCameraTurn(view);
        view.needsRender = true;
      },
    });
    model.write("motion", true);
    expect(view.cameraTurn).toBeNull();
    expect(lookDirection(view).angleTo(new THREE.Vector3(0, 0, 1))).toBeLessThan(1e-6);
  });
});
