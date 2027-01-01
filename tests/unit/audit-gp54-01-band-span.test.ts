import { describe, expect, it } from "vitest";
import { paintBodiesSpan, paintBodyMatrix, paintBodySurface } from "@/lib/paintMesh";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

describe("audit gp54-01: paintBodiesSpan matches paintBodySurface without building a BVH", () => {
  const shape = (more: Partial<WorkplaneShape>): WorkplaneShape => canonicalizeShape({
    id: "s",
    name: "s",
    kind: "box",
    x: 0,
    z: 0,
    elevation: 0,
    width: 30,
    depth: 20,
    height: 40,
    rotation: 0,
    color: "#4dabf7",
    ...more,
  });

  const referenceSpan = (shapes: readonly WorkplaneShape[]) => {
    let bottom = Infinity;
    let top = -Infinity;
    for (const entry of shapes) {
      const surface = paintBodySurface(entry);
      if (!surface) continue;
      const [, a, , , , b, , , , c, , , , d] = paintBodyMatrix(entry).elements;
      for (const [x, y, z] of surface.mesh.vertices) {
        const level = a * x + b * y + c * z + d;
        if (level < bottom) bottom = level;
        if (level > top) top = level;
      }
    }
    return bottom <= top ? { bottom, top } : null;
  };

  it("gives identical bounds for upright, tilted, mirrored, scaled, and multi-body sets", () => {
    const cases: WorkplaneShape[][] = [
      [shape({ id: "upright", elevation: 5 })],
      [shape({ id: "tilted", kind: "cylinder", rotationX: 37, rotationZ: -22, elevation: 15 })],
      [shape({ id: "mirrored", rotationX: 45, mirrorX: true, mirrorY: true, elevation: 12 })],
      [shape({ id: "scaled", width: 80, depth: 12, height: 65, rotationZ: 30 })],
      [
        shape({ id: "low", elevation: -4, height: 15 }),
        shape({ id: "high", x: 50, elevation: 25, height: 30, rotationX: 50 }),
      ],
    ];
    for (const group of cases) {
      expect(paintBodiesSpan(group)).toEqual(referenceSpan(group));
    }
  });

  it("returns null for empty input and matches paintBodySurface for degenerate meshes", () => {
    expect(paintBodiesSpan([])).toBeNull();
    const empty = shape({
      id: "empty",
      kind: "mesh",
      importedMesh: { positions: [], baseWidth: 1, baseHeight: 1, baseDepth: 1, triangleCount: 0, sourceFormat: "stl" },
    });
    expect(paintBodiesSpan([empty])).toEqual(referenceSpan([empty]));
  });
});
