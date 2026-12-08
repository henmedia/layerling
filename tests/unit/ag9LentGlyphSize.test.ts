import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadJapaneseTypeface, loadTextFonts, registerCustomFont, resetCustomFontsForTests, resetJapaneseTypefaceForTests, setJapaneseTypefaceFetcherForTests, textFont } from "@/lib/textFonts";

/*
 * The Japanese characters are lent to every font the editor has when their file arrives. A font of one's own that was
 * drawn before that keeps its own units (2,048 to the em for most TrueType fonts), and the characters, drawn on 1,000,
 * came out at less than half their size in it.
 */
type Glyph = { ha: number; x_min?: number; x_max?: number; o?: string };

const kana: FontData = {
  resolution: 1000,
  boundingBox: { yMin: -200, yMax: 900 },
  underlineThickness: 50,
  glyphs: { "あ": { ha: 1000, x_min: 50, x_max: 950, o: "m 50 0 l 950 0 l 950 800 q 500 900 50 800 z" } },
} as unknown as FontData;

const ownFont = (resolution: number): FontData => ({
  resolution,
  boundingBox: { yMin: -400, yMax: 1900 },
  underlineThickness: 100,
  familyName: "Own",
  glyphs: { A: { ha: resolution * 0.6, x_min: 0, x_max: resolution * 0.6, o: `m 0 0 l ${resolution * 0.6} 0 l 0 ${resolution * 0.7} z` } },
} as unknown as FontData);

describe("characters lent to a font of one's own that was drawn before they arrived", () => {
  beforeAll(async () => {
    await loadTextFonts();
    resetJapaneseTypefaceForTests();
    resetCustomFontsForTests();
  });
  afterAll(() => {
    resetJapaneseTypefaceForTests();
    resetCustomFontsForTests();
  });

  it("come in the font's own units, and unchanged where the units are the same", async () => {
    registerCustomFont({ id: "custom:00000000000000a1", name: "Own 2048", data: ownFont(2048) }, true);
    registerCustomFont({ id: "custom:00000000000000a2", name: "Own 1000", data: ownFont(1000) }, true);
    // Parsed now, before the characters are here.
    const wide = textFont("custom:00000000000000a1");
    const same = textFont("custom:00000000000000a2");
    expect((wide.data.glyphs as Record<string, Glyph>)["あ"]).toBeUndefined();
    setJapaneseTypefaceFetcherForTests(async () => kana);
    await loadJapaneseTypeface();
    const lentWide = (wide.data.glyphs as Record<string, Glyph>)["あ"];
    expect(lentWide.ha).toBeCloseTo(2048, 9);
    expect(lentWide.x_max).toBeCloseTo(950 * 2.048, 9);
    expect(lentWide.o).toBe(["m", 50 * 2.048, 0, "l", 950 * 2.048, 0, "l", 950 * 2.048, 800 * 2.048, "q", 500 * 2.048, 900 * 2.048, 50 * 2.048, 800 * 2.048, "z"].join(" "));
    // Same units: the glyph itself, nothing copied.
    expect((same.data.glyphs as Record<string, Glyph>)["あ"]).toBe((kana.glyphs as unknown as Record<string, Glyph>)["あ"]);
    // The font's own letters are not touched.
    expect((wide.data.glyphs as Record<string, Glyph>).A.ha).toBeCloseTo(2048 * 0.6, 9);
  });
});
