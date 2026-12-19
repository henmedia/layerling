import { describe, expect, it } from "vitest";
import { DxfImportError, sketchProfileFromDxf } from "@/lib/dxfImport";

const dxf = (blocks: string[], entities: string[]) => [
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

  it("rejects non-finite coordinates instead of turning them into 0", () => {
    const nanCircle = dxf([], [...rect(0, 0, 10, 10), "0", "CIRCLE", "8", "0", "10", "NaN", "20", "0", "40", "5"]);
    expect(() => sketchProfileFromDxf(nanCircle)).toThrow(DxfImportError);

    const infPoly = dxf([], [
      "0", "LWPOLYLINE", "8", "0", "70", "1",
      "10", "Infinity", "20", "0", "10", "10", "20", "0", "10", "10", "20", "10", "10", "0", "20", "10",
    ]);
    expect(() => sketchProfileFromDxf(infPoly)).toThrow(DxfImportError);
  });
});
