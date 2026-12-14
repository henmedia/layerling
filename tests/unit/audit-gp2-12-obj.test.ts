import { describe, expect, it } from "vitest";
import { importedShapeFromObj, importedShapesFromObj, parseMtlColors } from "@/lib/objImport";

describe("audit gp2-12: OBJ/MTL CR-only line endings and bounded header detection", () => {
  it("parses an OBJ with classic CR-only line endings", () => {
    const crObj = [
      "# comment",
      "v 0 0 0",
      "v 10 0 0",
      "v 0 20 0",
      "v 0 0 5",
      "f 1 2 3",
      "f 1 2 4",
    ].join("\r");
    const shape = importedShapeFromObj("cr.obj", crObj);
    expect(shape.importedMesh?.triangleCount).toBe(2);
    expect(shape.width).toBeCloseTo(10, 6);
    expect(shape.height).toBeCloseTo(20, 6);
    expect(shape.depth).toBeCloseTo(5, 6);
  });

  it("parses an MTL with classic CR-only line endings", () => {
    const crMtl = [
      "# material",
      "newmtl red",
      "Kd 1 0 0",
      "newmtl blue",
      "Kd 0 0 1",
    ].join("\r");
    const colors = parseMtlColors(crMtl);
    expect(colors.get("red")).toBe("#ff0000");
    expect(colors.get("blue")).toBe("#0000ff");
  });

  it("does not flip axes when a mid-file comment mentions Layerling OBJ export or Z-up", () => {
    // Tall along Y (height 30), thin along Z (depth 5). Without Z-up flip, height stays 30.
    const obj = [
      "# Third-party exporter",
      "v 0 0 0",
      "v 10 0 0",
      "v 0 30 5",
      "# Layerling OBJ export",
      "# Z-up, millimetres",
      "f 1 2 3",
    ].join("\n");
    const result = importedShapesFromObj("third.obj", obj);
    expect(result.shapes[0].height).toBeCloseTo(30, 6);
    expect(result.shapes[0].depth).toBeCloseTo(5, 6);
    expect(result.shapes[0].importedMesh?.sourceFormat).toBe("obj");
  });

  it("still detects Layerling Z-up header with CR-only line endings and UTF-8 BOM", () => {
    const obj = [
      "\uFEFF# Layerling OBJ export",
      "# Z-up, millimetres",
      "v 0 0 0",
      "v 10 0 0",
      "v 0 5 30",
      "f 1 2 3",
    ].join("\r");
    const result = importedShapesFromObj("own.obj", obj);
    // Z-up (0, 5, 30) -> Layerling Y-up (0, 30, -5), so height = 30, depth = 5.
    expect(result.shapes[0].height).toBeCloseTo(30, 6);
    expect(result.shapes[0].depth).toBeCloseTo(5, 6);
  });
});
