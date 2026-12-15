import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { hingeKnuckleRadius, lidForSolid, normalizeLidOptions } from "@/lib/lidTool";

/*
 * Lids side by side over a box with compartments (asked on drucktipps3d.de, thread 51041), with the real Manifold
 * kernel: each lid, hinged in the back wall on one shared pin, closes without overlap and swings open by itself, past
 * upright, while its neighbours stay shut.
 */

type Solid = { delete?: () => void };
type Kernel = Awaited<ReturnType<typeof Module>>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;

const RADIUS = hingeKnuckleRadius({ hingePin: 1.75 });
const HEIGHT = 25;
const THICKNESS = 2;

/** A box of three compartments, each 30 wide and 30 deep, 2 mm walls and floor, 1.6 mm dividers up to the rim; its back is -z. */
function threeCompartments(kernel: Kernel, created: Solid[]) {
  const width = 3 * 30 + 2 * 1.6 + 4;
  const depth = 34;
  const outer = kernel.Manifold.cube([width, HEIGHT, depth], true).translate([0, HEIGHT / 2, 0]);
  const inner = kernel.Manifold.cube([width - 4, HEIGHT, depth - 4], true).translate([0, HEIGHT / 2 + 2, 0]);
  let body = outer.subtract(inner);
  created.push(outer, inner, body);
  for (const column of [1, 2]) {
    const divider = kernel.Manifold.cube([1.6, HEIGHT - 2, depth - 4], false).translate([-width / 2 + 2 + column * 31.6 - 1.6, 2, -depth / 2 + 2]);
    const joined = body.add(divider);
    created.push(divider, joined);
    body = joined;
  }
  return { body, width, depth };
}

/** `lid` swung open by `degrees` about an axis along x at height `y` and depth `z`: its front rising. */
function swung(lid: Body, y: number, z: number, degrees: number, created: Solid[]) {
  const there = lid.translate([0, -y, -z]);
  const turned = there.rotate([-degrees, 0, 0]);
  const back = turned.translate([0, y, z]);
  created.push(there, turned, back);
  return back;
}

describe("lids split over the compartments, hinged in the back wall", () => {
  it("close without overlap and each opens by itself past upright", async () => {
    const kernel = await Module();
    kernel.setup();
    const created: Solid[] = [];
    try {
      const { body, width, depth } = threeCompartments(kernel, created);
      const result = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", thickness: THICKNESS, hinge: true, hingeStyle: "flush", split: "each" }));
      if ("error" in result) throw new Error(JSON.stringify(result.error));
      const { knuckles, cuts } = result.hinge!;
      created.push(result.lid, knuckles, cuts!);
      expect(result.lids).toBe(3);
      const whole = body.add(knuckles).subtract(cuts!);
      created.push(whole);
      // The body's knuckles stay one piece with the box: one pin line through all three hinges.
      expect(whole.decompose().length).toBe(1);
      // The lids, turned back over and laid on the rim.
      const turned = result.lid.rotate([180, 0, 0]);
      const lidBox = turned.boundingBox();
      const closed = turned.translate([-width / 2 - lidBox.min[0], HEIGHT + THICKNESS - lidBox.max[1], depth / 2 - lidBox.max[2]]);
      created.push(turned, closed);
      const overlap = closed.intersect(whole);
      created.push(overlap);
      expect(overlap.volume()).toBeLessThan(0.01);
      const lids = closed.decompose().sort((a, b) => a.boundingBox().min[0] - b.boundingBox().min[0]);
      created.push(...lids);
      expect(lids).toHaveLength(3);
      const axisY = HEIGHT + THICKNESS - RADIUS;
      const axisZ = -depth / 2 + RADIUS;
      lids.forEach((lid, index) => {
        // Everything that stays put while this lid opens: the box with its knuckles and the other two lids, shut.
        const others = lids.filter((_, at) => at !== index);
        const rest = kernel.Manifold.union([whole, ...others]);
        created.push(rest);
        for (const degrees of [30, 60, 90, 110]) {
          const hit = swung(lid, axisY, axisZ, degrees, created).intersect(rest);
          created.push(hit);
          expect(hit.volume(), `lid ${index + 1} at ${degrees} degrees`).toBeLessThan(0.01);
        }
        // Each lid has knuckles of its own, round its own middle.
        const box = lid.boundingBox();
        const knuckle = lid.intersect(kernel.Manifold.cube([width + 2, 2 * RADIUS, 2 * RADIUS], true).translate([0, axisY, axisZ]));
        created.push(knuckle);
        expect(knuckle.volume(), `lid ${index + 1} knuckles`).toBeGreaterThan(1);
        const knuckleBox = knuckle.boundingBox();
        expect((knuckleBox.min[0] + knuckleBox.max[0]) / 2).toBeCloseTo((box.min[0] + box.max[0]) / 2, 0);
      });
    } finally {
      Array.from(new Set(created)).forEach((value) => value?.delete?.());
    }
  });
});
