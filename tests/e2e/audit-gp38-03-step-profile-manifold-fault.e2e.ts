import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { forgetManifoldRuntime, loadedManifoldRuntime, manifoldFaults, rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { localizedError } from "@/lib/userErrors";
import { t } from "@/lib/i18n";
import { breakManifold } from "../unit/breakManifold";

/*
 * Audit gp38-03: during STEP export, stepSourceForShape -> hasExactProfile caught and swallowed Manifold memory faults
 * thrown by textFillComponents (widened, outlined, or silhouette text), silently skipping the text as "no exact B-Rep
 * mapping" or throwing StepExportEmptyError instead of reporting out-of-memory while keeping OCCT intact.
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
let stepSourceForShape: typeof import("@/lib/stepExport").stepSourceForShape;

beforeAll(async () => {
  ({ exportShapesToStep, stepSourceForShape } = await import("@/lib/stepExport"));
  await loadTextFonts();
});

beforeEach(() => {
  state.drops = 0;
});

const baseText = { id: "t1", name: "O", kind: "text", color: "#ffffff", x: 0, z: 0, width: 20, depth: 14, size: 20, height: 5, rotation: 0, text: "O", font: "Sans" } as WorkplaneShape;
const box = { id: "b1", name: "Box", kind: "box", color: "#cccccc", x: 30, z: 0, width: 10, depth: 10, size: 10, height: 5, rotation: 0 } as WorkplaneShape;

async function freshManifold(atCall: number) {
  const runtime = await manifoldModule();
  runtime.setup();
  forgetManifoldRuntime();
  rememberManifoldRuntime(runtime);
  return { runtime, calls: breakManifold(runtime, atCall) };
}

describe("STEP export propagates Manifold memory faults during profile classification", () => {
  it.each([
    ["silhouette text beside a box", [{ ...baseText, textSilhouette: true } as WorkplaneShape, box]],
    ["widened text beside a box", [{ ...baseText, textStroke: { mode: "wider", width: 1 } } as WorkplaneShape, box]],
    ["outlined text alone", [{ ...baseText, textStroke: { mode: "outside", width: 1 } } as WorkplaneShape]],
  ] as const)("%s: stops with out-of-memory, keeps OCCT intact, makes 0 calls on broken Manifold, and recovers", async (_label, shapes) => {
    const { calls: baseline } = await freshManifold(Infinity);
    const ok = await exportShapesToStep(shapes);
    expect(ok.exportedCount).toBe(shapes.length);
    expect(ok.skipped).toEqual([]);
    expect(baseline.calls).toBeGreaterThan(2);

    // Sample from the very first call (inside hasExactProfile) through the last call (inside buildProfileBody).
    const points = [...new Set([1, 2, Math.ceil(baseline.calls / 4), Math.ceil(baseline.calls / 2), baseline.calls])];
    for (const at of points) {
      state.drops = 0;
      const faults = manifoldFaults();
      const { runtime, calls } = await freshManifold(at);
      const error = await exportShapesToStep(shapes).then(() => null, (thrown: Error) => thrown);
      expect(error && localizedError(error.message), `at call ${at}`).toBe(t("error.outOfMemory"));
      expect(state.drops, `at call ${at}`).toBe(0);
      expect(calls.after, `at call ${at}`).toBe(0);
      expect(manifoldFaults(), `at call ${at}`).toBe(faults + 1);
      expect(loadedManifoldRuntime(), `at call ${at}`).not.toBe(runtime);
    }

    // UI classification remains non-throwing when Manifold faults.
    const { runtime: uiRuntime } = await freshManifold(1);
    expect(stepSourceForShape(shapes[0])).toBe("unsupported");
    expect(loadedManifoldRuntime()).not.toBe(uiRuntime);

    // Next export recovers cleanly with a fresh Manifold instance.
    await freshManifold(Infinity);
    const recovered = await exportShapesToStep(shapes);
    expect(recovered.exportedCount).toBe(shapes.length);
    expect(recovered.skipped).toEqual([]);
  }, 60_000);
});
