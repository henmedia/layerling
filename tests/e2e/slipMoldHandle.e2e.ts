import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { MOLD_DEFAULTS, moldForSolid, normalizeMoldOptions, type MoldOptions } from "@/lib/moldTool";
import { slipSeamFaces, slipTurnTowards } from "@/lib/slipMold";

/*
 * A vessel with something sticking out of it (a cup's handle, a teapot's spout): the seams run through it, whichever way
 * it points, and the pieces made really come off, which is checked by pulling them off the vessel, not by the report.
 */
const kernel = (async () => { const k: any = await Module(); k.setup(); return k; })();
const DOWN = 5;
/** z up, the handle towards `angle`. */
async function cup(angle: number, { spout, hollow = true, square = false }: { spout?: number; hollow?: boolean; square?: boolean } = {}) {
  const k = await kernel;
  const handle = square
    ? k.Manifold.cube([30, 10, 55], true).subtract(k.Manifold.cube([18, 20, 35], true)).translate([50, 0, 45])
    : k.Manifold.revolve(k.CrossSection.circle(5, 32).translate([22, 0]), 64).rotate([90, 0, 0]).translate([40, 0, 45]);
  let body = k.Manifold.cylinder(90, 38, 40, 96).add(handle);
  if (spout !== undefined) body = body.add(k.Manifold.cylinder(40, 7, 5, 48).rotate([0, 60, 0]).translate([33, 0, 45]).rotate([0, 0, spout]));
  if (hollow) body = body.subtract(k.Manifold.cylinder(90, 34, 36, 96).translate([0, 0, DOWN]));
  return body.rotate([0, 0, angle]).translate([120, -40, 0]);
}
const make = async (body: any, o: Partial<MoldOptions>) => {
  const k = await kernel;
  const result = moldForSolid(k, body.rotate([-90, 0, 0]), normalizeMoldOptions({ ...MOLD_DEFAULTS, kind: "slip", gap: 30, shrinkage: 10, keySize: 12, keyFit: 0.3, wall: 4, slipMake: "plaster", slipAuto: true, ...o }), false);
  if ("error" in result) throw new Error(`${result.error} ${result.message ?? ""}`);
  return result;
};
/** How much of a side piece runs into the vessel on its way out along the middle of its angle, mm³. */
async function caught(body: any, result: Awaited<ReturnType<typeof make>>) {
  const k = await kernel;
  const { used, guide, scale } = result.slip!;
  const [x, y] = guide!.axis;
  // The vessel's outside, its inside filled, made larger as the mold does (about its axis).
  const vessel = k.Manifold.union([body, k.Manifold.cylinder(90 - DOWN, 35, 37, 96).translate([x, y, DOWN])]).translate([-x, -y, 0]).scale(scale).translate([x, y, 0]);
  let most = 0;
  result.parts.filter((part) => part.role === "slipSide").forEach((part, index) => {
    const middle = ((used!.turn + ((index + 0.5) * 360) / used!.sides) * Math.PI) / 180;
    const piece = part.solid.rotate([90, 0, 0]);
    for (const out of [0.5, 2, 6, 15, 40]) most = Math.max(most, piece.translate([out * Math.cos(middle), out * Math.sin(middle), 0]).intersect(vessel).volume());
  });
  return most;
}

