import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { createNavlibCameraModel, type NavlibCameraHost, type NavlibMotion } from "@/lib/navlibCamera";
import { SPACE_MOUSE_NO_INVERT } from "@/lib/spaceMouse";

const WORLD_UP = new THREE.Vector3(0, 1, 0);

const tuned = (speed: number, invert: Partial<NavlibMotion["invert"]> = {}): NavlibMotion => ({
  speed,
  invert: { ...SPACE_MOUSE_NO_INVERT, ...invert },
});

/**
 * Sets up a camera looking down at `downDeg` from horizontal (0 = level, 51 = 51 deg above horizontal,
 * 88 = 2 deg off straight down) at distance 300 from origin, optionally upside down past straight down.
 */
function cameraAtElevation(downDeg: number, upsideDown = false, motion: NavlibMotion | null = null) {
  const camera = new THREE.PerspectiveCamera(38, 1.5, 0.1, 6000);
  const angleRad = THREE.MathUtils.degToRad(upsideDown ? -(180 - downDeg) : -downDeg);
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), angleRad);
  camera.position.set(0, 0, 300).applyQuaternion(turn);
  camera.quaternion.copy(turn);
  camera.up.set(0, upsideDown ? -1 : 1, 0);
  camera.updateMatrixWorld();
  const target = new THREE.Vector3(0, 0, 0);
  const host: NavlibCameraHost = {
    camera: () => camera,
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
    ...(motion ? { motion: () => motion } : {}),
  };
  return { camera, target, host, model: createNavlibCameraModel(host) };
}

function matrixOf(position: THREE.Vector3, rotation: THREE.Quaternion) {
  return new THREE.Matrix4().compose(position, rotation, new THREE.Vector3(1, 1, 1)).toArray();
}

function orthonormalizeAffine(raw: number[]) {
  const r = new THREE.Vector3(raw[0], raw[1], raw[2]).normalize();
  const b = new THREE.Vector3(raw[8], raw[9], raw[10]).normalize();
  const u = new THREE.Vector3().crossVectors(b, r).normalize();
  r.crossVectors(u, b).normalize();
  const mat = new THREE.Matrix4().makeBasis(r, u, b);
  mat.setPosition(raw[12], raw[13], raw[14]);
  return mat.toArray();
}

