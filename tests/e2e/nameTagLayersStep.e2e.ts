import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { DEFAULT_TEXT_LAYERS } from "@/lib/textLayers";
import {
  back,
  expectAllLayers,
  initNameTagStepRuntime,
  installNameTagWindow,
  stepVolume,
  tag,
  type NameTagStepCtx,
} from "./helpers/nameTagStepHarness";

/*
 * Name tag layers that are more than raised letters - the pocket of a flat inlay (#215), text sunk into the back and
 * its fill - reach the STEP file as exact bodies, as large as the drawn ones.
 */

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

describe("name tag layers in a STEP file", () => {
  it("cuts the pocket of a flat inlay, through a middle layer and into the bottom one", async () => {
    await expectAllLayers(ctx, tag({ flush: { depth: 0.8 } }));
  });

  it("cuts the pocket beside a key ring, with the cable channel and on a plate", async () => {
    await expectAllLayers(ctx, tag({ flush: { depth: 0.8 }, keyring: true }));
    await expectAllLayers(ctx, tag({ flush: { depth: 0.8 }, more: { textCable: { diameter: 4, grip: 1, play: 0.2 } } }));
    const plated = DEFAULT_TEXT_LAYERS.map((layer, index) => (index === 1 ? { ...layer, plate: true } : layer));
    await expectAllLayers(ctx, tag({ flush: { depth: 0.8 }, layers: plated }));
  });

  it("sinks the text on the back into the underside, with and without a flat inlay", async () => {
    const whole = tag();
    const sunk = tag({ back });
    await expectAllLayers(ctx, sunk);
    const last = sunk.length - 1;
    expect((await stepVolume(ctx, whole[last])) - (await stepVolume(ctx, sunk[last]))).toBeGreaterThan(10);
    await expectAllLayers(ctx, tag({ back, flush: { depth: 0.8 } }));
  });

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
