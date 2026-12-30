import { afterEach, beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { loadTextFonts, registerCustomFont, resetCustomFontsForTests, textFont } from "@/lib/textFonts";
import {
  curvedTextLayout,
  spacedFont,
  straightTextShapes,
  textGlyphCharacters,
  textGlyphShapes,
} from "@/lib/textGeometry";
import type { WorkplaneShape } from "@/types/layerling";

const CUSTOM_ID = "custom:0123456789abcdef";

/** Minimal synthetic typeface with base letters and a zero-advance Thai combining mark (U+0E34 ิ). */
function syntheticCombiningTypeface(): FontData {
  const rect = (x0: number, y0: number, x1: number, y1: number) =>
    `m ${x0} ${y0} l ${x1} ${y0} l ${x1} ${y1} l ${x0} ${y1} l ${x0} ${y0}`;
  return {
    familyName: "SyntheticThai",
    resolution: 1000,
    ascender: 900,
    descender: -200,
    underlinePosition: -100,
    underlineThickness: 50,
    boundingBox: { xMin: -600, yMin: -200, xMax: 1000, yMax: 1000 },
    glyphs: {
      " ": { ha: 300, x_min: 0, x_max: 0, o: "" },
      "?": { ha: 500, x_min: 50, x_max: 450, o: rect(50, 0, 450, 700) },
      H: { ha: 700, x_min: 50, x_max: 650, o: rect(50, 0, 650, 700) },
      A: { ha: 700, x_min: 50, x_max: 650, o: rect(50, 0, 650, 850) },
      V: { ha: 700, x_min: 50, x_max: 650, o: rect(50, 0, 650, 700) },
      // Base consonants
      "ก": { ha: 600, x_min: 50, x_max: 550, o: rect(50, 0, 550, 600) },
      "น": { ha: 600, x_min: 50, x_max: 550, o: rect(50, 0, 550, 600) },
      // Zero-advance combining mark sitting above the preceding glyph (negative X, high Y)
      "ิ": { ha: 0, x_min: -500, x_max: -250, o: rect(-500, 680, -250, 820) },
      // Second combining mark sitting even higher
      "้": { ha: 0, x_min: -450, x_max: -150, o: rect(-450, 850, -150, 960) },
    },
  } as unknown as FontData;
}

function makeShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "t1",
    kind: "text",
    name: "Text",
    color: "#ffffff",
    hole: false,
    x: 0,
    z: 0,
    elevation: 0,
    width: 40,
    depth: 12,
    height: 4,
    size: 40,
    rotation: 0,
    text: "กิน",
    font: CUSTOM_ID,
    ...overrides,
  };
}

function boundsOf(shapes: THREE.Shape[]) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const s of shapes) {
    for (const p of s.getPoints()) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
  }
  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
}

