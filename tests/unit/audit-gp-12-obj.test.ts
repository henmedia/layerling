import { describe, expect, it } from "vitest";
import { importedShapesFromObj } from "@/lib/objImport";

describe("audit gp-12: OBJ UTF-8 BOM header detection", () => {
  const tinkercadObj = [
    "# Object Export From Tinkercad",
    "v 0 0 0",
    "v 10 0 0",
    "v 0 20 0",
    "v 0 0 30",
    "f 1 2 3",
    "f 1 2 4",
  ].join("\n");

  const layerlingZUpObj = [
    "# Layerling OBJ export",
    "# Z-up, millimetres",
    "v 0 0 0",
    "v 10 0 0",
    "v 0 20 0",
    "v 0 0 30",
    "f 1 2 3",
    "f 1 2 4",
  ].join("\n");

  it("keeps Z-up orientation for Tinkercad OBJ with leading UTF-8 BOM", () => {
    const plain = importedShapesFromObj("part.obj", tinkercadObj).shapes[0];
    const withBom = importedShapesFromObj("part.obj", `\uFEFF${tinkercadObj}`).shapes[0];
    expect(withBom.width).toBe(plain.width);
    expect(withBom.depth).toBe(plain.depth);
    expect(withBom.height).toBe(plain.height);
    expect(withBom.height).toBe(30);
    expect(withBom.depth).toBe(20);
  });

  it("keeps Z-up orientation for Layerling OBJ export with leading UTF-8 BOM", () => {
    const plain = importedShapesFromObj("part.obj", layerlingZUpObj).shapes[0];
    const withBom = importedShapesFromObj("part.obj", `\uFEFF${layerlingZUpObj}`).shapes[0];
    expect(withBom.width).toBe(plain.width);
    expect(withBom.depth).toBe(plain.depth);
    expect(withBom.height).toBe(plain.height);
    expect(withBom.height).toBe(30);
    expect(withBom.depth).toBe(20);
  });
});
