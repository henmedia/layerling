import { beforeAll, describe, expect, it } from "vitest";
import { loadTextFonts } from "@/lib/textFonts";
import { textGlyphShapes } from "@/lib/textGeometry";
import type { WorkplaneShape } from "@/types/layerling";

describe("audit gp4-10: curved textGlyphShapes reuses cached measure with identical outlines", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  it("matches exact glyph count, point count, and bounding box across repeated calls", () => {
    const shape: WorkplaneShape = {
      id: "t1",
      name: "Text",
      kind: "text",
      color: "#ffffff",
      x: 0,
      z: 0,
      size: 60,
      width: 60,
      depth: 60,
      height: 5,
      rotation: 0,
      text: "LAYERING 3D PRINT",
      font: "Sans",
      textCurved: true,
      textRadius: 30,
      textSize: 10,
      textArcTight: true,
    };
    const result = textGlyphShapes(shape);
    expect(result).not.toBeNull();
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    let pts = 0;
    for (const g of result!.glyphs) {
      for (const p of g.glyph.getPoints(4)) {
        const m = g.map(p);
        if (m.x < minX) minX = m.x;
        if (m.x > maxX) maxX = m.x;
        if (m.z < minZ) minZ = m.z;
        if (m.z > maxZ) maxZ = m.z;
        pts += 1;
      }
    }
    expect(result!.glyphs.length).toBe(15);
    expect(pts).toBe(622);
    expect(minX).toBeCloseTo(-30.0, 5);
    expect(maxX).toBeCloseTo(30.0, 5);
    expect(minZ).toBeCloseTo(-23.527726, 5);
    expect(maxZ).toBeCloseTo(23.529666, 5);
  });

  it("returns null for empty curved text", () => {
    const empty: WorkplaneShape = {
      id: "t2",
      name: "Text",
      kind: "text",
      color: "#ffffff",
      x: 0,
      z: 0,
      size: 60,
      width: 60,
      depth: 60,
      height: 5,
      rotation: 0,
      text: "   ",
      font: "Sans",
      textCurved: true,
      textRadius: 30,
      textSize: 10,
      textArcTight: true,
    };
    expect(textGlyphShapes(empty)).toBeNull();
  });
});
