import { describe, expect, it } from "vitest";
import { importedShapeFromObj, importedShapesFromObj } from "@/lib/objImport";

describe("audit gp7-05: objImport fast path equivalence", () => {
  it("handles triangles, quads, normals, negative indices, comments, vertex colors, and CRLF identically", () => {
    const obj = [
      "# Layerling OBJ export",
      "# Z-up, millimetres",
      "o bodyA",
      "v 0 0 0 1 0 0",
      "v 10 0 0 1 0 0",
      "v 10 10 0 1 0 0",
      "v 0 10 0 1 0 0",
      "v 0 0 5 0 1 0",
      "v 10 0 5 0 1 0",
      "v 10 10 5 0 1 0",
      "vn 0 0 1",
      "vn 0.3 0.4 0.5",
      "f 1//1 2//1 3//1 4//1 # quad face",
      "f -3//2 -2//2 -1//2",
      "f 1/1/1 2/2/1 3/3/1",
      "f 1 1 2 # degenerate consecutive duplicate",
    ].join("\r\n");

    const multi = importedShapesFromObj("test.obj", obj);
    expect(multi.split).toBe(true);
    expect(multi.shapes).toHaveLength(2);
    expect(multi.shapes[0].color).toBe("#ff0000");
    expect(multi.shapes[1].color).toBe("#00ff00");
    expect(multi.shapes[0].importedMesh?.triangleCount).toBe(3);
    expect(multi.shapes[1].importedMesh?.triangleCount).toBe(1);
    expect(multi.shapes[0].importedMesh?.normals?.length).toBe(multi.shapes[0].importedMesh?.positions.length);
    expect(multi.shapes[1].importedMesh?.normals?.length).toBe(multi.shapes[1].importedMesh?.positions.length);

    // Single-shape path
    const single = importedShapeFromObj("test.obj", obj);
    expect(single.importedMesh?.triangleCount).toBe(4);
    expect(single.width).toBeCloseTo(10, 6);
    expect(single.depth).toBeCloseTo(10, 6);
    expect(single.height).toBeCloseTo(5, 6);
  });

  it("flips triangle winding when geometric normal opposes OBJ vertex normals", () => {
    const obj = [
      "v 0 0 0",
      "v 10 0 0",
      "v 0 10 0",
      "vn 0 0 -1",
      "f 1//1 2//1 3//1",
    ].join("\n");
    const shape = importedShapeFromObj("flip.obj", obj);
    const pos = shape.importedMesh!.positions;
    // Original (0,0,0) -> (10,0,0) -> (0,10,0) has +Z normal; vn is -Z, so corners 2 and 3 swap.
    expect(pos[3]).toBeCloseTo(-5, 6); // (0,10,0) centered x = -5
    expect(pos[4]).toBeCloseTo(10, 6);
    expect(pos[6]).toBeCloseTo(5, 6); // (10,0,0) centered x = +5
    expect(pos[7]).toBeCloseTo(0, 6);
  });
});
