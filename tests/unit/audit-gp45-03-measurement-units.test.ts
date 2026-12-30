import { describe, expect, it } from "vitest";
import {
  formatLengthShort,
  formatLengthWithUnit,
  parseLengthInput,
  parseMeasurementInput,
} from "@/lib/measurementUnits";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const INCH_FRAC: Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy" | "inchFormat"> = {
  units: "Imperial",
  scale: "1:1 (inches)",
  accuracy: 2,
  inchFormat: "fraction",
};

describe("Audit gp45-03: leading + hyphened inch fractions and non-zero fractional inch hints", () => {
  it("parses leading + on hyphened inch fractions as positive mixed numbers, not subtraction", () => {
    expect(parseMeasurementInput("+1-5/8")).toBeCloseTo(1.625, 10);
    expect(parseMeasurementInput("+1-½")).toBeCloseTo(1.5, 10);
    expect(parseLengthInput("+1-1/4 in", INCH_FRAC)).toBeCloseTo(1.25, 10);
    expect(parseLengthInput("+1-5/8 in", { units: "Metric (Default)", scale: "1:1 (millimeters)" })).toBeCloseTo(41.275, 10);
    // Genuine subtraction with spaces or non-inch denominators still subtracts
    expect(parseMeasurementInput("+1 - 5/8")).toBeCloseTo(0.375, 10);
    expect(parseMeasurementInput("-1-5/8")).toBeCloseTo(-1.625, 10);
  });

  it("formatLengthWithUnit in fractional inches never prints 0 in for tiny non-zero lengths", () => {
    // 0.07 mm die clearance and 0.1 mm bed overhang (< 1/128 in = 0.1984 mm)
    expect(formatLengthWithUnit(0.07, INCH_FRAC)).toBe("0.003 in");
    expect(formatLengthWithUnit(0.1, INCH_FRAC)).toBe("0.004 in");
    // Exact zero and >= 1/64 in fractions stay unchanged
    expect(formatLengthWithUnit(0, INCH_FRAC)).toBe("0 in");
    expect(formatLengthWithUnit(6.35, INCH_FRAC)).toBe("¼ in");
  });

  it("formatLengthShort in fractional inches never prints 0 for positive lengths below 1/16 in", () => {
    // 1.5 mm ≈ 0.059 in (~4/64 = 1/16 in) previously rounded to nearest 1/8 in = "0"
    expect(formatLengthShort(1.5, INCH_FRAC)).not.toBe("0");
    expect(formatLengthShort(1.5, INCH_FRAC)).toBe("1/16");
    // 0.1 mm (< 1/128 in) falls back to non-zero decimal
    expect(formatLengthShort(0.1, INCH_FRAC)).toBe("0.004");
    // Exact zero and normal eighths stay unchanged
    expect(formatLengthShort(0, INCH_FRAC)).toBe("0");
    expect(formatLengthShort(25.4 * 1.875, INCH_FRAC)).toBe("1⅞");
  });
});
