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

describe("Audit gp31-04: doorLidsForStandingSolid keeps floorless half from failing with tooSmall", () => {
  it("builds plug double doors on a two-compartment box with a 0.4 mm divider when one compartment has no floor", () => {
    const outer = keep(kernel.Manifold.cube([90, 30, 40], true).translate([0, 15, 0]));
    const leftCav = keep(kernel.Manifold.cube([42.8, 30, 36], true).translate([-21.6, 17, 0]));
    const rightThrough = keep(kernel.Manifold.cube([42.8, 34, 36], true).translate([21.6, 15, 0]));
    const body = keep(keep(outer.subtract(leftCav)).subtract(rightThrough));

    const res = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", split: "doors", hinge: true, hingeSide: "left", leaveOpenings: true }));
    expect("error" in res).toBe(false);
    if ("error" in res) return;
    [res.lid, res.hinge?.knuckles, res.hinge?.pin].forEach((s) => s && keep(s));
    expect(res.lids).toBe(2);
    expect(res.openings).toBeUndefined();
  });

  it("builds plug double doors when a floorless right half crosses the split line, cutting the left side and plugging the right", () => {
    const outer = keep(kernel.Manifold.cube([90, 30, 40], true).translate([0, 15, 0]));
    const inner = keep(kernel.Manifold.cube([86, 30, 36], true).translate([0, 17, 0]));
    const hole = keep(kernel.Manifold.cube([45, 34, 36], true).translate([20.5, 15, 0]));
    const body = keep(keep(outer.subtract(inner)).subtract(hole));

    const res = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", split: "doors", hinge: true, hingeSide: "left", leaveOpenings: true }));
    expect("error" in res).toBe(false);
    if ("error" in res) return;
    [res.lid, res.hinge?.knuckles, res.hinge?.pin].forEach((s) => s && keep(s));
    expect(res.lids).toBe(2);
    expect(res.openings).toBe(1);
  });

  it("keeps mixed split-line and off-split through-openings open on both doors with exact opening count", () => {
    const outer = keep(kernel.Manifold.cube([90, 30, 40], true).translate([0, 15, 0]));
    const inner = keep(kernel.Manifold.cube([86, 30, 36], true).translate([0, 17, 0]));
    let body = keep(outer.subtract(inner));
    body = keep(body.add(keep(uprightCylinder(30, 10))));
    body = keep(body.add(keep(uprightCylinder(30, 8).translate([-25, 0, 0]))));
    body = keep(body.subtract(keep(uprightCylinder(34, 8).translate([0, -2, 0]))));
    body = keep(body.subtract(keep(uprightCylinder(34, 6).translate([-25, -2, 0]))));

    const open = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", split: "doors", hinge: true, hingeSide: "left", leaveOpenings: true }));
    const closed = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", split: "doors", hinge: true, hingeSide: "left", leaveOpenings: false }));
    expect("error" in open).toBe(false);
    expect("error" in closed).toBe(false);
    if ("error" in open || "error" in closed) return;
    [open.lid, closed.lid].forEach((s) => keep(s));
    expect(open.openings).toBe(2);
    const openDoors = open.lid.decompose().map(keep).sort((a, b) => a.boundingBox().min[0] - b.boundingBox().min[0]);
    const closedDoors = closed.lid.decompose().map(keep).sort((a, b) => a.boundingBox().min[0] - b.boundingBox().min[0]);
    expect(openDoors.map((d) => d.genus())).toEqual([closedDoors[0].genus() + 1, closedDoors[1].genus()]);
  });
});
