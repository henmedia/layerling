import ManifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { OcctKernel } from "occt-wasm";
import { cadModifierEnergyChainForShape } from "@/lib/cadProfileExtrusion";
import { DEFAULT_ENERGY_CHAIN, normalizeEnergyChain } from "@/lib/energyChain";
import { energyChainShape } from "@/lib/editorEnergyChain";
import { energyChainPartSolid } from "@/lib/energyChainSolid";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

const manifold = vi.hoisted(() => ({ runtime: null as unknown }));
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => manifold.runtime,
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
        rawKernel = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let runtime: ManifoldToplevel;
let cad: OcctKernel;

beforeAll(async () => {
  runtime = await ManifoldModule();
  runtime.setup();
  manifold.runtime = runtime;
  rememberManifoldRuntime(runtime);
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = rawKernel!;
}, 60_000);

describe("Audit gp30-03: energyChainPartSolid releases built handle if toBREP throws on cache miss (GP29-01/09)", () => {
  it("releases the newly built OCCT solid when cad.toBREP throws, leaving zero leaked handles", async () => {
    const chain = await energyChainShape(normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, links: 2, ends: true })!);
    const link = chain.groupedShapes!.find((part) => part.energyChainPart?.piece === "link")!;
    const part = { ...cadModifierEnergyChainForShape(link)!, key: "audit-gp30-03-tobrep-throw" };

    const before = cad.shapeCount;
    const spy = vi.spyOn(cad, "toBREP").mockImplementationOnce(() => {
      throw new Error("simulated toBREP failure");
    });
    try {
      expect(() => energyChainPartSolid(cad, part)).toThrow("simulated toBREP failure");
      expect(cad.shapeCount - before).toBe(0);
    } finally {
      spy.mockRestore();
    }

    // Subsequent normal call builds and caches cleanly with 1 live handle.
    const solid = energyChainPartSolid(cad, part);
    expect(cad.shapeCount - before).toBe(1);
    expect(cad.isValid(solid)).toBe(true);
    cad.release(solid);
    expect(cad.shapeCount - before).toBe(0);
  }, 60_000);
});
