import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { createNavlibCameraModel, NAVLIB_PAN_ZOOM_SCALE, type NavlibCameraHost, type NavlibMotion } from "@/lib/navlibCamera";
import { createNavlibSketchModel } from "@/lib/navlibSketch";
import { SPACE_MOUSE_NO_INVERT } from "@/lib/spaceMouse";
import { spaceMouseReportState, startSpaceMouseReport, stopSpaceMouseReport } from "@/lib/spaceMouseReport";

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
    ...extra,
  };
  return { camera, target, host, model: createNavlibCameraModel(host) };
}

/**
 * Simulates 3DxWare keeping its own camera during a motion: reads `view.affine` once at the start of the motion,
 * then applies incremental steps to its own camera and writes the whole matrix each frame without reading again.
 */
function runOwnCameraTranslation(motion: NavlibMotion, steps: number, dx: number, dy: number, dz: number, extra: Partial<NavlibCameraHost> = {}) {
  const { camera, target, model } = cameraView(undefined, { motion: () => motion, ...extra });
  const start = camera.position.clone();
  const own = new THREE.Matrix4().fromArray(model.read("view.affine") as number[]);
  const ownPos = new THREE.Vector3();
  const ownQuat = new THREE.Quaternion();
  const ownScale = new THREE.Vector3();
  own.decompose(ownPos, ownQuat, ownScale);
  model.write("pivot.position", [0, 0, 0]);
  model.write("motion", true);
  const stepSizes: number[] = [];
  for (let i = 0; i < steps; i += 1) {
    const prev = camera.position.clone();
    ownPos.add(new THREE.Vector3(dx, dy, dz));
    const mat = new THREE.Matrix4().compose(ownPos, ownQuat, new THREE.Vector3(1, 1, 1));
    model.write("transaction", 1);
    model.write("view.target", [ownPos.x, ownPos.y, ownPos.z - 300]);
    model.write("view.affine", mat.toArray());
    model.write("transaction", 0);
    stepSizes.push(camera.position.distanceTo(prev));
  }
  model.write("motion", false);
  return { start, end: camera.position.clone(), target: target.clone(), stepSizes };
}

