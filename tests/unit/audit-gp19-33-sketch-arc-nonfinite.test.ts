import { describe, expect, it } from "vitest";
import { arcThroughThreePoints, sketchProfileWithArc } from "@/lib/sketchArc";
import type { SketchProfile } from "@/types/layerling";

describe("Audit gp19-33: sketchArc rejects non-finite coordinates", () => {
  it("returns null from arcThroughThreePoints for NaN, Infinity, and overflowing coordinates", () => {
    expect(arcThroughThreePoints({ x: Number.NaN, z: 0 }, { x: 5, z: 5 }, { x: 10, z: 0 })).toBeNull();
    expect(arcThroughThreePoints({ x: 0, z: 0 }, { x: Number.POSITIVE_INFINITY, z: 5 }, { x: 10, z: 0 })).toBeNull();
    expect(arcThroughThreePoints({ x: 0, z: 0 }, { x: 5, z: 5 }, { x: 10, z: Number.NEGATIVE_INFINITY })).toBeNull();
    expect(arcThroughThreePoints({ x: 0, z: 0 }, { x: 1e200, z: 1e200 }, { x: 2e200, z: 0 })).toBeNull();
  });

  it("returns null from sketchProfileWithArc instead of a no-op profile with NaN radius", () => {
    const base: SketchProfile = {
      points: [
        { id: "p0", x: 0, z: 0, mode: "corner" },
        { id: "p1", x: 10, z: 0, mode: "corner" },
      ],
      segments: [{ id: "s0", startId: "p0", endId: "p1", kind: "line" }],
    };

    expect(sketchProfileWithArc(base, { x: Number.NaN, z: 0 }, { x: 5, z: 5 }, { x: 10, z: 0 })).toBeNull();
    expect(sketchProfileWithArc(base, { x: 0, z: 0 }, { x: Number.POSITIVE_INFINITY, z: 5 }, { x: 10, z: 0 })).toBeNull();
  });

  it("keeps valid three-point arcs unchanged", () => {
    const arc = arcThroughThreePoints({ x: 0, z: 0 }, { x: 10, z: -10 }, { x: 20, z: 0 });
    expect(arc).not.toBeNull();
    expect(arc!.center.x).toBeCloseTo(10, 9);
    expect(arc!.center.z).toBeCloseTo(0, 9);
    expect(arc!.radius).toBeCloseTo(10, 9);
  });
});
