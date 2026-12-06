import { describe, expect, it } from "vitest";
import { maxLoftWall, normalizeLoftMeasures } from "@/lib/loftGeometry";
import { regularPolygonFootprintScale } from "@/lib/regularPolygonFootprint";

// A transition with a triangle end: the wall could go up to half the box, past the triangle's inner radius, and the
// opening shrank to a pinhole (Antigravity round 20). The wall now stops 0.4 mm short of the inner radius.

/** The inner radius of the regular polygon fitted into width x depth, as the loft draws it. */
function apothem(width: number, depth: number, sides: number) {
  const fit = regularPolygonFootprintScale(width, depth, sides);
  const points = Array.from({ length: sides }, (_, index) => {
    const angle = (index / sides) * Math.PI * 2;
    return { x: fit.offsetX + Math.sin(angle) * fit.x, z: fit.offsetZ + Math.cos(angle) * fit.z };
  });
  const middle = { x: fit.offsetX, z: fit.offsetZ };
  return Math.min(...points.map((point, index) => {
    const next = points[(index + 1) % points.length];
    return Math.abs((next.x - point.x) * (middle.z - point.z) - (next.z - point.z) * (middle.x - point.x)) / Math.hypot(next.x - point.x, next.z - point.z);
  }));
}

describe("transition wall on a polygon end", () => {
  for (const sides of [3, 4, 5, 6, 8]) {
    it(`leaves an opening in a ${sides}-sided end`, () => {
      const measures = normalizeLoftMeasures({ bottomOutline: "polygon", bottomSides: sides, bottomWidth: 20, bottomDepth: 20, topOutline: "round", topWidth: 30, topDepth: 30, wall: 50 });
      const inner = apothem(20, 20, sides);
      expect(measures.wall).toBeLessThanOrEqual(inner - 0.4 + 1e-9);
      expect(measures.wall).toBeCloseTo(Math.min(10, inner) - 0.4, 6);
    });
  }

  it("a middle section that is a triangle counts too", () => {
    const measures = normalizeLoftMeasures({ bottomWidth: 30, bottomDepth: 30, topWidth: 30, topDepth: 30, wall: 50, middles: [{ at: 0.5, outline: "polygon", sides: 3, width: 20, depth: 20 }] as never });
    expect(measures.wall).toBeCloseTo(apothem(20, 20, 3) - 0.4, 6);
  });

  it("a square end keeps its wall beside a triangle at the other end (Antigravity round 20, review round 1)", () => {
    const measures = normalizeLoftMeasures({ bottomOutline: "rectangle", bottomWidth: 40, bottomDepth: 40, topOutline: "polygon", topSides: 3, topWidth: 20, topDepth: 20, wall: 8, topWall: 2 });
    expect(measures.wall).toBe(8);
    expect(measures.topWall).toBe(2);
    const thick = normalizeLoftMeasures({ bottomOutline: "rectangle", bottomWidth: 40, bottomDepth: 40, topOutline: "polygon", topSides: 3, topWidth: 20, topDepth: 20, wall: 9 });
    expect(thick.wall).toBe(9);
    expect(thick.topWall).toBeCloseTo(apothem(20, 20, 3) - 0.4, 6);
  });

  it("an end too small for a wall leaves the transition solid (review round 2)", () => {
    const measures = normalizeLoftMeasures({ bottomOutline: "rectangle", bottomWidth: 40, bottomDepth: 40, topOutline: "polygon", topSides: 3, topWidth: 1.2, topDepth: 1.2, wall: 0.2 });
    expect(measures.wall).toBe(0);
    expect(measures.topWall).toBe(0);
  });

  it("round and rectangular ends keep the limit they had", () => {
    expect(maxLoftWall({ bottomWidth: 20, bottomDepth: 30, topWidth: 40, topDepth: 40, bottomOutline: "rectangle", topOutline: "round" })).toBeCloseTo(9.6, 9);
    expect(maxLoftWall({ bottomWidth: 20, bottomDepth: 30, topWidth: 40, topDepth: 40 })).toBeCloseTo(9.6, 9);
  });
});