// Excerpt from 3DxWare recording (4509.8 ms initial read, then 20 roll frames from 4600.4 ms to 4916.8 ms).
const RECORDED_INITIAL = [
  -0.738, 0, -0.675, 0, -0.529, 0.622, 0.578, 0, 0.42, 0.783, -0.459, 0, 865.769, 1825.536, -1164.104, 1,
];
const RECORDED_PIVOT: [number, number, number] = [-22.219, 5.75, -37.787];
const RECORDED_ROLL_FRAMES: number[][] = [
  [-0.738, 0.000829, -0.675, 0, -0.528, 0.622, 0.579, 0, 0.42, 0.783, -0.459, 0, 865.846, 1825.624, -1163.885, 1],
  [-0.74, 0.002831, -0.673, 0, -0.526, 0.622, 0.581, 0, 0.42, 0.783, -0.459, 0, 865.693, 1825.835, -1163.664, 1],
  [-0.745, 0.009342, -0.667, 0, -0.518, 0.622, 0.588, 0, 0.42, 0.783, -0.459, 0, 865.202, 1826.521, -1162.942, 1],
  [-0.754, 0.019228, -0.657, 0, -0.506, 0.621, 0.598, 0, 0.42, 0.783, -0.459, 0, 864.474, 1827.561, -1161.832, 1],
  [-0.764, 0.032546, -0.644, 0, -0.49, 0.621, 0.612, 0, 0.42, 0.783, -0.459, 0, 863.526, 1828.96, -1160.31, 1],
  [-0.776, 0.048032, -0.629, 0, -0.47, 0.62, 0.628, 0, 0.42, 0.783, -0.459, 0, 862.472, 1830.582, -1158.503, 1],
  [-0.789, 0.065759, -0.61, 0, -0.448, 0.618, 0.646, 0, 0.42, 0.783, -0.459, 0, 861.33, 1832.434, -1156.385, 1],
  [-0.803, 0.084967, -0.59, 0, -0.423, 0.616, 0.665, 0, 0.42, 0.783, -0.459, 0, 860.171, 1834.435, -1154.029, 1],
  [-0.817, 0.106, -0.566, 0, -0.395, 0.612, 0.685, 0, 0.42, 0.783, -0.459, 0, 858.972, 1836.663, -1151.32, 1],
  [-0.831, 0.129, -0.541, 0, -0.365, 0.608, 0.705, 0, 0.42, 0.783, -0.459, 0, 857.833, 1838.979, -1148.407, 1],
  [-0.845, 0.154, -0.512, 0, -0.33, 0.602, 0.727, 0, 0.42, 0.783, -0.459, 0, 856.707, 1841.532, -1145.077, 1],
  [-0.86, 0.182, -0.477, 0, -0.29, 0.595, 0.75, 0, 0.42, 0.783, -0.459, 0, 855.615, 1844.391, -1141.193, 1],
  [-0.874, 0.212, -0.437, 0, -0.245, 0.584, 0.774, 0, 0.42, 0.783, -0.459, 0, 854.636, 1847.517, -1136.748, 1],
  [-0.886, 0.244, -0.394, 0, -0.196, 0.572, 0.797, 0, 0.42, 0.783, -0.459, 0, 853.875, 1850.776, -1131.879, 1],
  [-0.896, 0.279, -0.344, 0, -0.142, 0.556, 0.819, 0, 0.42, 0.783, -0.459, 0, 853.381, 1854.23, -1126.43, 1],
  [-0.904, 0.314, -0.29, 0, -0.08322, 0.536, 0.84, 0, 0.42, 0.783, -0.459, 0, 853.249, 1857.77, -1120.503, 1],
  [-0.907, 0.351, -0.232, 0, -0.020849, 0.513, 0.858, 0, 0.42, 0.783, -0.459, 0, 853.553, 1861.332, -1114.139, 1],
  [-0.907, 0.385, -0.172, 0, 0.041629, 0.488, 0.872, 0, 0.42, 0.783, -0.459, 0, 854.311, 1864.693, -1107.703, 1],
  [-0.902, 0.418, -0.111, 0, 0.105, 0.46, 0.882, 0, 0.42, 0.783, -0.459, 0, 855.536, 1867.868, -1101.16, 1],
  [-0.892, 0.449, -0.050777, 0, 0.166, 0.43, 0.887, 0, 0.42, 0.783, -0.459, 0, 857.182, 1870.755, -1094.72, 1],
];

