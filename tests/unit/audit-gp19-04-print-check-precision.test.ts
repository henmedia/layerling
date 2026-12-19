import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { checkPrint, measureThinWalls, PRINT_CHECK_TOUCH_MM, printCheckMinimumWall } from "@/lib/printCheck";
import type { WorkplaneShape } from "@/types/layerling";

setManifoldAssetBase(pathToFileURL(path.resolve(__dirname, "../../apps/web/public")).href + "/");

type V = [number, number, number];

function convexMesh(points: V[], faces: number[][]) {
  const middle = points.reduce((sum, p) => [sum[0] + p[0] / points.length, sum[1] + p[1] / points.length, sum[2] + p[2] / points.length] as V, [0, 0, 0] as V);
  const indices: number[] = [];
  for (const face of faces) {
    for (let k = 1; k + 1 < face.length; k += 1) {
      const [a, b, c] = [face[0], face[k], face[k + 1]].map((index) => points[index]);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const out = (a[0] - middle[0]) * n[0] + (a[1] - middle[1]) * n[1] + (a[2] - middle[2]) * n[2];
      indices.push(...(out >= 0 ? [face[0], face[k], face[k + 1]] : [face[0], face[k + 1], face[k]]));
    }
  }
  return { positions: points.flat(), indices };
}

function boxMesh(min: V, max: V) {
  const points: V[] = [];
  for (const x of [min[0], max[0]]) for (const y of [min[1], max[1]]) for (const z of [min[2], max[2]]) points.push([x, y, z]);
  return convexMesh(points, [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]);
}

function hollowBox(size: V, wall: number) {
  const outer = boxMesh([0, 0, 0], size);
  const inner = boxMesh([wall, wall, wall], [size[0] - wall, size[1] - wall, size[2] - wall]);
  const cavity = { positions: inner.positions, indices: inner.indices.flatMap((_, index, all) => (index % 3 === 0 ? [all[index], all[index + 2], all[index + 1]] : [])) };
  const offset = outer.positions.length / 3;
  return { positions: [...outer.positions, ...cavity.positions], indices: [...outer.indices, ...cavity.indices.map((i) => i + offset)] };
}

function makeBox(id: string, width: number, depth: number, height: number, x = 0, elevation = 0, z = 0): WorkplaneShape {
  return {
    id, kind: "box", name: id, x, z, elevation, width, depth, height, rotation: 0, color: "#4a90e2",
  } as WorkplaneShape;
}

describe("Audit gp19-04: printCheck Float32 precision at macro and multi-plate coordinates", () => {
  it("does not falsely flag exact minimumWall on macro bodies or far build plates", () => {
    const macroHollow = hollowBox([5000, 5000, 5000], 0.8);
    expect(measureThinWalls(macroHollow.positions, macroHollow.indices, printCheckMinimumWall(0.4)).places).toHaveLength(0);

    const plate10Wall = boxMesh([2499.6, 0, 0], [2500.4, 20, 20]);
    expect(measureThinWalls(plate10Wall.positions, plate10Wall.indices, printCheckMinimumWall(0.4)).places).toHaveLength(0);

    const farThickWall = boxMesh([4999.2, 0, 0], [5000.8, 20, 20]);
    expect(measureThinWalls(farThickWall.positions, farThickWall.indices, printCheckMinimumWall(0.8)).places).toHaveLength(0);

    // Genuinely thin walls at the same coordinates are still detected.
    const plate10Thin = boxMesh([2499.625, 0, 0], [2500.375, 20, 20]);
    const detected = measureThinWalls(plate10Thin.positions, plate10Thin.indices, printCheckMinimumWall(0.4));
    expect(detected.places.length).toBeGreaterThan(0);
    expect(detected.places[0].thinnestMm).toBeCloseTo(0.75, 2);

    // Bodies near the origin keep their exact 1e-4 tolerance.
    const originExact = boxMesh([0, 0, 0], [0.8, 20, 20]);
    expect(measureThinWalls(originExact.positions, originExact.indices, 0.8).places).toHaveLength(0);
    const originSlightlyThin = boxMesh([0, 0, 0], [0.79, 20, 20]);
    expect(measureThinWalls(originSlightlyThin.positions, originSlightlyThin.indices, 0.8).places.length).toBeGreaterThan(0);
  });

  it("scales thin-wall findings proportionally when body and nozzle scale together", () => {
    const base = measureThinWalls(hollowBox([20, 20, 20], 0.3).positions, hollowBox([20, 20, 20], 0.3).indices, printCheckMinimumWall(0.2), { minArea: 0.1 });
    expect(base.places.length).toBeGreaterThan(0);
    for (const k of [2, 4]) {
      const m = hollowBox([20 * k, 20 * k, 20 * k], 0.3 * k);
      const scaled = measureThinWalls(m.positions, m.indices, printCheckMinimumWall(0.2 * k), { minArea: 0.1 * k * k });
      expect(scaled.places).toHaveLength(base.places.length);
      expect(scaled.places[0].thinnestMm / base.places[0].thinnestMm).toBeCloseTo(k, 3);
      expect(scaled.places[0].areaMm2 / base.places[0].areaMm2).toBeCloseTo(k * k, 2);
    }
  });

  it("does not falsely flag stacked parts separated by exact PRINT_CHECK_TOUCH_MM as floating", async () => {
    for (const h of [10, 2500]) {
      const touching = await checkPrint([
        makeBox("base", 100, 100, h, 0, 0, 0),
        makeBox("top", 50, 50, 50, 0, h + PRINT_CHECK_TOUCH_MM, 0),
      ], { nozzle: 0.4 });
      expect(touching.pieces.filter((p) => p.floating)).toHaveLength(0);

      const floating = await checkPrint([
        makeBox("base", 100, 100, h, 0, 0, 0),
        makeBox("top", 50, 50, 50, 0, h + 0.2, 0),
      ], { nozzle: 0.4 });
      expect(floating.pieces.filter((p) => p.floating)).toHaveLength(1);
    }
  });
});
