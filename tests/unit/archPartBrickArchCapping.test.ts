import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { ARCH_PART_MODELS, archPartBuild, archPartCutoutBuild, archPartHasCutout, archPartNaturalSize, archPartOffers, archPartParams, unionArchPartShells } from "@/lib/archPartShape";
import { buildScene, COL, type ArchPartParams, type MeshBuilder } from "@/lib/archParts/engine";

// The brick arch over a recess and the capping course on top of a wall (Discussion #2676: a retaining wall with three
// recesses for a model railway).

let manifold: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  manifold = await manifoldModule();
  manifold.setup();
  rememberManifoldRuntime(manifold);
});

const arch = ARCH_PART_MODELS.find((model) => model.id === "ziegelbogen_rollschicht")!;
const capping = ARCH_PART_MODELS.find((model) => model.id === "mauerkrone_rollschicht")!;

/** Each closed piece of the part with its colour and its box. */
function pieces(mb: MeshBuilder) {
  const byPiece = new Map<number, { color: unknown; lo: number[]; hi: number[] }>();
  mb.stlPieces.forEach((piece, index) => {
    if (piece < 0) return;
    let entry = byPiece.get(piece);
    if (!entry) {
      entry = { color: mb.stlColors[index], lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] };
      byPiece.set(piece, entry);
    }
    const tri = mb.stlTris[index];
    for (let k = 0; k < 9; k += 1) {
      entry.lo[k % 3] = Math.min(entry.lo[k % 3], tri[k]);
      entry.hi[k % 3] = Math.max(entry.hi[k % 3], tri[k]);
    }
  });
  return [...byPiece.values()];
}

function box(list: { lo: number[]; hi: number[] }[]) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const entry of list) {
    for (let k = 0; k < 3; k += 1) {
      lo[k] = Math.min(lo[k], entry.lo[k]);
      hi[k] = Math.max(hi[k], entry.hi[k]);
    }
  }
  return { lo, hi };
}

const isBrick = (color: unknown) => color === COL.klinker || color === COL.klinkerDark;

function build(model: typeof arch, settings: Partial<ArchPartParams>) {
  return buildScene(model, { ...archPartParams({ archPartModel: model.id }), ...settings }, true, false).part;
}

