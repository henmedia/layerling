import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import type { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { forgetManifoldRuntime, loadedManifoldRuntime, manifoldFaults, rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { localizedError } from "@/lib/userErrors";
import { t } from "@/lib/i18n";
import { breakManifold } from "../unit/breakManifold";

/*
 * Audit gp38-03: in textFill.ts, geometryIsSolid, joinedTextEdgePiece and textEdgePieceLetters caught Manifold memory
 * faults and returned false/null/"". During STEP export of edged text that made the exporter keep calling the dead
 * Manifold instance (exportEdgeSlabMesh, stepped retry, textEdgePieceLetters) or silently write a STEP file missing a
 * letter instead of reporting out-of-memory while keeping OCCT intact.
 */

(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

const state = vi.hoisted(() => ({ drops: 0, raw: null as OcctKernel | null }));

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  return {
    occtKernel: () => state.raw,
    dropOcctKernel: () => { state.drops += 1; },
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        state.raw = await OcctKernel.init({ wasm });
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(state.raw));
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

afterEach(() => {
  vi.restoreAllMocks();
});

const baseEdged = (text: string, kind: "round" | "chamfer") =>
  ({ id: "e1", name: text, kind: "text", color: "#ffffff", x: 0, z: 0, width: 20, depth: 14, size: 20, height: 5, rotation: 0, text, font: "Sans", textEdge: { kind, size: 0.4 } }) as WorkplaneShape;

async function freshManifold(atCall: number) {
  const runtime = await manifoldModule();
  runtime.setup();
  forgetManifoldRuntime();
  rememberManifoldRuntime(runtime);
  return { runtime, calls: breakManifold(runtime, atCall) };
}

describe("edged text STEP export stops immediately on Manifold memory faults", () => {
  it("makes 0 calls on broken Manifold when geometryIsSolid faults inside textEdgeExportPieces", async () => {
    const shapes = [baseEdged("Hi", "round")];
    const { calls: baseline } = await freshManifold(Infinity);
    expect((await exportShapesToStep(shapes)).exportedCount).toBe(1);
    expect(baseline.calls).toBeGreaterThan(30);

    // Every call across geometryIsSolid and lofting must stop on the first fault without calling exportEdgeSlabMesh on a dead runtime.
    for (let at = 1; at <= baseline.calls; at += 2) {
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

    await freshManifold(Infinity);
    expect((await exportShapesToStep(shapes)).skipped).toEqual([]);
  }, 60_000);

  it("propagates Manifold faults from joinedTextEdgePiece retries instead of calling dead Manifold or dropping letters", async () => {
    const shapes = [baseEdged("AB", "chamfer")];
    const { calls: plainBase } = await freshManifold(Infinity);
    expect((await exportShapesToStep(shapes)).exportedCount).toBe(1);

    const kernel = state.raw!;
    const origSew = kernel.sewAndSolidify.bind(kernel);
    let failCount = 2;
    vi.spyOn(kernel, "sewAndSolidify").mockImplementation((...args) => {
      if (failCount > 0) {
        failCount -= 1;
        throw new Error("simulated open piece");
      }
      return origSew(...args);
    });
    const { calls: retryBase } = await freshManifold(Infinity);
    expect((await exportShapesToStep(shapes)).exportedCount).toBe(1);
    expect(retryBase.calls).toBeGreaterThan(plainBase.calls);

    // Fault at the first retry call (attempt 1 joinedTextEdgePiece) and at the final retry calls (attempt 2 joinedTextEdgePiece).
    const testCalls = [
      plainBase.calls + 1,
      plainBase.calls + 2,
      retryBase.calls - 2,
      retryBase.calls - 1,
      retryBase.calls,
    ].filter((at, i, arr) => at > plainBase.calls && at <= retryBase.calls && arr.indexOf(at) === i);

    for (const at of testCalls) {
      state.drops = 0;
      failCount = 2;
      const faults = manifoldFaults();
      const { runtime, calls } = await freshManifold(at);
      const error = await exportShapesToStep(shapes).then(() => null, (thrown: Error) => thrown);
      expect(error && localizedError(error.message), `at call ${at}`).toBe(t("error.outOfMemory"));
      expect(state.drops, `at call ${at}`).toBe(0);
      expect(calls.after, `at call ${at}`).toBe(0);
      expect(manifoldFaults(), `at call ${at}`).toBe(faults + 1);
      expect(loadedManifoldRuntime(), `at call ${at}`).not.toBe(runtime);
    }

    vi.restoreAllMocks();
    await freshManifold(Infinity);
    expect((await exportShapesToStep(shapes)).skipped).toEqual([]);
  }, 60_000);
});
