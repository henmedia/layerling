import { describe, expect, it } from "vitest";
import { pictureFrameKnuckleOutline, pictureFramePair } from "@/lib/pictureFrame/framePair";

function minSegmentLength(points: readonly [number, number][]) {
  let min = Infinity;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    min = Math.min(min, Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return min;
}

describe("Audit gp30-03: pictureFrameKnuckleOutline avoids degenerate micro-segments near drop = 0 (#2939)", () => {
  it("avoids <1e-6 mm knuckle segments when drop falls just below 0 while keeping sound outlines bit-identical", () => {
    for (const profileHeight of [13.3497474, 13.349747468, 13.3497474683, 13.3497474683058]) {
      const hinge = pictureFramePair({ pictures: "hinge", profile: "flat", profileHeight, edgeBreak: 0 }).hinge!;
      const outline = pictureFrameKnuckleOutline(hinge);
      expect(minSegmentLength(outline.points), `h=${profileHeight}`).toBeGreaterThan(1e-3);
    }
    // Sound cases above (drop >= 0) and below (drop < -1e-6) stay untouched.
    const tallHinge = pictureFramePair({ pictures: "hinge", profile: "flat", profileHeight: 16, edgeBreak: 0 }).hinge!;
    const tallOutline = pictureFrameKnuckleOutline(tallHinge);
    expect(tallOutline.points[tallOutline.arc[1] + 1][0]).toBeCloseTo(tallHinge.reach, 9);
    expect(tallOutline.points[tallOutline.arc[1] + 1][1]).toBeGreaterThan(2);

    const lowHinge = pictureFramePair({ pictures: "hinge", profile: "flat", profileHeight: 8, edgeBreak: 0 }).hinge!;
    const lowOutline = pictureFrameKnuckleOutline(lowHinge);
    expect(lowOutline.points[lowOutline.arc[1] + 1][1]).toBe(0);
    expect(lowOutline.points[lowOutline.arc[1] + 2]).toEqual([lowHinge.reach, 0]);
  });
});
