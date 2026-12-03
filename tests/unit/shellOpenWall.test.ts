import { describe, expect, it } from "vitest";
import { clipConvex, normalizeShellOpenWall, openWallCells, openWallSeeds } from "@/lib/shellOpenWall";
import { shellPreviewKey } from "@/lib/shellPreview";
import type { MeshData, Vec3 } from "@/lib/editorMeshCore";

// Discussion #1880: an open wall of Voronoi cells for any hollowed body.
describe("open wall settings", () => {
  it("keeps the settings in their ranges and leaves room for an opening in every cell", () => {
    expect(normalizeShellOpenWall(null)).toBeNull();
    expect(normalizeShellOpenWall({})).toEqual({ cell: 12, web: 2.5, seed: 1 });
    expect(normalizeShellOpenWall({ cell: 1, web: 0.1, seed: 0 })).toEqual({ cell: 4, web: 0.8, seed: 1 });
    // The web is never more than 0.6 times the cell.
    expect(normalizeShellOpenWall({ cell: 10, web: 9 })?.web).toBeCloseTo(6, 6);
    expect(normalizeShellOpenWall({ cell: 500, seed: 3.6 })).toEqual({ cell: 60, web: 2.5, seed: 4 });
  });

  it("makes another preview for another open wall", () => {
    const base = { thickness: 2, openings: "none", edges: "round" };
    expect(shellPreviewKey("body", base)).toBe(shellPreviewKey("body", { ...base, openWall: null }));
    expect(shellPreviewKey("body", { ...base, openWall: { cell: 12, web: 2, seed: 1 } })).not.toBe(shellPreviewKey("body", { ...base, openWall: { cell: 12, web: 2, seed: 2 } }));
  });
});

describe("cutting a convex block", () => {
  const cube = (): Vec3[][] => [
    [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]],
    [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
    [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
    [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
    [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]],
  ];

  it("cuts a cube in half and closes the cut", () => {
    const half = clipConvex(cube(), [1, 0, 0], 0.5);
    expect(half.length).toBe(6);
    const xs = half.flat().map((p) => p[0]);
    expect(Math.max(...xs)).toBeCloseTo(0.5, 9);
  });

  it("cuts off a corner as a new triangle", () => {
    const n: Vec3 = [1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3)];
    const cut = clipConvex(cube(), n, 2.5 / Math.sqrt(3));
    expect(cut.length).toBe(7);
    expect(cut.some((face) => face.length === 3)).toBe(true);
  });

  it("leaves nothing when the whole block is on the far side", () => {
    expect(clipConvex(cube(), [1, 0, 0], -1)).toEqual([]);
  });
});

describe("seeds and cells on a flat plate", () => {
  // A plate 100 by 100 mm, its top at y = 0, as two triangles facing up.
  const plate: MeshData = { name: "plate", vertices: [[0, 0, 0], [100, 0, 0], [100, 0, 100], [0, 0, 100]], faces: [[0, 2, 1], [0, 3, 2]] };

  it("spreads the seeds about a cell apart and gives the same ones for the same number", () => {
    const settings = { cell: 10, web: 2, seed: 5 };
    const seeds = openWallSeeds(plate, settings);
    // About one seed per cell of area.
    expect(seeds.length).toBeGreaterThan(70);
    expect(seeds.length).toBeLessThan(160);
    for (const a of seeds) {
      for (const b of seeds) if (a !== b) expect(Math.hypot(a.point[0] - b.point[0], a.point[2] - b.point[2])).toBeGreaterThanOrEqual(8.5 - 1e-9);
    }
    expect(openWallSeeds(plate, settings)).toEqual(seeds);
    expect(openWallSeeds(plate, { ...settings, seed: 6 })).not.toEqual(seeds);
  });

  it("leaves a bar of the web's width between neighbouring cells and keeps the cells to their depth", () => {
    const settings = { cell: 10, web: 2, seed: 5 };
    const seeds = openWallSeeds(plate, settings);
    const cells = openWallCells(seeds, settings, { min: [0, -3, 0], max: [100, 0, 100] }, 4);
    expect(cells.length).toBe(seeds.length);
    // Every corner of a cell is at least half the web nearer its own seed than any other seed is, measured across the bisector.
    cells.forEach((corners, index) => {
      const own = seeds[index].point;
      for (const corner of corners) {
        expect(corner[1]).toBeGreaterThanOrEqual(-4 - 1e-6);
        for (const other of seeds) {
          if (other === seeds[index]) continue;
          const d = Math.hypot(other.point[0] - own[0], other.point[1] - own[1], other.point[2] - own[2]);
          if (d > 30) continue;
          const toward = ((corner[0] - own[0]) * (other.point[0] - own[0]) + (corner[1] - own[1]) * (other.point[1] - own[1]) + (corner[2] - own[2]) * (other.point[2] - own[2])) / d;
          expect(toward).toBeLessThanOrEqual(d / 2 - settings.web / 2 + 1e-6);
        }
      }
    });
  });

  it("keeps the cells clear of the rim of an open side", () => {
    const settings = { cell: 10, web: 2, seed: 1 };
    // A wall standing up, 40 mm high, open at its top.
    const wall: MeshData = { name: "wall", vertices: [[0, 0, 0], [100, 0, 0], [100, 40, 0], [0, 40, 0]], faces: [[0, 1, 2], [0, 2, 3]] };
    const seeds = openWallSeeds(wall, settings, ["top"]);
    const cells = openWallCells(seeds, settings, { min: [0, 0, -3], max: [100, 40, 0] }, 4, ["top"]);
    expect(cells.length).toBeGreaterThan(0);
    for (const corner of cells.flat()) expect(corner[1]).toBeLessThanOrEqual(38 + 1e-6);
  });
});
