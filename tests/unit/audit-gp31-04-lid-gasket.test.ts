import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, normalizeLidOptions } from "@/lib/lidTool";

type Kernel = Awaited<ReturnType<typeof Module>>;
type Solid = ReturnType<Kernel["Manifold"]["cube"]>;

let kernel: Kernel;
const created: { delete?: () => void }[] = [];
const keep = <T extends { delete?: () => void }>(value: T): T => {
  created.push(value);
  return value;
};

beforeAll(async () => {
  kernel = await Module();
  kernel.setup();
});

afterAll(() => {
  new Set(created).forEach((value) => value.delete?.());
});

function uprightCylinder(h: number, r: number): Solid {
  return keep(kernel.Manifold.cylinder(h, r, r, 64).rotate([-90, 0, 0]));
}

function frustum(topW: number, botW: number, y0: number, y1: number): Solid {
  const sTop = keep(kernel.CrossSection.square([topW, topW], true));
  const sBot = keep(kernel.CrossSection.square([botW, botW], true));
  const a = keep(keep(sBot.extrude(0.01)).translate([0, 0, y0]));
  const b = keep(keep(sTop.extrude(0.01)).translate([0, 0, y1 - 0.01]));
  return keep(keep(kernel.Manifold.hull([a, b])).rotate([-90, 0, 0]));
}

describe("Audit gp31-04: lidGasket keeps groove clear of rim through-openings and seals outward-leaning walls", () => {
  it("routes the gasket groove outside a through-hole in a thick rim instead of cutting through it", () => {
    const outer = keep(kernel.Manifold.cube([60, 20, 60], true).translate([0, 10, 0]));
    const cav = keep(kernel.Manifold.cube([40, 20, 40], true).translate([0, 12, 0]));
    // 10 mm rim; r=2 through-hole at x=23 reaches x=25 (5 mm clear of outer edge at x=30, >= 3.6 mm needed).
    const hole = keep(uprightCylinder(26, 2).translate([23, -3, 0]));
    const body = keep(keep(outer.subtract(cav)).subtract(hole));

    const res = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", gasket: true, leaveOpenings: true }));
    expect("error" in res).toBe(false);
    if ("error" in res) return;
    [res.lid, res.gasket?.groove, res.gasket?.rim, res.gasket?.ring].forEach((s) => s && keep(s));

    expect(res.openings).toBe(1);
    expect(keep(res.gasket!.groove.intersect(hole)).volume()).toBe(0);
    expect(keep(res.gasket!.ring.intersect(hole)).volume()).toBe(0);
  });

  it("refuses a gasket with gasketNoRoom when a through-hole lies too close to the outer wall of a thick rim", () => {
    const outer = keep(kernel.Manifold.cube([60, 20, 60], true).translate([0, 10, 0]));
    const cav = keep(kernel.Manifold.cube([40, 20, 40], true).translate([0, 12, 0]));
    // r=2 through-hole at x=27.5 leaves only 0.5 mm outside it (< 3.6 mm needed).
    const hole = keep(uprightCylinder(26, 2).translate([27.5, -3, 0]));
    const body = keep(keep(outer.subtract(cav)).subtract(hole));

    const res = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", gasket: true, leaveOpenings: true }));
    expect(res).toEqual({ error: { code: "gasketNoRoom" } });
  });

  it("thickens an outward-leaning inner wall below a thick rim so the groove does not break into the cavity", () => {
    // Outward-leaning frustum: top 40x40 at y=20, bottom 80x80 at y=0, true 4 mm horizontal wall (>= 3.6 mm at rim).
    const outer = frustum(40, 80, 0, 20);
    const innerClipped = frustum(32, 68, 2, 20);
    const innerCut = frustum(31, 68, 2, 20.5);
    const body = keep(outer.subtract(innerCut));

    const res = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", gasket: true }));
    expect("error" in res).toBe(false);
    if ("error" in res) return;
    [res.lid, res.gasket?.groove, res.gasket?.rim, res.gasket?.ring].forEach((s) => s && keep(s));

    expect(res.gasket!.rim).not.toBeNull();
    expect(res.gasket!.added).toBe(0);

    const bodyWithRim = keep(body.add(res.gasket!.rim!));
    const bodyGrooved = keep(bodyWithRim.subtract(res.gasket!.groove));
    const breakthrough = keep(keep(res.gasket!.groove.intersect(innerClipped)).subtract(res.gasket!.rim!)).volume();
    expect(breakthrough).toBe(0);

    // At y=18.6 (inside the groove), both outer and inner walls around the groove must stay intact (2 concentric rings = 4 polygons).
    const slice = keep(keep(bodyGrooved.rotate([90, 0, 0])).slice(18.6));
    expect(slice.toPolygons().length).toBe(4);
  });

  it("keeps standard vertical boxes and central through-tubes working cleanly", () => {
    // Thick vertical box with central through-tube (inside cavity, clear of rim).
    const outer = keep(kernel.Manifold.cube([60, 20, 60], true).translate([0, 10, 0]));
    const cav = keep(kernel.Manifold.cube([50, 20, 50], true).translate([0, 12, 0]));
    const tube = keep(uprightCylinder(20, 8));
    const bore = keep(uprightCylinder(26, 5).translate([0, -3, 0]));
    const body = keep(keep(keep(outer.subtract(cav)).add(tube)).subtract(bore));

    const res = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", gasket: true, leaveOpenings: true }));
    expect("error" in res).toBe(false);
    if ("error" in res) return;
    [res.lid, res.gasket?.groove, res.gasket?.rim, res.gasket?.ring].forEach((s) => s && keep(s));
    expect(res.openings).toBe(1);
    expect(res.gasket!.rim).toBeNull();
    expect(res.gasket!.added).toBe(0);
    expect(keep(res.gasket!.groove.intersect(bore)).volume()).toBe(0);
  });
});
