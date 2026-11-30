import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { textDisplayGeometry } from "@/lib/textFill";
import { loadJapaneseTypeface, loadTextFonts, resetJapaneseTypefaceForTests, setJapaneseTypefaceFetcherForTests, textFont } from "@/lib/textFonts";
import { createTextGeometry, spacedFont } from "@/lib/textGeometry";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Text with a letter spacing draws from a copy of its font (#594). A copy made before the Japanese characters
 * arrived had none of them, so such a text kept its question marks; and a copy was kept for every spacing ever
 * asked for. Plain text whose letters stand apart no longer has the 2D kernel join them to find that out.
 */
const fontRoot = fileURLToPath(new URL("../../apps/web/public/fonts/japanese/", import.meta.url));
const generated = existsSync(`${fontRoot}version.txt`);
const readTypeface = async (file: string) => JSON.parse(readFileSync(`${fontRoot}${readFileSync(`${fontRoot}version.txt`, "utf8").trim()}/${file}.typeface.json`, "utf8")) as FontData;

const text = (overrides: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: "t", name: "Text", kind: "text", color: "#ff0000", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 60, depth: 12, height: 3, size: 60, text: "HELLO", font: "Sans", ...overrides,
} as WorkplaneShape);

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

describe("the font copy of a letter spacing", () => {
  it("keeps the copy last used and lets go of the ones a slider passed through", () => {
    const font = textFont("Serif");
    const first = spacedFont(font, 1);
    expect(spacedFont(font, 1)).toBe(first);
    for (let percent = 2; percent <= 10; percent += 1) spacedFont(font, percent);
    // Asked for again in between, it stays while the slider goes on.
    expect(spacedFont(font, 1)).toBe(first);
    const second = spacedFont(font, 2);
    for (let percent = 11; percent <= 60; percent += 1) {
      spacedFont(font, percent);
      spacedFont(font, 1);
    }
    expect(spacedFont(font, 1)).toBe(first);
    expect(spacedFont(font, 2)).not.toBe(second);
    // A new copy is the same font all the same.
    expect((spacedFont(font, 2).data.glyphs as Record<string, { ha: number }>).A.ha).toBe((second.data.glyphs as Record<string, { ha: number }>).A.ha);
  });

  describe.skipIf(!generated)("with the Japanese face", () => {
    afterAll(() => resetJapaneseTypefaceForTests());

    it("has the kana once the Japanese face is here, also when it was made before", async () => {
      setJapaneseTypefaceFetcherForTests(readTypeface as Parameters<typeof setJapaneseTypefaceFetcherForTests>[0]);
      const font = textFont("Sans");
      const early = spacedFont(font, 20);
      expect((early.data.glyphs as Record<string, unknown>)["あ"]).toBeUndefined();
      await loadJapaneseTypeface();
      const late = spacedFont(font, 20);
      const glyph = (late.data.glyphs as Record<string, { ha: number }>)["あ"];
      expect(glyph).toBeDefined();
      expect(glyph.ha).toBe((font.data.glyphs as Record<string, { ha: number }>)["あ"].ha + 200);
      // Drawn, it is the kana and not the question mark.
      const drawn = (words: string) => createTextGeometry(text({ text: words, textSpacing: 20 })).getAttribute("position").count;
      expect(drawn("あ")).not.toBe(drawn("?"));
    });
  });
});

describe("the display geometry of plain text", () => {
  function unionsWhile<T>(run: () => T): { result: T; unions: number } {
    const section = runtime.CrossSection as unknown as { union: (...args: unknown[]) => unknown };
    const union = section.union;
    let unions = 0;
    section.union = (...args: unknown[]) => {
      unions += 1;
      return union.apply(section, args);
    };
    try {
      return { result: run(), unions };
    } finally {
      section.union = union;
    }
  }
  const positions = (shape: WorkplaneShape) => Array.from(shape ? textDisplayGeometry(shape).getAttribute("position").array : []);

  it("is the filled letters, without a union, when the letters stand apart", () => {
    for (const shape of [text(), text({ text: "Größe 12 mm", font: "Multilanguage" }), text({ text: "Hi", textVertical: true }), text({ textSpacing: 40, textKerning: true })]) {
      const { result, unions } = unionsWhile(() => positions(shape));
      expect(unions, shape.text).toBe(0);
      expect(result).toEqual(Array.from(createTextGeometry(shape).getAttribute("position").array));
    }
  });

  it("still joins letters that overlap, and letters the 3D kernel refuses", () => {
    // Pushed into each other: one body instead of solids that overlap.
    const tight = text({ textSpacing: -50 });
    const overlapping = unionsWhile(() => positions(tight));
    expect(overlapping.unions).toBe(1);
    expect(overlapping.result).not.toEqual(Array.from(createTextGeometry(tight).getAttribute("position").array));
    // The "#" of Multilanguage is drawn by bars that cross (#916).
    const hash = text({ text: "#", font: "Multilanguage" });
    const crossing = unionsWhile(() => positions(hash));
    expect(crossing.unions).toBe(1);
    expect(crossing.result).not.toEqual(Array.from(createTextGeometry(hash).getAttribute("position").array));
  });
});
