import { beforeAll, describe, expect, it, vi } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import { widestRadiusOfBlend } from "@/lib/editorBooleans";
import { widestBlendRadius } from "@/lib/blendLimits";
import { blend, body, initBlendRuntime, solidOf } from "./helpers/blendHarness";

/**
 * Discussion #2166: slow gap-closing and width-limit blend checks, split from blend.e2e.ts
 * so CI runs them in parallel.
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

describe("Blend (#2166) - gaps and width limits", () => {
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
