import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { applyViewCentre } from "@/components/workplane/viewCentre";
import { createNavlibCameraModel, type NavlibCameraHost } from "@/lib/navlibCamera";

function makeHost(
  camera: THREE.PerspectiveCamera | THREE.OrthographicCamera,
  pointer: { x: number; y: number } | null = null,
) {
  camera.position.set(0, 0, 300);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const target = new THREE.Vector3(0, 0, 0);
  const host: NavlibCameraHost = {
    camera: () => camera,
    target: () => target,
    zoomRange: () => ({ min: 0.01, max: 100 }),
    minDistance: () => 3,
    modelBox: () => null,
    selectionBox: () => null,
    hitTest: () => null,
    pointer: () => pointer,
    changed: vi.fn(),
    showPivot: vi.fn(),
    moving: vi.fn(),
  };
  return { camera, target, model: createNavlibCameraModel(host) };
}

describe("Audit gp29-05: navlibCamera with view-centre lens offset", () => {
  it("shifts perspective view.extents to match the shifted frustum at target depth and keeps unshifted output identical", () => {
    const camera = new THREE.PerspectiveCamera(38, 1000 / 500, 0.1, 6000);
    const { model } = makeHost(camera);

    // Unshifted case: exact same symmetric bounds.
    const unshifted = model.read("view.extents") as number[];
    const halfHeight = 300 * Math.tan(THREE.MathUtils.degToRad(38) / 2);
    const halfWidth = halfHeight * 2;
    expect(unshifted).toEqual([-halfWidth, -halfHeight, -6000, halfWidth, halfHeight, 6000]);

    // Shifted lens (400 px panel on 1000 px view -> offsetX = 200 -> 20 % of width).
    applyViewCentre(camera, 1000, 500, 400);
    const shifted = model.read("view.extents") as number[];
    const frustum = model.read("view.frustum") as number[];
    const scaleToTarget = 300 / camera.near;
    expect(shifted[0]).toBeCloseTo(frustum[0] * scaleToTarget, 6);
    expect(shifted[3]).toBeCloseTo(frustum[1] * scaleToTarget, 6);
    expect(shifted[1]).toBeCloseTo(-halfHeight, 6);
    expect(shifted[4]).toBeCloseTo(halfHeight, 6);
    expect(shifted[2]).toBe(-6000);
    expect(shifted[5]).toBe(6000);

    // Also matches actual unprojected left/right edges at z = 0.
    const rc = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    rc.setFromCamera(new THREE.Vector2(-1, 0), camera);
    const leftHit = rc.ray.intersectPlane(plane, new THREE.Vector3())!;
    rc.setFromCamera(new THREE.Vector2(1, 0), camera);
    const rightHit = rc.ray.intersectPlane(plane, new THREE.Vector3())!;
    expect(shifted[0]).toBeCloseTo(leftHit.x, 6);
    expect(shifted[3]).toBeCloseTo(rightHit.x, 6);
  });

  it("aims default pointer.position (when pointer is outside the view) at the middle of the open area", () => {
    const camera = new THREE.PerspectiveCamera(38, 1000 / 500, 0.1, 6000);
    const { model } = makeHost(camera, null);

    // Unshifted: default pointer lies on the optical axis (x = 0, y = 0).
    const plain = model.read("pointer.position") as number[];
    expect(plain[0]).toBeCloseTo(0, 6);
    expect(plain[1]).toBeCloseTo(0, 6);

    // Shifted perspective: default pointer still lies on the optical axis (middle of open area), not offset toward the panel.
    applyViewCentre(camera, 1000, 500, 400);
    const shifted = model.read("pointer.position") as number[];
    expect(shifted[0]).toBeCloseTo(0, 6);
    expect(shifted[1]).toBeCloseTo(0, 6);

    // Shifted orthographic: same.
    const ortho = new THREE.OrthographicCamera(-200, 200, 100, -100, -9000, 9000);
    const { model: orthoModel } = makeHost(ortho, null);
    applyViewCentre(ortho, 1000, 500, 400);
    const shiftedOrtho = orthoModel.read("pointer.position") as number[];
    expect(shiftedOrtho[0]).toBeCloseTo(0, 6);
    expect(shiftedOrtho[1]).toBeCloseTo(0, 6);

    // Explicit pointer coordinates from host.pointer() are preserved untouched.
    const { model: trackedModel } = makeHost(camera, { x: 0.25, y: -0.5 });
    const expected = new THREE.Vector3(0.25, -0.5, -1).unproject(camera).toArray();
    expect(trackedModel.read("pointer.position")).toEqual(expected);
  });
});
