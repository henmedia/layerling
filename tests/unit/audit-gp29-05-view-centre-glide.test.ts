// @vitest-environment jsdom
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { updateCameraViewport } from "@/components/workplane/cameraRig";
import { applyViewCentre, cameraRightInset, LENS_HOLD_AFTER_POINTER_MS } from "@/components/workplane/viewCentre";
import { stepViewCentreCover } from "@/components/WorkplaneViewport";

function perspectiveCamera(width: number, height: number) {
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 6000);
  camera.position.set(0, 40, 300);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
}

describe("Audit gp29-05: WorkplaneViewport view-centre cover recovery", () => {
  it("recovers camera inset after a hidden 0x0 Start Page round-trip within the 450 ms pointer hold", () => {
    const camera = perspectiveCamera(1200, 600);
    applyViewCentre(camera, 1200, 600, 320);
    let coverShown = 320;

    // Editor hides behind Start Page (display: none -> state.resize passes 1x1), clamping camera inset to 0.6.
    updateCameraViewport(camera, 1, 1);
    expect(cameraRightInset(camera)).toBeCloseTo(0.6, 6);

    // Returns to 1200x600 within the 450 ms hold after the Start Page click; updateCameraViewport keeps the clamped 0.6.
    updateCameraViewport(camera, 1200, 600);
    expect(cameraRightInset(camera)).toBeCloseTo(0.6, 6);

    // Still inside the 450 ms hold: must not glide yet.
    const held = stepViewCentreCover(camera, 1200, 600, coverShown, 320, 0, 1000, 1000 + LENS_HOLD_AFTER_POINTER_MS - 1, 1 / 60);
    expect(held.changed).toBe(false);

    // After the 450 ms hold: must detect that cameraRightInset drifted from wantedCover and glide back to 320.
    let now = 1000 + LENS_HOLD_AFTER_POINTER_MS;
    let steps = 0;
    for (let frame = 0; frame < 60; frame += 1) {
      const result = stepViewCentreCover(camera, 1200, 600, coverShown, 320, 0, 1000, now, 1 / 60);
      coverShown = result.coverShown;
      if (result.changed) steps += 1;
      now += 16.67;
    }
    expect(steps).toBeGreaterThan(0);
    expect(cameraRightInset(camera)).toBe(320);
    expect(coverShown).toBe(320);

    // Once settled, no further renders are requested.
    const settled = stepViewCentreCover(camera, 1200, 600, coverShown, 320, 0, 1000, now, 1 / 60);
    expect(settled.changed).toBe(false);
  });

  it("recovers camera inset after a narrow resize and restore within the 450 ms hold", () => {
    const camera = perspectiveCamera(1000, 600);
    applyViewCentre(camera, 1000, 600, 320);
    let coverShown = 320;

    // Temporary narrow resize clamps camera inset to 480 * 0.6 = 288, then widens back to 1000 before coverShown glides.
    updateCameraViewport(camera, 480, 600);
    expect(cameraRightInset(camera)).toBeCloseTo(288, 6);
    updateCameraViewport(camera, 1000, 600);
    expect(cameraRightInset(camera)).toBeCloseTo(288, 6);

    let now = 5000;
    for (let frame = 0; frame < 60; frame += 1) {
      const result = stepViewCentreCover(camera, 1000, 600, coverShown, 320, 0, 0, now, 1 / 60);
      coverShown = result.coverShown;
      now += 16.67;
    }
    expect(cameraRightInset(camera)).toBe(320);
    expect(coverShown).toBe(320);
  });

  it("skips gliding and rendering while the viewport host is hidden (0x0)", () => {
    const camera = perspectiveCamera(1000, 600);
    applyViewCentre(camera, 1000, 600, 320);
    const hidden = stepViewCentreCover(camera, 0, 0, 320, 0, 0, -Infinity, 10_000, 1 / 60);
    expect(hidden.changed).toBe(false);
    expect(hidden.coverShown).toBe(320);
  });

  it("keeps ordinary glides, pointer holds, and toggling viewCentredOnOpenArea off working as before", () => {
    const camera = perspectiveCamera(1000, 600);
    applyViewCentre(camera, 1000, 600, 320);
    let coverShown = 320;

    // While a pointer is down, lens must stay put.
    expect(stepViewCentreCover(camera, 1000, 600, coverShown, 0, 1, 10_000, 10_000, 1 / 60).changed).toBe(false);
    expect(cameraRightInset(camera)).toBe(320);

    // Toggled off (wantedCover = 0) with no pointer down: glides cleanly to 0 and stops.
    let now = 20_000;
    for (let frame = 0; frame < 60; frame += 1) {
      const result = stepViewCentreCover(camera, 1000, 600, coverShown, 0, 0, 10_000, now, 1 / 60);
      coverShown = result.coverShown;
      now += 16.67;
    }
    expect(coverShown).toBe(0);
    expect(cameraRightInset(camera)).toBe(0);
    expect(camera.view?.enabled ?? false).toBe(false);
    expect(stepViewCentreCover(camera, 1000, 600, coverShown, 0, 0, 10_000, now, 1 / 60).changed).toBe(false);
  });

  it("settles cleanly at MAX_COVERED_SHARE on narrow views and works for orthographic cameras too", () => {
    const ortho = new THREE.OrthographicCamera(-200, 200, 100, -100, -9000, 9000);
    applyViewCentre(ortho, 650, 600, 0);
    let coverShown = 0;
    let now = 5000;
    // Panel wider than 60 % of 650 px (390 px): must settle at 390 px and stop requesting frames.
    for (let frame = 0; frame < 60; frame += 1) {
      const result = stepViewCentreCover(ortho, 650, 600, coverShown, 400, 0, -Infinity, now, 1 / 60);
      coverShown = result.coverShown;
      now += 16.67;
    }
    expect(coverShown).toBe(390);
    expect(cameraRightInset(ortho)).toBe(390);
    expect(stepViewCentreCover(ortho, 650, 600, coverShown, 400, 0, -Infinity, now, 1 / 60).changed).toBe(false);
  });
});
