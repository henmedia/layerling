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

// Discussion #2499: an open wall that prints without supports.
describe("cells with a pointed top", () => {
  // A wall standing up, 100 by 80 mm, facing the front.
  const wall: MeshData = { name: "wall", vertices: [[0, 0, 0], [100, 0, 0], [100, 80, 0], [0, 80, 0]], faces: [[0, 1, 2], [0, 2, 3]] };
  const box = { min: [0, 0, -3] as Vec3, max: [100, 80, 0] as Vec3 };

  // Seen face on, nothing above the cell is flatter than 45 degrees: every corner lies below the two 45-degree lines
  // through the highest corner, so each edge of the cell's top rises or falls at least as steeply as they do.
  const flatTops = (cells: Vec3[][]) => cells.filter((corners) => {
    const top = corners.reduce((best, p) => (p[1] > best[1] ? p : best));
    return corners.some((p) => top[1] - p[1] < Math.abs(top[0] - p[0]) - 1e-6);
  }).length;

  it("keeps the setting only when it is switched on", () => {
    expect(normalizeShellOpenWall({ supportFree: true })).toEqual({ cell: 12, web: 2.5, seed: 1, supportFree: true });
    expect(normalizeShellOpenWall({ supportFree: false })).toEqual({ cell: 12, web: 2.5, seed: 1 });
  });

  it("gives every cell of a standing wall a top no flatter than 45 degrees", () => {
    for (const seed of [1, 2, 3]) {
      const settings = { cell: 10, web: 2, seed };
      const seeds = openWallSeeds(wall, settings);
      const plain = openWallCells(seeds, settings, box, 4);
      const pointed = openWallCells(seeds, { ...settings, supportFree: true }, box, 4);
      // Voronoi cells as they are have flat tops; with the setting none is left, and no cell is lost.
      expect(flatTops(plain)).toBeGreaterThan(0);
      expect(flatTops(pointed)).toBe(0);
      expect(pointed.length).toBe(plain.length);
    }
  });

  it("only makes the cells smaller, so the bars keep their width", () => {
    const settings = { cell: 10, web: 2, seed: 4 };
    const seeds = openWallSeeds(wall, settings);
    const plain = openWallCells(seeds, settings, box, 4);
    const pointed = openWallCells(seeds, { ...settings, supportFree: true }, box, 4);
    pointed.forEach((corners, index) => {
      const xs = plain[index].map((p) => p[0]), ys = plain[index].map((p) => p[1]);
      for (const [x, y] of corners) {
        expect(x).toBeGreaterThanOrEqual(Math.min(...xs) - 1e-6);
        expect(x).toBeLessThanOrEqual(Math.max(...xs) + 1e-6);
        expect(y).toBeLessThanOrEqual(Math.max(...ys) + 1e-6);
      }
      // A good part of each opening stays open.
      const height = (list: Vec3[]) => Math.max(...list.map((p) => p[1])) - Math.min(...list.map((p) => p[1]));
      expect(height(corners)).toBeGreaterThan(height(plain[index]) * 0.4);
    });
  });

  it("leaves the cells of a wall lying flat as they are", () => {
    const plate: MeshData = { name: "plate", vertices: [[0, 0, 0], [100, 0, 0], [100, 0, 100], [0, 0, 100]], faces: [[0, 2, 1], [0, 3, 2]] };
    const settings = { cell: 10, web: 2, seed: 5 };
    const seeds = openWallSeeds(plate, settings);
    const flatBox = { min: [0, -3, 0] as Vec3, max: [100, 0, 100] as Vec3 };
    expect(openWallCells(seeds, { ...settings, supportFree: true }, flatBox, 4)).toEqual(openWallCells(seeds, settings, flatBox, 4));
  });
});
