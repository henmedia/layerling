import { beforeAll, describe, expect, vi } from "vitest";
import { itOfPart } from "./partOfTests";
import type { Manifold, ManifoldToplevel } from "manifold-3d";
import { normalizeRuinSettings, ruinedBricks, type RuinSettings } from "@/lib/brickRuin";
import { hasLooseBricks, openedRuinHouse, punchSelectionStillMatches, RUIN_MISS_MESSAGE, RUIN_NOTHING_LEFT_MESSAGE, RUIN_PLASTER_MESSAGE, ruinPair } from "@/lib/editorBrickRuin";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { measureThinWalls } from "@/lib/printCheck";
import { MESSAGES_EN } from "@/lib/messages.en";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { LOOSE_BRICK_NAME, LOOSE_PLASTER_NAME, looseBricks, type LooseBrick } from "@/lib/surfaceTextureLooseBricks";
import { localizedError } from "@/lib/userErrors";
import type { WorkplaneShape } from "@/types/layerling";

// The work itself takes a few seconds, and longer beside other tests.
vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

/**
 * A brick wall broken into a ruin where a shape covers it (Discussion #3107): what falls, how the wall breaks with it,
 * and that what is left is one piece whose faces are flat.
 */
let runtime: ManifoldToplevel;
const it = itOfPart([1, 14, 23]);
let cachedHouse: Manifold | null = null;
let cachedGabled: Manifold | null = null;
const bodyBricksCache = new WeakMap<Manifold, {
  soup: Float64Array;
  bricks: ReturnType<typeof looseBricks>["bricks"];
  prepared: Array<LooseBrick & { body?: Float64Array }>;
}>();
beforeAll(async () => {
  setManifoldAssetBase(new URL("../../apps/web/public/", import.meta.url).href);
  runtime = await getManifoldRuntime();
});

const soupOf = (solid: Manifold) => {
  const { triVerts, vertProperties, numProp } = solid.getMesh();
  return Float64Array.from(Array.from(triVerts).flatMap((i) => [0, 1, 2].map((k) => vertProperties[i * numProp + k])));
};
const solidOf = (soup: ArrayLike<number>) => {
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(soup), triVerts: Uint32Array.from({ length: soup.length / 3 }, (_, i) => i) });
  mesh.merge();
  return new runtime.Manifold(mesh);
};
const block = (x: number, y: number, z: number, w: number, h: number, d: number) => runtime.Manifold.cube([w, h, d]).translate([x, y, z]);
const ball = (r: number, x: number, y: number, z: number) => runtime.Manifold.sphere(r, 32).translate([x, y, z]);
/** A box open at the top, with walls 3 mm thick on a floor of 2 mm. */
const house = () => (cachedHouse ??= block(-30, 0, -20, 60, 40, 40).subtract(block(-27, 2, -17, 54, 60, 34)));
const brickSolid = ({ size, outline, u, v, n, center }: LooseBrick) =>
  (outline ? new runtime.CrossSection(outline, "EvenOdd").extrude(size[2], 0, 0, [1, 1], true) : runtime.Manifold.cube(size, true)).transform([...u, 0, ...v, 0, ...n, 0, ...center, 1]);

const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function bricksForBody(body: Manifold) {
  let cached = bodyBricksCache.get(body);
  if (!cached) {
    const soup = soupOf(body);
    const { bricks } = looseBricks(runtime, soup, normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, spacing: 9, brickHeight: 4, brickJoint: 0.8, depth: 1 }));
    const prepared = bricks.map((brick) => ({ ...brick, body: brick.outline ? soupOf(brickSolid(brick)) : undefined }));
    cached = { soup, bricks, prepared };
    bodyBricksCache.set(body, cached);
  }
  return cached;
}

function ruin(body: Manifold, shape: Manifold, settings: Partial<RuinSettings> = {}) {
  const { soup, bricks, prepared } = bricksForBody(body);
  const result = ruinedBricks(runtime, soup, prepared, soupOf(shape), normalizeRuinSettings(settings));
  const left = result.body ? solidOf(result.body) : body;
  const stay = bricks.filter((_, i) => !result.gone.includes(i));
  return { ...result, bricks, stay, left, whole: () => runtime.Manifold.union([left, ...stay.map((brick) => brickSolid(brick).scale(1.0001))]) };
}

