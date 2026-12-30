import Module from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { hingeKnuckleRadius, lidForSolid, normalizeLidOptions } from "@/lib/lidTool";

let kernel: Awaited<ReturnType<typeof Module>>;
beforeAll(async () => {
  kernel = await Module();
  kernel.setup();
});

/** A box open at its top, 100 × 40 × 70, whose outer top edge is rounded by `r`. */
function roundedBox(r: number) {
  const { Manifold } = kernel;
  const layer = (inset: number, y: number) => Manifold.cube([100 - 2 * inset, 0.02, 70 - 2 * inset], true).translate([0, y, 0]);
  const steps = Array.from({ length: 13 }, (_, i) => (i / 12) * (Math.PI / 2));
  const outer = Manifold.hull([layer(0, 0.01), ...steps.map((a) => layer(r - r * Math.cos(a), 40 - r + r * Math.sin(a) - 0.01))]);
  return outer.subtract(Manifold.cube([100 - 2 * (r + 2), 40, 70 - 2 * (r + 2)], true).translate([0, 23, 0]));
}

describe("a hinged lid on a box with a rounded top edge", () => {
  it("closes and opens clear of the wall, and its body's knuckles stay on the box", () => {
    for (const r of [3, 6]) for (const type of ["plug", "flat"] as const) for (const hingeSide of ["back", "left"] as const) {
      const body = roundedBox(r);
      const options = normalizeLidOptions({ type, hinge: true, hingeStyle: "outside", hingeSide, placeOnBox: true });
      const made = lidForSolid(kernel, body, options);
      const what = `${type}, r ${r}, ${hingeSide}`;
      if ("error" in made) throw new Error(`${what}: ${made.error.code}`);
      const closed = made.closed ? made.lid.transform(made.closed as never) : made.lid;
      expect(closed.intersect(body).volume(), what).toBeLessThan(0.02);
      expect(closed.intersect(made.hinge!.knuckles).volume(), what).toBeLessThan(0.02);
      expect(made.lid.decompose(), what).toHaveLength(1);
      expect(body.add(made.hinge!.knuckles).decompose(), what).toHaveLength(1);
      // The hinge's line lies a knuckle's radius inside the furthest back and the top of the knuckles.
      const { min, max } = made.hinge!.knuckles.boundingBox();
      const radius = hingeKnuckleRadius(options);
      const line = hingeSide === "back" ? [0, max[1] - radius, min[2] + radius] : [min[0] + radius, max[1] - radius, 0];
      const whole = body.add(made.hinge!.knuckles);
      for (const angle of [2, 10, 30, 60, 90]) {
        const turned = closed.translate([-line[0], -line[1], -line[2]]).rotate(hingeSide === "back" ? [-angle, 0, 0] : [0, 0, angle]).translate([line[0], line[1], line[2]]);
        expect(turned.boundingBox().max[1], `${what}: turned the wrong way`).toBeGreaterThan(closed.boundingBox().max[1] + 1);
        expect(turned.intersect(whole).volume(), `${what}, open ${angle}`).toBeLessThan(0.05);
      }
    }
  });

  it("stays where it was when the lid's knuckles clear a rib or a leaning wall", () => {
    const { Manifold } = kernel;
    const plain = (height: number) => Manifold.cube([100, height, 70], true).translate([0, height / 2, 0]).subtract(Manifold.cube([94, height, 64], true).translate([0, height / 2 + 3, 0]));
    const furthestBack = (body: ReturnType<typeof plain>) => {
      const made = lidForSolid(kernel, body, normalizeLidOptions({ type: "flat", hinge: true, hingeStyle: "outside", placeOnBox: true }));
      if ("error" in made) throw new Error(made.error.code);
      return made.hinge!.knuckles.boundingBox();
    };
    for (const height of [40, 8]) {
      // In the middle, where the body's own knuckle stands.
      const rib = Manifold.cube([3, height - 1, 1], true).translate([0, (height - 1) / 2, -35.5]);
      const ribbed = plain(height).add(rib);
      const { min, max } = furthestBack(ribbed);
      const before = furthestBack(plain(height));
      expect(min[2], `height ${height}`).toBeCloseTo(before.min[2], 6);
      expect(max[2], `height ${height}`).toBeCloseTo(before.max[2], 6);
    }
    const leaning = Manifold.hull([Manifold.cube([114, 0.01, 84], true), Manifold.cube([100, 0.01, 70], true).translate([0, 40, 0])]).subtract(Manifold.cube([94, 40, 64], true).translate([0, 23, 0]));
    // The outline is taken a hair below the top, where this wall stands 0.05 mm further out.
    expect(furthestBack(leaning).min[2]).toBeGreaterThan(furthestBack(plain(40)).min[2] - 0.1);
  });
});
