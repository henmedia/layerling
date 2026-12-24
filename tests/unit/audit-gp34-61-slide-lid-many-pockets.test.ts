import Module from "manifold-3d";
import { expect, it } from "vitest";
import { lidForSolid, normalizeLidOptions } from "@/lib/lidTool";

/**
 * A slide-in lid's click bump looks for its line among all lines across the box. Over a tray with hundreds of round
 * pockets each line was cut against every pocket's outline, and the lid took four seconds instead of one. Counted here
 * are the outline points handed to the kernel for it, as a time would depend on the machine.
 */
it("audit gp34-61: a slide-in lid with a click bump does not cut every line against the whole tray", async () => {
  const kernel = await Module();
  kernel.setup();
  const pockets = [];
  for (let x = -91; x <= 91; x += 14) for (let z = -91; z <= 91; z += 14) pockets.push(kernel.Manifold.cylinder(30, 6.4, 6.4, 48).rotate([-90, 0, 0]).translate([x, 2, z]));
  const tray = kernel.Manifold.cube([204, 20, 204]).translate([-102, 0, -102]).subtract(kernel.Manifold.union(pockets));
  const outlinePoints = tray.rotate([90, 0, 0]).slice(-10).numVert() || pockets.length * 48;
  const proto = Object.getPrototypeOf(kernel.CrossSection.square([1, 1])) as unknown as { intersect: (this: { numVert(): number }, other: unknown) => unknown };
  const intersect = proto.intersect;
  let points = 0;
  proto.intersect = function counted(other) {
    points += this.numVert();
    return intersect.call(this, other);
  };
  try {
    const result = lidForSolid(kernel, tray, normalizeLidOptions({ type: "slide", clickBumps: true, thickness: 2.5 }));
    if ("error" in result) throw new Error(result.error.code);
    expect(result.slide!.bumps).toBeGreaterThan(0);
  } finally {
    proto.intersect = intersect;
  }
  // Every line against the whole tray came to 386 times its outline, band by band it is 66 times.
  expect(points / outlinePoints).toBeLessThan(120);
}, 30_000);
