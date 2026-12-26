import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { blendSolids } from "@/lib/blendShapes";

/**
 * Tall cylinders and thin-walled tubes with more than 40 sides had every curved side facet outrank their smaller end caps
 * in `waysFacing`, dropping the build-plate plane and bulging below z = 0.
 */
let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

describe("audit gp35-51: blend shared flat sides on tall cylinders and thin-walled tubes", () => {
  it("keeps the build plate flat with a tall 72-sided cylinder, both upright and tilted", () => {
    const box = runtime.Manifold.cube([20, 20, 20]);
    const cyl = runtime.Manifold.cylinder(200, 5, 5, 72).translate([22, 10, 0]);
    const upright = blendSolids(runtime, [box, cyl], 6, "coarse");
    expect([upright.status(), upright.decompose().length]).toEqual(["NoError", 1]);
    expect(upright.boundingBox().min[2]).toBeCloseTo(0, 3);

    const tilted = blendSolids(runtime, [box.rotate([25, 10, 40]), cyl.rotate([25, 10, 40])], 6, "coarse");
    expect([tilted.status(), tilted.decompose().length]).toEqual(["NoError", 1]);
    const back = tilted.rotate([0, 0, -40]).rotate([0, -10, 0]).rotate([-25, 0, 0]);
    expect(back.boundingBox().min[2]).toBeCloseTo(0, 3);
    expect(tilted.volume() / upright.volume()).toBeCloseTo(1, 2);
  }, 60_000);

  it("keeps the build plate flat with a tall 100-sided thin-walled tube", () => {
    const box = runtime.Manifold.cube([20, 20, 20]);
    const outer = runtime.Manifold.cylinder(120, 10, 10, 100);
    const inner = runtime.Manifold.cylinder(122, 9, 9, 100).translate([0, 0, -1]);
    const tube = outer.subtract(inner).translate([26, 10, 0]);
    const blended = blendSolids(runtime, [box, tube], 6, "coarse");
    expect([blended.status(), blended.decompose().length]).toEqual(["NoError", 1]);
    expect(blended.boundingBox().min[2]).toBeCloseTo(0, 3);
  }, 60_000);

  it("keeps curved-only blends closed and unchanged in genus", () => {
    const a = runtime.Manifold.sphere(10, 48);
    const b = runtime.Manifold.sphere(10, 48).translate([14, 0, 0]);
    const blended = blendSolids(runtime, [a, b], 4, "coarse");
    expect([blended.status(), blended.decompose().length, blended.genus()]).toEqual(["NoError", 1, 0]);
  }, 60_000);
});