describe("audit gp46-05: combining marks stay attached in spaced, kerned, curved, and vertical text", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  afterEach(() => {
    resetCustomFontsForTests();
  });

  it("keeps zero-advance combining marks at ha=0 in spacedFont instead of adding letter spacing after each mark", () => {
    registerCustomFont({ id: CUSTOM_ID, name: "SyntheticThai", data: syntheticCombiningTypeface() }, true);
    const base = textFont(CUSTOM_ID);
    const spaced = spacedFont(base, 20);
    const glyphs = (spaced.data as { glyphs: Record<string, { ha: number }> }).glyphs;
    expect(glyphs["ก"].ha).toBe(800);
    expect(glyphs["ิ"].ha).toBe(0);
    expect(glyphs["้"].ha).toBe(0);

    // Negative spacing also keeps zero-advance combining marks at 0 rather than 1.
    const tight = spacedFont(base, -20);
    const tightGlyphs = (tight.data as { glyphs: Record<string, { ha: number }> }).glyphs;
    expect(tightGlyphs["ิ"].ha).toBe(0);

    // Adding spacing to "กิ้น" (2 bases + 2 marks) grows width by the exact same amount as "กน" (2 bases).
    const plainMarked = boundsOf(straightTextShapes({ text: "กิ้น", font: CUSTOM_ID, textSpacing: 0 }, 20));
    const spacedMarked = boundsOf(straightTextShapes({ text: "กิ้น", font: CUSTOM_ID, textSpacing: 20 }, 20));
    const plainBare = boundsOf(straightTextShapes({ text: "กน", font: CUSTOM_ID, textSpacing: 0 }, 20));
    const spacedBare = boundsOf(straightTextShapes({ text: "กน", font: CUSTOM_ID, textSpacing: 20 }, 20));
    expect(spacedMarked.width - plainMarked.width).toBeCloseTo(spacedBare.width - plainBare.width, 4);
  });

  it("does not kern against a zero-advance combining mark (which sits at negative X over the base letter)", () => {
    registerCustomFont({ id: CUSTOM_ID, name: "SyntheticThai", data: syntheticCombiningTypeface() }, true);
    // "กิA" with kerning must have the exact same width as "กA" with kerning (not pulled left over ก).
    const bare = boundsOf(straightTextShapes({ text: "กA", font: CUSTOM_ID, textKerning: true }, 20));
    const marked = boundsOf(straightTextShapes({ text: "กิA", font: CUSTOM_ID, textKerning: true }, 20));
    expect(marked.width).toBeCloseTo(bare.width, 4);
  });

  it("keeps combining marks attached to their base character in curved, full-circle, and flipped text", () => {
    registerCustomFont({ id: CUSTOM_ID, name: "SyntheticThai", data: syntheticCombiningTypeface() }, true);
    // Full-circle curved text must cluster "กิ" as one unit so spread does not separate the mark from ก.
    const full = curvedTextLayout(makeShape({ text: "กิน กน", textCurved: true, textFullCircle: true, textRadius: 30, textSize: 10 }));
    expect(full.glyphs.map((g) => g.char)).toEqual(["กิ", "น", "ก", "น"]);

    // Flipped curved text must reverse clusters, keeping "ิ" on "ก" instead of moving it onto "น".
    const flipped = curvedTextLayout(makeShape({ text: "กิน", textCurved: true, textFlipped: true, textRadius: 30, textSize: 10 }));
    expect(flipped.glyphs.map((g) => g.char)).toEqual(["น", "กิ"]);
  });

  it("stacks base + combining mark as one row in vertical text and keeps textGlyphCharacters aligned", () => {
    registerCustomFont({ id: CUSTOM_ID, name: "SyntheticThai", data: syntheticCombiningTypeface() }, true);
    const bare = boundsOf(straightTextShapes({ text: "กน", font: CUSTOM_ID, textVertical: true }, 20));
    const marked = boundsOf(straightTextShapes({ text: "กิ้น", font: CUSTOM_ID, textVertical: true }, 20));
    // Bare "กน" is 2 rows; "กิ้น" adds only the mark height above ก (~7.2 units), NOT 2 extra rows + gaps.
    expect(marked.height - bare.height).toBeLessThan(10);

    // Curved column also clusters "กิ" as one entry.
    const col = curvedTextLayout(makeShape({ text: "กิน", textCurved: true, textVertical: true, textRadius: 30, textSize: 10 }));
    expect(col.glyphs.map((g) => g.char)).toEqual(["กิ", "น"]);

    // textGlyphCharacters length matches textGlyphShapes length for vertical and curved text with combining marks.
    const vertShape = makeShape({ text: "กิน", textVertical: true });
    expect(textGlyphCharacters(vertShape)?.length).toBe(textGlyphShapes(vertShape)?.glyphs.length);
    const curvedShape = makeShape({ text: "กิน", textCurved: true, textRadius: 30, textSize: 10 });
    expect(textGlyphCharacters(curvedShape)?.length).toBe(textGlyphShapes(curvedShape)?.glyphs.length);
  });
});
