// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/manifoldHandle", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/manifoldHandle")>()),
  manifoldLoaderKnown: () => false,
}));

import { setLanguage, t } from "@/lib/i18n";
import { importFailureReason, importModelFiles } from "@/lib/modelImport";
import { importedShapeFromSvg } from "@/lib/svgImport";
import { sketchImportFromSvg, SvgSketchImportError } from "@/lib/svgSketch";
import { localizedError } from "@/lib/userErrors";

const TEXT_ONLY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40"><text x="10" y="25" font-size="20">Hello</text></svg>';
const TSPAN_TEXT_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40"><g><text x="10" y="25"><tspan>World</tspan></text></g></svg>';
const HIDDEN_TEXT_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40"><text display="none">Hidden</text></svg>';
const MIXED_TEXT_AND_RECT_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40"><text x="10" y="25">Label</text><rect x="0" y="0" width="30" height="20"/></svg>';

const ALL_28_LANGUAGES = [
  "ar", "cs", "da", "de", "en", "es", "fi", "fr", "he", "hu", "it", "ja", "ko", "ms",
  "nb", "nl", "pl", "pt-br", "pt-pt", "ro", "ru", "sl", "sv", "th", "tr", "uk", "zh-cn", "zh-tw",
] as const;

describe("gp48-25: text-only SVG clear error message in all 28 languages", () => {
  it("reports a clear convert-text-to-paths error for body import and sketch import", async () => {
    expect(() => importedShapeFromSvg("hello.svg", TEXT_ONLY_SVG)).toThrow(/SVG contains only text.*convert the text to paths/i);
    expect(() => importedShapeFromSvg("world.svg", TSPAN_TEXT_SVG)).toThrow(/SVG contains only text/i);

    const modelRes = (await importModelFiles([new File([TEXT_ONLY_SVG], "hello.svg", { type: "image/svg+xml" })]))!;
    expect(modelRes.shapes).toEqual([]);
    expect(modelRes.failures).toHaveLength(1);
    await setLanguage("en");
    expect(importFailureReason(modelRes.failures[0])).toBe(t("error.svgTextOnly"));
    await setLanguage("de");
    expect(importFailureReason(modelRes.failures[0])).toBe(t("error.svgTextOnly"));
    expect(importFailureReason(modelRes.failures[0])).toMatch(/Pfade/);

    let caught: unknown;
    try {
      sketchImportFromSvg(TEXT_ONLY_SVG);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SvgSketchImportError);
    expect((caught as SvgSketchImportError).code).toBe("text-only");
    expect((caught as SvgSketchImportError).message).toMatch(/SVG contains only text/i);
    await setLanguage("en");
  });

  it("does not misclassify hidden text or drawings that also contain paths", () => {
    expect(() => importedShapeFromSvg("hidden.svg", HIDDEN_TEXT_SVG)).toThrow(/SVG has no readable/i);
    expect(() => sketchImportFromSvg(HIDDEN_TEXT_SVG)).toThrow(/SVG has no drawable paths/i);
    expect(importedShapeFromSvg("mixed.svg", MIXED_TEXT_AND_RECT_SVG).width).toBeCloseTo(30, 2);
  });

  it("localizes error.svgTextOnly in all 28 languages without English fallback", async () => {
    await setLanguage("en");
    const english = t("error.svgTextOnly");
    expect(english).toMatch(/text/i);
    expect(english).toMatch(/paths/i);
    for (const lang of ALL_28_LANGUAGES) {
      await setLanguage(lang);
      const translated = localizedError("SVG contains only text. Convert the text to paths before importing");
      expect(translated).toBe(t("error.svgTextOnly"));
      expect(translated.length).toBeGreaterThan(10);
      if (lang !== "en") expect(translated).not.toBe(english);
    }
    await setLanguage("en");
  }, 30_000);
});
