import { describe, expect, it } from "vitest";
import { visibleExportShapes } from "@/lib/editorBooleans";
import { printCheckOpenMeshes } from "@/lib/printCheck";
import { applyPrintCheckHoleRepair, openMeshRepairLosses } from "@/lib/printCheckHoleRepair";
import type { WorkplaneShape } from "@/types/layerling";

function boxMeshPositions(options: { grid?: number; omitTopQuad?: [number, number] } = {}): number[] {
  const s = 10;
  const n = options.grid ?? 10;
  const step = (2 * s) / n;
  const tris: number[] = [];
  const pushQuad = (a: number[], b: number[], c: number[], d: number[]) => {
    tris.push(...a, ...b, ...c, ...a, ...c, ...d);
  };
  for (let i = 0; i < n; i += 1) {
    const x0 = -s + i * step;
    const x1 = x0 + step;
    pushQuad([x0, -s, s], [x1, -s, s], [x1, s, s], [x0, s, s]);
    pushQuad([x1, -s, -s], [x0, -s, -s], [x0, s, -s], [x1, s, -s]);
    pushQuad([s, -s, x1], [s, -s, x0], [s, s, x0], [s, s, x1]);
    pushQuad([-s, -s, x0], [-s, -s, x1], [-s, s, x1], [-s, s, x0]);
    for (let j = 0; j < n; j += 1) {
      const z0 = -s + j * step;
      const z1 = z0 + step;
      pushQuad([x0, -s, z0], [x1, -s, z0], [x1, -s, z1], [x0, -s, z1]);
      if (!options.omitTopQuad || options.omitTopQuad[0] !== i || options.omitTopQuad[1] !== j) {
        pushQuad([x0, s, z1], [x1, s, z1], [x1, s, z0], [x0, s, z0]);
      }
    }
  }
  return tris;
}

function makeImported(id: string, name: string, positions: number[], patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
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
    ...patch,
  };
}

describe("GP57-12 print check hole repair on non-multicolor bundles", () => {
  it("repairs an open child inside a plain bundle in place without group loss", () => {
    const closedChild = makeImported("child-closed", "Closed", boxMeshPositions({ grid: 2 }));
    const openChild = makeImported("child-open", "Open", boxMeshPositions({ grid: 10, omitTopQuad: [4, 4] }));
    const bundle: WorkplaneShape = {
      ...closedChild,
      id: "plain-bundle",
      name: "Plain bundle",
      importedMesh: undefined,
      groupedShapes: [closedChild, openChild],
      groupOperation: "bundle",
    };
    const expanded = visibleExportShapes([bundle]).visible;
    const reports = printCheckOpenMeshes(expanded, undefined, { probeHoleFill: true });
    expect(reports).toHaveLength(1);
    expect(reports[0].id).toBe("plain-bundle");
    expect(reports[0].canCloseHoles).toBe(true);
    expect(openMeshRepairLosses([bundle], reports)).toEqual([]);

    const outcome = applyPrintCheckHoleRepair([bundle], reports);
    expect(outcome.changed).toBe(true);
    expect(outcome.closedHoles).toBe(1);
    expect(outcome.repairedIds).toEqual(["plain-bundle"]);
    expect(outcome.uncloseableNames).toEqual([]);
    expect(outcome.losses).toEqual([]);
    expect(outcome.shapes[0].groupOperation).toBe("bundle");
    expect(outcome.shapes[0].groupedShapes).toHaveLength(2);
    expect(outcome.shapes[0].groupedShapes![0]).toBe(closedChild);
    const afterExpanded = visibleExportShapes(outcome.shapes).visible;
    expect(printCheckOpenMeshes(afterExpanded)).toEqual([]);
  });
});
