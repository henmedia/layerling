import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRINT_MATERIAL,
  PRINT_MATERIALS,
  printEstimate,
  printEstimateWithInfill,
  type PrintMaterial,
} from "@/lib/printEstimate";

describe("Audit gp19-38: printEstimate normalizes unknown materials instead of returning NaN grams", () => {
  it("falls back to default material for invalid runtime material strings", () => {
    const fallback = printEstimate(10_000, DEFAULT_PRINT_MATERIAL);
    const invalid = printEstimate(10_000, "unknown-filament" as unknown as PrintMaterial);
    expect(invalid.material).toBe(DEFAULT_PRINT_MATERIAL);
    expect(Number.isFinite(invalid.grams)).toBe(true);
    expect(invalid.grams).toBe(fallback.grams);
    expect(invalid.filamentMeters).toBe(fallback.filamentMeters);

    const areas = { sideMm2: 1600, flatMm2: 800 };
    const fallbackInfill = printEstimateWithInfill(10_000, areas, DEFAULT_PRINT_MATERIAL, 15, 2);
    const invalidInfill = printEstimateWithInfill(10_000, areas, "unknown-filament" as unknown as PrintMaterial, 15, 2);
    expect(invalidInfill.solid.material).toBe(DEFAULT_PRINT_MATERIAL);
    expect(invalidInfill.printed.grams).toBe(fallbackInfill.printed.grams);
  });

  it("keeps bit-identical results for all valid materials", () => {
    const areas = { sideMm2: 1600, flatMm2: 800 };
    for (const material of PRINT_MATERIALS) {
      const e = printEstimate(12_345, material);
      expect(e.material).toBe(material);
      expect(e.grams).toBeGreaterThan(0);
      const wi = printEstimateWithInfill(12_345, areas, material, 20, 3);
      expect(wi.solid.grams).toBe(e.grams);
      expect(wi.printed.grams).toBeGreaterThan(0);
      expect(wi.printed.grams).toBeLessThanOrEqual(wi.solid.grams);
    }
  });
});
