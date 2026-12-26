import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp37 (26.12.2026, B1): before a hole is cut the export clones the body. brepjs's clone does not throw when the
 * kernel's memory gives out, it gives back `{ ok: false, error: { cause } }`: the export went on with the broken kernel.
 */

const state = vi.hoisted(() => ({ drops: 0, clones: 0, cause: null as Error | null }));

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  const cloning = {
    ...brep,
    clone: (shape: Parameters<typeof brep.clone>[0]) => {
      state.clones += 1;
      return state.cause ? { ok: false, error: { kind: "KERNEL_OPERATION", code: "CLONE_FAILED", message: "Failed to clone shape", cause: state.cause } } : brep.clone(shape);
    },
  };
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => { state.drops += 1; },
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        raw = await OcctKernel.init({ wasm });
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(raw));
        return cloning as unknown as typeof brep;
      })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
});
afterEach(() => {
  state.drops = 0;
  state.clones = 0;
  state.cause = null;
});

const box = (id: string, extra: Partial<WorkplaneShape>) => ({ id, name: id, kind: "box", color: "#2b6cb0", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...extra }) as WorkplaneShape;
const drilled = () => [box("body", {}), box("hole", { kind: "heart", hole: true, width: 8, depth: 8, size: 8, height: 30, elevation: -5 })];

describe("a STEP export whose kernel breaks while it clones", () => {
  it("clones for a cut", async () => {
    expect((await exportShapesToStep(drilled())).exportedCount).toBe(1);
    expect(state.clones).toBeGreaterThan(0);
  });

  it("stops and drops the kernel", async () => {
    state.cause = Object.assign(new Error("copy: memory access out of bounds"), { name: "OcctError" });
    await expect(exportShapesToStep(drilled())).rejects.toThrow("copy: memory access out of bounds");
    expect(state.drops).toBeGreaterThan(0);
  });

  it("goes on after any other refusal", async () => {
    state.cause = Object.assign(new Error("copy: null shape"), { name: "OcctError" });
    expect((await exportShapesToStep(drilled())).exportedCount).toBe(1);
    expect(state.drops).toBe(0);
  });
});
