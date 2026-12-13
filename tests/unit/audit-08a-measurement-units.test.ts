import { describe, expect, it } from "vitest";
import { formulaToRemember } from "@/lib/fieldFormulas";
import { formatLengthMm, isArithmeticInput, parseMeasurementInput, setLengthUnit } from "@/lib/measurementUnits";

describe("audit 08a: measurementUnits parsing and inch formatting", () => {
  it("parses leading unicode minus and en-dash for decimals and inch fractions", () => {
    expect(parseMeasurementInput("\u221210")).toBe(-10);
    expect(parseMeasurementInput("\u22121,5")).toBe(-1.5);
    expect(parseMeasurementInput("\u20132.25")).toBe(-2.25);
    expect(parseMeasurementInput("\u22121.234,5")).toBe(-1234.5);
    expect(parseMeasurementInput("\u22123/8")).toBeCloseTo(-0.375, 10);
    expect(parseMeasurementInput("\u22121\u215d")).toBeCloseTo(-1.625, 10);
    expect(isArithmeticInput("\u221210")).toBe(false);
    expect(isArithmeticInput("\u22123/8")).toBe(false);
  });

  it("does not classify plain positive numbers or scientific notation with + as formulas", () => {
    expect(isArithmeticInput("+10")).toBe(false);
    expect(isArithmeticInput("1e+3")).toBe(false);
    expect(isArithmeticInput("1.5e-2")).toBe(false);
    expect(formulaToRemember("+10")).toBeNull();
    expect(formulaToRemember("1e+3")).toBeNull();
    expect(parseMeasurementInput("+10")).toBe(10);
    expect(parseMeasurementInput("1e+3")).toBe(1000);
    // Real additions stay arithmetic formulas.
    expect(isArithmeticInput("10+5")).toBe(true);
    expect(isArithmeticInput("1e+3+5")).toBe(true);
    expect(parseMeasurementInput("1e+3+5")).toBe(1005);
  });

  it("formats fractional inches without zero-clamping by decimal accuracy", () => {
    try {
      setLengthUnit({ units: "Imperial", scale: "1:1 (inches)", inchFormat: "fraction" });
      expect(formatLengthMm(6.35, 0)).toBe("\u00bc"); // 0.25 in = 1/4"
      expect(formatLengthMm(0.79375, 1)).toBe("1/32"); // 1/32 in
      expect(formatLengthMm(0.396875, 1)).toBe("1/64"); // 1/64 in
      expect(formatLengthMm(-6.35, 0)).toBe("-\u00bc");
      expect(formatLengthMm(0, 0)).toBe("0");
    } finally {
      setLengthUnit({ units: "Metric (Default)", scale: "1:1 (millimeters)" });
    }
  });
});
