import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { OcctKernel } from "occt-wasm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { adapterForShapes } from "@/lib/adapterBody";
import { ADAPTER_DEFAULTS, type AdapterOptions } from "@/lib/adapterOptions";
import { manifoldFromMeshData } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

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
        raw = await OcctKernel.init({ wasm });
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(raw));
        return brep;
      })()),
  };
});

(globalThis as unknown as { window: unknown }).window ??= { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

let cad: OcctKernel;
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(resolve("node_modules/manifold-3d") + sep).href);
  await getManifoldRuntime();
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
}, 60_000);

const tube = (id: string, diameter: number, wall: number, elevation: number): WorkplaneShape =>
  canonicalizeShape({
    id,
    name: id,
    kind: "tube",
    color: "#d97706",
    x: 0,
    z: 0,
    elevation,
    size: diameter,
    width: diameter,
    depth: diameter,
    height: 20,
    bevel: wall,
    rotation: 0,
  } as WorkplaneShape);

describe("push-on adapters without coplanar join seams export cleanly to STEP", () => {
  it.each<[string, Partial<AdapterOptions>]>([
    ["sleeve+sleeve openings", { joinA: "sleeve", joinB: "sleeve", inside: "openings" }],
    ["plug+plug openings", { joinA: "plug", joinB: "plug", inside: "openings" }],
    ["sleeve+plug openings", { joinA: "sleeve", joinB: "plug", inside: "openings" }],
    ["sleeve+sleeve solid", { joinA: "sleeve", joinB: "sleeve", inside: "solid" }],
    ["sleeve+sleeve wall", { joinA: "sleeve", joinB: "sleeve", inside: "wall" }],
    ["plug+plug wall", { joinA: "plug", joinB: "plug", inside: "wall" }],
  ])("%s builds a closed single-solid mesh and exports to a valid single-solid STEP", async (_label, patch) => {
    const res = await adapterForShapes([tube("tA", 36, 3.5, 0), tube("tB", 48, 4, 50)], { ...ADAPTER_DEFAULTS, ...patch });
    expect(res.adapter).toBeTruthy();
    const adapter = res.adapter!;

    const runtime = await getManifoldRuntime();
    const solid = manifoldFromMeshData(runtime, meshForShape(adapter));
    const meshVolume = solid.volume();
    expect(solid.status()).toBe("NoError");
    expect(solid.decompose()).toHaveLength(1);
    solid.delete();

    const exported = await exportShapesToStep([adapter]);
    expect(exported.skipped).toEqual([]);
    expect(exported.exportedCount).toBe(1);
    const read = cad.importStep(await exported.blob.text());
    try {
      expect(cad.isValid(read)).toBe(true);
      const solids = cad.getSubShapes(read, "solid");
      expect(solids).toHaveLength(1);
      const stepVolume = Math.abs(cad.getVolume(solids[0]));
      solids.forEach((s) => cad.release(s));
      expect(stepVolume / meshVolume).toBeCloseTo(1, 2);
    } finally {
      cad.release(read);
    }
  });
});
