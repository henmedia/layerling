import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { checkedTypefaceData } from "@/lib/customFonts";
import { textLetterSize, textLetterSizePatch } from "@/lib/nameTag";
import { loadTextFonts, registerCustomFont, resetCustomFontsForTests } from "@/lib/textFonts";
import { displayTextOf, straightTextShapes } from "@/lib/textGeometry";
import type { WorkplaneShape } from "@/types/layerling";

const ARABIC_LIG_FONT_ID = "custom:1234567890abcdef";

function arabicLigatureFont(): FontData {
  const box = (w: number, h: number) => `m 0 0 l 0 ${h} l ${w} ${h} l ${w} 0`;
  return checkedTypefaceData({
    resolution: 1000,
    boundingBox: { xMin: 0, yMin: 0, xMax: 1000, yMax: 1000 },
    underlineThickness: 50,
    glyphs: {
      H: { ha: 600, x_min: 0, x_max: 500, o: box(500, 700) },
      " ": { ha: 300, x_min: 0, x_max: 0, o: "" },
      // Plain Alef + Lam + Lam-Alef ligature (no isolated presentation forms):
      // shaping "ال" once yields "لا" (2 glyphs); shaping it a second time collapses "لا" into "ﻻ" (1 ligature glyph).
      "\u0627": { ha: 600, x_min: 0, x_max: 500, o: box(500, 700) },
      "\u0644": { ha: 600, x_min: 0, x_max: 500, o: box(500, 700) },
      "\ufefb": { ha: 700, x_min: 0, x_max: 600, o: box(600, 700) },
    },
  }, "arabic-lig");
}

function shapesAspectRatio(shapes: ReturnType<typeof straightTextShapes>) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  shapes.forEach((glyph) => {
    const sampled = glyph.extractPoints(8);
    [sampled.shape, ...sampled.holes].forEach((pts) => pts.forEach((p) => {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }));
  });
  return (maxY - minY) / (maxX - minX);
}

describe("Audit gp35-46: nameTag layoutMeasures shapes vertical RTL text only once", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  beforeEach(() => resetCustomFontsForTests());

  it("matches straightTextShapes aspect ratio for vertical Arabic text instead of double-shaping into a ligature", () => {
    registerCustomFont({ id: ARABIC_LIG_FONT_ID, name: "ArabicLig", data: arabicLigatureFont() }, true);
    const shape: WorkplaneShape = {
      id: "v-ar",
      name: "Vertical Arabic",
      kind: "text",
      color: "#333333",
      x: 0,
      z: 0,
      size: 20,
      width: 10,
      depth: 40,
      height: 3,
      rotation: 0,
      text: "ال",
      font: ARABIC_LIG_FONT_ID,
      textVertical: true,
    } as WorkplaneShape;

    // Drawn shapes (shaped once): 2 stacked glyphs -> aspect ratio > 3.
    const drawnShapes = straightTextShapes(shape, 20);
    expect(drawnShapes).toHaveLength(2);
    const drawnRatio = shapesAspectRatio(drawnShapes);
    expect(drawnRatio).toBeGreaterThan(3);

    // Proof that double-shaping would collapse it to 1 ligature glyph (aspect ratio ~1.17).
    const doubleShaped = straightTextShapes({ ...shape, text: displayTextOf(shape) }, 20);
    expect(doubleShaped).toHaveLength(1);
    expect(shapesAspectRatio(doubleShaped)).toBeLessThan(1.5);

    // Fixed nameTag layoutMeasures must match the single-pass drawn ratio.
    const sized = { ...shape, ...textLetterSizePatch(shape, 10) } as WorkplaneShape;
    expect(sized.depth / sized.width).toBeCloseTo(drawnRatio, 3);
    expect(textLetterSize(sized)).toBeCloseTo(10, 3);
  });
});
