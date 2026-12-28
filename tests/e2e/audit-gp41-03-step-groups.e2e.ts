import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import type { WorkplaneShape } from "@/types/layerling";

const fault = vi.hoisted(() => ({ cutFails: false }));

vi.mock("@/lib/cadFuzzyCut", async (original) => {
  const real = await original<typeof import("@/lib/cadFuzzyCut")>();
  return {
    ...real,
    checkedHoleCut: ((...args) => {
      if (fault.cutFails) throw new Error("A hole of the group could not be cut cleanly");
      return real.checkedHoleCut(...args);
    }) as typeof real.checkedHoleCut,
  };
});

vi.mock("@/lib/brepKernel", async () => {
  const brep = { ...(await import("brepjs")) };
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

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function box(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return {
    id: Math.random().toString(36).slice(2),
    name: "Box",
    kind: "box",
    color: "#e11d48",
    x: 0,
    z: 0,
    elevation: 0,
    size: 10,
    width: 10,
    depth: 10,
    height: 10,
    rotation: 0,
    ...overrides,
  } as WorkplaneShape;
}

/** Simulates the kernel returning the uncut body for every hole cut, valid and without an error. */
async function withMissedCuts<T>(run: () => Promise<T>): Promise<T> {
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  const kernel = await loadBrepWithOcct() as unknown as Record<"cut" | "cutAll", unknown>;
  const { cut, cutAll } = kernel;
  fault.cutFails = true;
  const uncut = (body: unknown) => brep.clone(body as Parameters<typeof brep.clone>[0]);
  Object.assign(kernel, { cut: uncut, cutAll: uncut });
  try {
    return await run();
  } finally {
    Object.assign(kernel, { cut, cutAll });
    fault.cutFails = false;
  }
}

describe("STEP export catches missed holes in disjoint multicolor groups", () => {
  it("names a multicolor group whose hole was missed instead of writing it uncut", async () => {
    const built = await buildGroupedShapeFromSelection([
      box({ name: "Plate", width: 30, depth: 20, size: 30, height: 6 }),
      box({ name: "Slot", hole: true, width: 16, depth: 12, size: 16, height: 10, elevation: -2 }),
    ], 200_000);
    const group = { ...built.group!, name: "MultiPlate", multicolor: true } as WorkplaneShape;
    const other = box({ name: "Other", x: 80 });

    const { exportedCount, skipped } = await withMissedCuts(() => exportShapesToStep([group, other]));
    expect(exportedCount).toBe(1);
    expect(skipped.map(({ name, code }) => ({ name, code }))).toEqual([{ name: "MultiPlate", code: "meshFailed" }]);
  }, 60_000);

  it("names a multicolor group containing a nested group whose hole was missed", async () => {
    const innerBuilt = await buildGroupedShapeFromSelection([
      box({ name: "Base", width: 30, depth: 20, size: 30, height: 6 }),
      box({ name: "Cutout", hole: true, width: 16, depth: 12, size: 16, height: 10, elevation: -2 }),
    ], 200_000);
    const inner = { ...innerBuilt.group!, name: "InnerSingle", multicolor: false } as WorkplaneShape;
    const outerBuilt = await buildGroupedShapeFromSelection([
      inner,
      box({ name: "Side", x: 35, width: 10, depth: 10, size: 10, height: 6, color: "#2563eb" }),
    ], 200_000);
    const outer = { ...outerBuilt.group!, name: "OuterMulti", multicolor: true } as WorkplaneShape;
    const other = box({ name: "Other", x: 100 });

    const { exportedCount, skipped } = await withMissedCuts(() => exportShapesToStep([outer, other]));
    expect(exportedCount).toBe(1);
    expect(skipped.map(({ name, code }) => ({ name, code }))).toEqual([{ name: "OuterMulti", code: "meshFailed" }]);
  }, 60_000);
});