describe("the brick arch over a recess (Discussion #2676)", () => {
  it("is a part of the brick style without glass, shaped by width and height alone", () => {
    expect(arch.cat).toBe("klinker_stadthaus");
    const offers = archPartOffers(arch);
    expect(offers.glass).toBe(false);
    expect(offers.arch).toBe(false);
    expect(offers.bars).toBe(false);
  });

  it("takes the recess's width and the opening's rise, the rings going round the opening", () => {
    // A recess 30 mm wide: round at a rise of 15, segmental below it; the rings are a tenth of the width deep each.
    for (const [w, h, rings] of [[30, 15, 1], [30, 15, 2], [40, 8, 1]]) {
      const ringsD = w * 0.1 * rings;
      const parts = pieces(build(arch, { w, h, panes: rings }));
      const all = box(parts);
      expect(all.lo[1], `${w} x ${h}`).toBeCloseTo(0, 3);
      // The crown: the opening's rise and the rings above it (the key brick's outer edge is a chord, a hair lower).
      expect(all.hi[1], `${w} x ${h}`).toBeCloseTo(h + ringsD, 1);
      // The lowest bed of each side starts at the recess's top corner, and nothing reaches into the opening below it.
      expect(parts.some((entry) => entry.lo[1] < 1 && entry.hi[0] > -w * 0.5 + 0.5 && entry.lo[0] < w * 0.5 - 0.5 && entry.hi[1] < h * 0.3)).toBe(false);
      for (const side of [-1, 1]) {
        const corner = parts.filter((entry) => Math.abs(entry.lo[1]) < 1e-6 && entry.lo[0] <= side * w * 0.5 + 1e-6 && entry.hi[0] >= side * w * 0.5 - 1e-6);
        expect(corner.length, `${w} x ${h} side ${side}`).toBeGreaterThan(0);
      }
    }
    // Round: as wide as the opening and both rings.
    const round = box(pieces(build(arch, { w: 30, h: 15, panes: 2 })));
    expect(round.hi[0] - round.lo[0]).toBeCloseTo(30 + 2 * 6, 3);
    // Pointed: higher than the rise and the rings, where the outer arcs meet.
    const pointed = box(pieces(build(arch, { w: 20, h: 25, panes: 1 })));
    expect(pointed.hi[1]).toBeGreaterThan(25 + 2);
  });

  it("lays one to three rings of bricks, a key brick at the crown of a round arch and a joint at a pointed one's apex", () => {
    // A pointed arch has a joint at its apex instead, where its two halves meet.
    const pointedBricks = pieces(build(arch, { w: 16, h: 30, panes: 1 })).filter((entry) => isBrick(entry.color));
    expect(pointedBricks.filter((entry) => entry.lo[0] < -1e-6 && entry.hi[0] > 1e-6)).toHaveLength(0);
    for (const rings of [1, 2, 3]) {
      const bricks = pieces(build(arch, { w: 40, h: 20, panes: rings })).filter((entry) => isBrick(entry.color));
      const crown = bricks.filter((entry) => entry.lo[0] < 0 && entry.hi[0] > 0);
      expect(crown, `${rings} rings`).toHaveLength(rings);
    }
    // 0 divisions is one ring, more than three stay three.
    expect(pieces(build(arch, { panes: 0 })).length).toBe(pieces(build(arch, { panes: 1 })).length);
    expect(pieces(build(arch, { panes: 5 })).length).toBe(pieces(build(arch, { panes: 3 })).length);
  });

  it("cuts the recess's arched top as deep as the wall setting, and the capping has no cutout", () => {
    expect(archPartOffers(arch).cutout).toBe(true);
    const fields = { archPartModel: arch.id, archPartWidth: 30, archPartHeight: 15, archPartWall: 3 };
    expect(archPartHasCutout(fields)).toBe(true);
    const cutout = archPartCutoutBuild(fields);
    expect(cutout.natural.width).toBeCloseTo(30, 3);
    // Lying on its back as the part does: from 3 mm in to just past the wall's face, and from a hair below the
    // springing line up to the opening's crown.
    expect(cutout.natural.height).toBeCloseTo(3.05, 2);
    expect(cutout.natural.depth).toBeCloseTo(15.05, 2);
    // The cutout is one closed body, round, segmental and pointed.
    for (const [w, h] of [[30, 15], [40, 8], [16, 30]]) {
      const shape = archPartCutoutBuild({ ...fields, archPartWidth: w, archPartHeight: h });
      const joined = unionArchPartShells(manifold, shape.positions, shape.pieces);
      expect(joined, `${w} x ${h}`).not.toBeNull();
      expect(joined!.open, `${w} x ${h}`).toEqual([]);
    }
    expect(archPartOffers(capping).cutout).toBe(false);
    expect(archPartHasCutout({ archPartModel: capping.id })).toBe(false);
  });

  it("joins into one closed body, round, segmental and pointed", () => {
    for (const [w, h, rings] of [[30, 15, 1], [60, 10, 2], [16, 30, 3]]) {
      const build = archPartBuild({ archPartModel: arch.id, archPartWidth: w, archPartHeight: h, archPartPanes: rings });
      const joined = unionArchPartShells(manifold, build.positions, build.pieces);
      expect(joined, `${w} x ${h}`).not.toBeNull();
      expect(joined!.open, `${w} x ${h}`).toEqual([]);
    }
  });

  it("leaves no loose zero-volume shells after the union (Antigravity review of #2701)", () => {
    for (const [w, h, relief] of [[30, 15, 12], [10, 25, 1.2], [30, 15, 3]]) {
      const build = archPartBuild({ archPartModel: arch.id, archPartWidth: w, archPartHeight: h, archPartPanes: 3, archPartRelief: relief });
      const joined = unionArchPartShells(manifold, build.positions, build.pieces)!;
      const mesh = new manifold.Mesh({ numProp: 3, vertProperties: joined.positions, triVerts: Uint32Array.from({ length: joined.positions.length / 3 }, (_, i) => i), tolerance: 1e-5 });
      mesh.merge();
      const solid = manifold.Manifold.ofMesh(mesh);
      const parts = solid.decompose();
      const volumes = parts.map((part) => part.volume());
      expect(volumes.filter((volume) => volume < 1e-3), `${w} x ${h} relief ${relief}`).toEqual([]);
      parts.forEach((part) => part.delete());
      solid.delete();
    }
  });
});

