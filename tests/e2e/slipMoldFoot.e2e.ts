import { describe, expect, it } from "vitest";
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
async function vessel(name: string) {
  const k = await kernel;
  const { outline } = OUTSIDES[name];
  const outside = new k.CrossSection([outline]).revolve(96);
  const tall = outside.boundingBox().max[2];
  const rim = outline[outline.length - 2][0];
  return { outside, body: outside.subtract(k.Manifold.cylinder(tall, 20, rim - 4, 96).translate([0, 0, 18])) };
}
const make = async (body: any, o: Partial<MoldOptions>) => {
  const k = await kernel;
  const result = moldForSolid(k, body.rotate([-90, 0, 0]), normalizeMoldOptions({ ...MOLD_DEFAULTS, kind: "slip", gap: 30, shrinkage: 0, plasterExpansion: 0, keySize: 12, keyFit: 0.3, wall: 4, slipMake: "plaster", slipPlate: [360, 360, 360], ...o }), false);
  if ("error" in result) throw new Error(`${result.error} ${result.message ?? ""}`);
  return result;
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
    const plan = all.rotate([90, 0, 0]).project();
    expect(plan.toPolygons().length).toBe(1);
    plates.forEach((part) => { expect(bodies(part.solid)).toBe(1); expect(part.solid.intersect(base).volume()).toBeLessThan(0.05); });
  });
});
