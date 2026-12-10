import { describe, expect, it } from "vitest";
import { cableChannelShapeFields, cableGrid, findCableChannel, levelCableEnd, normalizeCableOptions, sampleDistance, type CableChannelPath, type Vec3 } from "@/lib/cableChannel";
import { meshForShape } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** A box's triangles in the world, nine numbers each: x, z the middle of its footprint, y its bottom. */
function boxTriangles(x: number, y: number, z: number, width: number, height: number, depth: number): number[] {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  const shape = canonicalizeShape({ ...makeShapeFromAsset(asset, { x, z }), x, z, elevation: y, width, depth, height, size: Math.max(width, depth) });
  const mesh = meshForShape(shape);
  return mesh.faces.flatMap((face) => face.flatMap((index) => mesh.vertices[index]));
}
const close = (a: Vec3, b: Vec3, tolerance: number) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= tolerance;

/** The channel's tube as Layerling draws it: its mesh from the shape fields, in the world. */
function tubeMesh(path: CableChannelPath) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "bentTube")!;
  const shape = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...cableChannelShapeFields(path) } as WorkplaneShape);
  return meshForShape(shape).vertices as Vec3[];
}

describe("the cable channel's grid", () => {
  it("knows inside from outside and how far each point is from the hull", () => {
    const grid = cableGrid(boxTriangles(0, 0, 0, 40, 30, 20))!;
    expect(grid).not.toBeNull();
    // The middle of a 40 x 30 x 20 box is 10 mm from its nearest faces, the front and back.
    expect(sampleDistance(grid, [0, 15, 0])).toBeGreaterThan(9);
    expect(sampleDistance(grid, [0, 15, 0])).toBeLessThan(11);
    expect(sampleDistance(grid, [0, 15, 8])).toBeLessThan(3);
    expect(sampleDistance(grid, [30, 15, 0])).toBe(0);
  });
});

