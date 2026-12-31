// @vitest-environment jsdom
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { NavlibSession } from "@/lib/navlib";
import { createNavlibCameraModel, NAVLIB_PAN_ZOOM_SCALE, type NavlibCameraHost } from "@/lib/navlibCamera";

function view(flat = false) {
  const camera = flat ? new THREE.OrthographicCamera(-150, 150, 100, -100, -6000, 6000) : new THREE.PerspectiveCamera(38, 1.5, 0.1, 6000);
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
    expect(camera.position.x).toBeCloseTo(before.position.x + 5 * NAVLIB_PAN_ZOOM_SCALE, 6);
  });

  it.each([
    [[-1.7e308, -1.7e308, -1.7e308]],
    [[-1e308, -1e308, -1e308]],
    [[-1e200, -1e200, -1e200]],
    [[-1e20, -1e20, -1e20]],
  ])("keeps its own target when 3DxWare names one past every sense (%j), and still takes the step", (named) => {
    const { camera, target, model } = view();
    const x = camera.position.x;
    model.write("motion", true);
    model.write("view.target", named);
    const next = (model.read("view.affine") as number[]).slice();
    next[12] += 5;
    model.write("view.affine", next);
    expect(finite(camera, target)).toBe(true);
    expect(camera.position.x).toBeCloseTo(x + 5 * NAVLIB_PAN_ZOOM_SCALE, 6);
    expect(target.length()).toBeLessThan(10);
  });

  it("answers a flat view's zoom that holds no numbers, and leaves the zoom", () => {
    const { camera, model } = view(true);
    const sent: unknown[][] = [];
    const session = new NavlibSession("Layerling", "http://localhost:3000/", {
      send: (message) => { sent.push(message); },
      model: () => model,
      ready: () => undefined,
      command: () => undefined,
      failed: () => undefined,
    });
    const zoom = (id: string, top: string) => session.handle(`[8,"topic",[2,"${id}","self:update","","view.extents",[-75,-50,-6000,75,${top},6000]]]`);
    expect(() => zoom("a", '{"toString":1,"valueOf":1}')).not.toThrow();
    expect(() => zoom("b", "[".repeat(50_000) + "]".repeat(50_000))).not.toThrow();
    expect(sent).toEqual([[3, "a", null], [3, "b", null]]);
    expect(camera.zoom).toBe(1);
    model.write("view.extents", [-75, -1.7e308, -6000, 75, 1.7e308, 6000]);
    model.write("view.extents", [-75, -1e200, -6000, 75, 1e200, 6000]);
    expect(camera.zoom).toBe(1);
    zoom("c", "50");
    expect(camera.zoom).toBeCloseTo(2, 9);
  });
});
