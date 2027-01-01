import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { OcctKernel } from "occt-wasm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { adapterForShapes } from "@/lib/adapterBody";
import { ADAPTER_DEFAULTS, type AdapterOptions } from "@/lib/adapterOptions";
import { checkClearance } from "@/lib/clearanceCheck";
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
    height: 25,
    bevel: wall,
    rotation: 0,
  } as WorkplaneShape);

function zeroAreaCount(shape: WorkplaneShape): number {
  const m = meshForShape(shape);
  let zero = 0;
  for (const [a, b, c] of m.faces) {
    const va = m.vertices[a], vb = m.vertices[b], vc = m.vertices[c];
    const ux = vb[0] - va[0], uy = vb[1] - va[1], uz = vb[2] - va[2];
    const vx = vc[0] - va[0], vy = vc[1] - va[1], vz = vc[2] - va[2];
    if (0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-9) zero += 1;
  }
  return zero;
}

describe("push-on adapter sleeve and plug geometry and STEP export", () => {
  it.each<[string, Partial<AdapterOptions>]>([
    ["sleeve solid", { joinA: "sleeve" }],
    ["plug and sleeve with openings", { joinA: "plug", joinB: "sleeve", inside: "openings", wall: 2.5, joinGap: 0.2, joinDepth: 10 }],
  ])("%s builds a clean closed mesh and exports to a valid single-solid STEP", async (_label, patch) => {
    const tubeA = tube("tA", 40, 4, 0);
    const tubeB = tube("tB", 60, 5, 65);
    const result = await adapterForShapes([tubeA, tubeB], { ...ADAPTER_DEFAULTS, ...patch });
    expect(result.adapter).toBeTruthy();
    const adapter = result.adapter!;

    const runtime = await getManifoldRuntime();
    const solid = manifoldFromMeshData(runtime, meshForShape(adapter));
    const meshVolume = solid.volume();
    expect(solid.status()).toBe("NoError");
    expect(solid.decompose()).toHaveLength(1);
    solid.delete();

    // Before simplifying join offsets and dropping collapsed seam triangles, sleeve adapters emitted > 1,000 zero-area triangles and failed STEP export.
    expect(zeroAreaCount(adapter)).toBeLessThan(20);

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

  it("keeps the set radial clearance on both plug and sleeve ends", async () => {
    const tubeA = tube("tA", 40, 4, 0);
    const tubeB = tube("tB", 60, 5, 65);
    const result = await adapterForShapes([tubeA, tubeB], { ...ADAPTER_DEFAULTS, joinA: "plug", joinB: "sleeve", inside: "openings", wall: 2.5, joinGap: 0.25, joinDepth: 10 });
    expect(result.adapter).toBeTruthy();
    const adapter = result.adapter!;
    // Lift 1 mm off the mating end face so checkClearance measures the radial plug/sleeve gap rather than axial seat contact.
    const plugCheck = await checkClearance([tubeA, canonicalizeShape({ ...adapter, elevation: (adapter.elevation ?? 0) + 1 })], { threshold: 0.6 });
    const sleeveCheck = await checkClearance([tubeB, canonicalizeShape({ ...adapter, elevation: (adapter.elevation ?? 0) - 1 })], { threshold: 0.6 });
    expect(plugCheck.overlaps).toHaveLength(0);
    expect(sleeveCheck.overlaps).toHaveLength(0);
    expect(plugCheck.tight[0]?.gapMm).toBeCloseTo(0.25, 1);
    expect(sleeveCheck.tight[0]?.gapMm).toBeCloseTo(0.25, 1);
  });
});
