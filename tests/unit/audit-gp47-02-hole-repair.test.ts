import { describe, expect, it } from "vitest";
import { applyPrintCheckHoleRepair } from "@/lib/printCheckHoleRepair";
import type { WorkplaneShape } from "@/types/layerling";

function boxMeshPositions(options: { grid?: number; omitTopQuad?: [number, number]; omitWholeTop?: boolean } = {}): number[] {
  const s = 10;
  const n = options.grid ?? 1;
  const tris: number[] = [];
  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    tris.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const pushQuad = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]) => {
    pushTri(a, b, c);
    pushTri(a, c, d);
  };
  const step = (2 * s) / n;
  for (let i = 0; i < n; i += 1) {
    const x0 = -s + i * step, x1 = x0 + step;
    pushQuad([x0, -s, s], [x1, -s, s], [x1, s, s], [x0, s, s]);
    pushQuad([x1, -s, -s], [x0, -s, -s], [x0, s, -s], [x1, s, -s]);
  }
  for (let j = 0; j < n; j += 1) {
    const z0 = -s + j * step, z1 = z0 + step;
    pushQuad([s, -s, z1], [s, -s, z0], [s, s, z0], [s, s, z1]);
    pushQuad([-s, -s, z0], [-s, -s, z1], [-s, s, z1], [-s, s, z0]);
  }
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const x0 = -s + i * step, x1 = x0 + step;
      const z0 = -s + j * step, z1 = z0 + step;
      pushQuad([x0, -s, z0], [x1, -s, z0], [x1, -s, z1], [x0, -s, z1]);
    }
  }
  if (!options.omitWholeTop) {
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) {
        if (options.omitTopQuad && options.omitTopQuad[0] === i && options.omitTopQuad[1] === j) continue;
        const x0 = -s + i * step, x1 = x0 + step;
        const z0 = -s + j * step, z1 = z0 + step;
        pushQuad([x0, s, z1], [x1, s, z1], [x1, s, z0], [x0, s, z0]);
      }
    }
  }
  return tris;
}

function makeImportedShape(id: string, name: string, positions: number[]): WorkplaneShape {
  return {
    id,
    name,
    kind: "mesh",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    locked: false,
    hidden: false,
    importedMesh: {
      positions,
      baseWidth: 20,
      baseDepth: 20,
      baseHeight: 20,
      triangleCount: Math.floor(positions.length / 9),
      sourceFormat: "stl",
    },
  };
}

describe("Audit gp47-02: printCheckHoleRepair nested multicolor verification", () => {
  it("leaves a nested multicolor bundle untouched when a grandchild remains uncloseable", () => {
    const closeableGrandchild = makeImportedShape("gc-closeable", "Closeable part", boxMeshPositions({ grid: 10, omitTopQuad: [4, 4] }));
    const uncloseableGrandchild = makeImportedShape("gc-open", "Open cup", boxMeshPositions({ grid: 1, omitWholeTop: true }));

    const innerBundle: WorkplaneShape = {
      id: "inner-bundle",
      name: "Inner bundle",
      kind: "box",
      color: "#3b82f6",
      x: 0,
      z: 0,
      elevation: 0,
      size: 20,
      width: 20,
      depth: 20,
      height: 20,
      rotation: 0,
      rotationX: 0,
      rotationZ: 0,
      locked: false,
      hidden: false,
      multicolor: true,
      groupedShapes: [closeableGrandchild, uncloseableGrandchild],
    };

    const outerBundle: WorkplaneShape = {
      ...innerBundle,
      id: "outer-bundle",
      name: "Outer bundle",
      groupedShapes: [innerBundle],
    };

    const outcome = applyPrintCheckHoleRepair([outerBundle], [
      {
        id: "outer-bundle",
        name: "Outer bundle",
        openEdges: 8,
        nonManifoldEdges: 0,
        box: { min: [-10, -10, -10], max: [10, 10, 10] },
        canCloseHoles: true,
      },
    ]);

    expect(outcome.changed).toBe(false);
    expect(outcome.repairedIds).toEqual([]);
    expect(outcome.uncloseableNames).toEqual(["Outer bundle"]);
  });
});
