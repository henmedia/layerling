import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { createNavlibCameraModel, NAVLIB_PAN_ZOOM_SCALE, type NavlibCameraHost, type NavlibMotion } from "@/lib/navlibCamera";
import { createNavlibSketchModel } from "@/lib/navlibSketch";
import { SPACE_MOUSE_NO_INVERT } from "@/lib/spaceMouse";

const tuned = (speed: number, invert: Partial<NavlibMotion["invert"]> = {}): NavlibMotion => ({
  speed,
  invert: { ...SPACE_MOUSE_NO_INVERT, ...invert },
});

function cameraView(
  camera: THREE.PerspectiveCamera | THREE.OrthographicCamera = new THREE.PerspectiveCamera(38, 1.5, 0.1, 6000),
  extra: Partial<NavlibCameraHost> = {},
) {
  camera.position.set(0, 0, 300);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const target = new THREE.Vector3(0, 0, 0);
  const squareView = vi.fn();
  const host: NavlibCameraHost = {
    camera: () => camera,
    target: () => target,
    zoomRange: () => ({ min: 0.1, max: 10 }),
    minDistance: () => 3,
    modelBox: () => new THREE.Box3(new THREE.Vector3(-50, 0, -50), new THREE.Vector3(50, 50, 50)),
    selectionBox: () => null,
    hitTest: () => null,
    pointer: () => null,
    changed: vi.fn(),
    showPivot: vi.fn(),
    moving: vi.fn(),
    squareView,
    ...extra,
  };
  return { camera, target, host, squareView, model: createNavlibCameraModel(host) };
}

