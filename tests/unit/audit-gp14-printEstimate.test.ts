import { describe, expect, it } from "vitest";
import { DEFAULT_INFILL_PERCENT, meshSurfaceAreas, normalizeInfillPercent, printedVolume } from "@/lib/printEstimate";

describe("printEstimate edge cases (audit gp-14)", () => {
  it("falls back to default infill for empty or whitespace strings", () => {
    expect(normalizeInfillPercent("")).toBe(DEFAULT_INFILL_PERCENT);
    expect(normalizeInfillPercent("   ")).toBe(DEFAULT_INFILL_PERCENT);
    expect(normalizeInfillPercent("0")).toBe(0);
    expect(normalizeInfillPercent(0)).toBe(0);
  });

  it("ignores triangles with non-finite vertices in meshSurfaceAreas", () => {
    const vertices: Array<[number, number, number]> = [
      [0, 0, 0],
      [10, 0, 0],
      [0, 0, 10],
      [Number.NaN, 0, 0],
      [Number.POSITIVE_INFINITY, 0, 0],
    ];
    const areas = meshSurfaceAreas(vertices, [
      [0, 1, 2],
      [0, 1, 3],
      [0, 1, 4],
    ]);
    expect(areas.flatMm2).toBeCloseTo(50, 6);
    expect(areas.sideMm2).toBeCloseTo(0, 6);
  });

  it("guards printedVolume against non-finite or negative surface areas", () => {
    const v = printedVolume(8000, { sideMm2: Number.NaN, flatMm2: -100 }, 15, 2);
    expect(Number.isFinite(v)).toBe(true);
    expect(v).toBeCloseTo(8000 * 0.15, 6);
  });
});
