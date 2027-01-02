import { describe, expect, it } from "vitest";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { sectionCapArea, sectionCapMesh } from "@/lib/sectionCaps";
import { sectionSketchProfile } from "@/lib/sectionSketch";
import type { SectionLoop } from "@/lib/sectionSvg";

describe("audit gp57-10: sectionCapMesh and sectionSketchProfile fast paths preserve exact results", () => {
  it("triangulates solid rims without holes and rims with holes including spikes and touching holes", () => {
    const square: SectionLoop = {
      closed: true,
      points: [{ u: 0, v: 0 }, { u: 20, v: 0 }, { u: 20, v: 20 }, { u: 0, v: 20 }],
    };
    const solidCap = sectionCapMesh([square]);
    expect(solidCap.points).toHaveLength(4);
    expect(sectionCapArea(solidCap)).toBeCloseTo(400, 6);

    const hole: SectionLoop = {
      closed: true,
      points: [{ u: 5, v: 5 }, { u: 5, v: 15 }, { u: 15, v: 15 }, { u: 15, v: 5 }],
    };
    const holeCap = sectionCapMesh([square, hole]);
    expect(sectionCapArea(holeCap)).toBeCloseTo(300, 6);

    // Loop with a zero-area spike tip: tip must be removed (6 -> 5 points) while area remains intact.
    const spiked: SectionLoop = {
      closed: true,
      points: [{ u: 0, v: 0 }, { u: 10, v: 0 }, { u: 16, v: 0 }, { u: 10, v: 0 }, { u: 10, v: 10 }, { u: 0, v: 10 }],
    };
    const spikedCap = sectionCapMesh([spiked]);
    expect(spikedCap.points).toHaveLength(5);
    expect(sectionCapArea(spikedCap)).toBeCloseTo(100, 6);

    // Hole touching outer rim at two corners triggers the drawn-in fallback path.
    const touchingHole: SectionLoop = {
      closed: true,
      points: [{ u: 0, v: 10 }, { u: 10, v: 0 }, { u: 20, v: 10 }, { u: 10, v: 20 }],
    };
    const touchingCap = sectionCapMesh([square, touchingHole]);
    expect(sectionCapArea(touchingCap)).toBeCloseTo(200, 2);
  });

  it("handles single loops, filled inlay holes, and backtrack lines in sectionSketchProfile", () => {
    const wp = horizontalPlacementWorkplane(0);
    const outer: SectionLoop = {
      closed: true,
      points: [{ u: 0, v: 0 }, { u: 20, v: 0 }, { u: 20, v: 20 }, { u: 0, v: 20 }],
    };
    const single = sectionSketchProfile([outer], "y", 5, null, wp);
    expect(single.outlines).toBe(1);
    expect(single.profile).not.toBeNull();

    // Opposite-winding identical hole + inlay cancel each other out.
    const hole: SectionLoop = {
      closed: true,
      points: [{ u: 5, v: 5 }, { u: 5, v: 15 }, { u: 15, v: 15 }, { u: 15, v: 5 }],
    };
    const inlay: SectionLoop = {
      closed: true,
      points: [{ u: 5, v: 5 }, { u: 15, v: 5 }, { u: 15, v: 15 }, { u: 5, v: 15 }],
    };
    const canceled = sectionSketchProfile([outer, hole, inlay], "y", 5, null, wp);
    expect(canceled.outlines).toBe(1);
    expect(canceled.profile).not.toBeNull();

    // Loop with an out-and-back backtrack line must have the backtrack stripped cleanly.
    const backtrack: SectionLoop = {
      closed: true,
      points: [{ u: 0, v: 0 }, { u: 10, v: 0 }, { u: 15, v: 0 }, { u: 10, v: 0 }, { u: 10, v: 10 }, { u: 0, v: 10 }],
    };
    const cleaned = sectionSketchProfile([backtrack], "y", 5, null, wp);
    expect(cleaned.outlines).toBe(1);
    expect(cleaned.profile).not.toBeNull();
  });
});
