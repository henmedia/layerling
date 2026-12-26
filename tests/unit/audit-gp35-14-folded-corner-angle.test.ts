import { describe, expect, it } from "vitest";
import { applyCornerAngle, sketchCornerAt } from "@/lib/sketchAngles";
import type { SketchProfile } from "@/types/layerling";

describe("Audit gp35-14: applyCornerAngle on 0-degree folded corners", () => {
  it("opens a 0-degree folded open corner to the requested angle", () => {
    const open: SketchProfile = {
      points: [
        { id: "a", x: 10, z: 0 },
        { id: "b", x: 0, z: 0 },
        { id: "c", x: 8, z: 0 },
      ],
      segments: [
        { id: "ab", kind: "line", startId: "a", endId: "b" },
        { id: "bc", kind: "line", startId: "b", endId: "c" },
      ],
    };
    const corner = sketchCornerAt(open, "b")!;
    expect(corner.degrees).toBeCloseTo(0, 6);
    const turnedAfter = { ...open, points: applyCornerAngle(open.points, corner, 90, "after") };
    expect(sketchCornerAt(turnedAfter, "b")!.degrees).toBeCloseTo(90, 6);
    const turnedBefore = { ...open, points: applyCornerAngle(open.points, corner, 60, "before") };
    expect(sketchCornerAt(turnedBefore, "b")!.degrees).toBeCloseTo(60, 6);
  });

  it("opens a 0-degree pinched closed corner to the requested angle in both windings", () => {
    for (const coords of [
      [[0, 0], [40, 0], [40, 20], [15, 0]] as Array<[number, number]>,
      [[0, 0], [15, 0], [40, 20], [40, 0]] as Array<[number, number]>,
    ]) {
      const points = coords.map(([x, z], i) => ({ id: `p${i}`, x, z }));
      const profile: SketchProfile = {
        points,
        segments: points.map((p, i) => ({ id: `s${i}`, kind: "line" as const, startId: p.id, endId: points[(i + 1) % points.length].id })),
      };
      const corner = sketchCornerAt(profile, "p0")!;
      expect(corner.degrees).toBeCloseTo(0, 6);
      const next = { ...profile, points: applyCornerAngle(profile.points, corner, 45, "after") };
      expect(sketchCornerAt(next, "p0")!.degrees).toBeCloseTo(45, 6);
    }
  });
});
