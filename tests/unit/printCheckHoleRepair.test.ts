import { describe, expect, it } from "vitest";
import { closeSmallMeshHoles } from "@/lib/meshHoleFill";
import { printCheckOpenMeshes } from "@/lib/printCheck";
import {
  applyPrintCheckHoleRepair,
  openMeshRepairLosses,
  PRINT_CHECK_MAX_FLAT_RIM_SHARE,
  repairSmallHolesInShape,
} from "@/lib/printCheckHoleRepair";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * Builds a closed 20x20x20 box mesh with its top face subdivided into an N×N grid of quads
 * (each split into 2 triangles), optionally omitting one quad (a small flat hole) or the whole
 * top face (a big intentional opening like an open cup/tray).
 */
function boxMeshPositions(options: { grid?: number; omitTopQuad?: [number, number]; omitWholeTop?: boolean } = {}): number[] {
  const s = 10; // [-10, 10] => 20x20x20, diagonal = 34.64 mm
  const n = options.grid ?? 1;
  const tris: number[] = [];
  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    tris.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const pushQuad = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]) => {
    pushTri(a, b, c);
    pushTri(a, c, d);
  };

  // Bottom face (y = -s), outward normal (0, -1, 0)
  pushQuad([-s, -s, -s], [s, -s, -s], [s, -s, s], [-s, -s, s]);

  // 4 vertical side faces — subdivide their top edge into n steps so vertices match the top grid
  const step = (2 * s) / n;
  // Front (z = +s), outward normal (0, 0, +1)
  for (let i = 0; i < n; i += 1) {
    const x0 = -s + i * step;
    const x1 = x0 + step;
    pushQuad([x0, -s, s], [x1, -s, s], [x1, s, s], [x0, s, s]);
  }
  // Back (z = -s), outward normal (0, 0, -1)
  for (let i = 0; i < n; i += 1) {
    const x0 = -s + i * step;
    const x1 = x0 + step;
    pushQuad([x1, -s, -s], [x0, -s, -s], [x0, s, -s], [x1, s, -s]);
  }
  // Right (x = +s), outward normal (+1, 0, 0)
  for (let j = 0; j < n; j += 1) {
    const z0 = -s + j * step;
    const z1 = z0 + step;
    pushQuad([s, -s, z1], [s, -s, z0], [s, s, z0], [s, s, z1]);
  }
  // Left (x = -s), outward normal (-1, 0, 0)
  for (let j = 0; j < n; j += 1) {
    const z0 = -s + j * step;
    const z1 = z0 + step;
    pushQuad([-s, -s, z0], [-s, -s, z1], [-s, s, z1], [-s, s, z0]);
  }

  // Bottom edges of the 4 sides now need matching vertices along y = -s; rebuild bottom as n×n grid too
  tris.splice(0, 18); // replace simple bottom quad
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const x0 = -s + i * step, x1 = x0 + step;
      const z0 = -s + j * step, z1 = z0 + step;
      pushQuad([x0, -s, z0], [x1, -s, z0], [x1, -s, z1], [x0, -s, z1]);
    }
  }

  // Top face (y = +s), outward normal (0, +1, 0)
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

function makeImportedShape(id: string, name: string, positions: number[], overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name,
    kind: "mesh",
    color: "#3b82f6",
    x: 5,
    z: -3,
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
      assetId: "asset-orig-stl",
    },
    ...overrides,
  };
}