describe("finding a cable channel", () => {
  const box = boxTriangles(0, 0, 0, 80, 40, 40);

  it("runs straight through when the ends face each other", () => {
    const result = findCableChannel(box, { point: [-40, 20, 0], normal: [-1, 0, 0] }, { point: [40, 20, 0], normal: [1, 0, 0] }, { diameter: 5 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.segments).toHaveLength(1);
    expect(result.minBend).toBe(Infinity);
    expect(result.length).toBeGreaterThan(79);
    expect(result.length).toBeLessThan(81);
    expect(result.minWall).toBeGreaterThan(15);
  });

  it("bends gently from a side into the top, starting and ending just outside the body", () => {
    const entry = { point: [-40, 12, 0] as Vec3, normal: [-1, 0, 0] as Vec3 };
    const exit = { point: [20, 40, 0] as Vec3, normal: [0, 1, 0] as Vec3 };
    const result = findCableChannel(box, entry, exit, { diameter: 5, minBend: 20, minWall: 1.5 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.tight).toBe(false);
    expect(result.thin).toBe(false);
    expect(result.minBend).toBeGreaterThan(19.5);
    expect(result.minWall).toBeGreaterThanOrEqual(1.4);
    // The tube runs in along the normal and out along the normal, a millimetre beyond the surface each time.
    expect(close(result.centreLine[0], [-41, 12, 0], 1e-6)).toBe(true);
    expect(close(result.centreLine[result.centreLine.length - 1], [20, 41, 0], 0.05)).toBe(true);
    expect(result.segments.length).toBeLessThanOrEqual(12);
  });

  it("puts the bent tube where the channel runs, as Layerling draws it", () => {
    const entry = { point: [-40, 12, 5] as Vec3, normal: [-1, 0, 0] as Vec3 };
    const exit = { point: [25, 40, -6] as Vec3, normal: [0, 1, 0] as Vec3 };
    const result = findCableChannel(box, entry, exit, { diameter: 6, minBend: 18 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const vertices = tubeMesh(result);
    // Every vertex of the tube Layerling draws lies on its wall, 3 mm from the centre line the search found.
    const line = result.centreLine;
    const toLine = (p: Vec3) => {
      let best = Infinity;
      for (let i = 0; i + 1 < line.length; i += 1) {
        const a = line[i], b = line[i + 1];
        const ab: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const l2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1;
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / l2));
        best = Math.min(best, Math.hypot(p[0] - a[0] - ab[0] * t, p[1] - a[1] - ab[1] * t, p[2] - a[2] - ab[2] * t));
      }
      return best;
    };
    const distances = vertices.filter((_vertex, index) => index % 5 === 0).map(toLine);
    expect(Math.min(...distances)).toBeGreaterThan(2.8);
    expect(Math.max(...distances)).toBeLessThan(3.2);
  });

  it("goes round two corners of a U and says so when the bends must be tighter than asked", () => {
    // A U of three boxes: two posts on a base, 12 mm thick.
    const u = [...boxTriangles(6, 12, 0, 12, 40, 12), ...boxTriangles(30, 0, 0, 60, 12, 12), ...boxTriangles(54, 12, 0, 12, 40, 12)];
    const entry = { point: [6, 52, 0] as Vec3, normal: [0, 1, 0] as Vec3 };
    const exit = { point: [54, 52, 0] as Vec3, normal: [0, 1, 0] as Vec3 };
    const gentle = findCableChannel(u, entry, exit, { diameter: 4, minBend: 6, minWall: 1 });
    expect(gentle.ok).toBe(true);
    if (!gentle.ok) return;
    expect(gentle.tight).toBe(false);
    expect(gentle.minWall).toBeGreaterThanOrEqual(0.9);
    // Down one post, along the base, up the other: the way is much longer than the straight line between the ends.
    expect(gentle.length).toBeGreaterThan(48 + 2 * 30);
    const stiff = findCableChannel(u, entry, exit, { diameter: 4, minBend: 30, minWall: 1 });
    expect(stiff.ok).toBe(true);
    if (stiff.ok) expect(stiff.tight).toBe(true);
  });

  it("goes round a hole that is not yet grouped with the body instead of through it (Discussion #2454)", () => {
    // A block with a bore for an axle straight up through its middle, the bore still a hole of its own that sticks out
    // above and below; the channel's ends face each other across the bore.
    const block = boxTriangles(0, 0, 0, 50, 30, 40);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "cylinder")!;
    const bore = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), x: 0, z: 0, elevation: -5, width: 16, depth: 16, height: 40, size: 16, hole: true });
    const mesh = meshForShape(bore);
    const boreTriangles = mesh.faces.flatMap((face) => face.flatMap((index) => mesh.vertices[index]));
    const entry = { point: [-25, 15, 0] as Vec3, normal: [-1, 0, 0] as Vec3 };
    const exit = { point: [25, 15, 0] as Vec3, normal: [1, 0, 0] as Vec3 };
    const inBore = (path: CableChannelPath) => path.centreLine.filter((point) => Math.hypot(point[0], point[2]) < 8 + 2).length;
    // Without the bore the way is straight and runs right through it.
    const blind = findCableChannel(block, entry, exit, { diameter: 4 });
    expect(blind.ok).toBe(true);
    if (blind.ok) expect(inBore(blind)).toBeGreaterThan(0);
    // With it, the bore counts as outside: the channel keeps its wall to the bore and to the block all the way round.
    const grid = cableGrid(block, undefined, [boreTriangles])!;
    expect(sampleDistance(grid, [0, 15, 0])).toBe(0);
    expect(sampleDistance(grid, [0, 15, 14])).toBeGreaterThan(4);
    const result = findCableChannel(grid, entry, exit, { diameter: 4 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(inBore(result)).toBe(0);
    expect(result.thin).toBe(false);
    expect(result.minWall).toBeGreaterThanOrEqual(1.4);
  });

  it("finds no way when a hole of its own leaves no room round it", () => {
    const block = boxTriangles(0, 0, 0, 50, 30, 20);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "cylinder")!;
    const bore = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), x: 0, z: 0, elevation: -5, width: 16, depth: 16, height: 40, size: 16, hole: true });
    const mesh = meshForShape(bore);
    const grid = cableGrid(block, undefined, [mesh.faces.flatMap((face) => face.flatMap((index) => mesh.vertices[index]))])!;
    const result = findCableChannel(grid, { point: [-25, 15, 0], normal: [-1, 0, 0] }, { point: [25, 15, 0], normal: [1, 0, 0] }, { diameter: 4 });
    expect(result).toEqual({ ok: false, error: "noWay" });
  });

  it("takes the overlap of a grouped hole's parts out too", () => {
    const block = boxTriangles(0, 0, 0, 80, 30, 30);
    // Two boxes across the whole way, overlapping in the middle, as one hole's triangles.
    const hole = [...boxTriangles(0, -2, -3, 6, 34, 30), ...boxTriangles(0, -2, 3, 6, 34, 30)];
    const grid = cableGrid(block, undefined, [hole])!;
    expect(sampleDistance(grid, [0, 15, 0])).toBe(0);
    expect(grid.holes).toBe(1);
    expect(findCableChannel(grid, { point: [-40, 15, 0], normal: [-1, 0, 0] }, { point: [40, 15, 0], normal: [1, 0, 0] }, { diameter: 4 })).toEqual({ ok: false, error: "noWay" });
  });

  it("does not jump over a hole at an end with its straight lead", () => {
    const block = boxTriangles(0, 0, 0, 60, 30, 30);
    for (const depth of [3, 8]) {
      const hole = boxTriangles(-30 + depth / 2 - 1, 10, 0, depth + 2, 10, 10);
      const grid = cableGrid(block, undefined, [hole])!;
      expect(findCableChannel(grid, { point: [-30, 15, 0], normal: [-1, 0, 0] }, { point: [30, 15, 0], normal: [1, 0, 0] }, { diameter: 4 })).toEqual({ ok: false, error: "endTooThin" });
    }
  });

  it("sees a small hole anywhere across a wide lead", () => {
    const block = boxTriangles(0, 0, 0, 60, 30, 30);
    const entry = { point: [-30, 15, 0] as Vec3, normal: [-1, 0, 0] as Vec3 };
    const exit = { point: [30, 15, 0] as Vec3, normal: [1, 0, 0] as Vec3 };
    const grid = cableGrid(block, undefined, [boxTriangles(-27, 14, 3, 2, 2, 4)])!;
    expect(findCableChannel(grid, entry, exit, { diameter: 12, minWall: 1.5 })).toEqual({ ok: false, error: "endTooThin" });
  });

  it("finds no way through a wall thinner than the channel and its walls", () => {
    const plate = boxTriangles(0, 0, 0, 80, 4, 40);
    const result = findCableChannel(plate, { point: [-40, 2, 0], normal: [-1, 0, 0] }, { point: [40, 2, 0], normal: [1, 0, 0] }, { diameter: 5 });
    expect(result).toEqual({ ok: false, error: "endTooThin" });
  });

  it("keeps its settings in range", () => {
    const shaped = { shape: "round", width: 12, upright: false, level: false };
    expect(normalizeCableOptions({ diameter: 0.2, minBend: 0, minWall: 99 })).toEqual({ diameter: 1, ...shaped, minBend: 0.6, minWall: 10 });
    expect(normalizeCableOptions({})).toEqual({ diameter: 5, ...shaped, minBend: 25, minWall: 1.5 });
    // An unknown shape is round; a slot's width stays in range, and its bend must clear its corners.
    expect(normalizeCableOptions({ shape: "star" as never }).shape).toBe("round");
    const slot = normalizeCableOptions({ shape: "slot", diameter: 2, width: 99, minBend: 1 });
    expect(slot.width).toBe(60);
    expect(slot.minBend).toBeGreaterThan(Math.hypot(2, 60) / 2);
  });
});