describe("a brick wall broken into a ruin", () => {
  it.each([1, 2, 3])("breaks a corner off with its wall, and what is left hangs together (break %i)", (seed) => {
    const shape = ball(22, 30, 42, 20);
    const { gone, cuts, bricks, stay, left, whole, problem } = ruin(house(), shape, { seed });
    expect(problem).toBeNull();
    expect(gone.length).toBeGreaterThan(10);
    expect(stay.length).toBeGreaterThan(bricks.length / 2);
    expect(cuts.length).toBeGreaterThan(0);
    expect(left.volume()).toBeLessThan(house().volume() - 100);
    expect(left.decompose()).toHaveLength(1);
    expect(whole().decompose()).toHaveLength(1);
    // Nothing is left standing in the middle of what fell.
    expect(left.intersect(ball(14, 30, 42, 20)).volume()).toBeLessThan(1);
  });

  it("makes a hole through one wall only, and not through the floor", () => {
    const { cuts, left } = ruin(house(), ball(9, 0, 20, 20), { ragged: 0 });
    expect(cuts.length).toBeGreaterThan(0);
    expect(left.intersect(block(-2, 19, 15, 4, 2, 10)).volume()).toBeLessThan(1e-3);
    for (const [name, part] of [["floor", block(-30, 0, -17, 60, 2, 34)], ["wall behind", block(-30, 0, -20, 60, 40, 3)]] as const) {
      expect(left.intersect(part).volume(), name).toBeCloseTo(house().intersect(part).volume(), 1);
    }
  });

  it("cuts with straight sides, so what is left has flat faces along the old ones or square to them", () => {
    const { body } = ruin(house(), ball(22, 30, 42, 20));
    for (let i = 0; i < body!.length; i += 9) {
      const [a, b, c] = [0, 3, 6].map((at) => [body![i + at], body![i + at + 1], body![i + at + 2]]);
      const [p, q] = [b, c].map((end) => end.map((value, k) => value - a[k]));
      const normal = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
      const length = Math.hypot(...normal);
      if (length > 0.05) expect(Math.max(...normal.map(Math.abs)) / length).toBeGreaterThan(0.999);
    }
  });

  it("breaks a solid block only as deep as the shape goes", () => {
    const solid = block(-30, 0, -20, 60, 40, 40);
    const { cuts, left } = ruin(solid, ball(14, 0, 24, 20));
    expect(cuts.length).toBeGreaterThan(0);
    expect(left.intersect(block(-30, 0, -20, 60, 40, 10)).volume()).toBeCloseTo(60 * 40 * 10, 0);
  });

  // Breaks 8 and 12 left a brick in the air whose bit of wall was cut away.
  it.each([[0.3, 1], [0.3, 8], [0.3, 12], [1, 1], [1, 2]])("breaks bricks along a rough edge in two and hangs together, %f rough (break %i)", (rough, seed) => {
    const shape = ball(22, 30, 42, 20);
    const steps = ruin(house(), shape, { seed }), { broken, gone, left, bricks } = ruin(house(), shape, { seed, rough });
    expect(broken.length).toBeGreaterThan(2);
    // What fell in steps falls here too, and more of the wall.
    expect(gone).toEqual(expect.arrayContaining(steps.gone));
    expect(left.volume()).toBeLessThan(steps.left.volume());
    expect(left.decompose()).toHaveLength(1);
    const pieces = new Map(broken.map(({ brick, body }) => [brick, solidOf(body)]));
    for (const [brick, piece] of pieces) {
      expect(gone).not.toContain(brick);
      const whole = brickSolid(bricks[brick]);
      expect(piece.volume()).toBeGreaterThan(0.25 * whole.volume());
      expect(piece.subtract(whole).volume()).toBeLessThan(0.01);
    }
    const standing = bricks.flatMap((brick, i) => (gone.includes(i) ? [] : [(pieces.get(i) ?? brickSolid(brick)).scale(1.0001)]));
    expect(runtime.Manifold.union([left, ...standing]).decompose()).toHaveLength(1);
  });

  /** The house with a gable at both ends and a door, whose walls cut bricks to their slope. */
  const gabled = () => (cachedGabled ??= runtime.Manifold.extrude(new runtime.CrossSection([[[-20, 0], [20, 0], [20, 28], [0, 44], [-20, 28]]], "NonZero"), 60).translate([0, 0, -30])
    .subtract(block(-17, 2, -27, 34, 60, 54)).subtract(block(-5, 2, 26, 10, 18, 5)));
  it("leaves no crumbs of the wall on the ground beside it", () => {
    expect(ruin(house(), ball(15.966693153589356, 24.150723039242777, 11.367884858682697, -18), { seed: 77, rough: 1 }).left.decompose()).toHaveLength(1);
  });

  it("lets a brick fall that lay on a stump, without the wall too", () => {
    const { broken, gone, bricks } = ruin(house(), ball(22, 30, 42, 20), { seed: 16, rough: 1, wall: false });
    expect(broken.filter(({ brick }) => gone.includes(brick))).toEqual([]);
    for (const { u, v, n, center, size } of bricks.filter((_, i) => !gone.includes(i))) {
      // Every brick still standing keeps one of those it lay on.
      const below = bricks.map((other, i) => ({ other, i })).filter(({ other }) => dot(other.n, n) > 0.99 && Math.abs(dot(other.center, n) - dot(center, n)) < 0.1
        && Math.abs(dot(center, v) - size[1] / 2 - dot(other.center, v) - other.size[1] / 2) < 1.2 && Math.abs(dot(other.center, u) - dot(center, u)) < (size[0] + other.size[0]) / 2 - 0.05);
      expect(below.length === 0 || below.some(({ i }) => !gone.includes(i))).toBe(true);
    }
  });

  const thinPlaces = (solid: Manifold) => {
    const { vertProperties, triVerts } = solid.getMesh();
    return measureThinWalls(vertProperties, triVerts, 0.8).places;
  };
  /** The tip of a gable has thin bricks before anything breaks. Measured once lazily, only in parts that run gabled tests. */
  let known: ReturnType<typeof thinPlaces> | null = null;
  const getKnown = () => {
    if (!known) {
      const before = ruin(gabled(), ball(5, 200, 0, 0));
      known = thinPlaces(runtime.Manifold.union([before.left, ...before.bricks.map(brickSolid)]));
    }
    return known;
  };
  const covers = { gable: [15, 0, 42, 30], door: [11, 6, 22, 30], eaves: [20, 20, 30, 28] } as const;
  // One place each, as measuring takes seconds.
  it.each([[0, 4], [0.4, 1], [0.4, 2], [1, 1], [1, 2], [1, 3]].flatMap(([rough, seed]) => (Object.keys(covers) as (keyof typeof covers)[]).map((place) => [rough, seed, place] as const)))("leaves nothing too thin to print, and what it breaks of a cut brick keeps its slope, %f rough (break %i, %s)", (rough, seed, place) => {
    const shape = ball(...covers[place]);
    const { broken, left, bricks, gone } = ruin(gabled(), shape, { seed, rough });
    const pieces = new Map(broken.map(({ brick, body }) => [brick, solidOf(body)]));
    for (const [brick, piece] of pieces) expect(piece.subtract(brickSolid(bricks[brick])).volume()).toBeLessThan(0.02);
    const whole = runtime.Manifold.union([left, ...bricks.flatMap((brick, i) => (gone.includes(i) ? [] : [pieces.get(i) ?? brickSolid(brick)]))]);
    const knownThin = getKnown();
    const made = thinPlaces(whole).filter(({ box }) => !knownThin.some((old) => [0, 1, 2].every((axis) => box.min[axis] < old.box.max[axis] + 0.1 && box.max[axis] > old.box.min[axis] - 0.1)));
    expect(made.map(({ thinnestMm, point, box }) => ({ thinnestMm, point, box }))).toEqual([]);
  });

  it("takes only the bricks off without the wall", () => {
    const { gone, cuts, body } = ruin(house(), ball(22, 30, 42, 20), { wall: false });
    expect(gone.length).toBeGreaterThan(10);
    expect(cuts).toEqual([]);
    expect(body).toBeNull();
  });

  it("gives the same break for the same number and another for another", () => {
    const shape = ball(22, 30, 42, 20);
    const [one, again, other] = [1, 1, 2].map((seed) => ruin(house(), shape, { seed, ragged: 1 }).gone);
    expect(again).toEqual(one);
    expect(other).not.toEqual(one);
  });

  it("says so when the shape covers no brick, or everything", () => {
    expect(ruin(house(), ball(5, 200, 0, 0))).toMatchObject({ problem: "miss", gone: [], cuts: [], body: null });
    expect(ruin(block(-30, 0, 0, 60, 40, 4), block(-100, -100, -100, 200, 200, 200)).problem).toBe("nothingLeft");
  });

  it("keeps its settings within their bounds", () => {
    expect(normalizeRuinSettings(null)).toEqual({ ragged: 0.5, seed: 1, wall: true, rough: 0 });
    expect(normalizeRuinSettings({ ragged: 7, seed: 2.6, wall: false, rough: -2 })).toEqual({ ragged: 1, seed: 3, wall: false, rough: 0 });
    expect(normalizeRuinSettings({ ragged: Number.NaN, seed: "4", wall: "no" })).toEqual({ ragged: 0.5, seed: 1, wall: true, rough: 0 });
  });
});

