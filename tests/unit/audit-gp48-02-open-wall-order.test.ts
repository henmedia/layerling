import { describe, expect, it } from "vitest";
import { clipConvex, openWallCells, type OpenWallSeed, type ShellOpenWall } from "@/lib/openWallCells";
import type { Vec3 } from "@/lib/editorMeshCore";

/**
 * Regression test for GP48-02: extracting openWallCells.ts from shellOpenWall.ts moved the inward `depth` clip
 * after the open-side `rims` clips, changing the vertex order of every rim-touched cell (and thus Manifold.hull's
 * triangle order on hollowed bodies made with 1.219.0). Without `options.depthAt`, `depth` must clip before `rims`.
 */
describe("openWallCells 1.219.0 clip order preservation", () => {
  it("clips inward depth before rim planes when options.depthAt is omitted", () => {
    const outer = { min: [0, 0, 0] as Vec3, max: [40, 30, 40] as Vec3 };
    const settings: ShellOpenWall = { cell: 10, web: 2, seed: 1 };
    const seeds: OpenWallSeed[] = [
      { point: [20, 6, 40], normal: [0, 0, 1] },
      { point: [10, 6, 40], normal: [0, 0, 1] },
      { point: [30, 6, 40], normal: [0, 0, 1] },
      { point: [20, 16, 40], normal: [0, 0, 1] },
    ];
    const depth = 4;
    const cells = openWallCells(seeds, settings, outer, depth, ["bottom", "top"]);
    expect(cells.length).toBeGreaterThan(0);

    // Recompute seed 0's cell with the exact 1.219.0 plane order: bisectors -> depth -> rims.
    const reach = settings.cell * 2;
    const x0 = outer.min[0] - reach, y0 = outer.min[1] - reach, z0 = outer.min[2] - reach;
    const x1 = outer.max[0] + reach, y1 = outer.max[1] + reach, z1 = outer.max[2] + reach;
    let faces: Vec3[][] = [
      [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]],
      [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]],
      [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
      [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]],
      [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
      [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]],
    ];
    const s0 = seeds[0];
    const others = seeds.slice(1).map((o) => {
      const dx = o.point[0] - s0.point[0], dy = o.point[1] - s0.point[1], dz = o.point[2] - s0.point[2];
      const d = Math.hypot(dx, dy, dz);
      return { o, d, n: [dx / d, dy / d, dz / d] as Vec3 };
    }).sort((a, b) => a.d - b.d);
    for (const { o, n } of others) {
      const mid: Vec3 = [(s0.point[0] + o.point[0]) / 2, (s0.point[1] + o.point[1]) / 2, (s0.point[2] + o.point[2]) / 2];
      faces = clipConvex(faces, n, n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] - settings.web / 2);
    }
    // 1.219.0 order: depth FIRST, then bottom rim, then top rim.
    faces = clipConvex(faces, [0, 0, -1], -s0.point[2] + depth);
    faces = clipConvex(faces, [0, -1, 0], -outer.min[1] - settings.web);
    faces = clipConvex(faces, [0, 1, 0], outer.max[1] - settings.web);
    const expected: Vec3[] = [];
    for (const f of faces) {
      for (const p of f) {
        if (!expected.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-7)) expected.push(p);
      }
    }
    // Exact corner order and coordinates must match 1.219.0 bit-for-bit.
    expect(cells[0]).toEqual(expected);
  });
});
