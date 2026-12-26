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
    for (const steps of [12, 14, 18, 30, 32, 38]) {
      const cyl = runtime.Manifold.cylinder(20, 10, 10, steps).rotate([90, 0, 0]);
      const shifted = cyl.translate([26, 20, -cyl.boundingBox().min[2]]);
      const blended = blendSolids(runtime, [box, shifted], 6, "coarse");
      expect([blended.status(), blended.decompose().length], `cyl steps=${steps}`).toEqual(["NoError", 1]);
      expect(blended.boundingBox().min[2], `cyl steps=${steps}`).toBeLessThan(-0.1);
    }
  }, 60_000);

  it("F7: does not flatten a torus across tube step counts (12/14/18/30/36/38) and keeps four flat wheel facets flat", () => {
    const box = runtime.Manifold.cube([20, 20, 20]);

    // Torus 40 x 10 mm (major radius 15, tube radius 5) beside a box: must keep curved blend regardless of tube steps % 4.
    const torusAtZero = (tubeSteps: number) => {
      const circle: [number, number][] = [];
      for (let i = 0; i < tubeSteps; i += 1) {
        const a = (2 * Math.PI * i) / tubeSteps;
        circle.push([15 + 5 * Math.cos(a), 5 + 5 * Math.sin(a)]);
      }
      const raw = runtime.Manifold.revolve([circle], 36);
      return raw.translate([36, 10, -raw.boundingBox().min[2]]);
    };
    for (const tubeSteps of [12, 14, 18, 30, 36, 38]) {
      const blended = blendSolids(runtime, [box, torusAtZero(tubeSteps)], 6, "coarse");
      expect([blended.status(), blended.decompose().length], `torus steps=${tubeSteps}`).toEqual(["NoError", 1]);
      expect(blended.boundingBox().min[2], `torus steps=${tubeSteps}`).toBeLessThan(-0.5);
    }

    // Four separated wheels with flat bottom facets (steps % 4 === 2) supporting a chassis still stay flat on z = 0.
    const wheel = runtime.Manifold.cylinder(4, 6, 6, 14).rotate([90, 0, 0]);
    const wz = -wheel.boundingBox().min[2];
    const body = runtime.Manifold.cube([36, 20, 10]).translate([0, 0, 5]);
    const car = runtime.Manifold.union([
      body,
      wheel.translate([6, 4, wz]),
      wheel.translate([30, 4, wz]),
      wheel.translate([6, 20, wz]),
      wheel.translate([30, 20, wz]),
    ]).translate([22, 0, 0]);
    const carBlended = blendSolids(runtime, [box, car], 6, "coarse");
    expect([carBlended.status(), carBlended.decompose().length]).toEqual(["NoError", 1]);
    expect(carBlended.boundingBox().min[2]).toBeCloseTo(0, 3);
  }, 60_000);

  it("F7: does not flatten spheres or heavily rounded boxes across step counts while keeping flat-bottom rounded boxes flat", () => {
    const box = runtime.Manifold.cube([20, 20, 20]);

    // Sphere beside a box across step counts (both Manifold.sphere and revolved semicircle with bottom facet).
    const revolvedSphereAtZero = (steps: number) => {
      const pts: [number, number][] = [];
      for (let i = 0; i <= steps / 2; i += 1) {
        const a = -Math.PI / 2 + (Math.PI * i) / (steps / 2);
        const r = Math.max(0, 10 * Math.cos(a));
        pts.push([r, 10 + 10 * Math.sin(a)]);
      }
      const raw = runtime.Manifold.revolve([pts], steps);
      return raw.translate([28, 10, -raw.boundingBox().min[2]]);
    };
    for (const steps of [12, 14, 18, 30, 38]) {
      const s1 = runtime.Manifold.sphere(10, steps);
      const b1 = blendSolids(runtime, [box, s1.translate([28, 10, -s1.boundingBox().min[2]])], 6, "coarse");
      expect(b1.boundingBox().min[2], `sphere steps=${steps}`).toBeLessThan(-0.1);
      const b2 = blendSolids(runtime, [box, revolvedSphereAtZero(steps)], 6, "coarse");
      expect(b2.boundingBox().min[2], `revolved sphere steps=${steps}`).toBeLessThan(-0.1);
    }

    // Heavily rounded box (pill/cushion whose flat core < 25% of shadow) stays curved across step counts,
    // while a normal rounded box (flat bottom >= 25% of shadow) stays flat on the plate.
    const roundedBoxAtZero = (r: number, steps: number) => {
      const half = 10 - r;
      const corner = runtime.Manifold.sphere(r, steps);
      const corners: Manifold[] = [];
      for (const x of [-half, half]) for (const y of [-half, half]) for (const z of [-half, half]) {
        corners.push(corner.translate([x, y, z]));
      }
      const raw = runtime.Manifold.hull(corners);
      return raw.translate([28, 10, -raw.boundingBox().min[2]]);
    };
    for (const steps of [12, 14, 18, 30, 38]) {
      // r = 9 on 20x20x20 box -> flat bottom is 2x2 = 4 mm² (1% of 400 mm² shadow) -> curved!
      const curved = blendSolids(runtime, [box, roundedBoxAtZero(9, steps)], 6, "coarse");
      expect(curved.boundingBox().min[2], `heavily rounded box steps=${steps}`).toBeLessThan(-0.1);
      // r = 2 on 20x20x20 box -> flat bottom is 16x16 = 256 mm² (64% of shadow) -> flat on z = 0!
      const flat = blendSolids(runtime, [box, roundedBoxAtZero(2, steps)], 6, "coarse");
      expect(flat.boundingBox().min[2], `normal rounded box steps=${steps}`).toBeCloseTo(0, 3);
    }
  }, 60_000);
});
