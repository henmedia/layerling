import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { evaluateArithmetic, isArithmeticInput, parseMeasurementInput, resolveMeasurementInput } from "@/lib/measurementUnits";
import { selectionSizeFields, typedSizeCeiling } from "@/lib/selectionSizes";
import { POSITION_TYPED_LIMIT } from "@/lib/workplaneSettings";
import {
  customFontEntry,
  customFontList,
  loadJapaneseTypeface,
  loadTextFonts,
  registerCustomFont,
  resetCustomFontsForTests,
  resetJapaneseTypefaceForTests,
  setJapaneseTypefaceFetcherForTests,
  textFont,
  unregisterCustomFont,
} from "@/lib/textFonts";

// Antigravity round 31, fork D: measure fields, the sizes of several parts, fonts of one's own.

describe("inch fractions and exponents in a measure field (finding 21)", () => {
  it("keeps a mixed fraction whole inside a sum", () => {
    // Was 13/16 + 1/16 = 0.875: the spaces went first.
    expect(parseMeasurementInput("1 3/16 + 1/16")).toBeCloseTo(1.25, 12);
    expect(evaluateArithmetic("2 * 1 1/2")).toBeCloseTo(3, 12);
    expect(parseMeasurementInput("10 - 1 1/4")).toBeCloseTo(8.75, 12);
    expect(isArithmeticInput("1 3/16 + 1/16")).toBe(true);
  });

  it("reads the eighths the labels print inside a sum", () => {
    expect(parseMeasurementInput("1⅝ + 1/8")).toBeCloseTo(1.75, 12);
    expect(parseMeasurementInput("1⅝ * 2")).toBeCloseTo(3.25, 12);
    expect(parseMeasurementInput("3 + ⅝")).toBeCloseTo(3.625, 12);
    // On its own, as before.
    expect(parseMeasurementInput("1⅝")).toBeCloseTo(1.625, 12);
    expect(parseMeasurementInput("1-5/8")).toBeCloseTo(1.625, 12);
  });

  it("takes a mixed fraction as a percentage", () => {
    // Was 11/2 = 5.5 %.
    expect(resolveMeasurementInput("1 1/2%", 200)).toBeCloseTo(3, 12);
    expect(resolveMeasurementInput("50 %", 200)).toBeCloseTo(100, 12);
    expect(resolveMeasurementInput("120%", 10)).toBeCloseTo(12, 12);
  });

  it("reads an exponent", () => {
    expect(parseMeasurementInput("1e-3")).toBeCloseTo(0.001, 15);
    expect(parseMeasurementInput("2.5e2")).toBe(250);
    expect(parseMeasurementInput("1e-3 * 2")).toBeCloseTo(0.002, 15);
    expect(parseMeasurementInput("1e-3-1")).toBeCloseTo(-0.999, 12);
  });

  it("leaves plain numbers, a spaced thousands figure and plain sums as they were", () => {
    expect(parseMeasurementInput("1 000")).toBe(1000);
    expect(parseMeasurementInput("1 000/4 + 0")).toBe(250);
    expect(parseMeasurementInput("12,5")).toBe(12.5);
    expect(parseMeasurementInput("120-2*4")).toBe(112);
    expect(parseMeasurementInput("6 / 2")).toBe(3);
    expect(parseMeasurementInput("3/16")).toBeCloseTo(0.1875, 12);
  });
});

describe("a share of several parts' sizes (finding 24)", () => {
  const field = (id: string, value: number, max: number, set: number[]) => ({ id, label: id, value, min: 0.4, max, onChange: (next: number) => set.push(next) });

  it("stops at the slider's end for a field that cannot be typed beyond it, at the typed limit for a size", () => {
    const walls: number[] = [];
    const [wall] = selectionSizeFields([[field("thickness", 2, 10, walls)], [field("thickness", 3, 10, walls)]]);
    if (wall.type !== "range") throw new Error("range expected");
    wall.applyPercent(1000);
    expect(walls).toEqual([10, 10]);
    const widths: number[] = [];
    const [width] = selectionSizeFields([[field("width", 20, 300, widths)], [field("width", 30, 300, widths)]]);
    if (width.type !== "range") throw new Error("range expected");
    width.applyPercent(1e9);
    expect(widths).toEqual([POSITION_TYPED_LIMIT, POSITION_TYPED_LIMIT]);
    expect(typedSizeCeiling("threadLength", 50)).toBe(POSITION_TYPED_LIMIT);
    expect(typedSizeCeiling("screwHoleAngle", 120)).toBe(120);
  });
});

describe("fonts of one's own (finding 14)", () => {
  beforeAll(async () => {
    await loadTextFonts();
    resetJapaneseTypefaceForTests();
    resetCustomFontsForTests();
  });
  afterAll(() => {
    resetJapaneseTypefaceForTests();
    resetCustomFontsForTests();
  });

  it("lends later characters to the parsed face, not to the font's own data", async () => {
    // A font with every letter Sans has: it went through withFallbackGlyphs unchanged, and lend() wrote into its data.
    const sans = textFont("Sans").data as FontData;
    const own = { ...sans, familyName: "Complete", glyphs: { ...(sans.glyphs as object) } } as unknown as FontData;
    registerCustomFont({ id: "custom:00000000000031d1", name: "Complete", data: own }, true);
    const face = textFont("custom:00000000000031d1");
    const kana = { resolution: sans.resolution ?? 1000, boundingBox: { yMin: -200, yMax: 900 }, underlineThickness: 50, glyphs: { "あ": { ha: 1000, x_min: 50, x_max: 950, o: "m 50 0 l 950 0 l 950 800 z" } } } as unknown as FontData;
    setJapaneseTypefaceFetcherForTests(async () => kana);
    await loadJapaneseTypeface();
    expect((face.data.glyphs as Record<string, unknown>)["あ"]).toBeDefined();
    expect((customFontEntry("custom:00000000000031d1")!.data.glyphs as Record<string, unknown>)["あ"]).toBeUndefined();
  });

  it("forgets a font when asked", () => {
    registerCustomFont({ id: "custom:00000000000031d2", name: "Gone", data: textFont("Sans").data as FontData }, true);
    expect(customFontList().some((font) => font.id === "custom:00000000000031d2")).toBe(true);
    unregisterCustomFont("custom:00000000000031d2");
    expect(customFontList().some((font) => font.id === "custom:00000000000031d2")).toBe(false);
    expect(customFontEntry("custom:00000000000031d2")).toBeNull();
  });
});
