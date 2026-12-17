import { describe, expect, it } from "vitest";
import {
  evaluateArithmetic,
  isArithmeticInput,
  parseLengthMm,
  parseMeasurementInput,
  resolveLengthMm,
  resolveMeasurementInput,
} from "@/lib/measurementUnits";

describe("Audit gp8-06: measurementUnits ReDoS and stack-depth safety", () => {
  it("returns NaN without RangeError on deeply nested parentheses or unary signs", () => {
    const deepParens = "(".repeat(10_000) + "1" + ")".repeat(10_000);
    const deepUnitParens = "(".repeat(10_000) + "1 in" + ")".repeat(10_000);
    const deepUnary = "-".repeat(10_000) + "1";
    const ws = { units: "Metric (Default)" as const, scale: "1:1 (millimeters)" as const };

    expect(Number.isNaN(evaluateArithmetic(deepParens))).toBe(true);
    expect(Number.isNaN(parseMeasurementInput(deepParens))).toBe(true);
    expect(Number.isNaN(parseLengthMm(deepUnitParens, ws))).toBe(true);
    expect(Number.isNaN(evaluateArithmetic(deepUnary))).toBe(true);
    expect(isArithmeticInput(deepParens)).toBe(false);
  });

  it("does not suffer quadratic backtracking on long whitespace or hyphenated inputs", () => {
    const spaces = " ".repeat(50_000) + "12.5" + " ".repeat(50_000);
    const hyphenSpaces = " ".repeat(50_000) + "-1-5/8 in";
    const ws = { units: "Metric (Default)" as const, scale: "1:1 (millimeters)" as const };

    const t0 = performance.now();
    expect(evaluateArithmetic(spaces)).toBe(12.5);
    expect(parseMeasurementInput(spaces)).toBe(12.5);
    expect(resolveMeasurementInput(spaces)).toBe(12.5);
    expect(parseLengthMm(spaces, ws)).toBe(12.5);
    expect(resolveLengthMm(spaces, ws)).toBe(12.5);
    expect(parseLengthMm(hyphenSpaces, ws)).toBeCloseTo(-1.625 * 25.4, 6);
    expect(performance.now() - t0).toBeLessThan(500);
  });

  it("keeps valid vulgar fractions, mixed fractions, and unit expressions identical", () => {
    const ws = { units: "Metric (Default)" as const, scale: "1:1 (millimeters)" as const };
    expect(evaluateArithmetic("1 ½ + ½")).toBeCloseTo(2, 9);
    expect(evaluateArithmetic("1 3/16 + 1/16")).toBeCloseTo(1.25, 9);
    expect(parseLengthMm("5' 6-1/2\"", ws)).toBeCloseTo((5 * 12 + 6.5) * 25.4, 6);
    expect(parseLengthMm("1-5/8 in", ws)).toBeCloseTo(1.625 * 25.4, 6);
    expect(isArithmeticInput("1 in + 3 mm")).toBe(true);
    expect(isArithmeticInput("25 mm")).toBe(false);
  });
});
