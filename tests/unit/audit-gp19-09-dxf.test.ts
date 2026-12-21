import { describe, expect, it } from "vitest";
import { DxfImportError, sketchProfileFromDxf } from "@/lib/dxfImport";

const dxf = (blocks: string[], entities: string[], header: string[] = []) => [
  ...(header.length ? ["0", "SECTION", "2", "HEADER", ...header, "0", "ENDSEC"] : []),
  ...(blocks.length ? ["0", "SECTION", "2", "BLOCKS", ...blocks, "0", "ENDSEC"] : []),
  "0", "SECTION", "2", "ENTITIES", ...entities, "0", "ENDSEC", "0", "EOF", "",
].join("\n");

const rect = (x0: number, y0: number, x1: number, y1: number) => [
  "0", "LWPOLYLINE", "8", "0", "70", "1",
  "10", String(x0), "20", String(y0),
  "10", String(x1), "20", String(y0),
  "10", String(x1), "20", String(y1),
  "10", String(x0), "20", String(y1),
];

describe("audit gp19-09: foreign DXF files", () => {
  it("skips invisible entities flagged with group code 60 = 1", () => {
    const text = dxf([], [
      ...rect(0, 0, 10, 10),
      "0", "CIRCLE", "8", "0", "60", "1", "10", "50", "20", "0", "40", "5",
    ]);
    const result = sketchProfileFromDxf(text);
    expect(result.outlines).toBe(1);
    expect(result.width).toBeCloseTo(10, 4);
  });

  it("stops on cyclic INSERT references without duplicating the block 17 times", () => {
    const selfBlocks = [
      "0", "BLOCK", "2", "SELF", "10", "0", "20", "0",
      ...rect(0, 0, 10, 10),
      "0", "INSERT", "8", "0", "2", "SELF", "10", "1", "20", "0",
      "0", "ENDBLK",
    ];
    const selfResult = sketchProfileFromDxf(dxf(selfBlocks, ["0", "INSERT", "8", "0", "2", "SELF", "10", "0", "20", "0"]));
    expect(selfResult.outlines).toBe(1);
    expect(selfResult.width).toBeCloseTo(10, 4);

    const mutualBlocks = [
      "0", "BLOCK", "2", "A", "10", "0", "20", "0",
      ...rect(0, 0, 10, 10),
      "0", "INSERT", "8", "0", "2", "B", "10", "20", "20", "0",
      "0", "ENDBLK",
      "0", "BLOCK", "2", "B", "10", "0", "20", "0",
      ...rect(0, 0, 5, 5),
      "0", "INSERT", "8", "0", "2", "A", "10", "20", "20", "0",
      "0", "ENDBLK",
    ];
    const mutualResult = sketchProfileFromDxf(dxf(mutualBlocks, ["0", "INSERT", "8", "0", "2", "A", "10", "0", "20", "0"]));
    expect(mutualResult.outlines).toBe(2);
  });

  it("rejects non-finite coordinates used for geometry instead of turning them into 0", () => {
    const nanCircle = dxf([], [...rect(0, 0, 10, 10), "0", "CIRCLE", "8", "0", "10", "NaN", "20", "0", "40", "5"]);
    try {
      sketchProfileFromDxf(nanCircle);
      throw new Error("expected throw");
    } catch (error) {
      expect(error).toBeInstanceOf(DxfImportError);
      expect((error as DxfImportError).reason).toBe("unreadable");
    }

    const infPoly = dxf([], [
      "0", "LWPOLYLINE", "8", "0", "70", "1",
      "10", "Infinity", "20", "0", "10", "10", "20", "0", "10", "10", "20", "10", "10", "0", "20", "10",
    ]);
    expect(() => sketchProfileFromDxf(infPoly)).toThrow(DxfImportError);
  });

  it("reads nan in used bulges, block bases, and INSERT spacing as 0 as before", () => {
    const lwBulge = (b: string) => dxf([], [
      "0", "LWPOLYLINE", "8", "0", "70", "1",
      "10", "0", "20", "0", "42", b,
      "10", "10", "20", "0",
      "10", "10", "20", "10",
      "10", "0", "20", "10",
    ]);
    const lwNan = sketchProfileFromDxf(lwBulge("nan"));
    const lwZero = sketchProfileFromDxf(lwBulge("0"));
    expect(lwNan.outlines).toBe(1);
    expect(lwNan).toEqual(lwZero);

    const heavyBulge = (b: string) => dxf([], [
      "0", "POLYLINE", "8", "0", "70", "1",
      "0", "VERTEX", "10", "0", "20", "0", "42", b,
      "0", "VERTEX", "10", "10", "20", "0",
      "0", "VERTEX", "10", "10", "20", "10",
      "0", "VERTEX", "10", "0", "20", "10",
      "0", "SEQEND",
    ]);
    const heavyNan = sketchProfileFromDxf(heavyBulge("nan"));
    const heavyZero = sketchProfileFromDxf(heavyBulge("0"));
    expect(heavyNan.outlines).toBe(1);
    expect(heavyNan).toEqual(heavyZero);

    const usedBlock = (bx: string, by: string) => dxf(
      ["0", "BLOCK", "2", "BAD", "10", bx, "20", by, ...rect(0, 0, 10, 10), "0", "ENDBLK"],
      ["0", "INSERT", "8", "0", "2", "BAD", "10", "0", "20", "0"],
    );
    const blockNan = sketchProfileFromDxf(usedBlock("nan", "nan"));
    const blockZero = sketchProfileFromDxf(usedBlock("0", "0"));
    expect(blockNan.outlines).toBe(1);
    expect(blockNan).toEqual(blockZero);

    const insertArray = (colSp: string, rowSp: string) => dxf(
      ["0", "BLOCK", "2", "TILE", "10", "0", "20", "0", ...rect(0, 0, 10, 10), "0", "ENDBLK"],
      ["0", "INSERT", "8", "0", "2", "TILE", "10", "0", "20", "0", "70", "2", "71", "2", "44", colSp, "45", rowSp],
    );
    const arrayNan = sketchProfileFromDxf(insertArray("nan", "nan"));
    const arrayZero = sketchProfileFromDxf(insertArray("0", "0"));
    expect(arrayNan.outlines).toBe(4);
    expect(arrayNan).toEqual(arrayZero);
  });

  it("falls back for non-finite values in unused or non-geometry groups", () => {
    const nanExtrusion = dxf([], [
      "0", "CIRCLE", "8", "0", "10", "0", "20", "0", "40", "5", "210", "nan", "220", "nan", "230", "nan",
    ]);
    const r1 = sketchProfileFromDxf(nanExtrusion);
    expect(r1.outlines).toBe(1);
    expect(r1.width).toBeCloseTo(10, 4);

    const overflowZ = dxf([], [
      "0", "CIRCLE", "8", "0", "10", "0", "20", "0", "40", "5", "230", "1e400",
    ]);
    const r2 = sketchProfileFromDxf(overflowZ);
    expect(r2.outlines).toBe(1);
    expect(r2.width).toBeCloseTo(10, 4);

    const unusedBlock = dxf(
      ["0", "BLOCK", "2", "UNUSED", "10", "nan", "20", "nan", ...rect(0, 0, 5, 5), "0", "ENDBLK"],
      ["0", "CIRCLE", "8", "0", "10", "0", "20", "0", "40", "5"],
    );
    const r3 = sketchProfileFromDxf(unusedBlock);
    expect(r3.outlines).toBe(1);
    expect(r3.width).toBeCloseTo(10, 4);

    const nanUnits = dxf(
      [],
      ["0", "CIRCLE", "8", "0", "10", "0", "20", "0", "40", "5"],
      ["9", "$INSUNITS", "70", "nan"],
    );
    const r4 = sketchProfileFromDxf(nanUnits);
    expect(r4.outlines).toBe(1);
    expect(r4.width).toBeCloseTo(10, 4);
    expect(r4.unitless).toBe(true);
  });
});
