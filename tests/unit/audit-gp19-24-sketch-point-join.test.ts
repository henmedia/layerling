import { describe, expect, it } from "vitest";
import { joinOpenEnds } from "@/lib/sketchPointJoin";
import type { SketchProfile } from "@/types/layerling";

describe("Audit gp19-24: joinOpenEnds drops collapsed construction segments", () => {
  it("removes a construction line that spanned the two merged open ends instead of leaving a self-loop", () => {
    const profile: SketchProfile = {
      points: [
        { id: "p0", x: 0, z: 0 },
        { id: "p1", x: 20, z: 0 },
        { id: "p2", x: 20, z: 20 },
        { id: "p3", x: 0, z: 0 },
      ],
      segments: [
        { id: "s0", startId: "p0", endId: "p1", kind: "line" },
        { id: "s1", startId: "p1", endId: "p2", kind: "line" },
        { id: "s2", startId: "p2", endId: "p3", kind: "line" },
        { id: "c0", startId: "p3", endId: "p0", kind: "line", construction: true },
      ],
    };

    const joined = joinOpenEnds(profile, "p3");
    expect(joined).not.toBeNull();
    expect(joined!.points.map((p) => p.id)).toEqual(["p0", "p1", "p2"]);
    expect(joined!.segments.some((s) => s.startId === s.endId)).toBe(false);
    expect(joined!.segments.map((s) => s.id)).toEqual(["s0", "s1", "s2"]);
  });

  it("keeps unrelated construction lines attached to the dragged end", () => {
    const profile: SketchProfile = {
      points: [
        { id: "p0", x: 0, z: 0 },
        { id: "p1", x: 20, z: 0 },
        { id: "p2", x: 20, z: 20 },
        { id: "p3", x: 0, z: 0 },
        { id: "c_far", x: -10, z: -10 },
      ],
      segments: [
        { id: "s0", startId: "p0", endId: "p1", kind: "line" },
        { id: "s1", startId: "p1", endId: "p2", kind: "line" },
        { id: "s2", startId: "p2", endId: "p3", kind: "line" },
        { id: "c0", startId: "p3", endId: "c_far", kind: "line", construction: true },
      ],
    };

    const joined = joinOpenEnds(profile, "p3");
    expect(joined).not.toBeNull();
    const kept = joined!.segments.find((s) => s.id === "c0");
    expect(kept).toEqual({ id: "c0", startId: "p0", endId: "c_far", kind: "line", construction: true });
  });
});
