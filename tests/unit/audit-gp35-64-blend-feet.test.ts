import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type Manifold, type ManifoldToplevel } from "manifold-3d";
import { blendSolids } from "@/lib/blendShapes";

/**
 * Audit gp35-64: a table resting on four small coplanar feet (summed foot area below FLAT_SHARE 0.25)
 * beside a box must stay flat on the build plate (upright and tilted) without altering ordinary shapes.
 */
let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

function tableSolid(topSide: number, topThickness: number, legSide: number, totalHeight: number): Manifold {
  const legH = totalHeight - topThickness;
  const top = runtime.Manifold.cube([topSide, topSide, topThickness]).translate([0, 0, legH]);
  const offsets: [number, number][] = [
    [0, 0],
    [topSide - legSide, 0],
    [0, topSide - legSide],
    [topSide - legSide, topSide - legSide],
  ];
  return runtime.Manifold.union([top, ...offsets.map(([x, y]) => runtime.Manifold.cube([legSide, legSide, legH]).translate([x, y, 0]))]);
}

describe("audit gp35-64: blend keeps table on four small feet flat on the plate", () => {
  it("does not bulge below z = 0 for a table with 11% feet beside a box, upright and tilted", () => {
    const box = runtime.Manifold.cube([20, 20, 20]);
    const table = tableSolid(30, 4, 5, 20).translate([22, 0, 0]);
    const upright = blendSolids(runtime, [box, table], 6, "coarse");
    expect([upright.status(), upright.decompose().length]).toEqual(["NoError", 1]);
    expect(upright.boundingBox().min[2]).toBeCloseTo(0, 3);
    expect(upright.boundingBox().max[2]).toBeCloseTo(20, 3);

    const tilted = blendSolids(runtime, [box.rotate([25, 10, 40]), table.rotate([25, 10, 40])], 6, "coarse");
    expect([tilted.status(), tilted.decompose().length]).toEqual(["NoError", 1]);
    const back = tilted.rotate([0, 0, -40]).rotate([0, -10, 0]).rotate([-25, 0, 0]);
    expect(back.boundingBox().min[2]).toBeCloseTo(0, 3);
    expect(back.boundingBox().max[2]).toBeCloseTo(20, 3);
  }, 60_000);

  it("does not bulge below z = 0 for very narrow 4% feet with a sloped underside beside a box", () => {
    const box = runtime.Manifold.cube([20, 20, 20]);
    const cap = runtime.Manifold.cylinder(8, 2, 15, 32).translate([15, 15, 12]);
    // Feet sit inside the round cap (radius 15) and span 18 x 18 (~46% of cap shadow), with summed foot area 36 mm² (~5% of shadow).
    const legOffsets: [number, number][] = [[6, 6], [21, 6], [6, 21], [21, 21]];
    const table = runtime.Manifold.union([cap, ...legOffsets.map(([x, y]) => runtime.Manifold.cube([3, 3, 18]).translate([x, y, 0]))]).translate([16, 0, 0]);
    const blended = blendSolids(runtime, [box, table], 6, "coarse");
    expect([blended.status(), blended.decompose().length]).toEqual(["NoError", 1]);
    expect(blended.boundingBox().min[2]).toBeCloseTo(0, 3);
  }, 60_000);

  it("does not treat a single curved facet of a horizontal cylinder as a flat base", () => {
    const box = runtime.Manifold.cube([20, 20, 20]);
    const cyl = runtime.Manifold.cylinder(20, 10, 10, 32).rotate([90, 0, 0]).translate([28, 20, 10]);
    const blended = blendSolids(runtime, [box, cyl], 6, "coarse");
    expect([blended.status(), blended.decompose().length]).toEqual(["NoError", 1]);
    // Cylinder lies on a single convex facet (below FLAT_SHARE), so the smooth blend keeps its curved underside.
    expect(blended.boundingBox().min[2]).toBeLessThan(-0.1);
  }, 60_000);
});
