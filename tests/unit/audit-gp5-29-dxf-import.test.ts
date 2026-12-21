import { describe, expect, it } from "vitest";
import { DxfImportError, sketchProfileFromDxf } from "@/lib/dxfImport";

describe("audit gp5-29: dxfImport extreme coordinate overflow", () => {
  it("does not produce -Infinity sketch points when minX + maxX overflows float64", () => {
    const dxf = [
      "0", "SECTION", "2", "ENTITIES",
      "0", "LWPOLYLINE", "70", "1",
      "10", "1e308", "20", "0",
      "10", "1.5e308", "20", "0",
      "10", "1.5e308", "20", "20",
      "10", "1e308", "20", "20",
      "0", "ENDSEC", "0", "EOF",
    ].join("\n");
    const result = sketchProfileFromDxf(dxf);
    expect(Number.isFinite(result.width)).toBe(true);
    expect(Number.isFinite(result.depth)).toBe(true);
    expect(result.profile.points.every((point) => Number.isFinite(point.x) && Number.isFinite(point.z))).toBe(true);
  });

  it("rejects coordinates whose span overflows float64 instead of returning width=Infinity", () => {
    const dxf = [
      "0", "SECTION", "2", "ENTITIES",
      "0", "LWPOLYLINE", "70", "1",
      "10", "-1e308", "20", "0",
      "10", "1e308", "20", "0",
      "10", "1e308", "20", "20",
      "10", "-1e308", "20", "20",
      "0", "ENDSEC", "0", "EOF",
    ].join("\n");
    expect(() => sketchProfileFromDxf(dxf)).toThrow(DxfImportError);
  });
});
