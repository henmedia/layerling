import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { facetedSolid } from "@/lib/facetedSolid";

let kernel: OcctKernel;

beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  kernel = await OcctKernel.init({ wasm });
});

function boxMesh(dx: number, dy: number, dz: number, s = 2) {
  const positions = [
    dx, dy, dz,
    dx + s, dy, dz,
    dx + s, dy + s, dz,
    dx, dy + s, dz,
    dx, dy, dz + s,
    dx + s, dy, dz + s,
    dx + s, dy + s, dz + s,
    dx, dy + s, dz + s,
  ];
  const indices = [
    0, 2, 1, 0, 3, 2, // -z
    4, 5, 6, 4, 6, 7, // +z
    0, 1, 5, 0, 5, 4, // -y
    3, 7, 6, 3, 6, 2, // +y
    0, 4, 7, 0, 7, 3, // -x
    1, 2, 6, 1, 6, 5, // +x
  ];
  return { positions, indices };
}

describe("Audit gp33-01: facetedSolid real OCCT kernel", () => {
  it("sews two closed shells touching at a single shared pinch vertex into a valid compound of two solids", () => {
    // Cube A: [0,2]^3; Cube B: [2,4]^3; both share the single vertex (2,2,2) at index 6.
    const a = boxMesh(0, 0, 0, 2);
    const b = boxMesh(2, 2, 2, 2);
    // Merge vertex 0 of B (2,2,2) into vertex 6 of A (2,2,2).
    const positions = [...a.positions];
    const bMap = new Map<number, number>([[0, 6]]);
    for (let i = 1; i < 8; i += 1) {
      bMap.set(i, positions.length / 3);
      positions.push(b.positions[i * 3], b.positions[i * 3 + 1], b.positions[i * 3 + 2]);
    }
    const indices = [...a.indices, ...b.indices.map((v) => bMap.get(v)!)];

    const before = kernel.shapeCount;
    const handle = facetedSolid(kernel, positions, indices);
    try {
      expect(kernel.isValid(handle)).toBe(true);
      const solids = kernel.getSubShapes(handle, "solid");
      expect(solids.length).toBe(2);
      solids.forEach((s) => kernel.release(s));
      expect(kernel.getVolume(handle)).toBeCloseTo(16, 4);
      // Only the returned compound handle remains live in the kernel.
      expect(kernel.shapeCount).toBe(before + 1);
    } finally {
      kernel.release(handle);
    }
    expect(kernel.shapeCount).toBe(before);
  });

  it("still builds a normal closed box as one valid 6-face solid and leaves no extra handles", () => {
    const a = boxMesh(0, 0, 0, 4);
    const before = kernel.shapeCount;
    const handle = facetedSolid(kernel, a.positions, a.indices);
    try {
      expect(kernel.getShapeType(handle)).toBe("solid");
      expect(kernel.isValid(handle)).toBe(true);
      expect(kernel.getVolume(handle)).toBeCloseTo(64, 4);
      const faces = kernel.getSubShapes(handle, "face");
      expect(faces.length).toBe(6);
      faces.forEach((f) => kernel.release(f));
      expect(kernel.shapeCount).toBe(before + 1);
    } finally {
      kernel.release(handle);
    }
    expect(kernel.shapeCount).toBe(before);
  });
});