describe("3DxWare keeping its own camera during a motion (#2257)", () => {
  it.each([0.25, 0.5, 1, 4])("scales pure translation strictly by speed %s and 1/5 damping without runaway", (speed) => {
    const steps = 20;
    const { start, end, stepSizes } = runOwnCameraTranslation(tuned(speed), steps, 2, -1, -3);
    const factor = speed * NAVLIB_PAN_ZOOM_SCALE;
    const delta = end.clone().sub(start);
    expect(delta.x).toBeCloseTo(steps * 2 * factor, 4);
    expect(delta.y).toBeCloseTo(steps * -1 * factor, 4);
    expect(delta.z).toBeCloseTo(steps * -3 * factor, 4);
    const expectedStep = Math.hypot(2, -1, -3) * factor;
    for (const step of stepSizes) {
      expect(step).toBeCloseTo(expectedStep, 4);
    }
  });

  it("applies reversed translation directions cleanly without growing distance", () => {
    const steps = 15;
    const { start, end, stepSizes } = runOwnCameraTranslation(
      tuned(0.5, { shift: true, lift: true, zoom: true }),
      steps,
      4,
      2,
      -6,
    );
    const factor = 0.5 * NAVLIB_PAN_ZOOM_SCALE;
    const delta = end.clone().sub(start);
    expect(delta.x).toBeCloseTo(-steps * 4 * factor, 4);
    expect(delta.y).toBeCloseTo(-steps * 2 * factor, 4);
    expect(delta.z).toBeCloseTo(steps * 6 * factor, 4);
    const expectedStep = Math.hypot(4, 2, 6) * factor;
    for (const step of stepSizes) {
      expect(step).toBeCloseTo(expectedStep, 4);
    }
  });

  it.each([0.25, 0.5, 1, 4])("scales tilt and twist by speed %s even as page and 3DxWare orientations diverge", (speed) => {
    const { camera, model } = cameraView(undefined, { motion: () => tuned(speed) });
    const ownPos = new THREE.Vector3();
    const ownQuat = new THREE.Quaternion();
    new THREE.Matrix4().fromArray(model.read("view.affine") as number[]).decompose(ownPos, ownQuat, new THREE.Vector3());
    const pivot = new THREE.Vector3(0, 0, 0);
    model.write("pivot.position", pivot.toArray());
    model.write("motion", true);

    // 10 frames of 1.5 deg twist around world Y + 1 deg tilt around 3DxWare's own screen right.
    const steps = 10;
    const twistPerStep = THREE.MathUtils.degToRad(1.5);
    const tiltPerStep = THREE.MathUtils.degToRad(-1);
    for (let i = 0; i < steps; i += 1) {
      const qTwist = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), twistPerStep);
      const ownRight = new THREE.Vector3(1, 0, 0).applyQuaternion(ownQuat);
      const qTilt = new THREE.Quaternion().setFromAxisAngle(ownRight, tiltPerStep);
      const qStep = qTwist.clone().multiply(qTilt);
      ownQuat.premultiply(qStep).normalize();
      ownPos.sub(pivot).applyQuaternion(qStep).add(pivot);
      model.write("view.affine", new THREE.Matrix4().compose(ownPos, ownQuat, new THREE.Vector3(1, 1, 1)).toArray());
    }
    model.write("motion", false);

    // Check total heading (azimuth) and elevation on the page's camera.
    const back = new THREE.Vector3(0, 0, 1).applyQuaternion(camera.quaternion);
    const headingDeg = THREE.MathUtils.radToDeg(Math.atan2(back.x, back.z));
    const elevationFromHorizontalDeg = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(back.y, -1, 1)));
    expect(headingDeg).toBeCloseTo(steps * 1.5 * speed, 1);
    expect(elevationFromHorizontalDeg).toBeCloseTo(steps * 1 * speed, 1);
    // Page camera stays at the same orbit radius (300 mm) without drifting.
    expect(camera.position.length()).toBeCloseTo(300, 3);
  });

  it("reverses tilt and twist cleanly across multiple frames when orientations diverge", () => {
    const { camera, model } = cameraView(undefined, { motion: () => tuned(0.5, { tilt: true, twist: true }) });
    const ownPos = new THREE.Vector3();
    const ownQuat = new THREE.Quaternion();
    new THREE.Matrix4().fromArray(model.read("view.affine") as number[]).decompose(ownPos, ownQuat, new THREE.Vector3());
    model.write("pivot.position", [0, 0, 0]);
    model.write("motion", true);
    const steps = 12;
    for (let i = 0; i < steps; i += 1) {
      const qTwist = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(2));
      const ownRight = new THREE.Vector3(1, 0, 0).applyQuaternion(ownQuat);
      const qTilt = new THREE.Quaternion().setFromAxisAngle(ownRight, THREE.MathUtils.degToRad(-1));
      const qStep = qTwist.clone().multiply(qTilt);
      ownQuat.premultiply(qStep).normalize();
      ownPos.applyQuaternion(qStep);
      model.write("view.affine", new THREE.Matrix4().compose(ownPos, ownQuat, new THREE.Vector3(1, 1, 1)).toArray());
    }
    model.write("motion", false);
    const back = new THREE.Vector3(0, 0, 1).applyQuaternion(camera.quaternion);
    expect(THREE.MathUtils.radToDeg(Math.atan2(back.x, back.z))).toBeCloseTo(-steps * 2 * 0.5, 1);
    expect(THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(back.y, -1, 1)))).toBeCloseTo(-steps * 1 * 0.5, 1);
  });

  it("does not jump or accelerate when targetLimits holds the page back while 3DxWare walks away", () => {
    const limitBox = new THREE.Box3(new THREE.Vector3(-50, -50, -50), new THREE.Vector3(50, 50, 50));
    const { camera, target, model } = cameraView(undefined, {
      motion: () => tuned(0.5),
      targetLimits: () => limitBox,
    });
    const ownPos = new THREE.Vector3();
    const ownQuat = new THREE.Quaternion();
    new THREE.Matrix4().fromArray(model.read("view.affine") as number[]).decompose(ownPos, ownQuat, new THREE.Vector3());
    model.write("pivot.position", [0, 0, 0]);
    model.write("motion", true);

    const stepSizes: number[] = [];
    for (let i = 0; i < 40; i += 1) {
      const prev = camera.position.clone();
      // 3DxWare pulls back 10 mm per frame (400 mm total) and shifts right 5 mm per frame.
      ownPos.add(new THREE.Vector3(5, 0, 10));
      model.write("transaction", 1);
      // 3DxWare carries its target 300 mm ahead of its own camera.
      model.write("view.target", [ownPos.x, ownPos.y, ownPos.z - 300]);
      model.write("view.affine", new THREE.Matrix4().compose(ownPos, ownQuat, new THREE.Vector3(1, 1, 1)).toArray());
      model.write("transaction", 0);
      stepSizes.push(camera.position.distanceTo(prev));
    }
    model.write("motion", false);

    // Every step on the page is exactly 0.5 * (1/5) * hypot(5, 10), never growing with 3DxWare's distance.
    const expectedStep = Math.hypot(5, 10) * 0.5 * NAVLIB_PAN_ZOOM_SCALE;
    for (const step of stepSizes) {
      expect(step).toBeCloseTo(expectedStep, 4);
    }
    // Target depth stays finite and reasonable (not corrupted by 3DxWare's drifted view.target).
    expect(camera.position.distanceTo(target)).toBeGreaterThan(3);
    expect(camera.position.distanceTo(target)).toBeLessThan(1000);
  });

  it("does not trigger squareView within a motion when 3DxWare stays square to a face while the page differs", () => {
    const squareView = vi.fn();
    const { camera, model } = cameraView(undefined, {
      motion: () => tuned(0.5),
      squareView,
    });
    // Page starts tilted 20 deg off front; 3DxWare starts square to front after a prior frame.
    camera.position.set(0, 100, 280);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    model.write("motion", true);
    // First frame sets 3DxWare to front (different from page -> fires once if button pressed, or here we start from front).
    const front1 = new THREE.Matrix4().makeTranslation(0, 0, 300).toArray();
    const front2 = new THREE.Matrix4().makeTranslation(5, 0, 300).toArray();
    const front3 = new THREE.Matrix4().makeTranslation(10, 0, 300).toArray();
    model.write("view.affine", front1);
    squareView.mockClear();
    // Subsequent pans while 3DxWare remains square to front must NOT re-trigger squareView even though page is still tilted.
    model.write("view.affine", front2);
    model.write("view.affine", front3);
    model.write("motion", false);
    expect(squareView).not.toHaveBeenCalled();
  });

  it("matches read-every-frame behaviour at speed 1 with no invert and no limits", () => {
    const own = runOwnCameraTranslation(tuned(1), 10, 3, -2, -5);
    const { camera, model } = cameraView(undefined, { motion: () => tuned(1) });
    const start = camera.position.clone();
    model.write("pivot.position", [0, 0, 0]);
    model.write("motion", true);
    for (let i = 0; i < 10; i += 1) {
      const m = (model.read("view.affine") as number[]).slice();
      m[12] += 3;
      m[13] -= 2;
      m[14] -= 5;
      model.write("transaction", 1);
      model.write("view.target", [m[12], m[13], m[14] - 300]);
      model.write("view.affine", m);
      model.write("transaction", 0);
    }
    model.write("motion", false);
    expect(own.end.distanceTo(camera.position)).toBeCloseTo(0, 6);
    expect(own.end.clone().sub(start).x).toBeCloseTo(30 * NAVLIB_PAN_ZOOM_SCALE, 6);
  });

  it.each([0.25, 0.5, 1, 4])("scales flat view (view.extents) zoom by speed %s and 1/5 damping without runaway", (speed) => {
    const flat = new THREE.OrthographicCamera(-150, 150, 100, -100, -9000, 9000);
    const { model } = cameraView(flat, {
      motion: () => tuned(speed),
      zoomRange: () => ({ min: 0.001, max: 1000 }),
    });
    const initial = model.read("view.extents") as number[];
    let ownHalfHeight = (initial[4] - initial[1]) / 2;
    model.write("motion", true);
    const factorPerStep = 1.05; // 3DxWare zooms in 5% per frame
    const steps = 10;
    for (let i = 0; i < steps; i += 1) {
      ownHalfHeight /= factorPerStep;
      model.write("view.extents", [-ownHalfHeight * 1.5, -ownHalfHeight, -9000, ownHalfHeight * 1.5, ownHalfHeight, 9000]);
    }
    model.write("motion", false);
    expect(flat.zoom).toBeCloseTo(factorPerStep ** (steps * speed * NAVLIB_PAN_ZOOM_SCALE), 4);
  });

  it("reverses flat view (view.extents) zoom without runaway and respects zoom limits", () => {
    const flat = new THREE.OrthographicCamera(-150, 150, 100, -100, -9000, 9000);
    const { model } = cameraView(flat, {
      motion: () => tuned(0.5, { zoom: true }),
      zoomRange: () => ({ min: 0.1, max: 10 }),
    });
    const initial = model.read("view.extents") as number[];
    let ownHalfHeight = (initial[4] - initial[1]) / 2;
    model.write("motion", true);
    const factorPerStep = 1.1;
    for (let i = 0; i < 6; i += 1) {
      ownHalfHeight /= factorPerStep;
      model.write("view.extents", [-ownHalfHeight * 1.5, -ownHalfHeight, -9000, ownHalfHeight * 1.5, ownHalfHeight, 9000]);
    }
    model.write("motion", false);
    expect(flat.zoom).toBeCloseTo(factorPerStep ** (-6 * 0.5 * NAVLIB_PAN_ZOOM_SCALE), 4);
  });

  it("does not damp one-shot jumps outside motion (Fit / view commands) and keeps pendingTarget depth", () => {
    const { camera, target, model } = cameraView(undefined, { motion: () => tuned(1) });
    model.write("transaction", 1);
    model.write("view.target", [15, -10, 20]);
    model.write("view.affine", new THREE.Matrix4().makeTranslation(15, -10, 180).toArray());
    model.write("transaction", 0);
    expect(camera.position.toArray()).toEqual([15, -10, 180]);
    expect(target.x).toBeCloseTo(15, 6);
    expect(target.y).toBeCloseTo(-10, 6);
    expect(target.z).toBeCloseTo(20, 6);

    const flat = new THREE.OrthographicCamera(-150, 150, 100, -100, -9000, 9000);
    const ortho = cameraView(flat, { motion: () => tuned(1) });
    ortho.model.write("view.extents", [-75, -50, -9000, 75, 50, 9000]);
    expect(flat.zoom).toBeCloseTo(2, 6);
  });

  it("damps the first frame of a motion without letting 3DxWare's unscaled view.target jump the target depth", () => {
    const { camera, target, model } = cameraView(undefined, { motion: () => tuned(1) });
    model.read("view.affine");
    model.write("motion", true);
    model.write("transaction", 1);
    // 3DxWare zooms 50 mm closer (from z=300 to z=250) and names its target at origin.
    model.write("view.target", [0, 0, 0]);
    model.write("view.affine", new THREE.Matrix4().makeTranslation(0, 0, 250).toArray());
    model.write("transaction", 0);
    model.write("motion", false);
    expect(camera.position.z).toBeCloseTo(300 - 50 * NAVLIB_PAN_ZOOM_SCALE, 6);
    expect(target.z).toBeCloseTo(0, 6);
  });

  it("records raw driver step in fromItsLast and damped applied step in spaceMouseReport", () => {
    const { model } = cameraView(undefined, { motion: () => tuned(0.5) });
    const ownPos = new THREE.Vector3(0, 0, 300);
    const ownQuat = new THREE.Quaternion();
    startSpaceMouseReport(10);
    try {
      model.read("view.affine");
      model.write("motion", true);
      ownPos.x += 10;
      model.write("view.affine", new THREE.Matrix4().compose(ownPos, ownQuat, new THREE.Vector3(1, 1, 1)).toArray());
      ownPos.x += 10;
      model.write("view.affine", new THREE.Matrix4().compose(ownPos, ownQuat, new THREE.Vector3(1, 1, 1)).toArray());
      model.write("motion", false);
    } finally {
      stopSpaceMouseReport();
    }
    const { frames } = spaceMouseReportState().result!.data;
    expect(frames).toHaveLength(2);
    expect(frames[0].applied.mm).toBeCloseTo(10 * 0.5 * NAVLIB_PAN_ZOOM_SCALE, 4);
    expect(frames[1].fromItsLast!.mm).toBeCloseTo(10, 4);
    expect(frames[1].applied.mm).toBeCloseTo(10 * 0.5 * NAVLIB_PAN_ZOOM_SCALE, 4);
  });
});

