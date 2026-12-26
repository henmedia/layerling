import { describe, expect, it } from "vitest";
import { outlineFromLoops } from "@/lib/cookieCutter";

describe("Audit gp35-25: cookieCutter outlineFromLoops keeps dense loops", () => {
  it("keeps a finely tessellated circle whose raw edges are shorter than MIN_POINT_GAP", () => {
    // 5 mm radius circle with 700 vertices -> ~0.0449 mm raw spacing (< 0.05 mm MIN_POINT_GAP).
    const points = Array.from({ length: 700 }, (_, i) => {
      const a = (i / 700) * Math.PI * 2;
      return { u: Math.cos(a) * 5, v: Math.sin(a) * 5 };
    });
    const outline = outlineFromLoops([{ closed: true, points }]);
    expect(outline).not.toBeNull();
    expect(outline!.profile.points.length).toBeGreaterThan(200);
    expect(outline!.profile.segments.length).toBe(outline!.profile.points.length);
    // Radius preserved round the circle
    for (const pt of outline!.profile.points) {
      expect(Math.hypot(pt.x, pt.z)).toBeCloseTo(5, 1);
    }
  });

  it("preserves a finely sampled rounded corner instead of collapsing it to a straight chord", () => {
    const arc = Array.from({ length: 100 }, (_, i) => {
      const a = -Math.PI / 2 + (i / 100) * (Math.PI / 2);
      return { u: 20 + Math.cos(a) * 2, v: 2 + Math.sin(a) * 2 };
    });
    const loop = [{ u: 0, v: 0 }, { u: 20, v: 0 }, ...arc, { u: 22, v: 20 }, { u: 0, v: 20 }];
    const outline = outlineFromLoops([{ closed: true, points: loop }]);
    expect(outline).not.toBeNull();
    expect(outline!.profile.points.length).toBeGreaterThan(30);
  });

  it("stays identical on loops whose consecutive points are already >= 0.05 mm apart", () => {
    const square = [
      { u: 0, v: 0 },
      { u: 10, v: 0 },
      { u: 10, v: 10 },
      { u: 0, v: 10 },
    ];
    const outline = outlineFromLoops([{ closed: true, points: square }]);
    expect(outline?.x).toBe(5);
    expect(outline?.z).toBe(5);
    expect(outline?.profile.points.map((p) => [p.x, p.z])).toEqual([
      [-5, -5],
      [5, -5],
      [5, 5],
      [-5, 5],
    ]);
  });
});