describe("which two bodies make a ruin", () => {
  const part = (name: string, extra: Partial<WorkplaneShape> = {}) => ({ id: name, name, kind: "box", hole: false, x: 0, z: 0, width: 10, depth: 10, size: 10, height: 10, elevation: 0, ...extra }) as WorkplaneShape;
  const bundle = (...parts: WorkplaneShape[]) => part("House", { groupOperation: "bundle", groupedShapes: parts });
  const bricked = bundle(part("Wall"), part(LOOSE_BRICK_NAME));

  it("takes the one with loose bricks and one other body, in either order", () => {
    const sphere = part("Sphere");
    expect(hasLooseBricks(bricked)).toBe(true);
    expect(ruinPair([bricked, sphere])).toEqual({ house: bricked, shape: sphere });
    expect(ruinPair([sphere, bricked])).toEqual({ house: bricked, shape: sphere });
    for (const other of [[bricked], [bricked, bricked], [sphere, sphere], [bricked, bundle(sphere, sphere)], [bricked, sphere, sphere]]) expect(ruinPair(other)).toBeNull();
  });

  it("does not break bricks with plaster over them", () => {
    expect(() => openedRuinHouse(bundle(part("Wall"), part(LOOSE_PLASTER_NAME), part(LOOSE_BRICK_NAME)))).toThrow(RUIN_PLASTER_MESSAGE);
  });

  it("refuses a bundle of bricks alone without a wall", () => {
    const bricksOnly = bundle(part(LOOSE_BRICK_NAME), part(LOOSE_BRICK_NAME, { id: "b2" }));
    const sphere = part("Sphere");
    expect(hasLooseBricks(bricksOnly)).toBe(false);
    expect(ruinPair([bricksOnly, sphere])).toBeNull();
    expect(() => openedRuinHouse(bricksOnly)).toThrow(RUIN_NOTHING_LEFT_MESSAGE);
  });

  it("refuses non-solid covering shapes such as reference images and rulers", () => {
    const image = part("Photo", { imagePlate: { dataUrl: "data:image/png;base64,", width: 20, height: 20 } as WorkplaneShape["imagePlate"] });
    const ruler = part("Ruler", { kind: "ruler" });
    expect(ruinPair([bricked, image])).toBeNull();
    expect(ruinPair([bricked, ruler])).toBeNull();
  });

  it("keeps Ruin open while either the pair, the cover or the house is selected, while Punch requires both", () => {
    expect(punchSelectionStillMatches(["cover", "house"], "cover", "house", true)).toBe(true);
    expect(punchSelectionStillMatches(["house", "cover"], "cover", "house", true)).toBe(true);
    expect(punchSelectionStillMatches(["cover"], "cover", "house", true)).toBe(true);
    expect(punchSelectionStillMatches(["house"], "cover", "house", true)).toBe(true);
    for (const ids of [[], ["other"], ["cover", "other"], ["cover", "house", "other"]]) {
      expect(punchSelectionStillMatches(ids, "cover", "house", true), JSON.stringify(ids)).toBe(false);
    }
    expect(punchSelectionStillMatches(["cover", "house"], "cover", "house", false)).toBe(true);
    for (const ids of [[], ["cover"], ["house"], ["other"], ["cover", "other"]]) {
      expect(punchSelectionStillMatches(ids, "cover", "house", false), JSON.stringify(ids)).toBe(false);
    }
  });

  it.each([
    [RUIN_PLASTER_MESSAGE, "ruin.errorPlaster"],
    [RUIN_MISS_MESSAGE, "ruin.errorMiss"],
    [RUIN_NOTHING_LEFT_MESSAGE, "ruin.errorNothingLeft"],
  ] as const)("says why in the user's own language: %s", (message, key) => {
    expect(localizedError(message)).toBe(MESSAGES_EN[key]);
  });
});
