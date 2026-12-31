// The tests of nameTagLayersStepEdges.part1.e2e.ts to part3.e2e.ts, which share them out via partOfTests.ts.
import { beforeAll, describe, expect, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { itOfPart } from "../unit/partOfTests";
import type { WorkplaneShape } from "@/types/layerling";
import { DEFAULT_TEXT_LAYERS } from "@/lib/textLayers";
import {
  back,
  drawn,
  expectAllLayers,
  expectEdge,
  initNameTagStepRuntime,
  installNameTagWindow,
  stepVolume,
  tag,
  text,
  type NameTagStepCtx,
} from "./helpers/nameTagStepHarness";

/*
 * Name tag and text edges in STEP export: awkward outlines, name tag layer edges with key rings and cable channels,
 * and turned/mirrored/hole text bodies (split into parts via partOfTests.ts to balance e2e shard tail).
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

const it = itOfPart([1, 3, 5]);

describe("name tag and text edges in a STEP file", () => {
  it("cuts the cable channel through the back text's fill, and takes no depth for none", async () => {
    await expectAllLayers(ctx, tag({ back: { ...back, fill: "#ff0000" }, more: { textCable: { diameter: 4, grip: 1, play: 0.2 } } }));
    const [thin] = tag({ back }).slice(-1);
    const flat = { ...thin, textBack: { ...thin.textBack!, depth: 0 } };
    const faces = async (shape: WorkplaneShape) => {
      const imported = await ctx.brepApi.importSTEP((await ctx.exportShapesToStep([shape])).blob);
      if (!imported.ok) throw new Error(String(imported.error.message));
      return ctx.brepApi.getFaces(imported.value).length;
    };
    expect(await faces(flat)).toBe(await faces({ ...flat, textBack: undefined }));
  });

  it("builds the rounded and chamfered edge of a text", async () => {
    for (const kind of ["round", "chamfer"] as const) {
      for (const size of [0.3, 1]) await expectEdge(ctx, text({ textEdge: { kind, size } }));
    }
    await expectEdge(ctx, text({ font: "Script", textEdge: { kind: "round", size: 0.6, side: "both" } }));
    await expectEdge(ctx, text({ font: "Serif", textEdge: { kind: "chamfer", size: 0.6, side: "bottom" } }));
  }, 300_000);

  // Outlines with slivers, patches the kernel finds not quite flat, and a bevel left over from before the edge.
  it("builds the edge where the outline is awkward", async () => {
    await expectEdge(ctx, text({ text: "ABCDEFGHIJKLMNOPQRST", width: 200, textEdge: { kind: "round", size: 0.4 } }));
    await expectEdge(ctx, text({ textEdge: { kind: "chamfer", size: 3 } }));
    await expectEdge(ctx, text({ text: "Hello World", textCurved: true, textFullCircle: true, textEdge: { kind: "chamfer", size: 0.4 } }));
    const bevelled = text({ bevel: 0.5, textEdge: { kind: "round", size: 0.4 } });
    expect(Math.abs((await stepVolume(ctx, bevelled)) - drawn(bevelled))).toBeLessThan(drawn(bevelled) * 0.01 + 0.5);
  }, 300_000);

  it("keeps the edge of a name tag layer, with a key ring and the cable channel", async () => {
    const edged = DEFAULT_TEXT_LAYERS.map((layer) => ({ ...layer, edge: { kind: "round" as const, size: 0.5 } }));
    for (const layer of tag({ layers: edged, keyring: true })) await expectEdge(ctx, layer);
    const [bottom] = tag({ layers: [edged[2]], more: { textCable: { diameter: 4, grip: 1, play: 0.2 } } });
    expect(bottom.textCable).toBeTruthy();
    await expectEdge(ctx, bottom);
  }, 300_000);

  it("stands where the drawn letters stand, turned and mirrored, and works as a hole", async () => {
    const turned = text({ x: 20, z: -7, rotation: 35, rotationX: 90, mirrorX: true, textEdge: { kind: "chamfer", size: 0.6 } });
    await expectEdge(ctx, turned);
    const bounds = async (shape: WorkplaneShape) => {
      const imported = await ctx.brepApi.importSTEP((await ctx.exportShapesToStep([shape])).blob);
      if (!imported.ok) throw new Error(String(imported.error.message));
      const box = ctx.brepApi.getBounds(imported.value);
      return [box.xMax - box.xMin, box.yMax - box.yMin, box.zMax - box.zMin, box.xMin + box.xMax, box.yMin + box.yMax, box.zMin + box.zMax];
    };
    const plain = await bounds({ ...turned, textEdge: undefined });
    (await bounds(turned)).forEach((value, axis) => expect(Math.abs(value - plain[axis])).toBeLessThan(0.3));
    const box = { id: "b", name: "Box", kind: "box", color: "#cccccc", x: 0, z: 0, width: 80, depth: 30, size: 80, height: 10, rotation: 0 } as WorkplaneShape;
    const hole = text({ elevation: 8, hole: true, textEdge: { kind: "round", size: 0.5 } });
    const result = await ctx.exportShapesToStep([box, hole]);
    expect(result.skipped).toEqual([]);
  }, 300_000);

  it("keeps the pocket in place on a turned and mirrored tag", async () => {
    const layers = tag({ flush: { depth: 0.8 } }).map((layer) => ({ ...layer, x: 20, z: -7, rotation: 35, rotationX: 90, mirrorX: true }));
    await expectAllLayers(ctx, layers);
  });
});
