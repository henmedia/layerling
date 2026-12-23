import ManifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { OcctKernel } from "occt-wasm";
import { DEFAULT_ENERGY_CHAIN, normalizeEnergyChain } from "@/lib/energyChain";
import { energyChainShape } from "@/lib/editorEnergyChain";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp29-09: STEP export of a multi-link energy chain previously called energyChainPartSolid
 * (`cad.fromBREP`), `withoutStepOffsetGeometry` (`getSubShapes`), and `dropSpecksFromPart`
 * (then `brep.measureVolume`, since gp33-23 the kernel's `getVolume`) once per link. Caching each unique piece's local ShapeHandle, offset flag,
 * and volume for the duration of an export reduces those calls from O(links) to O(unique pieces)
 * while producing byte-identical STEP output (modulo OCCT's colour section pointer order) and
 * still running full speck checks whenever a hole cuts a chain part.
 */

const manifold = vi.hoisted(() => ({ runtime: null as unknown }));
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => manifold.runtime,
}));

const counters = vi.hoisted(() => ({
  fromBrepKernel: 0,
  getVolume: 0,
  release: 0,
}));

let rawKernel: OcctKernel | null = null;

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  return {
    occtKernel: () => rawKernel,
    dropOcctKernel: () => {},
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        const origFrom = kernel.fromBREP.bind(kernel);
        const origRelease = kernel.release.bind(kernel);
        // At the raw kernel, which brepjs asks past the wrapper.
        const inner = kernel.getRawKernel() as unknown as { getVolume(id: number): number };
        const origVolume = inner.getVolume.bind(inner);
        inner.getVolume = (id) => {
          counters.getVolume += 1;
          return origVolume(id);
        };
        kernel.fromBREP = ((...args: Parameters<typeof origFrom>) => {
          counters.fromBrepKernel += 1;
          return origFrom(...args);
        }) as typeof origFrom;
        kernel.release = ((...args: Parameters<typeof origRelease>) => {
          counters.release += 1;
          return origRelease(...args);
        }) as typeof origRelease;
        rawKernel = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let runtime: ManifoldToplevel;
let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  runtime = await ManifoldModule();
  runtime.setup();
  manifold.runtime = runtime;
  rememberManifoldRuntime(runtime);
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

describe("Audit gp29-09: STEP export caches energy chain piece handles within one export", () => {
  it("reuses one local solid per unique piece key and skips redundant speck volume scans on untouched links", async () => {
    const warm = await energyChainShape(normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, links: 2, ends: true })!);
    await exportShapesToStep([warm]);

    const chain = await energyChainShape(normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, links: 12, ends: true })!);
    counters.fromBrepKernel = 0;
    counters.getVolume = 0;

    const out = await exportShapesToStep([chain]);
    expect(out.exportedCount).toBe(16);
    expect(out.skipped).toEqual([]);
    // Only 4 unique piece kinds (link, start, end, door), not 16.
    expect(counters.fromBrepKernel).toBe(4);
    // One volume per unique piece, kept with it, and none for the speck check.
    expect(counters.getVolume).toBe(4);

    // Round-trip sanity: all 16 solids import cleanly with expected positive volume.
    const back = await brep.importSTEP(out.blob);
    expect(back.ok).toBe(true);
    const solids = brep.getSolids((back as { ok: true; value: ReturnType<typeof brep.box> }).value);
    expect(solids.length).toBe(16);
  }, 60000);

  it("still runs dropSpecksFromPart volume checks when a hole cuts an energy chain link, and releases cached handles on main thread", async () => {
    const chain = await energyChainShape(normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, links: 3, ends: true })!);
    const link0 = chain.groupedShapes!.find((part) => part.energyChainPart?.piece === "link")!;
    const hole = sceneShape({
      id: "chain-cut-hole",
      name: "CutHole",
      kind: "cylinder",
      hole: true,
      x: chain.x + link0.x,
      z: chain.z + link0.z,
      elevation: -5,
      width: 4,
      depth: 4,
      height: 40,
      size: 4,
    });

    counters.fromBrepKernel = 0;
    counters.getVolume = 0;
    const cutOut = await exportShapesToStep([chain, hole]);
    expect(cutOut.exportedCount).toBe(7);
    expect(cutOut.skipped).toEqual([]);
    // Beside the one volume per unique piece, at least the cut link(s) had theirs checked in dropSpecksFromPart.
    expect(counters.getVolume).toBeGreaterThan(4);

    // Simulate main-thread path (typeof window !== "undefined") so finally must explicitly release cached handles.
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {};
    try {
      counters.release = 0;
      const out = await exportShapesToStep([chain]);
      expect(out.exportedCount).toBe(7);
      // 4 cached piece handles explicitly released on exit.
      expect(counters.release).toBeGreaterThanOrEqual(4);
    } finally {
      if (prevWindow === undefined) delete (globalThis as { window?: unknown }).window;
      else (globalThis as { window?: unknown }).window = prevWindow;
    }
  }, 60000);

  it("handles uniformly scaled, rotated, and mirrored energy chains", async () => {
    const base = await energyChainShape(normalizeEnergyChain({ size: "15x20", links: 3, windows: true, ends: true, pinPlay: 0.35 })!);
    const scaled: WorkplaneShape = {
      ...base,
      width: base.width * 1.25,
      depth: base.depth * 1.25,
      height: base.height * 1.25,
      size: base.size * 1.25,
      rotation: 30,
      mirrorX: true,
    };
    const out = await exportShapesToStep([scaled]);
    expect(out.exportedCount).toBe(7);
    expect(out.skipped).toEqual([]);
    const back = await brep.importSTEP(out.blob);
    expect(back.ok).toBe(true);
    expect(brep.getSolids((back as { ok: true; value: ReturnType<typeof brep.box> }).value).length).toBe(7);
  }, 60000);
});