describe("GP43-04: 3DxWare camera and sketch fixes", () => {
  it.each([0.2, 3.0])("does not inject phantom pan drift when pivot is null during scaled zoom + pure orbit (speed %s)", (speed) => {
    const { camera, target, model } = cameraView(undefined, { motion: () => tuned(speed) });
    const ownPos = new THREE.Vector3();
    const ownQuat = new THREE.Quaternion();
    new THREE.Matrix4().fromArray(model.read("view.affine") as number[]).decompose(ownPos, ownQuat, new THREE.Vector3());
    const pivotVec = new THREE.Vector3(...(model.read("pivot.position") as number[]));

    model.write("motion", true);
    // Frame 1: zoom 50 mm closer while sending 3DxWare's own view.target.
    ownPos.set(0, 0, 250);
    model.write("transaction", 1);
    model.write("view.target", [0, 0, 0]);
    model.write("view.affine", new THREE.Matrix4().compose(ownPos, ownQuat, new THREE.Vector3(1, 1, 1)).toArray());
    model.write("transaction", 0);
    const expectedR = 300 - 50 * speed * NAVLIB_PAN_ZOOM_SCALE;
    expect(camera.position.length()).toBeCloseTo(expectedR, 4);
    expect(target.length()).toBeCloseTo(0, 4);

    // Frames 2..21: pure orbit 3 deg/frame around pivotVec with zero pan.
    const qStep = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(3));
    for (let i = 0; i < 20; i += 1) {
      ownQuat.premultiply(qStep).normalize();
      ownPos.sub(pivotVec).applyQuaternion(qStep).add(pivotVec);
      model.write("transaction", 1);
      model.write("view.affine", new THREE.Matrix4().compose(ownPos, ownQuat, new THREE.Vector3(1, 1, 1)).toArray());
      model.write("transaction", 0);
    }
    model.write("motion", false);

    // Pure orbit keeps target at the origin and orbit radius constant.
    expect(target.length()).toBeCloseTo(0, 4);
    expect(camera.position.length()).toBeCloseTo(expectedR, 4);
  });

  it.each([0.2, 1.0, 3.0])("does not snap via squareView when orbiting continuously across a 90-degree face (speed %s)", (speed) => {
    const { squareView, model } = cameraView(undefined, { motion: () => tuned(speed) });
    const ownPos = new THREE.Vector3();
    const ownQuat = new THREE.Quaternion();
    new THREE.Matrix4().fromArray(model.read("view.affine") as number[]).decompose(ownPos, ownQuat, new THREE.Vector3());
    model.write("pivot.position", [0, 0, 0]);
    model.write("motion", true);

    const qStep = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(1));
    for (let i = 0; i < 90; i += 1) {
      ownQuat.premultiply(qStep).normalize();
      ownPos.applyQuaternion(qStep);
      model.write("view.affine", new THREE.Matrix4().compose(ownPos, ownQuat, new THREE.Vector3(1, 1, 1)).toArray());
    }
    model.write("motion", false);

    expect(squareView).not.toHaveBeenCalled();
  });

  it.each([
    ["speed 0.2", tuned(0.2)],
    ["speed 3.0", tuned(3.0)],
    ["inverted shift", tuned(1.0, { shift: true })],
  ])("does not jump on a trailing view.affine frame right after motion: false (%s)", (_label, motion) => {
    const { camera, model } = cameraView(undefined, { motion: () => motion });
    const ownPos = new THREE.Vector3();
    const ownQuat = new THREE.Quaternion();
    new THREE.Matrix4().fromArray(model.read("view.affine") as number[]).decompose(ownPos, ownQuat, new THREE.Vector3());
    model.write("pivot.position", [0, 0, 0]);
    model.write("motion", true);
    for (let i = 0; i < 10; i += 1) {
      ownPos.x += 5;
      model.write("view.affine", new THREE.Matrix4().compose(ownPos, ownQuat, new THREE.Vector3(1, 1, 1)).toArray());
    }
    const beforeEnd = camera.position.x;
    model.write("motion", false);
    // Trailing frame right after motion ended: +1 mm shift.
    ownPos.x += 1;
    model.write("view.affine", new THREE.Matrix4().compose(ownPos, ownQuat, new THREE.Vector3(1, 1, 1)).toArray());
    const expectedDelta = (motion.invert.shift ? -motion.speed : motion.speed) * NAVLIB_PAN_ZOOM_SCALE;
    expect(camera.position.x - beforeEnd).toBeCloseTo(expectedDelta, 4);
  });

  it("does not jump on a trailing view.extents frame in ortho view right after motion: false", () => {
    const flat = new THREE.OrthographicCamera(-150, 150, 100, -100, -9000, 9000);
    const { model } = cameraView(flat, {
      motion: () => tuned(0.2),
      zoomRange: () => ({ min: 0.01, max: 100 }),
    });
    const initial = model.read("view.extents") as number[];
    let ownHalfHeight = (initial[4] - initial[1]) / 2;
    model.write("motion", true);
    for (let i = 0; i < 10; i += 1) {
      ownHalfHeight /= 1.05;
      model.write("view.extents", [-ownHalfHeight * 1.5, -ownHalfHeight, -9000, ownHalfHeight * 1.5, ownHalfHeight, 9000]);
    }
    const zoomBeforeEnd = flat.zoom;
    model.write("motion", false);
    ownHalfHeight /= 1.05;
    model.write("view.extents", [-ownHalfHeight * 1.5, -ownHalfHeight, -9000, ownHalfHeight * 1.5, ownHalfHeight, 9000]);
    expect(flat.zoom).toBeCloseTo(zoomBeforeEnd * 1.05 ** (0.2 * NAVLIB_PAN_ZOOM_SCALE), 4);
  });

  it("does not jump on a trailing frame right after motion: false in sketch view", () => {
    let view = { zoom: 1, pan: { x: 0, z: 0 } };
    const model = createNavlibSketchModel({
      view: () => view,
      setView: (next) => { view = next; },
      visibleHalf: () => ({ width: 150 / view.zoom, height: 100 / view.zoom }),
      plate: () => ({ width: 1000, depth: 1000 }),
      pointer: () => null,
      motion: () => tuned(0.2),
    });
    const aff = (model.read("view.affine") as number[]).slice();
    const ext = (model.read("view.extents") as number[]).slice();
    let ownHalfHeight = (ext[4] - ext[1]) / 2;
    model.write("motion", true);
    for (let i = 0; i < 10; i += 1) {
      aff[12] += 5;
      model.write("view.affine", aff.slice());
      ownHalfHeight /= 1.05;
      model.write("view.extents", [-ownHalfHeight * 1.5, -ownHalfHeight, -2000, ownHalfHeight * 1.5, ownHalfHeight, 2000]);
    }
    const panBeforeEnd = view.pan.x;
    const zoomBeforeEnd = view.zoom;
    model.write("motion", false);
    aff[12] += 1;
    model.write("view.affine", aff.slice());
    ownHalfHeight /= 1.05;
    model.write("view.extents", [-ownHalfHeight * 1.5, -ownHalfHeight, -2000, ownHalfHeight * 1.5, ownHalfHeight, 2000]);
    expect(view.pan.x - panBeforeEnd).toBeCloseTo(0.2, 4);
    expect(view.zoom).toBeCloseTo(zoomBeforeEnd * 1.05 ** 0.2, 4);
  });

  it("has no first-step jump after external view-cube / zoom-to-selection / ortho / resize changes between motions", () => {
    let activeCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera = new THREE.PerspectiveCamera(38, 1.5, 0.1, 6000);
    activeCamera.position.set(0, 0, 300);
    activeCamera.lookAt(0, 0, 0);
    activeCamera.updateMatrixWorld();
    const target = new THREE.Vector3(0, 0, 0);
    const model = createNavlibCameraModel({
      camera: () => activeCamera,
      target: () => target,
      zoomRange: () => ({ min: 0.01, max: 100 }),
      minDistance: () => 3,
      modelBox: () => new THREE.Box3(new THREE.Vector3(-50, 0, -50), new THREE.Vector3(50, 50, 50)),
      selectionBox: () => null,
      hitTest: () => null,
      pointer: () => null,
      changed: vi.fn(),
      showPivot: vi.fn(),
      moving: vi.fn(),
      motion: () => tuned(3.0),
    });

    // Motion 1: pan in perspective.
    const aff1 = (model.read("view.affine") as number[]).slice();
    model.write("motion", true);
    aff1[12] += 10;
    model.write("view.affine", aff1.slice());
    model.write("motion", false);

    // External view-cube + zoom-to-selection + switch to resized Orthographic camera.
    const ortho = new THREE.OrthographicCamera(-200, 200, 120, -120, -9000, 9000);
    ortho.position.set(0, 400, 0);
    ortho.lookAt(20, 0, 10);
    ortho.updateMatrixWorld();
    target.set(20, 0, 10);
    activeCamera = ortho;

    // Motion 2: 3DxWare reads new camera & extents, moves 1 mm and zooms 2%.
    const aff2 = (model.read("view.affine") as number[]).slice();
    const ext2 = (model.read("view.extents") as number[]).slice();
    const hh = (ext2[4] - ext2[1]) / 2 / 1.02;
    model.write("motion", true);
    aff2[12] += 1;
    model.write("view.affine", aff2.slice());
    model.write("view.extents", [-hh * 1.5, -hh, -9000, hh * 1.5, hh, 9000]);
    model.write("motion", false);

    expect(ortho.position.x).toBeCloseTo(3 * NAVLIB_PAN_ZOOM_SCALE, 4);
    expect(ortho.position.y).toBeCloseTo(400, 4);
    expect(ortho.zoom).toBeCloseTo(1.02 ** (3.0 * NAVLIB_PAN_ZOOM_SCALE), 4);
  });
});
