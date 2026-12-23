import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { shapeToManifoldSolid } from "@/lib/editorBooleans";

/*
 * A word whose strokes are narrower than twice its letter edge in the STEP file: fewer steps than drawn, a file of a
 * size a CAD program takes, the drawn volume. Where the kernel does not close a letter with these steps, the export
 * tries again with the drawn ones.
 */

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

const letters = vi.hoisted(() => ({ refuse: 0, triangles: [] as number[] }));

vi.mock("@/lib/facetedSolid", async (original) => {
  const actual = await original<typeof import("@/lib/facetedSolid")>();
  return {
    ...actual,
    facetedSolid: (...args: Parameters<typeof actual.facetedSolid>) => {
      if (letters.refuse > 0) {
        letters.refuse -= 1;
        throw new Error("a letter did not close into a solid");
      }
      letters.triangles.push(args[2].length / 3);
      return actual.facetedSolid(...args);
    },
  };
});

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
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let brepApi: Awaited<ReturnType<typeof import("@/lib/brepKernel").loadBrepWithOcct>>;
let runtime: ManifoldToplevel;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  brepApi = await (await import("@/lib/brepKernel")).loadBrepWithOcct();
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

beforeEach(() => {
  letters.refuse = 0;
  letters.triangles = [];
});

const text = (more: Partial<WorkplaneShape>) => ({
  id: "t", name: "Anna", kind: "text", color: "#ffffff", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 50, depth: 14, size: 50, height: 3, text: "Anna", font: "Sans", ...more,
}) as WorkplaneShape;

async function volumeInFile(blob: Blob) {
  const imported = await brepApi.importSTEP(blob);
  if (!imported.ok) throw new Error(String(imported.error.message));
  return brepApi.getSolids(imported.value).reduce((sum, solid) => {
    const volume = brepApi.measureVolume(solid);
    if (!volume.ok) throw new Error(String(volume.error.message));
    return sum + volume.value;
  }, 0);
}

describe("narrow letters with an edge in a STEP file", () => {
  it("writes a round edge on both ends in less than 15 MB, with the drawn volume", { timeout: 180000 }, async () => {
    const shape = text({ textEdge: { kind: "round", size: 0.8, side: "both" } });
    const result = await exportShapesToStep([shape]);
    expect(result.skipped).toEqual([]);
    // 25 MB with the steps of the view.
    expect(result.blob.size).toBeLessThan(15e6);
    expect(Math.abs((await volumeInFile(result.blob)) / shapeToManifoldSolid(runtime, shape, [])!.volume() - 1)).toBeLessThan(0.005);
  });

  it("tries the drawn steps where a letter does not close with fewer", { timeout: 180000 }, async () => {
    const shape = text({ text: "l", width: 4, depth: 14, size: 4, textEdge: { kind: "chamfer", size: 1.4 } });
    await exportShapesToStep([shape]);
    const [few] = letters.triangles;
    letters.triangles = [];
    letters.refuse = 1;
    const result = await exportShapesToStep([shape]);
    expect(result.skipped).toEqual([]);
    expect(letters.triangles[0]).toBeGreaterThan(few);
    expect(Math.abs((await volumeInFile(result.blob)) / shapeToManifoldSolid(runtime, shape, [])!.volume() - 1)).toBeLessThan(0.01);
  });

  it("does not try twice where both are the same", { timeout: 180000 }, async () => {
    letters.refuse = 1;
    const shape = text({ text: "l", width: 4, depth: 14, size: 4, textEdge: { kind: "chamfer", size: 0.3 } });
    await expect(exportShapesToStep([shape])).rejects.toThrow();
    expect(letters.triangles).toEqual([]);
  });
});
