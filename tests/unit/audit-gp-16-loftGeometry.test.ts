import { describe, expect, it } from "vitest";
import { createLoftGeometry, loftProfileLoops, loftTiltLimit, type LoftShapeFields } from "@/lib/loftGeometry";

function shape(extra: Partial<LoftShapeFields> = {}): LoftShapeFields {
  return {
    width: 40,
    depth: 40,
    size: 40,
    height: 30,
    loftBottomOutline: "rectangle",
    loftTopOutline: "round",
    loftBottomWidth: 40,
    loftBottomDepth: 40,
    loftTopWidth: 30,
    loftTopDepth: 30,
    loftBottomCorner: 3,
    loftTopCorner: 3,
    loftBottomSides: 6,
    loftTopSides: 6,
    loftOffsetX: 0,
    loftOffsetZ: 0,
    loftWall: 0,
    loftTopWall: 0,
    loftBottomLip: 0,
    loftTopLip: 0,
    loftTwist: 0,
    loftTiltX: 0,
    loftTiltZ: 0,
    loftSmooth: 0,
    loftSegments: 96,
    ...extra,
  };
}

describe("loftGeometry deduplicated pipeline parity", () => {
  const cases: Array<{ name: string; s: LoftShapeFields }> = [
    { name: "twisted + tilted solid", s: shape({ loftTwist: 60, loftTiltX: 20, loftTiltZ: -15 }) },
    { name: "twisted + tilted + smooth + hollow + lips", s: shape({ loftTwist: 90, loftTiltX: 18, loftTiltZ: 10, loftSmooth: 0.6, loftWall: 2, loftTopWall: 1.5, loftBottomLip: 3, loftTopLip: 3 }) },
    { name: "stretched turned loft", s: shape({ width: 55, depth: 48, loftTwist: 45, loftTiltX: 25, loftBottomOutline: "polygon", loftBottomSides: 5, loftWall: 2 }) },
    { name: "low frame tilt clamp", s: shape({ height: 10, loftTwist: 30, loftTiltX: 40, loftTiltZ: 30 }) },
  ];

  it("produces valid finite geometry, matching profile loops, and valid tilt limits", () => {
    for (const c of cases) {
      const geo = createLoftGeometry(c.s);
      try {
        const pos = geo.getAttribute("position");
        expect(pos.count, c.name).toBeGreaterThan(0);
        geo.computeBoundingBox();
        expect(geo.boundingBox!.min.y, c.name).toBeGreaterThanOrEqual(-1e-4);
        expect(geo.boundingBox!.max.y, c.name).toBeLessThanOrEqual(c.s.height + 1e-3);
        const loops = loftProfileLoops(c.s);
        expect(loops.loops.length, c.name).toBeGreaterThan(0);
        expect(loops.topLoops.length, c.name).toBe(loops.loops.length);
        const lx = loftTiltLimit(c.s, "x");
        const lz = loftTiltLimit(c.s, "z");
        expect(lx, c.name).toBeGreaterThanOrEqual(0);
        expect(lz, c.name).toBeGreaterThanOrEqual(0);
      } finally {
        geo.dispose();
      }
    }
  });
});