describe("the brick capping course on top of a wall (Discussion #2676)", () => {
  it("covers the wall's length and thickness, the courses stacked up from its top", () => {
    const relief = 1;
    for (const courses of [1, 2, 3]) {
      const all = box(pieces(build(capping, { w: 60, h: 5, relief, panes: courses })));
      expect(all.lo[0]).toBeCloseTo(-30, 3);
      expect(all.hi[0]).toBeCloseTo(30, 3);
      expect(all.lo[1]).toBeCloseTo(0, 3);
      expect(all.hi[1]).toBeCloseTo(5, 3);
      expect(all.lo[2]).toBeCloseTo(0, 3);
      // The courses below are a relief high, the top one of bricks on edge half as high again.
      expect(all.hi[2], `${courses} courses`).toBeCloseTo((courses - 1) * relief + relief * 1.5, 3);
    }
  });

  it("offsets each course by half a brick and lays the top one of narrow bricks on edge", () => {
    const relief = 1, bricks = pieces(build(capping, { w: 60, h: 5, relief, panes: 3 })).filter((entry) => isBrick(entry.color));
    const course = (index: number) => bricks.filter((entry) => Math.abs(entry.hi[2] - (index + 1) * relief) < 1e-6);
    const joints = (list: typeof bricks) => list.map((entry) => entry.lo[0]).filter((x) => x > -29).sort((a, b) => a - b);
    const first = joints(course(0)), second = joints(course(1));
    expect(first.length).toBeGreaterThan(5);
    const brickLength = first[1] - first[0];
    expect(brickLength).toBeCloseTo(3.2, 3);
    // Every joint of the second course lies half a brick from the joints of the first.
    for (const x of second) {
      const nearest = Math.min(...first.map((other) => Math.abs(other - x)));
      expect(nearest).toBeCloseTo(brickLength / 2, 3);
    }
    // The top course: bricks across the whole thickness, much narrower than long ones.
    const top = bricks.filter((entry) => Math.abs(entry.hi[2] - (2 * relief + relief * 1.5)) < 1e-6);
    expect(top.length).toBeGreaterThan(first.length * 2);
    for (const entry of top) {
      expect(entry.hi[1] - entry.lo[1]).toBeCloseTo(5, 3);
      // The bricks at the ends are cut to the wall's end and may take a sliver left over.
      if (entry.lo[0] < -29.9 || entry.hi[0] > 29.9) continue;
      expect(entry.hi[0] - entry.lo[0]).toBeLessThan(1.2);
    }
  });

  it("keeps every brick a body of its own width at the ends, whatever the length and course height", () => {
    for (const relief of [0.4, 1, 3, 7, 12]) {
      for (const length of [2, 7.3, 28, 61.7]) {
        const bricks = pieces(build(capping, { w: length, h: 5, relief, panes: 4 })).filter((entry) => isBrick(entry.color));
        for (const entry of bricks) expect(entry.hi[0] - entry.lo[0], `${length} mm, relief ${relief}`).toBeGreaterThan(0.1);
        // Every course reaches from end to end: no end brick is lost to the joint beside it.
        const courses = new Map<number, typeof bricks>();
        for (const entry of bricks) courses.set(Math.round(entry.hi[2] * 1000), [...(courses.get(Math.round(entry.hi[2] * 1000)) ?? []), entry]);
        expect(courses.size).toBe(4);
        for (const course of courses.values()) {
          const span = box(course);
          expect(span.lo[0], `${length} mm, relief ${relief}`).toBeCloseTo(-length / 2, 6);
          expect(span.hi[0], `${length} mm, relief ${relief}`).toBeCloseTo(length / 2, 6);
        }
        const fields = { archPartModel: capping.id, archPartWidth: length, archPartHeight: 5, archPartRelief: relief, archPartPanes: 4 };
        const build2 = archPartBuild(fields);
        const joined = unionArchPartShells(manifold, build2.positions, build2.pieces);
        expect(joined, `${length} mm, relief ${relief}`).not.toBeNull();
        expect(joined!.open, `${length} mm, relief ${relief}`).toEqual([]);
      }
    }
  });

  it("sits with its underside on the wall in the mount pose and joins into one closed body", () => {
    for (const courses of [1, 4]) {
      const fields = { archPartModel: capping.id, archPartWidth: 45, archPartHeight: 6, archPartRelief: 0.8, archPartPanes: courses };
      const natural = archPartNaturalSize(fields);
      expect(natural.width).toBeCloseTo(45, 3);
      expect(natural.depth).toBeCloseTo(6, 3);
      expect(natural.height).toBeCloseTo((courses - 1) * 0.8 + 1.2, 3);
      const build = archPartBuild(fields);
      const joined = unionArchPartShells(manifold, build.positions, build.pieces);
      expect(joined).not.toBeNull();
      expect(joined!.open).toEqual([]);
    }
  });
});