describe("sketch view with 3DxWare keeping its own camera (#2257)", () => {
  it.each([0.25, 0.5, 1, 4])("scales sketch pan and zoom by speed %s without runaway", (speed) => {
    let view = { zoom: 1, pan: { x: 0, z: 0 } };
    const model = createNavlibSketchModel({
      view: () => view,
      setView: (next) => { view = next; },
      visibleHalf: () => ({ width: 150 / view.zoom, height: 100 / view.zoom }),
      plate: () => ({ width: 1000, depth: 1000 }),
      pointer: () => null,
      motion: () => tuned(speed),
    });
    const aff = (model.read("view.affine") as number[]).slice();
    const ext = (model.read("view.extents") as number[]).slice();
    let ownHalfHeight = (ext[4] - ext[1]) / 2;
    model.write("motion", true);
    const steps = 8;
    const zoomPerStep = 1.04;
    for (let i = 0; i < steps; i += 1) {
      aff[12] += 3;
      aff[13] += 2; // up on screen => -z on plate
      model.write("view.affine", aff.slice());
      ownHalfHeight /= zoomPerStep;
      model.write("view.extents", [-ownHalfHeight * 1.5, -ownHalfHeight, -2000, ownHalfHeight * 1.5, ownHalfHeight, 2000]);
    }
    model.write("motion", false);
    expect(view.pan.x).toBeCloseTo(steps * 3 * speed, 4);
    expect(view.pan.z).toBeCloseTo(-steps * 2 * speed, 4);
    expect(view.zoom).toBeCloseTo(zoomPerStep ** (steps * speed), 4);
  });

  it("handles reversed sketch pan/zoom and plate edge clamp without jumping", () => {
    let view = { zoom: 1, pan: { x: 140, z: 0 } };
    const model = createNavlibSketchModel({
      view: () => view,
      setView: (next) => { view = next; },
      visibleHalf: () => ({ width: 150 / view.zoom, height: 100 / view.zoom }),
      plate: () => ({ width: 300, depth: 200 }),
      pointer: () => null,
      motion: () => tuned(0.5, { shift: true, zoom: true }),
    });
    const aff = (model.read("view.affine") as number[]).slice();
    const ext = (model.read("view.extents") as number[]).slice();
    let ownHalfHeight = (ext[4] - ext[1]) / 2;
    model.write("motion", true);
    for (let i = 0; i < 10; i += 1) {
      // Shift left in 3DxWare -> reversed moves page right toward +150 plate edge and clamps there.
      aff[12] -= 10;
      model.write("view.affine", aff.slice());
      ownHalfHeight /= 1.05;
      model.write("view.extents", [-ownHalfHeight * 1.5, -ownHalfHeight, -2000, ownHalfHeight * 1.5, ownHalfHeight, 2000]);
    }
    // Reversing direction immediately moves back off the edge (no accumulated debt).
    aff[12] += 10;
    model.write("view.affine", aff.slice());
    model.write("motion", false);
    expect(view.pan.x).toBeCloseTo(145, 4);
    expect(view.zoom).toBeCloseTo(1.05 ** (-10 * 0.5), 4);
  });
});
