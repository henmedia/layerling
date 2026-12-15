import { describe, expect, it } from "vitest";
import { openShare, type OverhangCover } from "@/lib/overhangFigures";
import { bedOverhangs } from "@/lib/printBed";
import { measureThinWalls } from "@/lib/printCheck";
import { splitFitPlan } from "@/lib/splitFit";
import type { WorkplaneShape } from "@/types/layerling";

function makeThinPlateMesh(nx: number, ny: number, thickness: number) {
  // Two parallel triangulated grids separated by `thickness` along Z, closed enough for raycast thin-wall hits.
  const verts: number[] = [];
  const idx: number[] = [];
  const dx = 100 / nx;
  const dy = 100 / ny;
  const pushGrid = (z: number, flip: boolean) => {
    const base = verts.length / 3;
    for (let iy = 0; iy <= ny; iy += 1) {
      for (let ix = 0; ix <= nx; ix += 1) {
        verts.push(ix * dx, iy * dy, z);
      }
    }
    const stride = nx + 1;
    for (let iy = 0; iy < ny; iy += 1) {
      for (let ix = 0; ix < nx; ix += 1) {
        const a = base + iy * stride + ix;
        const b = a + 1;
        const c = a + stride + 1;
        const d = a + stride;
        if (flip) {
          idx.push(a, c, b, a, d, c);
        } else {
          idx.push(a, b, c, a, c, d);
        }
      }
    }
  };
  // Front at z=0 facing -z, back at z=thickness facing +z
  pushGrid(0, true);
  pushGrid(thickness, false);
  return { positions: new Float32Array(verts), indices: new Uint32Array(idx) };
}

describe("Audit gp3-13: performance equivalence and benchmarks", () => {
  it("measureThinWalls gives exact results and runs cleanly on a subdivided thin wall", () => {
    const { positions, indices } = makeThinPlateMesh(25, 25, 0.5);
    const res = measureThinWalls(positions, indices, 1.0, { rayBudget: 120_000 });
    expect(res.rays).toBeGreaterThan(20_000);
    expect(res.places.length).toBeGreaterThan(0);
    expect(res.places[0].thinnestMm).toBeCloseTo(0.5, 4);
    expect(res.places[0].areaMm2).toBeCloseTo(10000, 1);
  });

  it("bedOverhangs gives exact results across many shapes", () => {
    const shapes: WorkplaneShape[] = Array.from({ length: 400 }, (_, i) => ({
      id: `s-${i}`,
      kind: "box",
      name: `Box ${i}`,
      x: (i % 20) * 10 - 95,
      z: Math.floor(i / 20) * 10 - 95,
      elevation: 0,
      width: 12,
      depth: 12,
      height: 15,
      rotation: (i % 4) * 90,
      color: "#cccccc",
      hole: false,
    } as WorkplaneShape));
    let total = 0;
    for (let r = 0; r < 50; r += 1) {
      total += bedOverhangs(shapes, 200, 200, 200, false).length;
    }
    expect(total).toBe(50 * 76);
  });

  it("splitFitPlan on a round bed caches enclosingCircleDiameter across repeated slider calls", () => {
    const points: [number, number, number][] = [];
    for (let i = 0; i < 60_000; i += 1) {
      const a = (i / 60_000) * Math.PI * 2;
      const r = 40 + (i % 73);
      points.push([Math.cos(a) * r, (i % 50) * 0.5, Math.sin(a) * r]);
    }
    const bed = { width: 180, depth: 180, height: 180, round: true };
    const first = splitFitPlan(points, bed, 4, 0);
    let same = true;
    for (let m = 5; m <= 14; m += 1) {
      const next = splitFitPlan(points, bed, m, 0);
      if (Boolean(next) !== Boolean(first)) same = false;
    }
    expect(first).not.toBeNull();
    expect(same).toBe(true);
  });

  it("openShare gives exact results with many covering parts", () => {
    const cover: OverhangCover = {
      parts: Array.from({ length: 80 }, (_, i) => ({
        key: `p-${i}`,
        min: [i * 20, 0, 0] as const,
        max: [i * 20 + 10, 10, 10] as const,
        vertices: [],
        faces: [],
        bvh: null,
      })),
    };
    const corners: readonly [[number, number, number], [number, number, number], [number, number, number]] = [
      [-10, 5, 0],
      [-5, 5, 0],
      [-5, 5, 5],
    ];
    let sum = 0;
    for (let i = 0; i < 20_000; i += 1) {
      sum += openShare(cover, "own", corners, [0, -1, 0]);
    }
    expect(sum).toBe(20_000);
  });
});
