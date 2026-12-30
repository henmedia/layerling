import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { DEFAULT_TEXT_LAYERS } from "@/lib/textLayers";
import {
  back,
  expectAllLayers,
  initNameTagStepRuntime,
  installNameTagWindow,
  tag,
  type NameTagStepCtx,
} from "./helpers/nameTagStepHarness";

installNameTagWindow();

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let ctx: NameTagStepCtx;
beforeAll(async () => {
  ctx = await initNameTagStepRuntime();
});

describe("name tag layers in a STEP file (back fill and inlay separation)", () => {
  it("builds the coloured fill of the back text", async () => {
    const layers = tag({ back: { ...back, fill: "#ff0000" } });
    expect(layers.some((layer) => layer.textBackFill)).toBe(true);
    await expectAllLayers(ctx, layers);
  });

  it("leaves the layers of a flat inlay beside each other, not inside each other", async () => {
    const result = await ctx.exportShapesToStep(tag({ flush: { depth: 0.8 } }));
    const imported = await ctx.brepApi.importSTEP(result.blob);
    if (!imported.ok) throw new Error(String(imported.error.message));
    const solids = ctx.brepApi.getSolids(imported.value);
    const volume = (solid: (typeof solids)[number]) => {
      const measured = ctx.brepApi.measureVolume(solid);
      return measured.ok ? measured.value : NaN;
    };
    const whole = solids.reduce((sum, solid) => sum + volume(solid), 0);
    const joined = ctx.brepApi.fuseAll(solids as Parameters<typeof ctx.brepApi.fuseAll>[0]);
    if (!joined.ok) throw new Error(String(joined.error.message));
    const fused = ctx.brepApi.getSolids(joined.value).reduce((sum, solid) => sum + volume(solid), 0);
    expect(Math.abs(whole - fused)).toBeLessThan(2);
  });

  it("writes no empty body for a layer the pocket takes away whole", async () => {
    const same = [DEFAULT_TEXT_LAYERS[0], { ...DEFAULT_TEXT_LAYERS[0], color: "#ff0000" }, DEFAULT_TEXT_LAYERS[2]];
    const layers = tag({ layers: same, flush: { depth: 0.8 } });
    const result = await ctx.exportShapesToStep(layers);
    expect(result.skipped.map((entry) => entry.reason)).toEqual(["nothing is left of this name tag layer"]);
  });
});