describe("the channel's cross-section (Discussion #2525)", () => {
  // A plate 12 mm thick, 80 wide and 60 deep: a flat ribbon slot fits through it lying flat, a round channel as wide does not.
  const plate = boxTriangles(0, 0, 0, 80, 12, 60);
  const entry = { point: [-40, 6, 0] as Vec3, normal: [-1, 0, 0] as Vec3 };
  const exit = { point: [40, 6, 0] as Vec3, normal: [1, 0, 0] as Vec3 };

  /** The tube's vertices in the world, and how far each lies from the plate's top and bottom. */
  const heights = (path: CableChannelPath) => tubeMesh(path).map((vertex) => vertex[1]);

  it("cuts a flat slot through a thin plate, lying flat, as wide as asked", () => {
    const result = findCableChannel(plate, entry, exit, { shape: "slot", diameter: 3, width: 20 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.profile).toEqual({ profile: "rectangle", size: 3, width: 20 });
    expect(result.thin).toBe(false);
    expect(result.segments).toHaveLength(1);
    const fields = cableChannelShapeFields(result);
    expect(fields.bentTubeProfile).toBe("rectangle");
    expect(fields.bentTubeProfileWidth).toBe(20);
    // Lying flat: the slot is 3 mm high in the middle of the plate and 20 mm across it.
    const ys = heights(result);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(3, 1);
    const zs = tubeMesh(result).map((vertex) => vertex[2]);
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(20, 1);
    // A round channel 20 mm across finds no room in 12 mm.
    expect(findCableChannel(plate, entry, exit, { diameter: 20 }).ok).toBe(false);
  });

  it("stands the slot upright when asked, and reports the thin wall when it no longer fits", () => {
    const block = boxTriangles(0, 0, 0, 80, 40, 60);
    const upright = findCableChannel(block, { point: [-40, 20, 0], normal: [-1, 0, 0] }, { point: [40, 20, 0], normal: [1, 0, 0] }, { shape: "slot", diameter: 3, width: 20, upright: true });
    expect(upright.ok).toBe(true);
    if (!upright.ok) return;
    const ys = heights(upright);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(20, 1);
    // Upright through the thin plate it would break out of the top and the bottom: no way that keeps the wall.
    const through = findCableChannel(plate, entry, exit, { shape: "slot", diameter: 3, width: 20, upright: true });
    expect(!through.ok || through.thin).toBe(true);
  });

  it("goes straight through a wall thinner than the slot is wide, and a round cable through a thin wall", () => {
    // A wall 16 mm thick: the leads stop short of each other, so the channel is one straight piece, not a reversal.
    const wall = boxTriangles(0, 0, 0, 16, 40, 60);
    const ends = [{ point: [-8, 20, 0] as Vec3, normal: [-1, 0, 0] as Vec3 }, { point: [8, 20, 0] as Vec3, normal: [1, 0, 0] as Vec3 }] as const;
    for (const options of [{ shape: "slot" as const, diameter: 3, width: 20 }, { diameter: 5 }]) {
      const result = findCableChannel(wall, ends[0], ends[1], options);
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      expect(result.segments).toHaveLength(1);
      expect(result.length).toBeCloseTo(16, 0);
      expect(result.thin).toBe(false);
    }
  });

  it("bends a flat ribbon slot from a side up into the top", () => {
    const block = boxTriangles(0, 0, 0, 70, 30, 50);
    const result = findCableChannel(block, { point: [-35, 9, 0], normal: [-1, 0, 0] }, { point: [15, 30, 0], normal: [0, 1, 0] }, { shape: "slot", diameter: 2, width: 20, minBend: 12 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.thin).toBe(false);
    expect(result.tight).toBe(false);
    expect(result.segments.length).toBeGreaterThan(1);
    // The ribbon lies flat and bends across its thin side: the tube stays 20 mm deep all the way.
    const zs = tubeMesh(result).map((vertex) => vertex[2]);
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(20, 1);
  });

  it("never pushes a wide slot off its way where its bend does not fit, and ends at the exit when it is made", () => {
    const block = boxTriangles(0, 0, 0, 50, 50, 50);
    // A 50 mm wide slot from low on the side to the top near it: the way found before ended 10 mm beside the exit.
    const exit = { point: [-5, 50, 0] as Vec3, normal: [0, 1, 0] as Vec3 };
    let made = 0;
    for (const width of [30, 50]) {
      const result = findCableChannel(block, { point: [-25, 8, 0], normal: [-1, 0, 0] }, exit, { shape: "slot", diameter: 3, width, minBend: 1 });
      if (!result.ok) continue;
      made += 1;
      // The tube ends a millimetre outside the exit, wherever the bends had to go.
      expect(close(result.centreLine[result.centreLine.length - 1], [-5, 51, 0], 0.05)).toBe(true);
    }
    expect(made).toBeGreaterThan(0);
  });

  it("makes a square channel that keeps its wall at the corners", () => {
    const block = boxTriangles(0, 0, 0, 80, 40, 40);
    const result = findCableChannel(block, { point: [-40, 12, 0], normal: [-1, 0, 0] }, { point: [20, 40, 0], normal: [0, 1, 0] }, { shape: "square", diameter: 6, minBend: 20 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.profile.profile).toBe("square");
    expect(result.thin).toBe(false);
    expect(result.minWall).toBeGreaterThanOrEqual(1.4);
    expect(result.segments.length).toBeGreaterThan(1);
  });
});

describe("an exit at the entry's height (Discussion #2525)", () => {
  const box = boxTriangles(0, 0, 0, 80, 40, 40);

  it("moves the exit up or down its face to the entry's height", () => {
    const entry = { point: [-40, 12, 5] as Vec3, normal: [-1, 0, 0] as Vec3 };
    const level = levelCableEnd(box, entry, { point: [40, 30, -6], normal: [1, 0, 0] });
    expect(level.point[0]).toBeCloseTo(40, 6);
    expect(level.point[1]).toBeCloseTo(12, 6);
    expect(level.point[2]).toBeCloseTo(-6, 6);
    expect(level.normal[0]).toBeCloseTo(1, 6);
    // Through the body it now runs level all the way: sideways only, never up or down.
    const result = findCableChannel(box, entry, level, { diameter: 5 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.exit.point[1]).toBeCloseTo(12, 6);
    for (const point of result.centreLine) expect(Math.abs(point[1] - 12)).toBeLessThan(0.05);
  });

  it("leaves an exit on the top where it is", () => {
    const exit = { point: [10, 40, 3] as Vec3, normal: [0, 1, 0] as Vec3 };
    expect(levelCableEnd(box, { point: [-40, 12, 0], normal: [-1, 0, 0] }, exit)).toBe(exit);
  });

  it("stays on the face when the entry's height is above it", () => {
    const level = levelCableEnd(box, { point: [-40, 90, 0], normal: [-1, 0, 0] }, { point: [40, 20, 0], normal: [1, 0, 0] });
    expect(level.point[0]).toBeCloseTo(40, 6);
    expect(level.point[1]).toBeCloseTo(40, 6);
  });
});

describe("the wall round an angular channel (Antigravity, round 1 of #2574)", () => {
  it("is measured square to the way, so the opening's own face is no wall in a big block", () => {
    const block = boxTriangles(0, 0, 0, 100, 100, 100);
    for (const shape of ["round", "square", "slot"] as const) {
      const result = findCableChannel(block, { point: [-50, 50, 0], normal: [-1, 0, 0] }, { point: [50, 50, 0], normal: [1, 0, 0] }, { diameter: 4, width: 12, shape, minWall: 5 });
      expect(result.ok, shape).toBe(true);
      if (!result.ok) continue;
      expect(result.thin, shape).toBe(false);
      expect(result.minWall, shape).toBeGreaterThan(20);
    }
  }, 60_000);

  it("is measured half way when the channel is so short that every station lies in the margin", () => {
    const plate = boxTriangles(0, 0, 0, 5, 10, 120);
    const result = findCableChannel(plate, { point: [-2.5, 5, 0], normal: [-1, 0, 0] }, { point: [2.5, 5, 0], normal: [1, 0, 0] }, { diameter: 1, width: 20, shape: "slot", upright: true, minWall: 1.5 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // A slot 20 mm high through a plate 10 mm high pokes out: that is a thin wall, not "no wall measured".
    expect(result.thin).toBe(true);
  });
});

describe("a channel outside the body (Antigravity, round 2 of #2574)", () => {
  it("is thin even when the wall asked for is smaller than the grid's step", () => {
    const plate = boxTriangles(0, 0, 0, 5, 10, 120);
    for (const minWall of [0.4, 0.5, 1.5]) {
      const result = findCableChannel(plate, { point: [-2.5, 5, 0], normal: [-1, 0, 0] }, { point: [2.5, 5, 0], normal: [1, 0, 0] }, { diameter: 1, width: 20, shape: "slot", upright: true, minWall });
      expect(result.ok, String(minWall)).toBe(true);
      if (result.ok) expect(result.thin, String(minWall)).toBe(true);
    }
  });
});
