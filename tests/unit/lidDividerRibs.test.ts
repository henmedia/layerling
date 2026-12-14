import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, normalizeLidOptions } from "@/lib/lidTool";

/*
 * Issue #2682: a box whose dividers stop below the rim got a push-in lid whose guide ribs for the dividers began only
 * where the divider does, so they hung from the lip's ends in the air over the plate. They stand on the plate now.
 */

/** A pot widening upwards by `slope` mm of radius per mm of height (1.07: about 47 degrees from the vertical). */
async function taperedPotLid(slope: number, dividerDrop: number | null = null) {
  const kernel = await Module();
  kernel.setup();
  const top = 140;
  const bottom = top - 30 * slope;
  const standing = (solid: import("manifold-3d").Manifold) => solid.rotate([-90, 0, 0]);
  const outer = standing(kernel.Manifold.cylinder(30, bottom, top, 96));
  const inner = standing(kernel.Manifold.cylinder(32, bottom + 2 * slope - 2, top + 2 * slope - 2 + 0, 96)).translate([0, 2, 0]);
  let pot = outer.subtract(inner);
  // A divider across the middle, its top `dividerDrop` under the rim.
  if (dividerDrop !== null) pot = pot.add(kernel.Manifold.cube([1.2, 30 - dividerDrop - 2, 300], false).translate([-0.6, 2, -150]).intersect(inner));
  const result = lidForSolid(kernel, pot, normalizeLidOptions({ type: "plug" }));
  if ("error" in result) throw new Error(JSON.stringify(result.error));
  return result.lid as import("manifold-3d").Manifold;
}

/** An L-shaped pot, 30 high, widening upwards by `scale` (its walls lean, and it is not convex). */
async function taperedLPotLid(scale: number) {
  const kernel = await Module();
  kernel.setup();
  const shape = (size: number) => new kernel.CrossSection([[[-size, -size], [size, -size], [size, 0], [0, 0], [0, size], [-size, size]]], "Positive");
  const outer = shape(100).extrude(30, 0, 0, [scale, scale]);
  const inner = shape(100).offset(-2, "Miter", 2, 48).extrude(30, 0, 0, [scale, scale]).translate([0, 0, 2]);
  const body = outer.rotate([-90, 0, 0]).subtract(inner.rotate([-90, 0, 0]));
  const result = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug" }));
  if ("error" in result) throw new Error(JSON.stringify(result.error));
  return result.lid as import("manifold-3d").Manifold;
}

async function lidOf(dividerDrop: number | null) {
  const kernel = await Module();
  kernel.setup();
  // A box 60 wide, 40 deep, 30 tall (y up) with 2 mm walls and floor, open at the top.
  const outer = kernel.Manifold.cube([60, 30, 40], true).translate([0, 15, 0]);
  const inner = kernel.Manifold.cube([56, 30, 36], true).translate([0, 17, 0]);
  let body = outer.subtract(inner);
  if (dividerDrop !== null) {
    // One divider across the middle, 1.2 thick, from the floor up to `dividerDrop` below the rim.
    const height = 30 - dividerDrop - 2;
    const divider = kernel.Manifold.cube([1.2, height, 36.4], false).translate([-0.6, 2, -18.2]);
    body = body.add(divider);
  }
  const result = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug" }));
  if ("error" in result) throw new Error(JSON.stringify(result.error));
  return { kernel, lid: result.lid as import("manifold-3d").Manifold };
}

/** The lid's cross-section at `height` above its lowest point, as the area of what is solid there. */
function areaAt(lid: import("manifold-3d").Manifold, height: number) {
  // The lid stands y up in the scene's frame; its sections are cut with that turned to z.
  const upright = lid.rotate([90, 0, 0]);
  const area = upright.slice(upright.boundingBox().min[2] + height).area();
  upright.delete();
  return area;
}

describe("lid guide ribs for lowered dividers (#2682)", () => {
  it("lets the ribs of a divider 3 mm under the rim stand on the plate, not in the air", { timeout: 60_000 }, async () => {
    const plain = await lidOf(null);
    const lowered = await lidOf(3);
    // The plate is the lowest 2 mm (y 0 to 2) and the lip the 4 mm above it, ending at 6. The divider's ribs begin about
    // 1.1 mm from the tip; right over the plate, where they must start too, they are as wide as there.
    const overPlate = areaAt(lowered.lid, 2.5);
    const atTip = areaAt(lowered.lid, 5.3);
    expect(areaAt(plain.lid, 2.5)).toBeLessThan(areaAt(lowered.lid, 2.5) - 50);
    expect(overPlate).toBeGreaterThan(areaAt(plain.lid, 2.5) + 50);
    expect(Math.abs(overPlate - atTip)).toBeLessThan(15);
    // And no step on the way: every height of the lip shows them.
    for (const height of [2.1, 3, 3.9, 4.6]) expect(areaAt(lowered.lid, height)).toBeGreaterThan(areaAt(plain.lid, height) + 50);
    // A lid for a box without dividers is as it was.
    expect(areaAt(plain.lid, 2.5)).toBeCloseTo(areaAt(plain.lid, 5.3), 6);
  });

  it("leaves the lip of a smoothly leaning pot as it was: no column over a wall that only leans", { timeout: 60_000 }, async () => {
    for (const slope of [0.6, 1.07, 2]) {
      const lid = await taperedPotLid(slope);
      const heights = [2.1, 2.6, 3.1, 3.6, 4.1, 4.6, 5.1, 5.6];
      const areas = heights.map((height) => areaAt(lid, height));
      for (let index = 1; index < areas.length; index += 1) {
        expect(Math.abs(areas[index] - areas[index - 1]), `slope ${slope}, ${heights[index]}: ${areas.map((a) => a.toFixed(1)).join(" ")}`).toBeLessThan(0.1 * areas[index - 1] + 1);
      }
    }
  });

  it("also leaves a leaning wall that is not convex as it was: the levels step, so their distance counts", { timeout: 60_000 }, async () => {
    for (const scale of [1.4, 2]) {
      const lid = await taperedLPotLid(scale);
      const heights = [2.1, 2.6, 3.1, 3.6, 3.9, 4.1, 4.6, 5.1, 5.6];
      const areas = heights.map((height) => areaAt(lid, height));
      for (let index = 1; index < areas.length; index += 1) {
        expect(Math.abs(areas[index] - areas[index - 1]), `scale ${scale}, ${heights[index]}: ${areas.map((a) => a.toFixed(1)).join(" ")}`).toBeLessThan(0.1 * areas[index - 1] + 1);
      }
    }
  });

  it("raises the ribs of a lowered divider in a steeply leaning pot, and only those", { timeout: 60_000 }, async () => {
    for (const slope of [1, 2.8, 3.5]) {
      const lid = await taperedPotLid(slope, 3);
      const plain = await taperedPotLid(slope);
      // Over the plate and at the tip the ribs are there; what the divider adds is the same all the way (its two ribs and
      // the slot between), not the lip's whole round wall.
      const added = [2.3, 3.1, 3.9, 4.6, 5.4].map((height) => areaAt(lid, height) - areaAt(plain, height));
      for (const value of added) expect(value, `slope ${slope}: ${added.map((a) => a.toFixed(1)).join(" ")}`).toBeGreaterThan(20);
      for (const value of added) expect(Math.abs(value - added[added.length - 1]), `slope ${slope}: ${added.map((a) => a.toFixed(1)).join(" ")}`).toBeLessThan(0.35 * added[added.length - 1] + 20);
    }
  });
});