describe("3DxWare roll is ignored on the turntable view (#3225)", () => {
  it.each([
    [30, 5],
    [30, 0.01],
    [51, 5],
    [51, 0.01],
    [80, 5],
    [80, 0.01],
  ])("drops pure roll at %s deg looking down in %s deg steps, single-step and during motion", (downDeg, stepDeg) => {
    const { camera, model } = cameraAtElevation(downDeg);
    const startForward = camera.getWorldDirection(new THREE.Vector3());
    const startUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const startPos = camera.position.clone();

    // Single step outside motion.
    const back = new THREE.Vector3(0, 0, 1).applyQuaternion(camera.quaternion);
    const qRoll = new THREE.Quaternion().setFromAxisAngle(back, THREE.MathUtils.degToRad(stepDeg));
    model.write("view.affine", matrixOf(camera.position.clone().applyQuaternion(qRoll), camera.quaternion.clone().premultiply(qRoll)));
    expect(camera.getWorldDirection(new THREE.Vector3()).angleTo(startForward)).toBeLessThan(1e-6);
    expect(new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).angleTo(startUp)).toBeLessThan(1e-6);
    expect(camera.position.distanceTo(startPos)).toBeLessThan(1e-4);

    // Multi-step motion where 3DxWare keeps its own rolled camera.
    const ownPos = new THREE.Vector3();
    const ownQuat = new THREE.Quaternion();
    new THREE.Matrix4().fromArray(model.read("view.affine") as number[]).decompose(ownPos, ownQuat, new THREE.Vector3());
    model.write("pivot.position", [0, 0, 0]);
    model.write("motion", true);
    for (let i = 0; i < 30; i += 1) {
      const ownBack = new THREE.Vector3(0, 0, 1).applyQuaternion(ownQuat);
      const step = new THREE.Quaternion().setFromAxisAngle(ownBack, THREE.MathUtils.degToRad(stepDeg));
      ownQuat.premultiply(step).normalize();
      ownPos.applyQuaternion(step);
      model.write("view.affine", matrixOf(ownPos, ownQuat));
    }
    model.write("motion", false);
    expect(camera.getWorldDirection(new THREE.Vector3()).angleTo(startForward)).toBeLessThan(1e-5);
    expect(new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).angleTo(startUp)).toBeLessThan(1e-5);
    expect(camera.position.distanceTo(startPos)).toBeLessThan(1e-3);
  });

  it("keeps camera position fixed when 3DxWare rolls around an off-axis pivot", () => {
    const { camera, model } = cameraAtElevation(51);
    const startPos = camera.position.clone();
    const startQuat = camera.quaternion.clone();
    const pivot = new THREE.Vector3(120, -40, 30);

    const ownPos = new THREE.Vector3();
    const ownQuat = new THREE.Quaternion();
    new THREE.Matrix4().fromArray(model.read("view.affine") as number[]).decompose(ownPos, ownQuat, new THREE.Vector3());
    model.write("pivot.position", pivot.toArray());
    model.write("motion", true);
    for (let i = 0; i < 20; i += 1) {
      const ownBack = new THREE.Vector3(0, 0, 1).applyQuaternion(ownQuat);
      const step = new THREE.Quaternion().setFromAxisAngle(ownBack, THREE.MathUtils.degToRad(3));
      ownQuat.premultiply(step).normalize();
      ownPos.sub(pivot).applyQuaternion(step).add(pivot);
      model.write("view.affine", matrixOf(ownPos, ownQuat));
    }
    model.write("motion", false);

    expect(camera.quaternion.angleTo(startQuat)).toBeLessThan(1e-5);
    expect(camera.position.distanceTo(startPos)).toBeLessThan(1e-3);
  });

  it("keeps only the twist when rolling and twisting together", () => {
    const { camera, model } = cameraAtElevation(51);
    const startHeading = Math.atan2(camera.position.x, camera.position.z);
    const startY = camera.position.y;

    const ownPos = new THREE.Vector3();
    const ownQuat = new THREE.Quaternion();
    new THREE.Matrix4().fromArray(model.read("view.affine") as number[]).decompose(ownPos, ownQuat, new THREE.Vector3());
    model.write("pivot.position", [0, 0, 0]);
    model.write("motion", true);
    const steps = 10;
    const twistDeg = 2;
    const rollDeg = -3;
    for (let i = 0; i < steps; i += 1) {
      const ownUp = new THREE.Vector3(0, 1, 0).applyQuaternion(ownQuat);
      const ownBack = new THREE.Vector3(0, 0, 1).applyQuaternion(ownQuat);
      // Simultaneous angular velocity in 3DxWare's frame: twist around screen-up + roll around line of sight.
      const omega = ownUp.multiplyScalar(THREE.MathUtils.degToRad(twistDeg)).addScaledVector(ownBack, THREE.MathUtils.degToRad(rollDeg));
      const angle = omega.length();
      const step = new THREE.Quaternion().setFromAxisAngle(omega.normalize(), angle);
      ownQuat.premultiply(step).normalize();
      ownPos.applyQuaternion(step);
      model.write("view.affine", matrixOf(ownPos, ownQuat));
    }
    model.write("motion", false);

    const endHeading = Math.atan2(camera.position.x, camera.position.z);
    expect(THREE.MathUtils.radToDeg(endHeading - startHeading)).toBeCloseTo(steps * twistDeg, 2);
    expect(camera.position.y).toBeCloseTo(startY, 2);
    expect(new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).y).toBeCloseTo(0, 6);
  });

  it("keeps only the tilt when rolling and tilting together", () => {
    const { camera, model } = cameraAtElevation(51);
    const startHeading = Math.atan2(camera.position.x, camera.position.z);

    const ownPos = new THREE.Vector3();
    const ownQuat = new THREE.Quaternion();
    new THREE.Matrix4().fromArray(model.read("view.affine") as number[]).decompose(ownPos, ownQuat, new THREE.Vector3());
    model.write("pivot.position", [0, 0, 0]);
    model.write("motion", true);
    const steps = 10;
    const tiltDeg = -1.5;
    const rollDeg = 4;
    for (let i = 0; i < steps; i += 1) {
      const ownRight = new THREE.Vector3(1, 0, 0).applyQuaternion(ownQuat);
      const ownBack = new THREE.Vector3(0, 0, 1).applyQuaternion(ownQuat);
      const omega = ownRight.multiplyScalar(THREE.MathUtils.degToRad(tiltDeg)).addScaledVector(ownBack, THREE.MathUtils.degToRad(rollDeg));
      const angle = omega.length();
      const step = new THREE.Quaternion().setFromAxisAngle(omega.normalize(), angle);
      ownQuat.premultiply(step).normalize();
      ownPos.applyQuaternion(step);
      model.write("view.affine", matrixOf(ownPos, ownQuat));
    }
    model.write("motion", false);

    const back = new THREE.Vector3(0, 0, 1).applyQuaternion(camera.quaternion);
    const endDownDeg = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(back.y, -1, 1)));
    const endHeading = Math.atan2(camera.position.x, camera.position.z);
    expect(endDownDeg).toBeCloseTo(51 + steps * -tiltDeg, 2);
    expect(THREE.MathUtils.radToDeg(endHeading - startHeading)).toBeCloseTo(0, 2);
    expect(new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).y).toBeCloseTo(0, 6);
  });

  it.each([
    [0, false, false],
    [51, false, false],
    [88, false, false],
    [0, true, false],
    [51, true, false],
    [88, true, false],
    [51, false, true],
    [88, true, true],
  ])("gives the full twist angle for screen-up and world-up twists at %s deg (upsideDown=%s, invert=%s)", (downDeg, upsideDown, invertTwist) => {
    const twistDeg = 5;
    const motion = invertTwist ? tuned(1, { twist: true }) : tuned(1);
    const sign = invertTwist ? -1 : 1;

    // 1. Twist about screen up (`refUp`).
    {
      const { camera, model } = cameraAtElevation(downDeg, upsideDown, motion);
      const beforeRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const refUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      const qTwist = new THREE.Quaternion().setFromAxisAngle(refUp, THREE.MathUtils.degToRad(twistDeg));
      model.write("view.affine", matrixOf(camera.position.clone().applyQuaternion(qTwist), camera.quaternion.clone().premultiply(qTwist)));
      const afterRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const turnedDeg = THREE.MathUtils.radToDeg(Math.atan2(beforeRight.clone().cross(afterRight).y, beforeRight.dot(afterRight)));
      const expected = (upsideDown ? -twistDeg : twistDeg) * sign;
      expect(turnedDeg).toBeCloseTo(expected, 3);
      expect(afterRight.y).toBeCloseTo(0, 6);
    }

    // 2. Twist about world up (`WORLD_UP`, as with locked horizon).
    {
      const { camera, model } = cameraAtElevation(downDeg, upsideDown, motion);
      const beforeRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const qTwist = new THREE.Quaternion().setFromAxisAngle(WORLD_UP, THREE.MathUtils.degToRad(twistDeg));
      model.write("view.affine", matrixOf(camera.position.clone().applyQuaternion(qTwist), camera.quaternion.clone().premultiply(qTwist)));
      const afterRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const turnedDeg = THREE.MathUtils.radToDeg(Math.atan2(beforeRight.clone().cross(afterRight).y, beforeRight.dot(afterRight)));
      const expected = twistDeg * sign;
      expect(turnedDeg).toBeCloseTo(expected, 3);
      expect(afterRight.y).toBeCloseTo(0, 6);
    }
  });

  it("barely turns on a 20-step roll excerpt from a real 3DxWare recording", () => {
    const camera = new THREE.OrthographicCamera(-359, 483, 183, -183, -11034, 11034);
    const startMat = new THREE.Matrix4().fromArray(orthonormalizeAffine(RECORDED_INITIAL));
    startMat.decompose(camera.position, camera.quaternion, new THREE.Vector3());
    camera.up.set(0, 1, 0);
    camera.updateMatrixWorld();
    const target = new THREE.Vector3(-82.887, 55.55, -128);
    const model = createNavlibCameraModel({
      camera: () => camera,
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
      motion: () => tuned(Math.SQRT1_2),
    });

    const startQuat = camera.quaternion.clone();
    model.read("view.affine");
    model.write("pivot.position", RECORDED_PIVOT);
    model.write("motion", true);
    for (const frame of RECORDED_ROLL_FRAMES) {
      model.write("view.affine", orthonormalizeAffine(frame));
    }
    model.write("motion", false);

    // 20 frames roll the cap by ~45 deg; the old code spun the view by ~17 deg, the fixed view barely moves.
    const turnedDeg = THREE.MathUtils.radToDeg(camera.quaternion.angleTo(startQuat));
    expect(turnedDeg).toBeLessThan(0.2);
  });

  it("does not reverse a horizon-locked world-up twist when crossing the pole", () => {
    // Start upright 4 deg off straight down (downDeg = 86), then tilt 10 deg over the top to upside down (-6 deg).
    const { camera, model } = cameraAtElevation(86, false);
    const stepWorldTwist = (deg: number) => {
      const beforeRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const q = new THREE.Quaternion().setFromAxisAngle(WORLD_UP, THREE.MathUtils.degToRad(deg));
      model.write("view.affine", matrixOf(camera.position.clone().applyQuaternion(q), camera.quaternion.clone().premultiply(q)));
      const afterRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      return THREE.MathUtils.radToDeg(Math.atan2(beforeRight.clone().cross(afterRight).y, beforeRight.dot(afterRight)));
    };
    const beforePole = stepWorldTwist(2);
    expect(beforePole).toBeCloseTo(2, 3);

    // Tilt 10 deg over straight down (camera becomes upside down, elevation = -6 deg).
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const qTilt = new THREE.Quaternion().setFromAxisAngle(right, THREE.MathUtils.degToRad(-10));
    model.write("view.affine", matrixOf(camera.position.clone().applyQuaternion(qTilt), camera.quaternion.clone().premultiply(qTilt)));

    const afterPole = stepWorldTwist(2);
    expect(afterPole).toBeGreaterThan(0);
    expect(Math.sign(afterPole)).toBe(Math.sign(beforePole));
  });

  it("restarts the twist guide after an external horizontal orbit or squareView", () => {
    const squareView = vi.fn();
    // Start upside down at 60 deg from straight down, tilt back over the top to upright 6 deg off straight down.
    const { camera, model } = cameraAtElevation(30, true);

    const tiltBy = (deg: number) => {
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const q = new THREE.Quaternion().setFromAxisAngle(right, THREE.MathUtils.degToRad(deg));
      model.write("view.affine", matrixOf(camera.position.clone().applyQuaternion(q), camera.quaternion.clone().premultiply(q)));
    };
    // Tilt from upside-down -60 deg to upright +6 deg in steps so the guide keeps side = -1 while steep.
    for (let i = 0; i < 11; i += 1) tiltBy(6);

    // External horizontal mouse orbit by 90 deg at the exact same elevation.
    const qOrbit = new THREE.Quaternion().setFromAxisAngle(WORLD_UP, Math.PI / 2);
    camera.position.applyQuaternion(qOrbit);
    camera.quaternion.premultiply(qOrbit);
    camera.updateMatrixWorld();

    // Now a +2 deg screen-up cap twist on the upright view must turn +2 deg (not -2 deg).
    const beforeRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const refUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const qTwist = new THREE.Quaternion().setFromAxisAngle(refUp, THREE.MathUtils.degToRad(2));
    model.write("view.affine", matrixOf(camera.position.clone().applyQuaternion(qTwist), camera.quaternion.clone().premultiply(qTwist)));
    const afterRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const turnedDeg = THREE.MathUtils.radToDeg(Math.atan2(beforeRight.clone().cross(afterRight).y, beforeRight.dot(afterRight)));
    expect(turnedDeg).toBeGreaterThan(0);

    // Also verify squareView resets the guide even when orientation stays within 0.02 rad.
    const cam2 = new THREE.PerspectiveCamera(38, 1.5, 0.1, 6000);
    const startAngle = THREE.MathUtils.degToRad(-150);
    const startQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), startAngle);
    cam2.position.set(0, 0, 300).applyQuaternion(startQ);
    cam2.quaternion.copy(startQ);
    cam2.up.set(0, -1, 0);
    cam2.updateMatrixWorld();
    const target2 = new THREE.Vector3();
    const model2 = createNavlibCameraModel({
      camera: () => cam2,
      target: () => target2,
      zoomRange: () => ({ min: 0.01, max: 100 }),
      minDistance: () => 3,
      modelBox: () => null,
      selectionBox: () => null,
      hitTest: () => null,
      pointer: () => null,
      changed: vi.fn(),
      showPivot: vi.fn(),
      moving: vi.fn(),
      squareView,
    });
    const ownPos = new THREE.Vector3();
    const ownQuat = new THREE.Quaternion();
    new THREE.Matrix4().fromArray(model2.read("view.affine") as number[]).decompose(ownPos, ownQuat, new THREE.Vector3());
    model2.write("motion", true);
    for (let i = 0; i < 11; i += 1) {
      const r = new THREE.Vector3(1, 0, 0).applyQuaternion(ownQuat);
      const q = new THREE.Quaternion().setFromAxisAngle(r, THREE.MathUtils.degToRad(6));
      ownQuat.premultiply(q).normalize();
      ownPos.applyQuaternion(q);
      model2.write("view.affine", matrixOf(ownPos, ownQuat));
    }
    model2.write("motion", false);
    // Trigger squareView("top") without moving cam2 (worst case: 0 rad difference from last).
    model2.read("view.affine");
    const topQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    model2.write("view.affine", matrixOf(new THREE.Vector3(0, 300, 0), topQ));
    expect(squareView).toHaveBeenCalledWith("top");
    model2.read("view.affine");
    const rBefore = new THREE.Vector3(1, 0, 0).applyQuaternion(cam2.quaternion);
    const uBefore = new THREE.Vector3(0, 1, 0).applyQuaternion(cam2.quaternion);
    const qTw2 = new THREE.Quaternion().setFromAxisAngle(uBefore, THREE.MathUtils.degToRad(2));
    model2.write("view.affine", matrixOf(cam2.position.clone().applyQuaternion(qTw2), cam2.quaternion.clone().premultiply(qTw2)));
    const rAfter = new THREE.Vector3(1, 0, 0).applyQuaternion(cam2.quaternion);
    const turned2 = THREE.MathUtils.radToDeg(Math.atan2(rBefore.clone().cross(rAfter).y, rBefore.dot(rAfter)));
    expect(turned2).toBeGreaterThan(0);
  });
});
