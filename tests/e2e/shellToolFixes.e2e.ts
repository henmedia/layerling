import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import Module from "manifold-3d";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";
import { cavityProbe, shellDividersSolid } from "@/lib/cadShellGrid";
import { shellStackSolid } from "@/lib/cadShellStack";
import { SHELL_INSERT_PLAY, shellInsertForSolids } from "@/lib/shellInsert";

/*
 * Points from the review in Discussion #2232: a loose tray in a box that widens upwards, a grip bar on a narrow
 * drawer, a grip in a low stacking box, and dividers in a U-shaped box.
 */

async function manifoldRuntime() {
  const manifold = await Module();
  manifold.setup();
  return manifold;
}
type Manifold = Awaited<ReturnType<typeof manifoldRuntime>>;
type Body = ReturnType<Manifold["Manifold"]["cube"]>;

/** A block from `low` to `high` across (x, z), `bottom` to `top` up (y). */
const block = (kernel: Manifold, low: [number, number], high: [number, number], bottom: number, top: number) =>
  kernel.Manifold.cube([high[0] - low[0], top - bottom, high[1] - low[1]], false).translate([low[0], bottom, low[1]]);

/** The outline (x, z) a plane at height y cuts from a body standing y up. */
function widthAt(body: Body, y: number) {
  // Turned so that the scene's y is the kernel's z, where slice cuts.
  const cut = body.rotate([90, 0, 0]).slice(y);
  const bounds = cut.bounds();
  return bounds.max[0] - bounds.min[0];
}

describe("a loose tray and its grip bar (Discussion #2232, real Manifold kernel)", () => {
  it("keeps a tray as wide as a box that widens upwards lets it be at each height, not as narrow as its foot", async () => {
    const kernel = await manifoldRuntime();
    // A box 60 wide at its foot and 72 at its rim, 40 deep, 30 high, 2 mm of wall and floor.
    const ring = (half: number, depth: number) => [[-half, -depth / 2], [half, -depth / 2], [half, depth / 2], [-half, depth / 2]] as [number, number][];
    const frustum = (low: number, high: number, depth: number, from: number, to: number) => {
      const foot = kernel.CrossSection.ofPolygons([ring(low, depth)]).extrude(0.001).translate([0, 0, from]);
      const head = kernel.CrossSection.ofPolygons([ring(high, depth)]).extrude(0.001).translate([0, 0, to - 0.001]);
      return kernel.Manifold.hull([foot, head]).rotate([-90, 0, 0]);
    };
    const outer = frustum(30, 36, 40, 0, 30);
    const inner = frustum(28 + 0.4, 34, 36, 2, 31);
    const box = outer.subtract(inner);
    const result = shellInsertForSolids(kernel, box, box, { plain: true });
    if ("error" in result) throw new Error(result.error);
    const tray = result.insert as Body;
    // Low down it is as narrow as the box is there, the play less; near its top clearly wider.
    const low = widthAt(tray, 4);
    const high = widthAt(tray, 20);
    expect(high).toBeGreaterThan(low + 4);
    // Wider, yet still clear of the box, and in one piece.
    expect(tray.intersect(box).volume()).toBeLessThan(0.01);
    expect(tray.decompose().length).toBe(1);
  });

  it("makes the grip bar no wider than a narrow drawer, so it does not reach into the box's sides", async () => {
    const kernel = await manifoldRuntime();
    // A narrow box, 14 wide, 60 deep, 30 high, open at the top and at the front (+z): narrower than the bar is high.
    const box = block(kernel, [-7, -30], [7, 30], 0, 30).subtract(block(kernel, [-5, -28], [5, 31], 2, 31));
    const result = shellInsertForSolids(kernel, box, box, { plain: true, knob: "bar" });
    if ("error" in result) throw new Error(result.error);
    expect(result.side).toBe("front");
    const tray = result.insert as Body;
    const bounds = tray.boundingBox();
    // Across, the bar stays within the tray: the inside less the play on each side.
    expect(bounds.max[0] - bounds.min[0]).toBeLessThanOrEqual(10 - 2 * SHELL_INSERT_PLAY + 1e-3);
    // Pushed in all the way, it meets nothing of the box.
    expect(tray.intersect(box).volume()).toBeLessThan(0.01);
  });
});

const ROTATE_Z_TO_Y: number[] = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

describe("a stacking box's grip and dividers in a U-shaped box (Discussion #2232, real OCCT kernel)", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  function yUp(shape: ShapeHandle) {
    const turned = kernel.transform(shape, ROTATE_Z_TO_Y);
    kernel.release(shape);
    return turned;
  }

  it("cuts a grip into a stacking box too low for its whole depth, as a recess and in one piece", () => {
    // 12 mm high: the grip, set half way up, has room for less than its depth; the kernel failed or added material.
    for (const gripDepth of [10, 12, 14]) {
      const original = kernel.translate(yUp(kernel.makeBox(40, 30, 12)), -20, 0, 15);
      const hollow = shellSolid(kernel, original, 2, "top");
      const stacked = shellStackSolid(kernel, hollow, 3, 2, original, { grip: 20, gripDepth, gripAt: 50 });
      expect(kernel.isValid(stacked)).toBe(true);
      expect(kernel.getSubShapes(stacked, "solid")).toHaveLength(1);
      // No more box than without the grip.
      const plain = shellStackSolid(kernel, hollow, 3, 2, original);
      expect(kernel.getVolume(stacked)).toBeLessThan(kernel.getVolume(plain));
    }
  });

  it("finds the floor of a U-shaped box inside it, not in the notch, so dividers end at the height set", () => {
    // 60 x 50, a notch 20 wide and 35 deep from the front in the middle: the middle of its bounds lies in the notch.
    const whole = kernel.translate(yUp(kernel.makeBox(60, 50, 30)), -30, 0, 25);
    const notch = kernel.translate(yUp(kernel.makeBox(20, 35, 40)), -10, -1, 25);
    const original = kernel.cut(whole, notch);
    const shelled = shellSolid(kernel, original, 2, "top");
    const divided = shellDividersSolid(kernel, original, shelled, { x: 2, z: 0, height: 10 }, null);
    const walls = kernel.cut(divided, shelled);
    const top = kernel.getBoundingBox(walls, false).ymax;
    // On a floor 2 mm thick, 10 mm high.
    expect(top).toBeCloseTo(12, 1);
  });

  it("probes a point inside the outline of an L, U or C shape", () => {
    const u = [{ x: -30, z: -25 }, { x: 30, z: -25 }, { x: 30, z: 25 }, { x: 10, z: 25 }, { x: 10, z: -10 }, { x: -10, z: -10 }, { x: -10, z: 25 }, { x: -30, z: 25 }];
    const probe = cavityProbe(u);
    // Not in the notch (|x| < 10, z > -10).
    expect(Math.abs(probe.x) >= 10 || probe.z < -10).toBe(true);
    expect(Math.abs(probe.x)).toBeLessThan(30);
    expect(Math.abs(probe.z)).toBeLessThan(25);
  });
});
