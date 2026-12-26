import { describe, expect, it } from "vitest";
import { DxfImportError, sketchProfileFromDxf } from "@/lib/dxfImport";

const dxf = (entities: string[]) => [
  "0", "SECTION", "2", "ENTITIES",
  ...entities,
  "0", "ENDSEC", "0", "EOF", "",
].join("\n");

describe("Audit gp35-67: DXF strict numeric and group-code parsing", () => {
  it("rejects comma decimals in coordinates instead of silently truncating them", () => {
    const commaRect = dxf([
      "0", "LWPOLYLINE", "8", "0", "70", "1",
      "10", "0", "20", "0",
      "10", "10,5", "20", "0",
      "10", "10,5", "20", "20,5",
      "10", "0", "20", "20,5",
    ]);
    const commaCircle = dxf([
      "0", "CIRCLE", "8", "0", "10", "0", "20", "0", "40", "12,5",
    ]);
    const commaSplineKnot = dxf([
      "0", "SPLINE", "8", "0", "70", "1", "71", "2", "72", "6", "73", "3",
      "40", "0", "40", "0", "40", "0,5", "40", "1", "40", "1", "40", "1",
      "10", "0", "20", "0",
      "10", "10", "20", "0",
      "10", "5", "20", "10",
    ]);

    for (const [label, text] of [
      ["commaRect", commaRect],
      ["commaCircle", commaCircle],
      ["commaSplineKnot", commaSplineKnot],
    ] as const) {
      let caught: unknown;
      try {
        sketchProfileFromDxf(text);
      } catch (err) {
        caught = err;
      }
      expect(caught, label).toBeInstanceOf(DxfImportError);
      expect((caught as DxfImportError).reason, label).toBe("unreadable");
    }
  });

  it("rejects trailing junk in coordinates, hex literals, and malformed group codes", () => {
    const trailingCoord = dxf(["0", "CIRCLE", "8", "0", "10", "0", "20", "0", "40", "10xyz"]);
    const hexCoord = dxf(["0", "CIRCLE", "8", "0", "10", "0", "20", "0", "40", "0x10"]);
    const badCode = [
      "0abc", "SECTION", "2", "ENTITIES",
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
