import { describe, expect, it } from "vitest";
import { svgUnitInMm } from "@/lib/toolInsert";

describe("toolInsert svgUnitInMm regex linearity (audit gp10-05)", () => {
  it("keeps valid SVG width/unit conversions identical", () => {
    expect(svgUnitInMm('<svg width="100mm" viewBox="0 0 100 50"></svg>')).toBeCloseTo(1, 6);
    expect(svgUnitInMm('<svg width="2in" viewBox="0 0 200 100"></svg>')).toBeCloseTo(0.254, 6);
    expect(svgUnitInMm('<svg width=".5cm" viewBox="0 0 10 10"></svg>')).toBeCloseTo(0.5, 6);
    expect(svgUnitInMm('<svg width="1.5e2px" viewBox="0 0 150 50"></svg>')).toBeCloseTo(25.4 / 96, 6);
  });

  it("rejects a malformed long digit width in linear time without quadratic backtracking", () => {
    const svg = `<svg width="${"1".repeat(8000)}x" viewBox="0 0 100 100"></svg>`;
    const start = performance.now();
    const unit = svgUnitInMm(svg);
    const elapsedMs = performance.now() - start;
    expect(unit).toBeCloseTo(25.4 / 96, 6);
    expect(elapsedMs).toBeLessThan(100);
  });
});
