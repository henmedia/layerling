import { describe, expect, it } from "vitest";
import { DxfImportError, sketchProfileFromDxf } from "@/lib/dxfImport";

const dxf = (entities: string[], blocks: string[] = []) => [
  ...(blocks.length ? ["0", "SECTION", "2", "BLOCKS", ...blocks, "0", "ENDSEC"] : []),
  "0", "SECTION", "2", "ENTITIES",
  ...entities,
  "0", "ENDSEC", "0", "EOF", "",
].join("\n");

describe("Audit gp35-76: DXF comma decimals, num(), trailing NUL/blanks, and TEXT line breaks", () => {
  it("reads single-comma decimals in coordinates (whole numbers like 10,000 and fractions like 10,5 / 12,5)", () => {
    const wholeComma = dxf([
      "0", "LWPOLYLINE", "8", "0", "70", "1",
      "10", "0", "20", "0",
      "10", "10,000", "20", "0",
      "10", "10,000", "20", "20,000",
      "10", "0", "20", "20,000",
    ]);
    const whole = sketchProfileFromDxf(wholeComma);
    expect(whole.outlines).toBe(1);
    expect(whole.width).toBeCloseTo(10, 6);
    expect(whole.depth).toBeCloseTo(20, 6);

    const fracComma = dxf([
      "0", "LWPOLYLINE", "8", "0", "70", "1",
      "10", "0", "20", "0",
      "10", "10,5", "20", "0",
      "10", "10,5", "20", "20,5",
      "10", "0", "20", "20,5",
    ]);
    const frac = sketchProfileFromDxf(fracComma);
    expect(frac.width).toBeCloseTo(10.5, 6);
    expect(frac.depth).toBeCloseTo(20.5, 6);

    const circle = sketchProfileFromDxf(dxf(["0", "CIRCLE", "8", "0", "10", "0", "20", "0", "40", "12,5"]));
    expect(circle.width).toBeCloseTo(25, 4);
    expect(circle.depth).toBeCloseTo(25, 4);
  });

  it("reads single-comma decimals in num() for bulges, block bases, and INSERT spacing", () => {
    const bulged = (bulge: string) => dxf([
      "0", "LWPOLYLINE", "8", "0", "70", "1",
      "10", "0", "20", "0", "42", bulge,
      "10", "10", "20", "0",
      "10", "10", "20", "20",
      "10", "0", "20", "20",
    ]);
    const withComma = sketchProfileFromDxf(bulged("0,8"));
    const withDot = sketchProfileFromDxf(bulged("0.8"));
    expect(withComma.depth).toBeCloseTo(24, 3);
    expect(withComma.depth).toBeCloseTo(withDot.depth, 6);
    expect(withComma.width).toBeCloseTo(withDot.width, 6);

    const blocks = [
      "0", "BLOCK", "2", "TILE", "10", "0,5", "20", "0,5",
      "0", "LWPOLYLINE", "8", "0", "70", "1",
      "10", "0,5", "20", "0,5",
      "10", "10,5", "20", "0,5",
      "10", "10,5", "20", "10,5",
      "10", "0,5", "20", "10,5",
      "0", "ENDBLK",
    ];
    const arrayed = sketchProfileFromDxf(
      dxf(["0", "INSERT", "8", "0", "2", "TILE", "10", "0", "20", "0", "70", "2", "71", "1", "44", "15,5", "45", "0"], blocks),
    );
    expect(arrayed.outlines).toBe(2);
    expect(arrayed.width).toBeCloseTo(25.5, 4);
  });

  it("accepts trailing blanks, a trailing NUL, and raw line breaks inside a TEXT entity as 1.214.0 did", () => {
    const withNulAndBlanks = dxf([
      "0", "CIRCLE", "8", "0", "10", "0 \0", "20", "0\0  ", "40", "10,5\0",
    ]);
    const resNul = sketchProfileFromDxf(withNulAndBlanks);
    expect(resNul.width).toBeCloseTo(21, 4);

    const withTextBreaks = dxf([
      "0", "TEXT", "8", "0", "10", "0", "20", "0", "40", "5", "1", "note\n2 holes\n5 mm",
      "0", "CIRCLE", "8", "0", "10", "0", "20", "0", "40", "10",
    ]);
    const resText = sketchProfileFromDxf(withTextBreaks);
    expect(resText.outlines).toBe(1);
    expect(resText.width).toBeCloseTo(20, 4);
  });

  it("still rejects trailing junk, hex literals, and double-comma numbers in coordinates", () => {
    for (const bad of ["10xyz", "0x10", "10,5,2", "10.5,2"]) {
      const text = dxf(["0", "CIRCLE", "8", "0", "10", "0", "20", "0", "40", bad]);
      expect(() => sketchProfileFromDxf(text), bad).toThrow(DxfImportError);
    }
  });
});
