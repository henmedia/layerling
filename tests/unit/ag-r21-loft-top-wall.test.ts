import { describe, expect, it } from "vitest";
import { loftWallLimits, MIN_LOFT_TOP_WALL, normalizeLoftMeasures } from "@/lib/loftGeometry";

// A top end with room for its opening but not for the thinnest top wall the slider offers (0.1 mm) got a wall of a few
// hundredths of a millimetre, under the slider's own start (Antigravity round 21). Such a top is too small for a wall
// as well: the transition stays solid, as for an end with no room for its opening at all (round 20).
describe("transition top wall under its least", () => {
  // Triangle tops from 1.2 to 2 mm across: their inner radius runs through 0.4 to 0.5 mm, the band in question.
  const sizes = Array.from({ length: 81 }, (_, index) => 1.2 + index * 0.01);
  const measure = (size: number) => normalizeLoftMeasures({ bottomOutline: "rectangle", bottomWidth: 40, bottomDepth: 40, topOutline: "polygon", topSides: 3, topWidth: size, topDepth: size, wall: 2, topWall: 2 });

  it("never builds a top wall thinner than MIN_LOFT_TOP_WALL", () => {
    let thinBand = 0;
    for (const size of sizes) {
      const measures = measure(size);
      const limits = loftWallLimits(measures);
      if (limits.top > 0) expect(limits.top).toBeGreaterThanOrEqual(MIN_LOFT_TOP_WALL - 1e-9);
      if (measures.wall > 0) expect(measures.topWall).toBeGreaterThanOrEqual(MIN_LOFT_TOP_WALL - 1e-9);
      else {
        expect(measures.topWall).toBe(0);
        if (limits.top === 0 && size > 1.3) thinBand += 1;
      }
    }
    // Some sizes do fall in the band (else the test would prove nothing).
    expect(thinBand).toBeGreaterThan(0);
  });

  it("a top with room for the least wall keeps it", () => {
    const measures = measure(2.5);
    expect(measures.wall).toBeGreaterThan(0);
    expect(measures.topWall).toBeGreaterThanOrEqual(MIN_LOFT_TOP_WALL);
  });

  it("a 1 mm square top (reach 0.5) still has its 0.1 mm wall", () => {
    const measures = normalizeLoftMeasures({ bottomWidth: 40, bottomDepth: 40, topWidth: 1, topDepth: 1, wall: 2, topWall: 2 });
    expect(measures.wall).toBeCloseTo(MIN_LOFT_TOP_WALL, 9);
    expect(measures.topWall).toBeCloseTo(MIN_LOFT_TOP_WALL, 9);
  });
});
