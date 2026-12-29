import { beforeAll, describe, expect, it, vi } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import { restoreGroupedChildren, widestRadiusOfBlend } from "@/lib/editorBooleans";
import { blendStretch, drawnBlendRadius, widestBlendRadius } from "@/lib/blendLimits";
import { blendSolids } from "@/lib/blendShapes";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { ball, blend, body, cube, initBlendRuntime, solidOf } from "./helpers/blendHarness";

/**
 * Discussion #2166: shapes that flow smoothly into each other, kept as a group that opens again.
 * Split with blendMore.e2e.ts so CI runs both halves in parallel.
 */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await initBlendRuntime(kernel);
});

describe("Blend (#2166)", () => {
  it("fills the crease between a cube and a ball, and only that", async () => {
    const plain = solidOf(runtime, await blend([cube(), ball()], { radius: 0.5 }));
    const made = await blend([cube(), ball()], { radius: 5 });
    const solid = solidOf(runtime, made);
    expect(solid.decompose()).toHaveLength(1);
    const added = solid.volume() - plain.volume();
    expect(added).toBeGreaterThan(60);
    expect(added).toBeLessThan(plain.volume() * 0.1);
    expect(made).toMatchObject({ groupOperation: "blend", blendRadius: 5, hole: false });
    // Away from the ball the cube keeps its corner: the grid has not filed it down. The ball reaches further along z.
    const { min } = solid.boundingBox();
    const corner = runtime.Manifold.cube([1, 1, 1]).translate([min[0], min[1], -10]);
    expect(solid.intersect(corner).volume()).toBeCloseTo(1, 4);
  });

  it("does not bulge out of a plane the parts share, such as the plate they stand on", async () => {
    const made = await blend([cube(), body("post", "cylinder", 14, { x: 15, height: 20 })], { radius: 8 });
    expect(made.height).toBeCloseTo(20, 4);
    expect(made.elevation).toBeCloseTo(0, 4);
    expect(solidOf(runtime, made).volume()).toBeGreaterThan(8000);
  });

  it("keeps a side the parts share flat whatever way it looks, as when a tilted blend is built again", () => {
    const parts = [runtime.Manifold.cube([20, 20, 20]), runtime.Manifold.cylinder(20, 7, 7, 48).translate([25, 10, 0])];
    const upright = blendSolids(runtime, parts, 8, "coarse");
    for (const [x, y, z] of [[30, 0, 0], [25, 10, 40]]) {
      const tilted = blendSolids(runtime, parts.map((part) => part.rotate([x, y, z])), 8, "coarse");
      expect([tilted.status(), tilted.decompose().length, tilted.genus()]).toEqual(["NoError", 1, 0]);
      const { min, max } = tilted.rotate([0, 0, -z]).rotate([0, -y, 0]).rotate([-x, 0, 0]).boundingBox();
      // It came out of the plate by 2 mm, and of the top as well.
      expect(min[2]).toBeCloseTo(0, 3);
      expect(max[2]).toBeCloseTo(20, 3);
      expect(tilted.volume() / upright.volume()).toBeCloseTo(1, 2);
    }
  }, 60_000);

  it("keeps the shape of a blend made larger or smaller when it is built again", async () => {
    const made = await blend([cube(), body("post", "box", 10, { x: 15, height: 40 })], { radius: 4, detail: "coarse" });
    const doubled = canonicalizeShape({ ...made, width: made.width! * 2, depth: made.depth! * 2, height: made.height * 2, size: made.size * 2 });
    expect([drawnBlendRadius(made), drawnBlendRadius(doubled)]).toEqual([4, 8]);
    const again = await blend(restoreGroupedChildren(doubled), { radius: drawnBlendRadius(doubled), detail: "coarse" });
    // Eight times the fill beside the 8 times 12,000 mm³ of the parts; built again over the old 4 mm it was a quarter of that.
    const fill = (shape: WorkplaneShape, parts: number) => solidOf(runtime, shape).volume() - parts;
    expect(fill(again, 96_000) / fill(made, 12_000)).toBeCloseTo(8, 0);
    // Made longer alone it keeps its width, and squeezed one way it follows that.
    expect(blendStretch({ ...made, width: made.width! * 3 })).toBe(1);
    expect(drawnBlendRadius({ ...made, height: made.height / 2 })).toBeCloseTo(2, 6);
  }, 60_000);

  it("leaves shapes out of each other's reach as they are", async () => {
    const made = await blend([cube(), body("far", "box", 10, { x: 60 })], { radius: 5 });
    const solid = solidOf(runtime, made);
    expect(solid.decompose()).toHaveLength(2);
    expect(solid.volume()).toBeCloseTo(9000, 1);
  });

  it("fills between flat and between long parts, which are thinner than a cell of the whole", async () => {
    const plates = solidOf(runtime, await blend([body("a", "box", 200, { height: 1 }), body("b", "box", 200, { height: 1, x: 201 })], { radius: 5, detail: "coarse" }));
    expect(plates.decompose()).toHaveLength(1);
    expect(plates.genus()).toBe(0);
    expect(plates.volume()).toBeCloseTo(80_200, 0);
    const strips = solidOf(runtime, await blend([body("a", "box", 400, { depth: 4, height: 2 }), body("b", "box", 400, { depth: 4, height: 2, z: 5 })], { radius: 3 }));
    expect(strips.decompose()).toHaveLength(1);
    expect(strips.volume()).toBeCloseTo(7200, 0);
  }, 60_000);

  it("closes a gap up to half the width, at every detail, and leaves a wider one open", async () => {
    const bars = (gap: number) => [body("a", "box", 100, { depth: 10, height: 10 }), body("b", "box", 100, { depth: 10, height: 10, z: 10 + gap })];
    for (const detail of ["coarse", "medium", "fine"] as const) {
      const closed = solidOf(runtime, await blend(bars(2), { radius: 5, detail }));
      expect([closed.decompose().length, closed.genus()]).toEqual([1, 0]);
      expect(closed.volume()).toBeCloseTo(22_000, 0);
    }
    expect(solidOf(runtime, await blend(bars(2.4), { radius: 5 })).decompose()).toHaveLength(1);
    expect(solidOf(runtime, await blend(bars(2.7), { radius: 5 })).decompose()).toHaveLength(2);
  }, 60_000);

  it("makes no sponge of a wide gap, narrower than its cells can be", async () => {
    const blocks = (gap: number) => [body("a", "box", 200), body("b", "box", 200, { x: 200 + gap })];
    const closed = solidOf(runtime, await blend(blocks(0.2), { radius: 0.5, detail: "coarse" }));
    expect([closed.decompose().length, closed.genus()]).toEqual([1, 0]);
    expect(closed.volume()).toBeGreaterThan(16_007_800);
    const open = solidOf(runtime, await blend(blocks(0.4), { radius: 0.5, detail: "coarse" }));
    expect(open.decompose()).toHaveLength(2);
    open.decompose().forEach((part) => expect(part.genus()).toBe(0));
  }, 60_000);

  it("holds the width to the size of the parts", async () => {
    const balls = [[0, 0], [9, 0], [0, 9], [9, 9]].map(([x, z], index) => body(`ball${index}`, "sphere", 10, { x, z }));
    const made = await blend(balls, { radius: 40 });
    expect(made.blendRadius).toBe(10);
    expect([solidOf(runtime, made).decompose().length, solidOf(runtime, made).genus()]).toEqual([1, 0]);
    // Properties offers no more than that, also for parts that have been made larger or smaller with the blend.
    expect(widestRadiusOfBlend(made)).toBeCloseTo(10, 6);
    expect(widestRadiusOfBlend({ ...made, width: made.width! / 2, depth: made.depth! / 2, height: made.height / 2 })).toBeCloseTo(5, 6);
    expect(widestBlendRadius([body("plate", "box", 200, { height: 1 }), body("post", "cylinder", 10, { height: 40 })])).toBe(40);
  }, 60_000);
});
