import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { cornerRulerTicks, rulerTicks } from "@/lib/rulerDimensions";
import { CAMERA_MIN_DISTANCE, zoomCameraBy, type CameraRig } from "@/components/workplane/cameraRig";

describe("Audit gp3-07: ruler ticks and camera zoom edge cases", () => {
  it("cornerRulerTicks and rulerTicks return empty on non-finite lengths instead of hanging", () => {
    for (const unit of ["mm", "cm", "m", "stud", "in", "ft"] as const) {
      expect(cornerRulerTicks(Number.POSITIVE_INFINITY, unit)).toEqual([]);
      expect(cornerRulerTicks(Number.NEGATIVE_INFINITY, unit)).toEqual([]);
      expect(cornerRulerTicks(Number.NaN, unit)).toEqual([]);
    }
    expect(cornerRulerTicks(0, "mm")).toEqual([{ offset: 0, height: 0.62, label: undefined }]);
    expect(rulerTicks(Number.POSITIVE_INFINITY, false)).toEqual([]);
    expect(rulerTicks(Number.POSITIVE_INFINITY, true)).toEqual([]);
    expect(rulerTicks(Number.NaN, false)).toEqual([]);
  });

  it("zoomCameraBy recovers along the home direction when camera coincides with target", () => {
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 6000);
    const target = new THREE.Vector3(10, 20, 30);
    camera.position.copy(target);
    const rig: CameraRig = {
      renderer: { domElement: { clientWidth: 800, clientHeight: 600 } } as unknown as THREE.WebGLRenderer,
      camera,
      controls: { target, update: vi.fn(), minZoom: 0.1, maxZoom: 100 } as unknown as CameraRig["controls"],
      needsRender: false,
      focusReach: null,
    };

    zoomCameraBy(rig, 1.2);

    expect(camera.position.distanceTo(target)).toBeCloseTo(CAMERA_MIN_DISTANCE, 5);
    expect(rig.needsRender).toBe(true);
  });
});
