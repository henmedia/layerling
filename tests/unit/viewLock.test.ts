import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { stepCameraTurn, stopCameraTurn, toggleCameraProjection, type CameraRig } from "@/components/workplane/cameraRig";
import { goBackFromHeldView, holdView, letGoOfView } from "@/components/workplane/viewLock";
import { VIEW_CUBE_TURN_MS } from "@/lib/viewCubeTransition";

function rig(position = new THREE.Vector3(118, 96, 118), target = new THREE.Vector3(10, 0, -5)): CameraRig {
  const camera = new THREE.PerspectiveCamera(38, 1.5, 0.1, 6000);
  camera.position.copy(position);
  camera.lookAt(target);
  const controls = {
    target: target.clone(),
    object: camera,
    enableRotate: true,
    minZoom: 0,
    maxZoom: Infinity,
    update: () => false,
  } as unknown as CameraRig["controls"];
  const renderer = { domElement: { clientWidth: 900, clientHeight: 600 } } as unknown as CameraRig["renderer"];
  return { renderer, camera, controls, needsRender: false, focusReach: null };
}

function finishTurn(view: CameraRig) {
  if (view.cameraTurn) stepCameraTurn(view, Number.POSITIVE_INFINITY);
}

function lookDirection(view: CameraRig) {
  return view.camera.position.clone().sub(view.controls.target).normalize();
}

describe("a view button holds the view to its side", () => {
  it("shows the side flat, stops turning and turns there", () => {
    const view = rig();
    const held = holdView(view, null, "front");
    expect(view.camera).toBeInstanceOf(THREE.OrthographicCamera);
    expect(view.controls.enableRotate).toBe(false);
    expect(held).toMatchObject({ face: "front", flattened: true });
    expect(held.before.orthographic).toBe(false);
    expect(held.before.position).toEqual([118, 96, 118]);
    finishTurn(view);
    expect(lookDirection(view).angleTo(new THREE.Vector3(0, 0, 1))).toBeLessThan(1e-6);
  });

  it("keeps the view from before the first hold when another side is pressed", () => {
    const view = rig();
    const first = holdView(view, null, "front");
    finishTurn(view);
    const second = holdView(view, first, "right");
    expect(second.face).toBe("right");
    expect(second.before).toBe(first.before);
    expect(second.flattened).toBe(true);
    finishTurn(view);
    expect(lookDirection(view).angleTo(new THREE.Vector3(1, 0, 0))).toBeLessThan(1e-6);
  });

  it("goes back to the view from before, in perspective, with its pivot and distance", () => {
    const view = rig();
    const held = holdView(view, null, "top");
    finishTurn(view);
    view.controls.target.add(new THREE.Vector3(20, 0, 0));
    view.camera.position.add(new THREE.Vector3(20, 0, 0));
    goBackFromHeldView(view, held);
    expect(view.controls.enableRotate).toBe(true);
    expect(view.camera).toBeInstanceOf(THREE.PerspectiveCamera);
    // It turns back the way the cube turns, and arrives exactly.
    const startedAt = (view.cameraTurn as { startedAt: number }).startedAt;
    stepCameraTurn(view, startedAt + VIEW_CUBE_TURN_MS + 0.001);
    expect(view.cameraTurn).toBeNull();
    expect(view.controls.target.distanceTo(new THREE.Vector3(10, 0, -5))).toBeLessThan(1e-9);
    expect(view.camera.position.distanceTo(new THREE.Vector3(118, 96, 118))).toBeLessThan(1e-6);
  });

  it("lets go where the view is, in the normal view again", () => {
    const view = rig();
    const held = holdView(view, null, "left");
    finishTurn(view);
    letGoOfView(view, held);
    expect(view.controls.enableRotate).toBe(true);
    expect(view.camera).toBeInstanceOf(THREE.PerspectiveCamera);
    expect(lookDirection(view).angleTo(new THREE.Vector3(-1, 0, 0))).toBeLessThan(1e-6);
  });

  it("leaves a projection switched by hand as it is", () => {
    const view = rig();
    const held = holdView(view, null, "back");
    finishTurn(view);
    toggleCameraProjection(view);
    letGoOfView(view, { ...held, flattened: false });
    expect(view.camera).toBeInstanceOf(THREE.PerspectiveCamera);
    const flat = rig();
    toggleCameraProjection(flat);
    const heldFlat = holdView(flat, null, "back");
    expect(heldFlat.flattened).toBe(false);
    letGoOfView(flat, heldFlat);
    expect(flat.camera).toBeInstanceOf(THREE.OrthographicCamera);
  });

  it("brings a held view the rest of the way to its side when a pan or zoom takes over", () => {
    const held = rig();
    holdView(held, null, "front");
    stopCameraTurn(held);
    expect(held.cameraTurn).toBeNull();
    expect(lookDirection(held).angleTo(new THREE.Vector3(0, 0, 1))).toBeLessThan(1e-6);

    // A turn of the cube that holds nothing just stops where it is, as before.
    const free = rig();
    const start = lookDirection(free);
    free.cameraTurn = { from: new THREE.Spherical().setFromVector3(start), to: new THREE.Spherical(1, 0.5, 0.5), startedAt: 0, duration: VIEW_CUBE_TURN_MS };
    stopCameraTurn(free);
    expect(free.cameraTurn).toBeNull();
    expect(lookDirection(free).angleTo(start)).toBeLessThan(1e-9);
  });
});
