// The tests of slipMoldFoot.part1.e2e.ts to part4.e2e.ts, which share them out via partOfTests.ts.
import { describe, expect } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 13, 25, 39]);
import Module from "manifold-3d";
import { MOLD_DEFAULTS, moldForSolid, normalizeMoldOptions, type MoldOptions } from "@/lib/moldTool";

/*
 * A vessel hollowed out under its bottom, so it stands on a ring: the hollow is made by the base piece alone, wherever
 * its seam is, and the side pieces hold nothing of it. Checked by pulling the pieces off the vessel, not by the report.
 */
const kernel = (async () => { const k: any = await Module(); k.setup(); return k; })();
type Point = [number, number];
const arc = (x: number, y: number, r: number, from: number, to: number, steps = 12): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });

/** The vessels' outsides (z up, a hollow under each) and the hollow's height, mm. */
const OUTSIDES: Record<string, { outline: Point[]; hollow: number }> = {
  // A foot 12 mm high: the seam the tool starts with (8 mm) runs through it.
  "a cup on a high foot": { outline: [[0, 12], [30, 12], [31, 0], [36, 0], [40, 90], [0, 90]], hollow: 12 },
  // Widest at the very bottom: nothing above it comes off downward, so no level seam above the hollow does.
  "a vase that spreads at its foot": { outline: [[0, 9], [30, 9], [32, 0], [40, 0], [34, 20], [30, 45], [32, 90], [0, 90]], hollow: 9 },
  "a bowl with a dished bottom": { outline: [[0, 7], [15, 5], [28, 0], [34, 0], [48, 60], [0, 60]], hollow: 7 },
  "a pot on a rounded ring": { outline: [[0, 6], [31, 6], ...arc(34, 3, 3, 180, 360), [42, 80], [0, 80]], hollow: 6 },
};
const vessels = new Map<string, Promise<{ outside: any; body: any }>>();
function vessel(name: string) {
  let cached = vessels.get(name);
  if (!cached) {
    cached = (async () => {
      const k = await kernel;
      const { outline } = OUTSIDES[name];
      const outside = new k.CrossSection([outline]).revolve(96);
      const tall = outside.boundingBox().max[2];
      const rim = outline[outline.length - 2][0];
      return { outside, body: outside.subtract(k.Manifold.cylinder(tall, 20, rim - 4, 96).translate([0, 0, 18])) };
    })();
    vessels.set(name, cached);
  }
  return cached;
}
const madeCache = new WeakMap<object, Map<string, ReturnType<typeof makeFresh>>>();
const makeFresh = async (body: any, o: Partial<MoldOptions>) => {
  const k = await kernel;
  const result = moldForSolid(k, body.rotate([-90, 0, 0]), normalizeMoldOptions({ ...MOLD_DEFAULTS, kind: "slip", gap: 30, shrinkage: 0, plasterExpansion: 0, keySize: 12, keyFit: 0.3, wall: 4, slipMake: "plaster", slipPlate: [360, 360, 360], ...o }), false);
  if ("error" in result) throw new Error(`${result.error} ${result.message ?? ""}`);
  return result;
};
const make = (body: any, o: Partial<MoldOptions>) => {
  let byOpts = madeCache.get(body);
  if (!byOpts) {
    byOpts = new Map();
    madeCache.set(body, byOpts);
  }
  const key = JSON.stringify(o);
  let cached = byOpts.get(key);
  if (!cached) {
    cached = makeFresh(body, o);
    byOpts.set(key, cached);
  }
  return cached;
};
const upright = (part: any) => part.solid.rotate([90, 0, 0]);
/** How much of each piece runs into the vessel on its way off it, mm³: the sides outward, the base down. */
function caught(outside: any, result: Awaited<ReturnType<typeof make>>) {
  const { used } = result.slip!;
  const most = { sides: 0, base: 0 };
  result.parts.forEach((part, index) => {
    const middle = ((used!.turn + ((index + 0.5) * 360) / used!.sides) * Math.PI) / 180;
    for (const out of [0.5, 2, 6, 15, 40]) {
      const way = part.role === "slipBase" ? [0, 0, -out] : [out * Math.cos(middle), out * Math.sin(middle), 0];
      const key = part.role === "slipBase" ? "base" : "sides";
      most[key] = Math.max(most[key], upright(part).translate(way).intersect(outside).volume());
    }
  });
  return most;
}
const bodies = (solid: any) => solid.decompose().filter((part: any) => part.volume() > 0).length;
/** Edges shared by other than two triangles once corners at the same place are one, as a slicer reads the mesh. */
function badEdges(solid: any) {
  const mesh = solid.getMesh();
  const ids = new Map<string, number>();
  const id = (corner: number) => {
    const o = mesh.triVerts[corner] * mesh.numProp;
    const key = [0, 1, 2].map((k) => Math.round(mesh.vertProperties[o + k] * 1e4)).join(",");
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  const edges = new Map<string, number>();
  for (let t = 0; t < mesh.triVerts.length; t += 3) {
    const v = [id(t), id(t + 1), id(t + 2)];
    if (new Set(v).size < 3) continue;
    for (let e = 0; e < 3; e += 1) {
      const key = [v[e], v[(e + 1) % 3]].sort((a, b) => a - b).join(",");
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  return [...edges.values()].filter((count) => count !== 2).length;
}

/** Openings right through, seen from above: more than the line of no width where two pieces touch. */
function throughHoles(solid: any) {
  const area = (polygon: Point[]) => polygon.reduce((sum, p, k) => { const q = polygon[(k + 1) % polygon.length]; return sum + (p[0] * q[1] - q[0] * p[1]) / 2; }, 0);
  return (solid.project().toPolygons() as Point[][]).filter((polygon) => area(polygon) < -1e-3).length;
}

describe("a slip mold of a vessel hollowed out under its bottom", () => {
  for (const name of Object.keys(OUTSIDES)) for (const [slipSides, slipBaseSeam] of [[2, 0], [3, 0], [3, 4], [3, 8]]) {
    // Up from a foot that spreads, a seam above the very bottom leaves the base under the widest place: it does lock.
    if (name.includes("spreads") && slipBaseSeam > 0) continue;
    it(`${name}: ${slipSides} sides, the base's seam ${slipBaseSeam} mm up: only the base holds the hollow`, async () => {
      const { outside, body } = await vessel(name);
      const result = await make(body, { slipSides, slipBase: true, slipBaseSeam });
      expect(result.slip!.used).toEqual({ sides: slipSides, base: true, baseSeam: slipBaseSeam, turn: 0 });
      const { sides, base } = caught(outside, result);
      expect(sides).toBeLessThan(1);
      expect(base).toBeLessThan(1);
      expect(result.slip!.ok).toBe(true);
      expect(result.slip!.flags).toEqual([]);
      // The base fills the hollow to its top, and no gap is left between the pieces and the vessel.
      const pieces = result.parts.map(upright);
      const basePiece = pieces[pieces.length - 1];
      expect(basePiece.boundingBox().max[2]).toBeGreaterThan(OUTSIDES[name].hollow - 0.01);
      const k = await kernel;
      const under = k.Manifold.cylinder(OUTSIDES[name].hollow, 26, 26, 64).subtract(outside);
      expect(under.subtract(basePiece).volume()).toBeLessThan(1);
      for (const [index, piece] of pieces.entries()) {
        expect(bodies(piece), `piece ${index}`).toBe(1);
        expect(badEdges(piece), `piece ${index}`).toBe(0);
        for (const other of pieces.slice(index + 1)) expect(piece.intersect(other).volume()).toBeLessThan(0.05);
      }
    });
    it(`${name}: ${slipSides} sides, seam ${slipBaseSeam}: whole printed cases, clear of the plaster and shut round it`, async () => {
      const { body } = await vessel(name);
      const options = { slipSides, slipBase: true, slipBaseSeam };
      const plaster = await make(body, options);
      const cases = await make(body, { ...options, slipMake: "cases" });
      const panels = cases.parts.filter((part) => part.role !== "slipClips");
      expect(panels).toHaveLength(3 * slipSides + 3);
      panels.forEach((panel, index) => {
        const piece = plaster.parts[Math.floor(index / 3)].solid;
        expect(bodies(panel.solid), `${panel.role}${panel.number}`).toBe(1);
        expect(badEdges(panel.solid), `${panel.role}${panel.number} bad edges`).toBe(0);
        expect(panel.solid.intersect(piece).volume(), `${panel.role}${panel.number} in the plaster`).toBeLessThan(0.05);
      });
      // The base, let up into its plate a little, is stopped all over its face by the plate.
      const base = plaster.parts[plaster.parts.length - 1].solid;
      const plate = panels[panels.length - 1].solid;
      const [{ min }, seam] = [base.boundingBox(), slipBaseSeam];
      const face = base.trimByPlane([0, 1, 0], seam - 0.5 > min[1] ? -1 : min[1]).translate([0, 0.3, 0]).subtract(base);
      expect(face.subtract(plate).volume() / face.volume()).toBeLessThan(0.02);
      expect(plate.boundingBox().max[1]).toBeGreaterThan(Math.max(seam, OUTSIDES[name].hollow) + 3.9);
    });
  }

  it("finds pieces for a foot that spreads, which no level seam above the hollow frees", async () => {
    const { outside, body } = await vessel("a vase that spreads at its foot");
    const result = await make(body, { slipAuto: true });
    expect(result.slip!.optimal).toMatchObject({ base: true, baseSeam: 0 });
    expect(result.slip!.ok).toBe(true);
    const { sides, base } = caught(outside, result);
    expect(sides + base).toBeLessThan(1);
  });

  it("gives a drop-out mold with a base the hollow on the base too", async () => {
    const k = await kernel;
    const outside = new k.CrossSection([[[0, 10], [24, 10], [25, 0], [30, 0], [45, 70], [0, 70]]]).revolve(96);
    const body = outside.subtract(k.Manifold.cylinder(70, 20, 41, 96).translate([0, 0, 15]));
    const result = await make(body, { slipSides: 1, slipBase: true, slipBaseSeam: 3 });
    expect(result.slip!.ok).toBe(true);
    expect(upright(result.parts[1]).boundingBox().max[2]).toBeCloseTo(10, 1);
    const cases = await make(body, { slipSides: 1, slipBase: true, slipBaseSeam: 3, slipMake: "cases" });
    cases.parts.filter((part) => part.role !== "slipClips").forEach((panel, index) => {
      expect(bodies(panel.solid)).toBe(1);
      expect(badEdges(panel.solid)).toBe(0);
      expect(panel.solid.intersect(result.parts[Math.floor(index / 3)].solid).volume()).toBeLessThan(0.05);
    });
  });

  it("keeps the hollow under a pot with a drain hole", async () => {
    const k = await kernel;
    const { outside, body } = await vessel("a cup on a high foot");
    const result = await make(body.subtract(k.Manifold.cylinder(40, 5, 5, 48).translate([0, 0, -1])), { slipSides: 2, slipBase: true, slipBaseSeam: 0 });
    expect(result.slip!.ok).toBe(true);
    expect(result.slip!.foot).toBeCloseTo(12, 1);
    expect(upright(result.parts[2]).boundingBox().max[2]).toBeGreaterThan(11.9);
    const { sides, base } = caught(outside, result);
    expect(sides + base).toBeLessThan(1);
  });

  it("still warns where the hollow is open at the side, which the base cannot fill alone", async () => {
    const k = await kernel;
    const { body } = await vessel("a cup on a high foot");
    const notched = body.subtract(k.Manifold.cube([100, 8, 8], true));
    const result = await make(notched, { slipSides: 3, slipBase: true, slipBaseSeam: 2 });
    expect(result.slip!.flags.map((flag) => flag.kind)).toContain("seamInFoot");
    expect(result.slip!.ok).toBe(false);
  });

  it("makes a large base plate in pieces that stay shut under the hollow", async () => {
    const { body } = await vessel("a cup on a high foot");
    const options = { slipSides: 3, slipBase: true, slipBaseSeam: 0 };
    const base = (await make(body, options)).parts[3].solid;
    const plates = (await make(body, { ...options, slipMake: "cases", slipPlate: [130, 130, 0] })).parts.filter((part) => part.role === "slipBasePlate");
    expect(plates.length).toBeGreaterThan(1);
    const all = plates.reduce((sum, part) => sum.add(part.solid), base);
    // Seen from above, no slot runs through the pieces.
    expect(throughHoles(all.rotate([90, 0, 0]))).toBe(0);
    plates.forEach((part) => { expect(bodies(part.solid)).toBe(1); expect(part.solid.intersect(base).volume()).toBeLessThan(0.05); });
  });

  it.each([["thickened as far as it goes", true, 12], ["not thickened", false, 12], ["thick enough for the hollow", true, 8]] as const)("laps the pieces of a base plate with a recess: %s", async (_, slipThickBase, hollow) => {
    const k = await kernel;
    const outside = new k.CrossSection([[[0, hollow], [30, hollow], [31, 0], [36, 0], [40, 90], [0, 90]]]).revolve(96);
    const body = outside.subtract(k.Manifold.cylinder(90, 20, 36, 96).translate([0, 0, 18]));
    const options = { slipSides: 3, slipBase: true, slipBaseSeam: 0, slipThickBase };
    const base = (await make(body, options)).parts[3].solid;
    const plates = (await make(body, { ...options, slipMake: "cases", slipPlate: [130, 130, 0] })).parts.filter((part) => part.role === "slipBasePlate").map(upright);
    expect(plates.length).toBeGreaterThan(1);
    // Seen from above, outside the recess and its boss, each piece runs on under the next.
    const beside = k.CrossSection.circle(60, 64).subtract(k.CrossSection.circle(37, 64));
    plates.forEach((plate, index) => {
      const next = plates[(index + 1) % plates.length];
      expect(plate.project().intersect(next.project()).intersect(beside).area()).toBeGreaterThan(150);
      expect(plate.intersect(next).volume()).toBeLessThan(0.05);
      expect(plate.intersect(base.rotate([90, 0, 0])).volume()).toBeLessThan(0.05);
      expect(bodies(plate)).toBe(1);
      expect(badEdges(plate)).toBe(0);
    });
    // Nothing runs straight through where two pieces meet, under the hollow neither.
    expect(throughHoles(k.Manifold.union(plates))).toBe(0);
  });

  it.each([12.05, 12.15, 12.5])("makes no fin on the base where the outside steps in right above the hollow, at %f mm", async (step) => {
    const k = await kernel;
    const outside = new k.CrossSection([[[0, 12], [28, 12], [28, 0], [34, 0], [34, step], [22, step], [24, 90], [0, 90]]]).revolve(96);
    const body = outside.subtract(k.Manifold.cylinder(80, 14, 20, 96).translate([0, 0, 18]));
    for (const slipBaseSeam of [0, 4]) {
      const result = await make(body, { slipSides: 2, slipBase: true, slipBaseSeam });
      expect(result.slip!.ok).toBe(true);
      const { sides, base } = caught(outside, result);
      expect(sides).toBeLessThan(0.5);
      expect(base).toBeLessThan(0.5);
      const piece = upright(result.parts[2]);
      expect(piece.trimByPlane([0, 0, 1], 12.001).intersect(k.Manifold.cylinder(40, 36, 36, 64)).volume()).toBeLessThan(0.05);
      result.parts.forEach((part) => { expect(bodies(part.solid)).toBe(1); expect(badEdges(part.solid)).toBe(0); });
    }
  });

  it("makes no fin where a groove runs round the outside at the hollow's height", async () => {
    const k = await kernel;
    // The groove is 0.2 mm high and as deep as the ring is thick, but for a skin.
    const outside = new k.CrossSection([[[0, 12], [28, 12], [28, 0], [34, 0], [34, 5.1], [28.1, 5.1], [28.1, 5.3], [34, 5.3], [36, 90], [0, 90]]]).revolve(96);
    const result = await make(outside.subtract(k.Manifold.cylinder(80, 14, 30, 96).translate([0, 0, 18])), { slipSides: 2, slipBase: true, slipBaseSeam: 0 });
    expect(caught(outside, result).base).toBeLessThan(0.05);
  });

  it.each([[35, 10, 4, 5], [22, 9, 4, 5], [35, 10, 4, 12], [160, 10, 3, 4]])("keeps the hollow under a pot %i mm tall with a %i mm foot, a %i mm floor and a drain hole of %i mm radius", async (tall, foot, floor, hole) => {
    const k = await kernel;
    const outside = new k.CrossSection([[[0, foot], [30, foot], [31, 0], [36, 0], [46, tall], [0, tall]]]).revolve(96);
    const body = outside.subtract(k.Manifold.cylinder(tall, 30, 40, 96).translate([0, 0, foot + floor])).subtract(k.Manifold.cylinder(tall, hole, hole, 48).translate([0, 0, -1]));
    const result = await make(body, { slipSides: 2, slipBase: true, slipBaseSeam: 0 });
    expect(result.slip!.foot).toBeCloseTo(foot, 1);
    expect(result.slip!.ok).toBe(true);
    const { sides, base } = caught(outside, result);
    expect(sides + base).toBeLessThan(1);
  });

  it("does not take the lower half of a waisted tube open at both ends for a hollow", async () => {
    const k = await kernel;
    const wall = (grow: number): Point[] => [[40 + grow, 0], [32 + grow, 40], [42 + grow, 100]];
    const tube = new k.CrossSection([[[0, 0], ...wall(0), [0, 100]]]).revolve(96).subtract(new k.CrossSection([[[0, -1], [36, -1], ...wall(-4), [38, 101], [0, 101]]]).revolve(96));
    const result = await make(tube, { slipSides: 2, slipBase: true, slipBaseSeam: 0 });
    expect(result.slip!.foot).toBe(0);
  });

  // The floor is 6 mm thick above a 12 mm hollow; the hole's radius goes from the first to the last through it.
  it.each([
    ["a step, wide below", [[10, 12], [10, 15], [4, 15], [4, 18]]],
    ["a cone, wide below", [[10, 12], [4, 18]]],
    ["a cone, wide above", [[4, 12], [10, 18]]],
    ["a step, wide above", [[4, 12], [4, 15], [10, 15], [10, 18]]],
    ["a wide step, wide below", [[16, 12], [16, 15], [4, 15], [4, 18]]],
    ["a wide cone, wide below", [[16, 12], [4, 18]]],
    ["a funnel for a floor", [[4, 12], [31.9, 18]]],
  ] as [string, Point[]][])("fills a drain hole that is no plain cylinder: %s", async (_, wall) => {
    const k = await kernel;
    const { outside, body } = await vessel("a cup on a high foot");
    const [first, last] = [wall[0], wall[wall.length - 1]];
    const hole = new k.CrossSection([[[0, 11], [first[0], 11], ...wall, [last[0], 19], [0, 19]]]).revolve(48);
    const result = await make(body.subtract(hole), { slipSides: 2, slipBase: true, slipBaseSeam: 0 });
    expect(result.slip!.foot).toBeCloseTo(12, 1);
    expect(result.slip!.flags).toEqual([]);
    expect(result.slip!.ok).toBe(true);
    const { sides, base } = caught(outside, result);
    expect(sides + base).toBeLessThan(1);
    expect(upright(result.parts[2]).boundingBox().max[2]).toBeLessThan(12.3);
  });

  it("keeps the hole in the middle of a dished bottom out of the hollow", async () => {
    const k = await kernel;
    const { outside, body } = await vessel("a bowl with a dished bottom");
    const result = await make(body.subtract(k.Manifold.cylinder(40, 3, 3, 48).translate([0, 0, -1])), { slipSides: 2, slipBase: true, slipBaseSeam: 0 });
    expect(result.slip!.foot).toBeGreaterThan(6);
    expect(result.slip!.ok).toBe(true);
    const { sides, base } = caught(outside, result);
    expect(sides + base).toBeLessThan(1);
  });

  // No hollow under these: the narrowing found going up is the vessel's own neck, not its drain hole.
  it.each([["half way up", 42, 25], ["low down", 22, 12]] as const)("does not take a vase's neck %s for the drain hole in its flat bottom", async (_, neck, belly) => {
    const k = await kernel;
    const wall = (thick: number): Point[] => [[45 - thick, belly], [22 - thick, neck], [32 - thick, 80]];
    const outside = new k.CrossSection([[[0, 0], [32, 0], ...wall(0), [0, 80]]]).revolve(96);
    const inside = new k.CrossSection([[[0, 4], [30, 4], ...wall(4), [28, 81], [0, 81]]]).revolve(96);
    const body = outside.subtract(inside).subtract(k.Manifold.cylinder(10, 5, 5, 48).translate([0, 0, -1]));
    const result = await make(body, { slipSides: 2, slipBase: true, slipBaseSeam: 0 });
    expect(result.slip!.foot).toBeLessThan(0.01);
    // Every piece shuts on the outside: the mold holds no room beyond the vessel but the keys' play (4 mm³).
    const room = k.Manifold.cylinder(79, 50, 50, 64).subtract(k.Manifold.union(result.parts.map(upright)));
    expect(room.subtract(outside).volume()).toBeLessThan(10);
  });

  it.each([["bevelled", [[27, 0], [30, 3]]], ["rounded", arc(27, 3, 3, -90, 0)]] as [string, Point[]][])("keeps a hollow whose ring is %s on its inside, over a drain hole", async (_, edge) => {
    const k = await kernel;
    const outside = new k.CrossSection([[[0, 12], [30, 12], ...[...edge].reverse(), [36, 0], [40, 90], [0, 90]]]).revolve(96);
    const body = outside.subtract(k.Manifold.cylinder(90, 20, 36, 96).translate([0, 0, 18])).subtract(k.Manifold.cylinder(40, 5, 5, 48).translate([0, 0, -1]));
    expect((await make(body, { slipSides: 2, slipBase: true, slipBaseSeam: 0 })).slip!.foot).toBeCloseTo(12, 1);
  });

  it.each([["a cone", [[10, 11], [4, 18]]], ["a step", [[10, 11], [10, 15], [4, 15], [4, 18]]], ["a wider step", [[11, 10.5], [11, 15], [4, 15], [4, 18]]], ["a wider cone", [[12, 10.5], [4, 18]]], ["plain", [[4, 11], [4, 18]]]] as [string, Point[]][])("keeps a domed hollow under a drain hole: %s", async (_, wall) => {
    const k = await kernel;
    const dome = Array.from({ length: 25 }, (_, i): Point => { const a = (i * Math.PI) / 48; return [28 * Math.sin(a), 12 * Math.cos(a)]; });
    const outside = new k.CrossSection([[...dome, [36, 0], [40, 90], [0, 90]]]).revolve(96);
    const hole = new k.CrossSection([[[0, wall[0][1]], ...wall, [wall[wall.length - 1][0], 19], [0, 19]]]).revolve(48);
    const result = await make(outside.subtract(k.Manifold.cylinder(90, 20, 36, 96).translate([0, 0, 18])).subtract(hole), { slipSides: 2, slipBase: true, slipBaseSeam: 0 });
    expect(result.slip!.foot).toBeGreaterThan(10.5);
    expect(result.slip!.foot).toBeLessThan(12.3);
    expect(result.slip!.ok).toBe(true);
    const { sides, base } = caught(outside, result);
    expect(sides + base).toBeLessThan(15);
  });

  it("keeps the stopper of a drain hole inside a narrow stem", async () => {
    const k = await kernel;
    const outside = new k.CrossSection([[[0, 8], [32, 8], [34, 0], [38, 0], [36, 10], [22, 15], [12, 23], [14, 40], [40, 60], [40, 90], [0, 90]]]).revolve(96);
    const inside = new k.CrossSection([[[0, 12], [16, 15], [8, 23], [10, 40], [36, 60], [36, 91], [0, 91]]]).revolve(96);
    const result = await make(outside.subtract(inside).subtract(k.Manifold.cylinder(14, 3, 3, 48)), { slipSides: 2, slipBase: true, slipBaseSeam: 0 });
    expect(result.slip!.flags.map((flag) => flag.kind)).not.toContain("noHollow");
    expect(result.slip!.foot).toBeCloseTo(8, 1);
    const room = k.Manifold.cylinder(89, 42, 42, 64).subtract(k.Manifold.union(result.parts.map(upright)));
    expect(room.subtract(outside).volume()).toBeLessThan(10);
  });

  it.each([[90, 4], [90, 6], [200, 6], [300, 6]])("keeps all of a hollow with a shoulder under a pot %i mm tall with a drain hole, the shoulder %i mm up", async (tall, shoulder) => {
    const k = await kernel;
    const outside = new k.CrossSection([[[0, 12], [12, 12], [14, shoulder], [28, 0], [36, 0], [40, tall], [0, tall]]]).revolve(96);
    const body = outside.subtract(k.Manifold.cylinder(tall, 30, 36, 96).translate([0, 0, 18])).subtract(k.Manifold.cylinder(40, 5, 5, 48).translate([0, 0, -1]));
    const result = await make(body, { slipSides: 2, slipBase: true, slipBaseSeam: 0 });
    expect(result.slip!.foot).toBeCloseTo(12, 1);
    expect(result.slip!.ok).toBe(true);
  });
});