describe("printCheckHoleRepair (Close small holes in Print Check)", () => {
  it("runs the hole-fill probe only when explicitly requested via probeHoleFill", () => {
    const shape = makeImportedShape("open-probe-opt", "Probe opt box", boxMeshPositions({ grid: 10, omitTopQuad: [4, 4] }));
    const withoutProbe = printCheckOpenMeshes([shape]);
    expect(withoutProbe).toHaveLength(1);
    expect(withoutProbe[0].canCloseHoles).toBeUndefined();

    const withProbe = printCheckOpenMeshes([shape], undefined, { probeHoleFill: true });
    expect(withProbe).toHaveLength(1);
    expect(withProbe[0].canCloseHoles).toBe(true);
  });

  it("closes a small flat hole within PRINT_CHECK_MAX_FLAT_RIM_SHARE, verifies closure, and drops source assetId", () => {
    // 10×10 grid => each quad is 2×2 mm, rim = 8 mm <= 0.25 * 34.64 mm (8.66 mm)
    const shape = makeImportedShape("open-small", "Small gap box", boxMeshPositions({ grid: 10, omitTopQuad: [4, 4] }));
    const openBefore = printCheckOpenMeshes([shape], undefined, { probeHoleFill: true });
    expect(openBefore).toHaveLength(1);
    expect(openBefore[0].openEdges).toBe(4);
    expect(openBefore[0].canCloseHoles).toBe(true);

    const outcome = applyPrintCheckHoleRepair([shape], openBefore);
    expect(outcome.changed).toBe(true);
    expect(outcome.closedHoles).toBe(1);
    expect(outcome.repairedIds).toEqual(["open-small"]);
    expect(outcome.uncloseableNames).toEqual([]);

    const repaired = outcome.shapes[0];
    expect(printCheckOpenMeshes([repaired])).toEqual([]);
    expect(repaired.importedMesh?.assetId).toBeUndefined();
    expect(repaired.importedMesh?.sourceFormat).toBe("json");
    expect(repaired.x).toBe(5);
    expect(repaired.z).toBe(-3);
    expect(repaired.color).toBe("#3b82f6");
  });

  it("refuses to close a big intentional opening (open-top box) and changes nothing", () => {
    // Entire top face omitted: rim = 80 mm (~231% of diagonal), far above PRINT_CHECK_MAX_FLAT_RIM_SHARE (25%)
    const cup = makeImportedShape("open-cup", "Open cup", boxMeshPositions({ grid: 4, omitWholeTop: true }));
    const openBefore = printCheckOpenMeshes([cup], undefined, { probeHoleFill: true });
    expect(openBefore).toHaveLength(1);
    expect(openBefore[0].canCloseHoles).toBeFalsy();

    const outcome = applyPrintCheckHoleRepair([cup], openBefore);
    expect(outcome.changed).toBe(false);
    expect(outcome.shapes[0]).toBe(cup);
    expect(outcome.uncloseableNames).toEqual(["Open cup"]);

    // Existing closeSmallMeshHoles without maxFlatRimShare keeps closing flat rims for booleans/existing callers.
    const pos = cup.importedMesh!.positions;
    const vertices: [number, number, number][] = [];
    const faces: [number, number, number][] = [];
    for (let i = 0; i < pos.length; i += 9) {
      const v = vertices.length;
      vertices.push([pos[i], pos[i + 1], pos[i + 2]], [pos[i + 3], pos[i + 4], pos[i + 5]], [pos[i + 6], pos[i + 7], pos[i + 8]]);
      faces.push([v, v + 1, v + 2]);
    }
    expect(closeSmallMeshHoles({ name: "cup", vertices, faces }).closed).toBe(1);
    expect(closeSmallMeshHoles({ name: "cup", vertices, faces }, undefined, PRINT_CHECK_MAX_FLAT_RIM_SHARE).closed).toBe(0);
  });

  it("refuses non-manifold meshes and changes nothing", () => {
    const closed = boxMeshPositions({ grid: 2 });
    // Add an extra stray fin triangle sharing an existing edge (3 triangles on that edge)
    const nonManifold = [...closed, -10, -10, 10, 0, -10, 10, -5, -20, 15];
    const shape = makeImportedShape("nm-1", "Non-manifold", nonManifold);
    const openBefore = printCheckOpenMeshes([shape], undefined, { probeHoleFill: true });
    expect(openBefore).toHaveLength(1);
    expect(openBefore[0].nonManifoldEdges).toBeGreaterThan(0);
    expect(openBefore[0].canCloseHoles).toBeFalsy();

    const outcome = applyPrintCheckHoleRepair([shape], openBefore);
    expect(outcome.changed).toBe(false);
    expect(outcome.shapes[0]).toBe(shape);
  });

  it("preserves painted strokes on repaired meshes via withRebasedPaint", () => {
    const shape = makeImportedShape("painted-1", "Painted box", boxMeshPositions({ grid: 10, omitTopQuad: [4, 4] }), {
      paint: [
        {
          mode: "brush",
          color: "#ef4444",
          size: [20, 20, 20],
          diameter: 4,
          path: [[0, 0, 0], [5, 0, 0]],
          normals: [[0, -1, 0], [0, -1, 0]],
        },
        {
          mode: "fill",
          color: "#22c55e",
          size: [20, 20, 20],
          point: [0, 10, 10],
          normal: [0, 0, 1],
          angle: 45,
        },
      ],
    });
    const openBefore = printCheckOpenMeshes([shape], undefined, { probeHoleFill: true });
    expect(openBefore[0].canCloseHoles).toBe(true);

    const outcome = applyPrintCheckHoleRepair([shape], openBefore);
    expect(outcome.changed).toBe(true);
    expect(outcome.losses).not.toContain("paint");
    expect(outcome.shapes[0].paint?.length).toBe(2);
    expect(outcome.shapes[0].paint?.[0].color).toBe("#ef4444");
    expect(outcome.shapes[0].paint?.[1].color).toBe("#22c55e");
    expect(printCheckOpenMeshes([outcome.shapes[0]])).toEqual([]);
  });

  it("repairs an open child inside a multicolor group in place without losing group structure or colours", () => {
    const closedChild = makeImportedShape("child-closed", "Closed part", boxMeshPositions({ grid: 2 }), { color: "#22c55e" });
    const openChild = makeImportedShape("child-open", "Open part", boxMeshPositions({ grid: 10, omitTopQuad: [4, 4] }), { color: "#f97316" });
    const bundle: WorkplaneShape = {
      ...closedChild,
      id: "bundle-1",
      name: "Multicolor pair",
      multicolor: true,
      groupedShapes: [closedChild, openChild],
      groupOperation: "union",
    };

    const openReports = printCheckOpenMeshes([closedChild, openChild], undefined, { probeHoleFill: true });
    expect(openReports).toHaveLength(1);
    expect(openReports[0].id).toBe("child-open");
    expect(openReports[0].canCloseHoles).toBe(true);

    // No group loss warned beforehand for multicolor bundles.
    expect(openMeshRepairLosses([bundle], openReports)).toEqual([]);

    const outcome = applyPrintCheckHoleRepair([bundle], openReports);
    expect(outcome.changed).toBe(true);
    expect(outcome.losses).toEqual([]);
    const repairedBundle = outcome.shapes[0];
    expect(repairedBundle.multicolor).toBe(true);
    expect(repairedBundle.groupedShapes).toHaveLength(2);
    expect(repairedBundle.groupedShapes![0]).toBe(closedChild);
    expect(repairedBundle.groupedShapes![1].color).toBe("#f97316");
    expect(printCheckOpenMeshes(repairedBundle.groupedShapes!)).toEqual([]);
  });

  it("warns beforehand when repairing an exact body or non-multicolor group loses exact form or group structure", () => {
    const exactOpen = makeImportedShape("exact-open", "Exact open", boxMeshPositions({ grid: 10, omitTopQuad: [4, 4] }), {
      cadBrep: "DBRep_DrawableShape\nTShapes 1\n*\n",
    });
    const groupOpen = makeImportedShape("group-open", "Grouped open", boxMeshPositions({ grid: 10, omitTopQuad: [4, 4] }), {
      groupedShapes: [makeImportedShape("member-1", "Member", boxMeshPositions({ grid: 2 }))],
      groupOperation: "union",
    });
    const reports = printCheckOpenMeshes([exactOpen, groupOpen], undefined, { probeHoleFill: true });
    expect(openMeshRepairLosses([exactOpen], [reports[0]])).toEqual(["exact"]);
    expect(openMeshRepairLosses([groupOpen], [reports[1]])).toEqual(["group"]);
  });

  it("leaves locked bodies untouched", () => {
    const locked = makeImportedShape("locked-1", "Locked", boxMeshPositions({ grid: 10, omitTopQuad: [4, 4] }), { locked: true });
    expect(repairSmallHolesInShape(locked)).toBeNull();
    const open = printCheckOpenMeshes([locked], undefined, { probeHoleFill: true });
    expect(open[0].canCloseHoles).toBeFalsy();
    const outcome = applyPrintCheckHoleRepair([locked], open);
    expect(outcome.changed).toBe(false);
    expect(outcome.lockedNames).toEqual(["Locked"]);
  });
});
