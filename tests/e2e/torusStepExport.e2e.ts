import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The torus in the STEP export: it had no exact body there and was left out of the file. It goes in as the kernel's
 * torus, and as the spindle torus where the tube is wider than the ring (#2187), also after an offset, which only
 * changes the tube.
 */

(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function torus(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "t", name: "Torus", kind: "torus", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0,
    width: 40, depth: 40, size: 40, height: 10, torusTubeRatio: 0.25,
    ...extra,
  } as WorkplaneShape;
}

describe("the torus in the STEP export", () => {
  it.each<[string, Partial<WorkplaneShape>, string]>([
    ["a torus", {}, "TOROIDAL_SURFACE"],
    ["a torus turned and lifted", { rotationX: 30, rotation: 20, elevation: 12, x: 15 }, "TOROIDAL_SURFACE"],
    // OCCT's STEP writer corrupts a revolved circle that crosses the axis (self-intersecting volume / dropped wall),
    // so spindle tori are converted to exact rational B-splines before writing.
    ["a spindle torus, its tube wider than its ring (#2187)", { height: 32, torusTubeRatio: 0.8 }, "B_SPLINE_SURFACE_WITH_KNOTS"],
  ])("writes %s as one exact solid", async (_name, extra, surface) => {
    const { blob, exportedCount, skipped } = await exportShapesToStep([torus(extra)]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(1);
    const text = await blob.text();
    expect((text.match(/MANIFOLD_SOLID_BREP/g) ?? []).length).toBe(1);
    expect(text).toContain(surface);
  });
});
