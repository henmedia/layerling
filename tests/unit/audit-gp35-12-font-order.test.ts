import { describe, expect, it, vi } from "vitest";
import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";

function stubJapaneseData(glyphs: Record<string, { ha: number; x_min: number; x_max: number; o: string }>): FontData {
  return {
    resolution: 1000,
    boundingBox: { xMin: 0, yMin: 0, xMax: 1000, yMax: 1000 },
    underlineThickness: 50,
    glyphs,
  } as unknown as FontData;
}

describe("Audit gp35-12: Japanese/Chinese typeface loaded before loadTextFonts", () => {
  it("lends already-loaded Japanese and level-2 glyphs to all built-in fonts and Sans fallbacks to Japanese when loadTextFonts finishes later", async () => {
    vi.resetModules();
    const mod = await import("@/lib/textFonts");
    const box = { ha: 1000, x_min: 0, x_max: 800, o: "m 0 0 l 0 800 l 800 800 l 800 0" };
    mod.setJapaneseTypefaceFetcherForTests(async (file) => {
      if (file === "base") return stubJapaneseData({ "名": box, "あ": box, A: box });
      if (file === "level2") return stubJapaneseData({ "澤": box });
      return stubJapaneseData({});
    });

    // Load Japanese base + level-2 BEFORE loadTextFonts() starts.
    expect(mod.textFontsLoaded()).toBe(false);
    await mod.loadJapaneseLevel2();
    expect(mod.japaneseTypefaceLoaded()).toBe(true);
    expect(mod.japaneseLevel2Loaded()).toBe(true);

    // Now load built-in fonts.
    await mod.loadTextFonts();

    for (const name of ["Multilanguage", "Sans", "Serif", "Script", "Monospace", "Rounded", "Stencil", mod.JAPANESE_FONT]) {
      const glyphs = mod.textFont(name).data.glyphs as Record<string, unknown>;
      expect(glyphs["名"], `${name} missing base kanji 名`).toBeDefined();
      expect(glyphs["あ"], `${name} missing base kana あ`).toBeDefined();
      expect(glyphs["澤"], `${name} missing level-2 kanji 澤`).toBeDefined();
    }
    // The Japanese face must also receive Greek/Cyrillic fallbacks from Sans.
    const jpGlyphs = mod.textFont(mod.JAPANESE_FONT).data.glyphs as Record<string, unknown>;
    expect(jpGlyphs["Я"], "Japanese font missing Cyrillic Я from Sans").toBeDefined();
    expect(jpGlyphs["Ω"], "Japanese font missing Greek Ω from Sans").toBeDefined();

    mod.resetJapaneseTypefaceForTests();
  });
});
