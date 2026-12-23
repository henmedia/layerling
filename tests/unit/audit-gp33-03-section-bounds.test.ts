import { describe, expect, it } from "vitest";
import { sectionBoundsFor, sectionFrameFromView, sectionViewBounds } from "@/lib/sectionView";
import type { WorkplaneShape } from "@/types/layerling";

const BOX = {
  id: "b1",
  name: "Box",
  kind: "box",
  x: 0,
  z: 0,
  elevation: 0,
  width: 200,
  height: 100,
  depth: 200,
  rotation: 0,
  color: "#f00",
} as WorkplaneShape;

describe("Audit gp33-03: sectionBoundsFor with moveWithCamera", () => {
  it("keeps center within [min, max] when camera is past design middle while part of design stays ahead", () => {
    // Box spans z in [-100, 100], middle at (0, 50, 0). Camera at z = -30 looking along -z:
    // design middle is 30 mm behind the camera, while the front half reaches 70 mm ahead.
    const frame = sectionFrameFromView(
      { x: 0, y: 50, z: -30 },
      { x: 0, y: 0, z: -1 },
      { x: 1, y: 0, z: 0 },
    )!;
    const raw = sectionViewBounds([BOX], "y", frame);
    expect(raw.min).toBeLessThan(0);
    expect(raw.center).toBeLessThan(0);
    expect(raw.max).toBeGreaterThan(0);

    const bounds = sectionBoundsFor([BOX], { orientation: "view", axis: "y", frame, moveWithCamera: true });
    expect(bounds.min).toBe(0);
    expect(bounds.center).toBeGreaterThanOrEqual(bounds.min);
    expect(bounds.center).toBeLessThanOrEqual(bounds.max);
    // Midpoint of visible range [0, max] puts the cut inside the visible portion ahead of the camera.
    expect(bounds.center).toBeCloseTo(Math.round((bounds.max / 2) * 10) / 10, 6);
  });

  it("keeps existing center unchanged when design middle is in front of the camera", () => {
    const frame = sectionFrameFromView(
      { x: 0, y: 50, z: 30 },
      { x: 0, y: 0, z: -1 },
      { x: 1, y: 0, z: 0 },
    )!;
    const raw = sectionViewBounds([BOX], "y", frame);
    expect(raw.min).toBeLessThan(0);
    expect(raw.center).toBeGreaterThan(0);

    const bounds = sectionBoundsFor([BOX], { orientation: "view", axis: "y", frame, moveWithCamera: true });
    expect(bounds.min).toBe(0);
    expect(bounds.center).toBe(raw.center);
    expect(bounds.max).toBe(raw.max);
  });

  it("keeps existing bounds identical when camera is completely outside the design", () => {
    const frame = sectionFrameFromView(
      { x: 0, y: 50, z: 300 },
      { x: 0, y: 0, z: -1 },
      { x: 1, y: 0, z: 0 },
    )!;
    const raw = sectionViewBounds([BOX], "y", frame);
    const bounds = sectionBoundsFor([BOX], { orientation: "view", axis: "y", frame, moveWithCamera: true });
    expect(bounds).toEqual(raw);
  });
});
