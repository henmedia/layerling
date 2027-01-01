import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { turntableTurn } from "@/lib/navlibCamera";
import { poleDirectionKeepingTurn, VIEW_CUBE_POLE_EPSILON } from "@/lib/viewCubeDrag";

function cameraLookingAtOrigin(position: [number, number, number], up: [number, number, number] = [0, 1, 0]) {
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 6000);
  camera.position.set(...position);
  camera.up.set(...up);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
}

describe("GP56-04: 3D mouse and view cube regression tests", () => {
  it("keeps upright/upside-down side on a pure twist near either pole", () => {
    const pureTwist = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.1);

    // Upright view at Bottom pole (VIEW_CUBE_POLE_EPSILON = 1e-4 < POLE_GAP = 1e-3).
    const botDir = poleDirectionKeepingTurn("bottom", new THREE.Vector3(0, 0, 100));
    const camBot = cameraLookingAtOrigin([botDir.x * 100, botDir.y * 100, botDir.z * 100], [0, 1, 0]);
    const resBot = turntableTurn(camBot.quaternion, pureTwist, { tilt: 1, twist: 1 }, camBot.quaternion);
    expect(resBot.upsideDown).toBe(false);

    // Upside-down view near Top pole (-1e-4).
    const camUpDownTop = cameraLookingAtOrigin(
      [0, 100 * Math.cos(VIEW_CUBE_POLE_EPSILON), -100 * Math.sin(VIEW_CUBE_POLE_EPSILON)],
      [0, -1, 0],
    );
    const resTop = turntableTurn(camUpDownTop.quaternion, pureTwist, { tilt: 1, twist: 1 }, camUpDownTop.quaternion);
    expect(resTop.upsideDown).toBe(true);
  });
});
