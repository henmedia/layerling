import { describe, expect, it } from "vitest";
import {
  evaluateArithmetic,
  isArithmeticInput,
  parseLengthMm,
  parseMeasurementInput,
  resolveLengthMm,
  resolveMeasurementInput,
  setLengthUnit,
} from "@/lib/measurementUnits";

describe("Audit gp7-06: number format parsing (digits, minus signs, thousands, BiDi)", () => {
  it("parses Arabic-Indic, Persian, and full-width digits and punctuation", () => {
    expect(parseMeasurementInput("٢٥")).toBe(25);
    expect(parseMeasurementInput("٢٥٫٥")).toBe(25.5);
    expect(parseMeasurementInput("١٬٢٣٤٫٥")).toBe(1234.5);
    expect(parseMeasurementInput("١٬٢٣٤")).toBe(1234);
    expect(parseMeasurementInput("۲۵")).toBe(25);
    expect(parseMeasurementInput("۲۵٫۷۵")).toBe(25.75);
    expect(parseMeasurementInput("２５．５")).toBe(25.5);
    expect(parseMeasurementInput("２５，５")).toBe(25.5);
    expect(parseMeasurementInput("١ ٥/٨")).toBeCloseTo(1.625, 10);
    expect(parseMeasurementInput("１ ５／８")).toBeCloseTo(1.625, 10);
    expect(parseMeasurementInput("1\u20442")).toBeCloseTo(0.5, 10);
  });

  it("parses arithmetic formulas with non-ASCII digits, full-width operators, and thousands marks", () => {
    expect(parseMeasurementInput("١٥ × ٣")).toBe(45);
    expect(parseMeasurementInput("（４０＋２）／２")).toBe(21);
    expect(parseMeasurementInput("1,234.5 + 10")).toBe(1244.5);
    expect(parseMeasurementInput("1.234,5 + 10")).toBe(1244.5);
    expect(parseMeasurementInput("1,234,567 + 3")).toBe(1234570);
    expect(evaluateArithmetic("1.234.567 - 7")).toBe(1234560);
    expect(isArithmeticInput("١٥ + ٥")).toBe(true);
  });

  it("parses multiple thousands separators while preserving single decimal comma", () => {
    expect(parseMeasurementInput("1,234,567")).toBe(1234567);
    expect(parseMeasurementInput("1.234.567")).toBe(1234567);
    expect(parseMeasurementInput("-1,234,567")).toBe(-1234567);
    // Single comma remains decimal comma (e.g. German 3-decimal input).
    expect(parseMeasurementInput("1,250")).toBe(1.25);
    expect(parseMeasurementInput("12,5")).toBe(12.5);
    // Malformed repeated separators remain NaN.
    expect(parseMeasurementInput("1,2,3")).toBeNaN();
    expect(parseMeasurementInput("1.2.3")).toBeNaN();
  });

  it("parses alternative keyboard minus signs and strips invisible BiDi marks", () => {
    expect(parseMeasurementInput("\u201410")).toBe(-10); // em-dash
    expect(parseMeasurementInput("\uFF0D12.5")).toBe(-12.5); // full-width hyphen-minus
    expect(parseMeasurementInput("\u20105")).toBe(-5); // hyphen
    expect(parseMeasurementInput("\u20115")).toBe(-5); // non-breaking hyphen
    expect(parseMeasurementInput("\uFE635")).toBe(-5); // small hyphen-minus
    expect(parseMeasurementInput("\u200E-12.5\u200F")).toBe(-12.5);
    expect(parseMeasurementInput("\u061C\u2212٢٥")).toBe(-25);
    expect(isArithmeticInput("\uFF0D10")).toBe(false);
  });

  it("resolves Arabic and full-width percent signs in resolveMeasurementInput and resolveLengthMm", () => {
    expect(resolveMeasurementInput("٥٠٪", 200)).toBe(100);
    expect(resolveMeasurementInput("５０％", 200)).toBe(100);
    try {
      setLengthUnit({ units: "Imperial", scale: "1:1 (inches)" });
      expect(resolveLengthMm("٥٠٪", 100)).toBe(50);
      expect(parseLengthMm("٢")).toBeCloseTo(50.8, 10);
    } finally {
      setLengthUnit({ units: "Metric (Default)", scale: "1:1 (millimeters)" });
    }
  });

  it("a true minus sign or dash between numbers takes away, only a hyphen joins an inch fraction", () => {
    expect(parseMeasurementInput("1-5/8")).toBe(1.625);
    expect(parseMeasurementInput("1\u20115/8")).toBe(1.625);
    for (const minus of ["\u2212", "\u2013", "\uFF0D"]) expect(parseMeasurementInput(`1${minus}5/8`)).toBeCloseTo(0.375, 9);
    expect(parseMeasurementInput("\u22125/8")).toBe(-0.625);
  });
});
