import { describe, expect, it } from "vitest";
import {
  computeSectionPlaneVector,
  sectionBoundsFor,
  sectionDesignMiddle,
  sectionFrameFromView,
  sectionOffsetInFrame,
  sectionViewBounds,
  getSectionBounds,
  type SectionPlaneSettings,
} from "@/lib/sectionView";
import type { WorkplaneShape } from "@/types/layerling";

// A cut facing the screen (the section view's View) stays put while the view is orbited (Adrian, 2026-12-22): it
// turns about the middle of the design, not the point the view turns about, and the slider's range does not change
// with the direction, so neither the position nor the knob moves.

const BOX = { id: "b", name: "Box", kind: "box", x: 40, z: -20, elevation: 0, width: 60, height: 30, depth: 20, rotation: 0, color: "#f00" } as WorkplaneShape;
const POST = { id: "p", name: "Post", kind: "box", x: -30, z: 10, elevation: 0, width: 10, height: 80, depth: 10, rotation: 0, color: "#0f0" } as WorkplaneShape;
const SHAPES = [BOX, POST];

/** The view looking along `angle` round the vertical axis, tipped down by `tilt`, from wherever `origin` says. */
function viewFrame(origin: { x: number; y: number; z: number }, angle: number, tilt = 0) {
  const forward = { x: Math.sin(angle) * Math.cos(tilt), y: -Math.sin(tilt), z: -Math.cos(angle) * Math.cos(tilt) };
  const right = { x: Math.cos(angle), y: 0, z: Math.sin(angle) };
  return sectionFrameFromView(origin, forward, right)!;
}

/** Where the plane crosses the line from the design's middle along its normal: its distance from the middle. */
function distanceFromMiddle(settings: SectionPlaneSettings) {
  const middle = sectionDesignMiddle(SHAPES)!;
  const { normal, constant } = computeSectionPlaneVector(settings);
  return normal.x * middle.x + normal.y * middle.y + normal.z * middle.z + constant;
}

describe("the section view facing the screen", () => {
  it("finds the middle of the shown design", () => {
    const middle = sectionDesignMiddle(SHAPES)!;
    expect(middle.x).toBeCloseTo((-35 + 70) / 2, 6);
    expect(middle.y).toBeCloseTo(40, 6);
    expect(middle.z).toBeCloseTo((-30 + 15) / 2, 6);
    expect(sectionDesignMiddle([{ ...BOX, hidden: true }])).toBeNull();
  });

  it("gives the slider the same range whichever way the view looks", () => {
    const middle = sectionDesignMiddle(SHAPES)!;
    const first = sectionViewBounds(SHAPES, "y", viewFrame(middle, 0));
    for (const [angle, tilt] of [[0.7, 0.2], [2.1, 0.9], [-1.4, 1.3], [3, -0.4]]) {
      expect(sectionViewBounds(SHAPES, "y", viewFrame(middle, angle, tilt))).toEqual(first);
    }
    // The range holds the whole design along that direction.
    const along = getSectionBounds(SHAPES, "y", 200, 200, viewFrame(middle, 0.7, 0.2));
    expect(first.min).toBeLessThanOrEqual(along.min);
    expect(first.max).toBeGreaterThanOrEqual(along.max);
  });

  it("keeps the position and the cut's place in the design through an orbit, after zooming to a far point", () => {
    const middle = sectionDesignMiddle(SHAPES)!;
    let frame = viewFrame(middle, 0, 0.3);
    let settings: SectionPlaneSettings = { enabled: true, axis: "y", offset: 12, flipped: false, showPlane: true, orientation: "view", frame };
    const start = distanceFromMiddle(settings);
    const bounds = sectionBoundsFor(SHAPES, settings);
    // Orbit in small steps, as the camera reports each frame: the frame keeps its origin in the middle of the design.
    for (let step = 1; step <= 240; step += 1) {
      const next = viewFrame(sectionDesignMiddle(SHAPES)!, step * 0.03, 0.3 + Math.sin(step / 20) * 0.8);
      settings = { ...settings, offset: sectionOffsetInFrame("y", settings.offset, frame, next), frame: next };
      frame = next;
      expect(settings.offset).toBeCloseTo(12, 9);
      expect(distanceFromMiddle(settings)).toBeCloseTo(start, 6);
      expect(sectionBoundsFor(SHAPES, settings)).toEqual(bounds);
    }
  });

  it("leaves the design's own axes and the workplane with the shapes' reach along the axis", () => {
    const settings = { axis: "x" as const, frame: null, orientation: "world" as const };
    expect(sectionBoundsFor(SHAPES, settings, 200, 200)).toEqual(getSectionBounds(SHAPES, "x", 200, 200, null));
  });
});
