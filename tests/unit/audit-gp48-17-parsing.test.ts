import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ensureLanguageLoaded, setLanguage, type Language } from "@/lib/i18n";
import {
  evaluateArithmetic,
  formatLengthWithUnit,
  parseLengthInput,
  parseMeasurementInput,
  setLengthUnit,
} from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const MM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:1 (millimeters)" };
const CM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:10 (centimeters)" };
const M_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:1000 (meters)" };
const IN_FRAC_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "fraction" };
const IN_DEC_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal" };
const FT_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (feet)" };
const STUD_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Bricks", scale: "1:1 (studs)" };

const LOCALES: Language[] = ["en", "de", "fr", "pt-pt", "ar", "he", "sv"];

describe("GP48-17: locale, fraction, thousands, and unit parsing", () => {
  beforeAll(async () => {
    for (const lang of LOCALES) await ensureLanguageLoaded(lang);
  });

  afterEach(() => {
    setLanguage("en", false);
    setLengthUnit(MM_WS);
  });

  it("parses mixed fractions separated by narrow no-break space (fr-FR U+202F) inside formulas", () => {
    expect(evaluateArithmetic("1\u202F3/8 + 1/8")).toBeCloseTo(1.5, 9);
    expect(parseMeasurementInput("1\u202F3/8 + 1/8")).toBeCloseTo(1.5, 9);
    expect(parseLengthInput("1\u202F3/8 + 1/8", IN_FRAC_WS)).toBeCloseTo(1.5, 9);
    expect(parseMeasurementInput("1\u202F½ * 2")).toBeCloseTo(3, 9);
    expect(parseMeasurementInput("1\u20093/8")).toBeCloseTo(1.375, 9);
  });

  it("parses Swiss apostrophe thousands separators with and without a trailing unit", () => {
    expect(parseMeasurementInput("1'234.5")).toBeCloseTo(1234.5, 9);
    expect(parseMeasurementInput("1'000")).toBe(1000);
    expect(parseMeasurementInput("1\u2019234,5")).toBeCloseTo(1234.5, 9);
    expect(parseMeasurementInput("1'000 * 2")).toBe(2000);
    expect(parseLengthInput("1'000 mm", MM_WS)).toBe(1000);
    // Feet + inches stay feet + inches (not 3-digit groups)
    expect(parseLengthInput("1' 2\"", MM_WS)).toBeCloseTo(355.6, 6);
    expect(parseLengthInput("5'6\"", MM_WS)).toBeCloseTo(1676.4, 6);
  });

  it("parses pasted Arabic (ملم/مم/سم/م) and Hebrew (מ״מ/מ\"מ/ס״מ/ס\"מ) length units", () => {
    expect(parseLengthInput("٢٥٫٤ ملم", IN_DEC_WS)).toBeCloseTo(1, 6);
    expect(parseLengthInput("٢٥٫٤ مم", IN_DEC_WS)).toBeCloseTo(1, 6);
    expect(parseLengthInput("٢٫٥ سم", MM_WS)).toBeCloseTo(25, 6);
    expect(parseLengthInput("١٫٥ م", MM_WS)).toBeCloseTo(1500, 6);
    expect(parseLengthInput("25,4 מ\"מ", IN_DEC_WS)).toBeCloseTo(1, 6);
    expect(parseLengthInput("25.4 מ״מ", IN_DEC_WS)).toBeCloseTo(1, 6);
    expect(parseLengthInput("2,5 ס\"מ", MM_WS)).toBeCloseTo(25, 6);
    expect(parseLengthInput("2.5 ס״מ", MM_WS)).toBeCloseTo(25, 6);
  });

  it("handles formulas, fractions, thousands separators, and formatted unit round-trips across all 7 locales", () => {
    expect(parseMeasurementInput("2,5*3")).toBeCloseTo(7.5, 9);
    expect(parseMeasurementInput("1 1/2")).toBeCloseTo(1.5, 9);
    expect(parseMeasurementInput("3/8")).toBeCloseTo(0.375, 9);
    expect(parseMeasurementInput("1\u202F234,5")).toBeCloseTo(1234.5, 9);
    expect(parseMeasurementInput("1\u00A0234,5")).toBeCloseTo(1234.5, 9);
    expect(parseMeasurementInput("1.234,5")).toBeCloseTo(1234.5, 9);
    expect(parseMeasurementInput("1,234.5")).toBeCloseTo(1234.5, 9);
    expect(parseMeasurementInput("\u221212,5")).toBeCloseTo(-12.5, 9);
    expect(parseMeasurementInput("١٬٢٣٤٫٥")).toBeCloseTo(1234.5, 9);
    expect(parseMeasurementInput("٢٫٥*٣")).toBeCloseTo(7.5, 9);
    expect(parseMeasurementInput("١ ١/٢")).toBeCloseTo(1.5, 9);

    for (const lang of LOCALES) {
      setLanguage(lang, false);
      for (const ws of [MM_WS, CM_WS, M_WS, IN_FRAC_WS, IN_DEC_WS, FT_WS, STUD_WS]) {
        for (const mm of [0.3, 12.7, 25.4, 38.1, 1234.5]) {
          const text = formatLengthWithUnit(mm, ws);
          const parsed = parseLengthInput(text, MM_WS);
          expect(Number.isFinite(parsed), `${lang} ${ws.scale} ${mm} -> ${text}`).toBe(true);
        }
      }
    }
  });
});
