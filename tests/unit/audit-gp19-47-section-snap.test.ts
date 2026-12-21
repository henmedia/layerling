import { describe, expect, it } from "vitest";
import { snapSectionPoint, sectionPointsAcross } from "@/lib/sectionMeasure";
import type { SectionLoop, SectionPoint } from "@/lib/sectionSvg";

function circleLoop(cx: number, cy: number, r: number, n = 48): SectionLoop {
  return {
    closed: true,
    points: Array.from({ length: n }, (_, k) => {
      const a = (k / n) * Math.PI * 2;
      return { u: cx + Math.cos(a) * r, v: cy + Math.sin(a) * r };
    }),
  };
}

describe("gp19-47 sectionMeasure AABB-pruned snapping", () => {
  it("snaps identically to corners, outlines, centers, opposite points, and perpendicular feet across many loops", () => {
    const loops: SectionLoop[] = [
      { closed: true, points: [] },
      { closed: false, points: [{ u: -100, v: -100 }] },
      {
        closed: true,
        points: [
          { u: 0, v: 0 },
          { u: 20, v: 0 },
          { u: 20, v: 10 },
          { u: 0, v: 10 },
        ],
      },
      circleLoop(60, 40, 12, 64),
      ...Array.from({ length: 120 }, (_, i) => circleLoop(200 + (i % 12) * 30, 200 + Math.floor(i / 12) * 30, 4, 32)),
    ];

    // Corner snap
    expect(snapSectionPoint({ u: 0.2, v: 0.1 }, loops, 2)).toEqual({ point: { u: 0, v: 0 }, kind: "corner" });
    // Single-point loop snap
    expect(snapSectionPoint({ u: -100.3, v: -100.2 }, loops, 2)).toEqual({ point: { u: -100, v: -100 }, kind: "corner" });
    // Perpendicular snap across rectangle walls
    const fromBottom: SectionPoint = { u: 10, v: 0 };
    const perp = snapSectionPoint({ u: 11, v: 10.2 }, loops, 2, fromBottom);
    expect(perp.kind).toBe("perpendicular");
    expect(perp.point.u).toBeCloseTo(10, 6);
    expect(perp.point.v).toBeCloseTo(10, 6);
    // Circle center snap
    const center = snapSectionPoint({ u: 60.2, v: 40.1 }, loops, 2);
    expect(center.kind).toBe("center");
    expect(center.point.u).toBeCloseTo(60, 4);
    expect(center.point.v).toBeCloseTo(40, 4);
    // Opposite point across circle
    const onCircle: SectionPoint = { u: 72, v: 40 };
    expect(sectionPointsAcross(onCircle, loops).length).toBe(1);
    const opposite = snapSectionPoint({ u: 48.5, v: 40.3 }, loops, 2, onCircle);
    expect(opposite.kind).toBe("opposite");
    expect(opposite.point.u).toBeCloseTo(48, 4);
    expect(opposite.point.v).toBeCloseTo(40, 4);
    // Free point far from all loops
    expect(snapSectionPoint({ u: 999, v: 999 }, loops, 2)).toEqual({ point: { u: 999, v: 999 }, kind: "free" });
  });
});
