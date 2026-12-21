import { describe, expect, it } from "vitest";
import { calibrateImage, IMAGE_HANDLES, resizeImageLocal } from "@/lib/sketchImageTransform";
import type { SketchImage } from "@/types/layerling";

const wideImage: SketchImage = {
  id: "img",
  name: "wide.png",
  dataUrl: "data:,",
  mimeType: "image/png",
  pixelWidth: 1000,
  pixelHeight: 100,
  x: 0,
  z: 0,
  width: 100,
  depth: 10,
  rotation: 0,
  lockAspect: true,
};

describe("Audit gp19-13: sketchImageTransform aspect-locked clamp and drag past opposite edge", () => {
  it("clamps to minimum size without flipping or growing when dragging past the opposite edge", () => {
    const pastPoints: Record<(typeof IMAGE_HANDLES)[number], { x: number; z: number }> = {
      nw: { x: 80, z: 30 },
      n: { x: 0, z: 30 },
      ne: { x: -80, z: 30 },
      e: { x: -80, z: 0 },
      se: { x: -80, z: -30 },
      s: { x: 0, z: -30 },
      sw: { x: 80, z: -30 },
      w: { x: 80, z: 0 },
    };
    for (const handle of IMAGE_HANDLES) {
      const resized = resizeImageLocal(wideImage, handle, pastPoints[handle]);
      expect(resized.depth, handle).toBeCloseTo(0.5, 9);
      expect(resized.width, handle).toBeCloseTo(5, 9);
      expect(resized.width / resized.depth, handle).toBeCloseTo(10, 9);
    }
  });

  it("preserves aspect ratio on side handles when the shorter side hits MIN_IMAGE_SIZE", () => {
    // fixedX = -50, dragging east handle to -48 requests width 2 (depth would be 0.2 < 0.5).
    const east = resizeImageLocal(wideImage, "e", { x: -48, z: 0 });
    expect(east.depth).toBeCloseTo(0.5, 9);
    expect(east.width).toBeCloseTo(5, 9);
    expect(east.width / east.depth).toBeCloseTo(10, 9);
    // West edge stays at -50 -> center at -47.5.
    expect(east.x).toBeCloseTo(-47.5, 9);
    expect(east.z).toBeCloseTo(0, 9);

    const north = resizeImageLocal(wideImage, "n", { x: 0, z: 4.8 });
    expect(north.depth).toBeCloseTo(0.5, 9);
    expect(north.width).toBeCloseTo(5, 9);
    expect(north.z).toBeCloseTo(4.75, 9);
  });

  it("preserves aspect ratio and keeps the first clicked point fixed when calibration hits MIN_IMAGE_SIZE", () => {
    const first = { x: 10, z: 5 };
    const second = { x: 60, z: 5 };
    const calibrated = calibrateImage(wideImage, first, second, 1)!;
    expect(calibrated.depth).toBeCloseTo(0.5, 9);
    expect(calibrated.width).toBeCloseTo(5, 9);
    expect(calibrated.width / calibrated.depth).toBeCloseTo(10, 9);
    // Local relative position of `first` inside `wideImage` must map back to `first`.
    const localU = (first.x - wideImage.x) / wideImage.width;
    const localV = (first.z - wideImage.z) / wideImage.depth;
    expect(calibrated.x + localU * calibrated.width).toBeCloseTo(first.x, 9);
    expect(calibrated.z + localV * calibrated.depth).toBeCloseTo(first.z, 9);
  });

  it("leaves normal non-clamped resizes and calibrations identical", () => {
    const resized = resizeImageLocal(wideImage, "e", { x: 0, z: 0 });
    expect(resized).toEqual({ x: -25, z: 0, width: 50, depth: 5 });

    const calibrated = calibrateImage(wideImage, { x: 10, z: 5 }, { x: 60, z: 5 }, 25)!;
    expect(calibrated.width).toBeCloseTo(50, 9);
    expect(calibrated.depth).toBeCloseTo(5, 9);
    expect(calibrated.x).toBeCloseTo(5, 9);
    expect(calibrated.z).toBeCloseTo(2.5, 9);
  });
});
