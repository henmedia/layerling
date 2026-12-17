import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { checkPrint, measureThinWalls, PRINT_CHECK_TOUCH_MM } from "@/lib/printCheck";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

function boxShape(id: string, width: number, depth: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    locked: false,
    hidden: false,
    ...extra,
  } as WorkplaneShape;
}

describe("Audit gp9-04: print check threshold edge precision", () => {
  it("does not flag a wall of exact minimumWall thickness (0.8 mm) as thin due to Float32 rounding", async () => {
    for (const x of [0, 20.4, 30.4, 50.4, 100.4]) {
      const result = await checkPrint([boxShape(`wall-${x}`, 0.8, 20, 20, { x })], { nozzle: 0.4, overhangAngle: 45 });
      expect(result.thinWalls?.places, `exact 0.8 mm wall at x=${x}`).toHaveLength(0);
    }
    // A genuinely thin 0.79 mm wall is still caught.
    const thin = await checkPrint([boxShape("wall-thin", 0.79, 20, 20, { x: 20.4 })], { nozzle: 0.4, overhangAngle: 45 });
    expect(thin.thinWalls?.places.length).toBeGreaterThan(0);
    expect(thin.thinWalls?.places[0].thinnestMm).toBeCloseTo(0.79, 3);
  });

  it("does not flag a body sitting at exact PRINT_CHECK_TOUCH_MM (0.05 mm) as floating due to Float32 rounding", async () => {
    const atEdge = await checkPrint([boxShape("at-edge", 10, 10, 10, { elevation: PRINT_CHECK_TOUCH_MM })], { nozzle: 0.4, overhangAngle: 45 });
    expect(atEdge.pieces).toHaveLength(1);
    expect(atEdge.pieces[0].onPlate).toBe(true);
    expect(atEdge.pieces[0].floating).toBe(false);

    // 0.051 mm above the plate is still floating.
    const above = await checkPrint([boxShape("above", 10, 10, 10, { elevation: PRINT_CHECK_TOUCH_MM + 0.001 })], { nozzle: 0.4, overhangAngle: 45 });
    expect(above.pieces[0].onPlate).toBe(false);
    expect(above.pieces[0].floating).toBe(true);
  });

  it("measureThinWalls directly ignores Float32-rounded exact minimumWall plates", () => {
    // Box from x = 20 to x = 20.8: Math.fround(20.8) - 20 = 0.7999992370605469 < 0.8.
    const min = [20, 0, 0];
    const max = [20.8, 20, 20];
    const pts: [number, number, number][] = [];
    for (const x of [min[0], max[0]]) for (const y of [min[1], max[1]]) for (const z of [min[2], max[2]]) pts.push([x, y, z]);
    const mid = [20.4, 10, 10];
    const indices: number[] = [];
    for (const face of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) {
      for (let k = 1; k + 1 < face.length; k += 1) {
        const [a, b, c] = [pts[face[0]], pts[face[k]], pts[face[k + 1]]];
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const out = (a[0] - mid[0]) * n[0] + (a[1] - mid[1]) * n[1] + (a[2] - mid[2]) * n[2];
        indices.push(...(out >= 0 ? [face[0], face[k], face[k + 1]] : [face[0], face[k + 1], face[k]]));
      }
    }
    expect(measureThinWalls(pts.flat(), indices, 0.8).places).toHaveLength(0);
  });
});
