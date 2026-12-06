import { describe, expect, it } from "vitest";
import { importedShapeFromTriangleSoup } from "@/lib/stlImport";

/**
 * importedShapeFromTriangleSoup reads the numbers without a Float32 buffer and a geometry round them now (Antigravity
 * round 21): every number still counts as it did in Float32, the box is that of those numbers, and a corner that is no
 * number still leaves the mesh without a box.
 */
describe("a triangle soup read without a geometry", () => {
  it("rounds every position and normal as a Float32 buffer did, the box included", () => {
    const raw = [0.1, 0.2, 0.3, 10.123456789, 0.2, 0.3, 0.1, 5.987654321, -2.000000001];
    const normals = [0.333333333, 0.666666666, 0.1, 0, 1, 0, 1e-9, 0, 0.7071067811865476];
    const shape = importedShapeFromTriangleSoup("soup.obj", raw, normals, "obj", { keepPosition: true });
    const f = Math.fround;
    const minX = Math.min(f(0.1), f(10.123456789)), maxX = Math.max(f(0.1), f(10.123456789));
    const minY = f(0.2), maxY = f(5.987654321);
    const minZ = f(-2.000000001), maxZ = f(0.3);
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    expect(shape.importedMesh!.positions).toEqual([
      f(0.1) - cx, f(0.2) - minY, f(0.3) - cz,
      f(10.123456789) - cx, f(0.2) - minY, f(0.3) - cz,
      f(0.1) - cx, f(5.987654321) - minY, f(-2.000000001) - cz,
    ]);
    expect(shape.importedMesh!.normals).toEqual(normals.map(f));
    expect(shape.x).toBe(cx);
    expect(shape.z).toBe(cz);
    expect(shape.elevation).toBe(minY);
    expect(shape.importedMesh!.triangleCount).toBe(1);
  });

  it("keeps no normals that do not match the positions", () => {
    const shape = importedShapeFromTriangleSoup("soup.obj", [0, 0, 0, 1, 0, 0, 0, 1, 0], [0, 0, 1], "obj");
    expect(shape.importedMesh!.normals).toBeUndefined();
  });

  it("refuses a soup without size, or with a corner that is no number", () => {
    expect(() => importedShapeFromTriangleSoup("empty.stl", [], undefined)).toThrow("STL geometry is empty");
    expect(() => importedShapeFromTriangleSoup("dot.stl", [1, 1, 1, 1, 1, 1, 1, 1, 1], undefined)).toThrow("STL geometry is empty");
    expect(() => importedShapeFromTriangleSoup("nan.stl", [0, 0, 0, 1, 0, 0, 0, 1, Number.NaN], undefined)).toThrow("STL geometry is empty");
  });
});
