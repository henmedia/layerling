import { describe, expect, it } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { formatLengthWithUnit, formatMeasurementNumber } from "@/lib/measurementUnits";

describe("Audit gp35-74: measurement unit formatting avoids spurious zeroes", () => {
  it("keeps float dust near zero at the requested accuracy in formatMeasurementNumber", () => {
    expect(formatMeasurementNumber(1e-12, 1)).toBe("0.0");
    expect(formatMeasurementNumber(-1e-12, 2)).toBe("0.00");
    expect(formatMeasurementNumber(0.0004, 1)).toBe("0.0004");
    expect(formatMeasurementNumber(0.05, 0)).toBe("0.1");
  });

  it("does not round non-zero small lengths like 0.05 mm to 0 in formatLengthWithUnit in decimal inches", () => {
    setLanguage("en");
    const inDec = { units: "Imperial", scale: "1:1 (inches)", accuracy: 2 as const, inchFormat: "decimal" as const };
    expect(formatLengthWithUnit(0.05, inDec)).toBe("0.002 in");
    expect(formatLengthWithUnit(0.1, inDec)).toBe("0.004 in");
    expect(formatLengthWithUnit(0, inDec)).toBe("0 in");
    expect(formatLengthWithUnit(41.275, inDec)).toBe("1.63 in");
    // Comma language keeps decimal comma
    setLanguage("de");
    try {
      expect(formatLengthWithUnit(0.05, inDec)).toBe("0,002 in");
    } finally {
      setLanguage("en");
    }
  });
});
