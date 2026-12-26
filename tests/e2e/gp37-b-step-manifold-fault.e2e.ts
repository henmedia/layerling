import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import type { TagBack, WorkplaneShape } from "@/types/layerling";
import { forgetManifoldRuntime, loadedManifoldRuntime, manifoldFaults, rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { textLayerShapes, DEFAULT_TEXT_LAYERS } from "@/lib/textLayers";
import { nameTagSource } from "@/lib/editorTextTags";
import { localizedError } from "@/lib/userErrors";
import { t } from "@/lib/i18n";
import { breakManifold } from "../unit/breakManifold";

/*
 * Audit gp37 (26.12.2026, B3.2): the outlines of a back text and of a rounded letter edge come from Manifold, inside the
 * STEP export. When Manifold's memory gave out there, the export dropped the CAD kernel, which was sound, and kept the
 * broken Manifold.
 */

(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

const state = vi.hoisted(() => ({ drops: 0 }));

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => { state.drops += 1; },
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        raw = await OcctKernel.init({ wasm });
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(raw));
        return brep;
      })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  await loadTextFonts();
});
beforeEach(() => {
  state.drops = 0;
});

const word = { id: "n", name: "Hi", kind: "text", color: "#ffffff", x: 0, z: 0, width: 20, depth: 14, size: 20, height: 5, rotation: 0, text: "Hi", font: "Sans" } as WorkplaneShape;
const back: TagBack = { text: "4", size: 6, font: "Sans", depth: 0.6 };
/** The bottom layer of a tag with text sunk into its back. */
const backed = () => textLayerShapes({ ...nameTagSource(word, { text: "Hi", letterSize: 14 }) }, DEFAULT_TEXT_LAYERS, [], null, null, back).slice(-1);
/** All a tag can have: a flat inlay, a filled back text, a key ring and a cable channel. */
const whole = () => textLayerShapes({ ...nameTagSource(word, { text: "Hi", letterSize: 14 }), textCable: { diameter: 4, grip: 1, play: 0.2 } }, DEFAULT_TEXT_LAYERS, [], { side: "left", diameter: 4 }, { depth: 0.8 }, { ...back, fill: "#ff0000" });
const edged = () => [{ ...word, textEdge: { kind: "chamfer", size: 0.4 } } as WorkplaneShape];

async function freshManifold(atCall: number) {
  const runtime = await manifoldModule();
  runtime.setup();
  forgetManifoldRuntime();
  rememberManifoldRuntime(runtime);
  return { runtime, calls: breakManifold(runtime, atCall) };
}

describe("a STEP export in which Manifold breaks", () => {
  it.each([["text on the back", backed], ["a chamfered letter edge", edged], ["a tag with all it can have", whole]] as const)("%s: the CAD kernel stays, Manifold goes", async (_name, make) => {
    await freshManifold(Infinity);
    const shapes = make();
    const { calls } = await freshManifold(Infinity);
    expect((await exportShapesToStep(shapes)).exportedCount).toBe(shapes.length);
    expect(calls.calls).toBeGreaterThan(2);
    // Every call was tried once; a few of them, from the first to the last, are enough here.
    for (const share of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
      const at = 1 + Math.round(share * (calls.calls - 1));
      const faults = manifoldFaults();
      const { runtime } = await freshManifold(at);
      const error = await exportShapesToStep(shapes).then(() => null, (thrown: Error) => thrown);
      // Told as what it is, not written without the text.
      expect(error && localizedError(error.message), `at call ${at}`).toBe(t("error.outOfMemory"));
      expect(state.drops, `at call ${at}`).toBe(0);
      expect(manifoldFaults(), `at call ${at}`).toBe(faults + 1);
      expect(loadedManifoldRuntime()).not.toBe(runtime);
    }
    await freshManifold(Infinity);
    expect((await exportShapesToStep(shapes)).skipped).toEqual([]);
  });
});
