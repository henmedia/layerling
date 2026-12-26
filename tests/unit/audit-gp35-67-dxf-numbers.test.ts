import { describe, expect, it } from "vitest";
import { DxfImportError, sketchProfileFromDxf } from "@/lib/dxfImport";

const dxf = (entities: string[]) => [
  "0", "SECTION", "2", "ENTITIES",
  ...entities,
  "0", "ENDSEC", "0", "EOF", "",
].join("\n");

describe("Audit gp35-67: DXF strict numeric parsing", () => {
  it("reads comma decimals in coordinates accurately instead of silently truncating them", () => {
    const commaRect = dxf([
      "0", "LWPOLYLINE", "8", "0", "70", "1",
      "10", "0", "20", "0",
      "10", "10,5", "20", "0",
      "10", "10,5", "20", "20,5",
      "10", "0", "20", "20,5",
    ]);
    const rectResult = sketchProfileFromDxf(commaRect);
    expect(rectResult.width).toBeCloseTo(10.5, 6);
    expect(rectResult.depth).toBeCloseTo(20.5, 6);

    const commaCircle = dxf([
      "0", "CIRCLE", "8", "0", "10", "0", "20", "0", "40", "12,5",
    ]);
    const circleResult = sketchProfileFromDxf(commaCircle);
    expect(circleResult.width).toBeCloseTo(25, 4);
    expect(circleResult.depth).toBeCloseTo(25, 4);

    const commaSplineKnot = dxf([
      "0", "SPLINE", "8", "0", "70", "1", "71", "2", "72", "6", "73", "3",
      "40", "0", "40", "0", "40", "0,5", "40", "1", "40", "1", "40", "1",
      "10", "0", "20", "0",
      "10", "10", "20", "0",
      "10", "5", "20", "10",
    ]);
    expect(sketchProfileFromDxf(commaSplineKnot).outlines).toBe(1);
  });

  it("rejects trailing junk in coordinates, hex literals, and non-numeric group codes", () => {
    const trailingCoord = dxf(["0", "CIRCLE", "8", "0", "10", "0", "20", "0", "40", "10xyz"]);
    const hexCoord = dxf(["0", "CIRCLE", "8", "0", "10", "0", "20", "0", "40", "0x10"]);
    const badCode = [
      "abc", "SECTION", "2", "ENTITIES",
      "0", "CIRCLE", "8", "0", "10", "0", "20", "0", "40", "10",
      "0", "ENDSEC", "0", "EOF", "",
    ].join("\n");

    for (const [label, text] of [
      ["trailingCoord", trailingCoord],
      ["hexCoord", hexCoord],
      ["badCode", badCode],
    ] as const) {
      expect(() => sketchProfileFromDxf(text), label).toThrow(DxfImportError);
    }
  });

  it("still reads standard signed, decimal, and scientific DXF numbers accurately", () => {
    const valid = dxf([
      "0", "LWPOLYLINE", "8", "0", "70", "1",
      "10", " -5. ", "20", "+.5",
      "10", "1.5e+1", "20", "0.5",
      "10", "15.0", "20", "20.5",
      "10", "-5", "20", "2.05E1",
    ]);
    const result = sketchProfileFromDxf(valid);
    expect(result.outlines).toBe(1);
    expect(result.width).toBeCloseTo(20, 6);
    expect(result.depth).toBeCloseTo(20, 6);
  });
});
