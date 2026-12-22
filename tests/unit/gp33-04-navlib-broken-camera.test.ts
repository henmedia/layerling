// @vitest-environment jsdom
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { createNavlibCameraModel, type NavlibCameraHost } from "@/lib/navlibCamera";

function view() {
  const camera = new THREE.PerspectiveCamera(38, 1.5, 0.1, 6000);
  camera.position.set(170, 120, 210);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const target = new THREE.Vector3();
  const host: NavlibCameraHost = {
    camera: () => camera,
    target: () => target,
    zoomRange: () => ({ min: 0.01, max: 100 }),
    minDistance: () => 3,
    modelBox: () => null,
    selectionBox: () => null,
    hitTest: () => null,
    pointer: () => null,
    changed: vi.fn(),
    showPivot: vi.fn(),
    moving: vi.fn(),
  };
  return { camera, target, model: createNavlibCameraModel(host) };
}

describe("a camera from 3DxWare that cannot be worked out (gp33-04)", () => {
  const finite = (camera: THREE.Camera, target: THREE.Vector3) =>
    [...camera.position.toArray(), ...camera.quaternion.toArray(), ...camera.up.toArray(), ...target.toArray()].every(Number.isFinite);

  it.each([
    ["a side squeezed to nothing", [1e-170, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 10, 10, 10, 1]],
    ["a place past every number", [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1.7e308, -1.7e308, 1.7e308, 1]],
    ["numbers past every number", new Array(16).fill(1.7e308)],
  ])("leaves the view where it is: %s", (_name, matrix) => {
    const { camera, target, model } = view();
    const before = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), target: target.clone() };
    model.write("motion", true);
    expect(model.write("view.affine", matrix)).toBe(true);
    expect(finite(camera, target)).toBe(true);
    expect(camera.position.distanceTo(before.position)).toBe(0);
    expect(camera.quaternion.equals(before.quaternion)).toBe(true);
    expect(target.distanceTo(before.target)).toBe(0);
    // The next sound step moves it as ever.
    const next = (model.read("view.affine") as number[]).slice();
    next[12] += 5;
    model.write("view.affine", next);
    expect(camera.position.x).toBeCloseTo(before.position.x + 5, 6);
  });
});