describe("a slip mold of a vessel with a handle", () => {
  for (const angle of [0, 37, 90, 151.5, 200]) for (const square of [false, true]) {
    it(`lays a seam through ${square ? "an angular" : "a round"} handle at ${angle}°, and both halves come off`, async () => {
      const body = await cup(angle, { square });
      const result = await make(body, {});
      const { used, ok, guide, optimal } = result.slip!;
      expect(ok).toBe(true);
      expect(result.warnings).not.toContain("undercut");
      expect(used).toEqual(optimal);
      expect(used!.sides).toBe(2);
      expect(Math.abs(((angle - used!.turn + 270) % 180) - 90)).toBeLessThan(0.11);
      // The cup's own middle, not that of the cup with its handle.
      expect(guide!.axis[0]).toBeCloseTo(120, 1);
      expect(guide!.axis[1]).toBeCloseTo(-40, 1);
      expect(await caught(body, result)).toBeLessThan(1);
    });
  }

  it("lays one seam through a handle and a spout opposite it, also on a solid body", async () => {
    for (const hollow of [true, false]) {
      const body = await cup(64, { spout: 180, hollow });
      const result = await make(body, {});
      expect(result.slip!.ok).toBe(true);
      expect(result.slip!.guide!.sticksOut).toHaveLength(2);
      expect(await caught(body, result)).toBeLessThan(1);
    }
  });

  it("says which part lies beside the seams, and where on the model it locks, with seams set by hand", async () => {
    const body = await cup(37);
    const result = await make(body, { slipAuto: false, slipSides: 2, slipBase: false, slipTurn: 80 });
    expect(result.slip!.ok).toBe(false);
    expect(result.warnings).toContain("undercut");
    expect(result.slip!.used!.turn).toBe(80);
    expect(result.slip!.flags).toContainEqual({ kind: "offSeam", angle: 37, turn: 37 });
    expect(await caught(body, result)).toBeGreaterThan(50);
    const marks = result.slip!.stuckPositions!;
    expect(marks.length % 9).toBe(0);
    // On the vessel as it stands, not on the one made larger.
    const box = body.boundingBox();
    for (let i = 0; i < marks.length; i += 1) {
      expect(marks[i]).toBeGreaterThan([box.min[0], box.min[2], -box.max[1]][i % 3] - 0.05);
      expect(marks[i]).toBeLessThan([box.max[0], box.max[2], -box.min[1]][i % 3] + 0.05);
    }
  });

  it("warns when no seams do: a handle and a spout that no plane runs through and that lock every way", async () => {
    const k = await kernel;
    // A dent all round under a lug: nothing pulled sideways or down leaves it.
    const pocket = k.Manifold.cylinder(30, 6, 14, 48).rotate([0, 90, 0]).translate([20, 0, 45]);
    const body = (await cup(0, { hollow: false })).subtract(pocket.rotate([0, 0, 90]).translate([120, -40, 0])).subtract(k.Manifold.sphere(9, 48).translate([120, -76, 45]));
    const result = await make(body, {});
    expect(result.slip!.optimal).toBeNull();
    expect(result.slip!.ok).toBe(false);
    expect(result.slip!.stuckPositions!.length).toBeGreaterThan(0);
  });

  it("keeps the pieces asked for on a vessel they come off", async () => {
    const k = await kernel;
    const pot = k.Manifold.cylinder(90, 38, 45, 96).subtract(k.Manifold.cylinder(90, 34, 41, 96).translate([0, 0, 5]));
    const { used, ok, guide } = (await make(pot, { slipSides: 3, slipBase: true, slipBaseSeam: 8 })).slip!;
    expect(ok).toBe(true);
    expect(used).toEqual({ sides: 3, base: true, baseSeam: 8, turn: 0 });
    expect(guide!.sticksOut).toEqual([]);
  });

  it("makes whole case panels round a cup, clear of its plaster", async () => {
    const body = await cup(37);
    const plaster = await make(body, {});
    const cases = await make(body, { slipMake: "cases", slipPlate: [360, 360, 360] });
    const panels = cases.parts.filter((part) => part.role !== "slipClips");
    expect(panels).toHaveLength(6);
    panels.forEach((panel, index) => {
      expect(panel.solid.decompose().filter((part: any) => part.volume() > 0)).toHaveLength(1);
      expect(panel.solid.intersect(plaster.parts[Math.floor(index / 3)].solid).volume()).toBeLessThan(0.05);
    });
  });
});

describe("the seams on the model", () => {
  const guide = { axis: [10, 20] as [number, number], bottom: 0, top: 90, reach: 60, sticksOut: [37] };
  it("draws a face per seam and one at the base's", () => {
    expect(slipSeamFaces(guide, { sides: 3, base: true, baseSeam: 11, turn: 0 }, 1.1).faces).toHaveLength(4);
    expect(slipSeamFaces(guide, { sides: 3, base: true, baseSeam: 11, turn: 0 }, 1.1).faces[3][0][1]).toBeCloseTo(10, 6);
    const { up, centre } = slipSeamFaces(guide, { sides: 2, base: false, baseSeam: 0, turn: 90 }, 1);
    expect(up[2]).toBeCloseTo(-1, 6);
    expect(centre).toEqual([10, 45, -20]);
  });
  it("turns with the knob and is caught by a handle near a seam", () => {
    const towards = (degrees: number): [number, number, number] => [Math.cos((degrees * Math.PI) / 180), 0, -Math.sin((degrees * Math.PI) / 180)];
    expect(slipTurnTowards(towards(80), 2, [37])).toBe(80);
    expect(slipTurnTowards(towards(35), 2, [37])).toBe(37);
    expect(slipTurnTowards(towards(220), 2, [37])).toBe(217);
    expect(slipTurnTowards(towards(359.8), 3, [])).toBe(0);
    expect(slipTurnTowards(towards(359), 2, [359.6])).toBe(359.6);
    expect(slipTurnTowards(towards(359), 2, [179.8])).toBe(359.8);
    expect(slipTurnTowards(towards(359), 2, [359.96])).toBe(0);
  });
});
