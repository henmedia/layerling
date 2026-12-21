import { describe, expect, it } from "vitest";
import { MIN_MESH_EXTENT, repairClampedMeshBase, reportedMeshExtent } from "@/lib/importedMeshBase";
import type { WorkplaneShape } from "@/types/layerling";

function thinImportedShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "mesh-1",
    kind: "importedMesh",
    name: "Thin sheet",
    color: "#cccccc",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 10,
    height: 1,
    rotation: 0,
    importedMesh: {
      baseWidth: 20,
      baseHeight: 1,
      baseDepth: 10,
      positions: [0, 0, 0, 20, 0, 0, 0, 0.5, 10],
    },
    ...overrides,
  } as WorkplaneShape;
}

describe("audit gp22-05: importedMeshBase", () => {
  it("reports real extent at or above MIN_MESH_EXTENT and 1 below or non-finite", () => {
    expect(reportedMeshExtent(MIN_MESH_EXTENT)).toBe(MIN_MESH_EXTENT);
    expect(reportedMeshExtent(0.76)).toBe(0.76);
    expect(reportedMeshExtent(0)).toBe(1);
    expect(reportedMeshExtent(MIN_MESH_EXTENT / 2)).toBe(1);
    expect(reportedMeshExtent(Number.NaN)).toBe(1);
  });

  it("repairs a clamped base axis and scales shape dimensions proportionally", () => {
    const shape = thinImportedShape({ height: 2 });
    const repaired = repairClampedMeshBase(shape);
    expect(repaired.importedMesh?.baseHeight).toBeCloseTo(0.5);
    expect(repaired.height).toBeCloseTo(1);
    expect(repaired.width).toBe(20);
    expect(repaired.depth).toBe(10);
    expect(repaired.size).toBe(20);
    // Already repaired: returns same object reference.
    expect(repairClampedMeshBase(repaired)).toBe(repaired);
  });

  it("does not produce NaN size when width and depth are both 0", () => {
    const shape = thinImportedShape({ width: 0, depth: 0, size: 12 });
    const repaired = repairClampedMeshBase(shape);
    expect(Number.isFinite(repaired.size)).toBe(true);
    expect(repaired.size).toBe(12);
    expect(repaired.height).toBeCloseTo(0.5);
  });
});
