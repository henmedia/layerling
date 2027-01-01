import { readFileSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { turntableTurn } from "@/lib/navlibCamera";
import { moveCameraBySpaceMouse, SPACE_MOUSE_NO_INVERT, SPACE_MOUSE_REST, spaceMouseAmount } from "@/lib/spaceMouse";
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

  it("allows WebHID 3D mouse to tilt away from Top/Bottom poles and returns 0 for NaN axes", () => {
    expect(spaceMouseAmount(Number.NaN)).toBe(0);

    // Starting at Top view (VIEW_CUBE_POLE_EPSILON from pole), tilting away must move the camera.
    const topDir = poleDirectionKeepingTurn("top", new THREE.Vector3(0, 0, 100));
    const cam = cameraLookingAtOrigin([topDir.x * 100, topDir.y * 100, topDir.z * 100]);
    const target = new THREE.Vector3(0, 0, 0);
    const startPos = cam.position.clone();
    for (let i = 0; i < 10; i += 1) {
      moveCameraBySpaceMouse(cam, target, { ...SPACE_MOUSE_REST, rx: -350 }, 1 / 60, SPACE_MOUSE_NO_INVERT, 1);
    }
    expect(cam.position.distanceTo(startPos)).toBeGreaterThan(20);
    expect(Number.isFinite(cam.position.x + cam.position.y + cam.position.z)).toBe(true);
  });

  it("initializes SecondViewWindow OrbitControls upright and uprights upside-down views on mouse turn in twin views", () => {
    const root = path.resolve(__dirname, "../..");
    const secondViewSrc = readFileSync(path.join(root, "apps/web/src/components/workplane/SecondViewWindow.tsx"), "utf8");
    const simplifySrc = readFileSync(path.join(root, "apps/web/src/components/workplane/MeshSimplifyPanel.tsx"), "utf8");

    const upResetIdx = secondViewSrc.indexOf("camera.up.set(0, 1, 0);");
    const orbitIdx = secondViewSrc.indexOf("const controls = new OrbitControls(camera, canvas);");
    expect(upResetIdx).toBeGreaterThan(0);
    expect(orbitIdx).toBeGreaterThan(upResetIdx);
    expect(secondViewSrc).toContain("camera.up.copy(initialUp);");
    expect(secondViewSrc).toContain('controls.addEventListener("start", uprightForMouseTurn);');
    expect(simplifySrc).toContain('controls.addEventListener("start", uprightForMouseTurn);');
  });
});
