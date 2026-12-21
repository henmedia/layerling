import { describe, expect, it } from "vitest";
import { DxfImportError, sketchProfileFromDxf } from "@/lib/dxfImport";

function blockArrayDxf(columns: number, rows: number, spacing: number) {
  return [
    "0", "SECTION", "2", "BLOCKS",
    "0", "BLOCK", "8", "0", "2", "B", "70", "0", "10", "0", "20", "0",
    "0", "LWPOLYLINE", "8", "0", "90", "3", "70", "0",
    "10", "0", "20", "0",
    "10", "0.001", "20", "0",
    "10", "0.002", "20", "0",
    "0", "ENDBLK",
    "0", "ENDSEC",
    "0", "SECTION", "2", "ENTITIES",
    "0", "INSERT", "8", "0", "2", "B", "10", "0", "20", "0",
    "70", String(columns), "71", String(rows), "44", String(spacing), "45", String(spacing),
    "0", "ENDSEC", "0", "EOF",
  ].join("\n");
}

describe("Audit gp24-13: DXF joinRuns congested cell quadratic DoS", () => {
  it("handles thousands of stacked zero-spacing multi-piece open runs without quadratic slowdown", () => {
    const started = performance.now();
    expect(() => sketchProfileFromDxf(blockArrayDxf(100, 100, 0))).toThrow(DxfImportError);
    expect(performance.now() - started).toBeLessThan(1000);
  });

  it("refuses densely stacked slightly-offset open runs cleanly instead of stalling quadratically", () => {
    const started = performance.now();
    let caught: unknown;
    try {
      sketchProfileFromDxf(blockArrayDxf(100, 50, 1e-7));
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DxfImportError);
    expect((caught as DxfImportError).reason).toBe("tooComplex");
    expect(performance.now() - started).toBeLessThan(1500);
  });

  it("still joins valid open lines and touching outlines identically", () => {
    const dxf = [
      "0", "SECTION", "2", "ENTITIES",
      "0", "LINE", "8", "0", "10", "0", "20", "0", "11", "40", "21", "0",
      "0", "LINE", "8", "0", "10", "40", "20", "0", "11", "40", "21", "20",
      "0", "LINE", "8", "0", "10", "40", "20", "20", "11", "0", "21", "20",
      "0", "LINE", "8", "0", "10", "0", "20", "20", "11", "0", "21", "0",
      "0", "LINE", "8", "0", "10", "10", "20", "5", "11", "20", "21", "5",
      "0", "LINE", "8", "0", "10", "20", "20", "5", "11", "20", "21", "15",
      "0", "LINE", "8", "0", "10", "20", "20", "15", "11", "10", "21", "15",
      "0", "LINE", "8", "0", "10", "10", "20", "15", "11", "10", "21", "5",
      "0", "ENDSEC", "0", "EOF",
    ].join("\n");
    const result = sketchProfileFromDxf(dxf);
    expect(result.outlines).toBe(2);
    expect(result.width).toBeCloseTo(40);
    expect(result.depth).toBeCloseTo(20);
    expect(result.parts.solids).toHaveLength(1);
    expect(result.parts.holes).toHaveLength(1);
  });
});
