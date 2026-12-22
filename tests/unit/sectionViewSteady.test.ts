import { describe, expect, it } from "vitest";
import {
  computeSectionPlaneVector,
  sectionBoundsFor,
  sectionDesignMiddle,
  sectionFrameFromView,
  sectionOffsetInFrame,
  sectionOffsetStepped,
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

  // Moving with the camera (Adrian, 2026-12-22): Blender's way, the cut keeps its distance in front of the camera.
  it("moving with the camera, keeps the cut's distance in front of it, so zooming in cuts deeper", () => {
    const camera = { x: 0, y: 40, z: 200 };
    const frame = viewFrame(camera, 0);
    const settings: SectionPlaneSettings = { enabled: true, axis: "y", offset: 150, flipped: false, showPlane: true, orientation: "view", frame, moveWithCamera: true };
    // The plane lies 150 mm ahead of the camera: at z = 50 looking along -z.
    const plane = (s: SectionPlaneSettings) => computeSectionPlaneVector(s);
    const before = plane(settings);
    expect(-before.constant / before.normal.z).toBeCloseTo(50, 6);
    // Zoomed 30 mm closer: the same offset, the cut 30 mm deeper into the design.
    const closer = { ...settings, frame: viewFrame({ x: 0, y: 40, z: 170 }, 0) };
    const after = plane(closer);
    expect(-after.constant / after.normal.z).toBeCloseTo(20, 6);
    // The range starts at the camera, never behind it.
    expect(sectionBoundsFor(SHAPES, settings).min).toBeGreaterThanOrEqual(0);
  });

  it("switching to the camera keeps the cut where it is", () => {
    const middle = sectionDesignMiddle(SHAPES)!;
    const inDesign = viewFrame(middle, 0.4, 0.2);
    const atCamera = viewFrame({ x: middle.x + 80, y: middle.y + 50, z: middle.z + 160 }, 0.4, 0.2);
    const held: SectionPlaneSettings = { enabled: true, axis: "y", offset: 7, flipped: false, showPlane: true, orientation: "view", frame: inDesign };
    const moved: SectionPlaneSettings = { ...held, moveWithCamera: true, frame: atCamera, offset: sectionOffsetInFrame("y", 7, inDesign, atCamera) };
    const a = computeSectionPlaneVector(held);
    const b = computeSectionPlaneVector(moved);
    expect(b.normal).toEqual(a.normal);
    expect(b.constant).toBeCloseTo(a.constant, 6);
  });

  // [ and ], Alt and the wheel: a step deeper cuts more of the design away, whichever side is kept.
  it("steps the cut deeper or back, flipped or not", () => {
    const point: [number, number, number] = [0, 40, 52];
    const frame = viewFrame({ x: 0, y: 40, z: 200 }, 0);
    for (const flipped of [false, true]) {
      const settings: SectionPlaneSettings = { enabled: true, axis: "y", offset: 148.5, flipped, showPlane: true, orientation: "view", frame };
      const keptCount = (s: SectionPlaneSettings) => {
        const { normal, constant } = computeSectionPlaneVector(s);
        // How many of a row of points along the view survive.
        let kept = 0;
        for (let z = -100; z <= 200; z += 1) if (normal.x * point[0] + normal.y * point[1] + normal.z * z + constant >= 0) kept += 1;
        return kept;
      };
      const start = keptCount(settings);
      expect(keptCount({ ...settings, offset: sectionOffsetStepped(settings, 1, 10) })).toBeLessThan(start);
      expect(keptCount({ ...settings, offset: sectionOffsetStepped(settings, -1, 10) })).toBeGreaterThan(start);
    }
    expect(sectionOffsetStepped({ offset: 2, flipped: false }, 1)).toBe(3);
    expect(sectionOffsetStepped({ offset: 2, flipped: true }, 1)).toBe(1);
    expect(sectionOffsetStepped({ offset: 0.5, flipped: false }, -1, 0.5)).toBe(0);
  });
});
