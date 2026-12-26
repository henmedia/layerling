import { describe, expect, it } from "vitest";
import { importedShapeFromObj, importedShapesFromObj } from "@/lib/objImport";

describe("audit gp5-29: objImport damaged files", () => {
  it("does not overflow centerX/centerZ to Infinity for extreme finite Float32 coordinates, and rejects Float32-overflowing fresh imports while keeping saved designs openable", () => {
    const source = [
      "v 1e38 0 1e38",
      "v 1.5e38 0 1e38",
      "v 1e38 10 1.5e38",
      "f 1 2 3",
    ].join("\n");
    const { shapes } = importedShapesFromObj("extreme.obj", source, [], { keepPosition: true });
    expect(shapes).toHaveLength(1);
    const shape = shapes[0];
    expect(Number.isFinite(shape.x)).toBe(true);
    expect(Number.isFinite(shape.z)).toBe(true);
    expect(shape.importedMesh?.positions.every((v) => Number.isFinite(Math.fround(v)))).toBe(true);

    const beyondFloat32 = [
      "v 1e308 0 1e308",
      "v 1.5e308 0 1e308",
      "v 1e308 10 1.5e308",
      "f 1 2 3",
    ].join("\n");
    expect(() => importedShapesFromObj("huge.obj", beyondFloat32, [], { keepPosition: true })).toThrow(/^OBJ /);
    const saved = importedShapeFromObj("huge.obj", beyondFloat32, true, true);
    expect(saved.importedMesh?.positions.every(Number.isFinite)).toBe(true);
  });

  it("leaves out a very long face that repeats three points, without a stack overflow or minutes of work", () => {
    const faceIndices = Array.from({ length: 150_000 }, (_, i) => (i % 3) + 1).join(" ");
    const source = [
      "v 0 0 0",
      "v 10 0 0",
      "v 0 10 0",
      `f ${faceIndices}`,
    ].join("\n");
    expect(() => importedShapesFromObj("long-face.obj", source)).toThrow("OBJ has no readable mesh geometry");
    const beside = importedShapesFromObj("long-face.obj", `${source}\nv 0 0 10\nf 1 2 4`);
    expect(beside.shapes[0].importedMesh?.triangleCount).toBe(1);
  });

  it("still reads a long face whose points are all its own", () => {
    const count = 20_000;
    const ring = Array.from({ length: count }, (_, i) => `v ${50 * Math.cos((i / count) * 2 * Math.PI)} ${50 * Math.sin((i / count) * 2 * Math.PI)} 0`);
    const { shapes } = importedShapesFromObj("ring.obj", [...ring, `f ${ring.map((_, i) => i + 1).join(" ")}`].join("\n"));
    expect(shapes[0].importedMesh?.triangleCount).toBeGreaterThan(count - 100);
  });
});
