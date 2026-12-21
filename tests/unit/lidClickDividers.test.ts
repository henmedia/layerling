import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";

/* Click bumps only on the dividers (Discussion #2378): the outer walls stay free, for finger notches say. */

type Kernel = Awaited<ReturnType<typeof Module>>;

/** A box 90 wide (x), 40 deep, 30 tall (y up) with 2 mm walls, in `columns` compartments, divided by walls `divider` thick. */
async function box(columns: number, divider = 2) {
  const kernel = await Module();
  kernel.setup();
  let body = kernel.Manifold.cube([90, 30, 40], true).translate([0, 15, 0]).subtract(kernel.Manifold.cube([86, 30, 36], true).translate([0, 17, 0]));
  for (let index = 1; index < columns; index += 1) {
    body = body.add(kernel.Manifold.cube([divider, 30, 36.2], true).translate([-43 + (86 * index) / columns, 15, 0]));
  }
  return { kernel, body };
}

/** The dimples' middles in the scene (x across, z front to back), or the error's code. */
function dimples({ kernel, body }: { kernel: Kernel; body: import("manifold-3d").Manifold }, options: Partial<LidOptions>) {
  const result = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", clickBumps: true, ...options }));
  if ("error" in result) return result.error.code;
  return result.clickBumps!.dimples.decompose().map((dimple) => {
    const { min, max } = dimple.boundingBox();
    return { x: (min[0] + max[0]) / 2, z: (min[2] + max[2]) / 2 };
  });
}

/** Whether a dimple sits in one of the two dividers of a box with three compartments, not in an outer wall. */
const inDivider = ({ x, z }: { x: number; z: number }) => Math.abs(Math.abs(x) - 43 / 3) < 2.5 && Math.abs(z) < 17;

describe("click bumps only on the dividers", () => {
  it("puts them all against the walls between compartments, fewer than all round", { timeout: 60_000 }, async () => {
    const three = await box(3);
    const all = dimples(three, {});
    const some = dimples(three, { clickBumpsOn: "dividers" });
    if (typeof all === "string" || typeof some === "string") throw new Error(`${all} ${some}`);
    expect(some.length).toBeGreaterThan(0);
    expect(some.every(inDivider)).toBe(true);
    expect(all.some((dimple) => !inDivider(dimple))).toBe(true);
    expect(all.length).toBeGreaterThan(some.length);
  });

  it("keeps them there beside finger notches in the front and back", { timeout: 60_000 }, async () => {
    const some = dimples(await box(3), { clickBumpsOn: "dividers", handle: "notch", notches: 2 });
    if (typeof some === "string") throw new Error(some);
    expect(some.every(inDivider)).toBe(true);
  });

  it("refuses dividers too thin for a dimple", { timeout: 60_000 }, async () => {
    expect(dimples(await box(3, 0.8), { clickBumpsOn: "dividers" })).toBe("clickBumpsNoDivider");
  });

  it("goes all round in a box without dividers", { timeout: 60_000 }, async () => {
    const one = await box(1);
    expect(dimples(one, { clickBumpsOn: "dividers" })).toEqual(dimples(one, {}));
  });

  it("finds a divider with another one running on behind it", { timeout: 60_000 }, async () => {
    // One compartment over the whole depth on the left, two on the right: the wall between the right ones meets the
    // middle of the left one's divider.
    const { kernel, body } = await box(2);
    const tee = body.add(kernel.Manifold.cube([43, 30, 2], true).translate([21.5, 15, 0]));
    const some = dimples({ kernel, body: tee }, { clickBumpsOn: "dividers" });
    if (typeof some === "string") throw new Error(some);
    expect(some.some(({ x, z }) => x < -1 && x > -4 && Math.abs(z) < 3)).toBe(true);
  });

  it("leaves a tongue of wall inside one compartment alone", { timeout: 60_000 }, async () => {
    // A tongue reaching from the front wall into the left compartment, which is open behind it.
    const { kernel, body } = await box(2);
    const tongue = body.add(kernel.Manifold.cube([3, 30, 28], true).translate([-22, 15, 4]));
    const some = dimples({ kernel, body: tongue }, { clickBumpsOn: "dividers" });
    if (typeof some === "string") throw new Error(some);
    expect(some.every(({ x }) => Math.abs(x) < 4)).toBe(true);
  });

  it("leaves an outer wall beside a step into another compartment alone", { timeout: 60_000 }, async () => {
    // An L: the right arm begins just behind the middle of the left arm's right wall, which is an outer wall in front.
    const kernel = await Module();
    kernel.setup();
    const cube = (x0: number, x1: number, z0: number, z1: number, y0 = 0, y1 = 30) => kernel.Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]);
    const body = cube(-30, 1, -30, 30).add(cube(-1, 30, 2, 30)).subtract(cube(-28, -1, -28, 28, 2, 31)).subtract(cube(1, 28, 4, 28, 2, 31));
    const some = dimples({ kernel, body }, { clickBumpsOn: "dividers" });
    if (typeof some === "string") throw new Error(some);
    expect(some.some(({ x, z }) => x < 0 && Math.abs(z) < 2)).toBe(false);
  });

  it("keeps them on the dividers under a lid for each compartment", { timeout: 120_000 }, async () => {
    // One lid per compartment: each lid's bumps go against the dividers it is cut along, none into an outer wall.
    const three = await box(3);
    const all = dimples(three, { split: "each" });
    const some = dimples(three, { split: "each", clickBumpsOn: "dividers" });
    if (typeof all === "string" || typeof some === "string") throw new Error(`${all} ${some}`);
    expect(some.length).toBeGreaterThan(0);
    expect(some.every(inDivider)).toBe(true);
    expect(all.some((dimple) => !inDivider(dimple))).toBe(true);
    // Both dividers keep bumps from the lids on both sides of them.
    expect(some.some(({ x }) => x < 0)).toBe(true);
    expect(some.some(({ x }) => x > 0)).toBe(true);
  });

  it("keeps them on the dividers under lids over several compartments each", { timeout: 120_000 }, async () => {
    // Two lids, the first over two compartments: its divider inside and the one it is cut along both take bumps.
    const some = dimples(await box(3), { split: "custom", splitCounts: [2, 1], clickBumpsOn: "dividers" });
    if (typeof some === "string") throw new Error(some);
    expect(some.every(inDivider)).toBe(true);
    expect(some.some(({ x }) => x < 0)).toBe(true);
    expect(some.some(({ x }) => x > 0)).toBe(true);
  });

  it("reads only the two known choices", () => {
    expect(normalizeLidOptions({ clickBumpsOn: "dividers" }).clickBumpsOn).toBe("dividers");
    expect(normalizeLidOptions({ clickBumpsOn: "corners" as LidOptions["clickBumpsOn"] }).clickBumpsOn).toBe("all");
  });
});
