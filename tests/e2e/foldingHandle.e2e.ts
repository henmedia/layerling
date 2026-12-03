import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import { FOLDING_HANDLE_DEFAULTS } from "@/lib/foldingHandle";
import type { FoldingHandleSettings, WorkplaneShape } from "@/types/layerling";

/*
 * The folding handle (Discussion #1897) through the REAL mesh kernel (Manifold) and the REAL STEP exporter on
 * OpenCascade: the handle stays apart from its lugs, pins and tray, so it turns after printing, and every part
 * goes out as an exact body.
 */

// The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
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

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let manifoldFromMeshData: typeof import("@/lib/editorBooleans").manifoldFromMeshData;
let meshCore: typeof import("@/lib/editorMeshCore");
let foldingHandle: typeof import("@/lib/editorFoldingHandle");

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ manifoldFromMeshData } = await import("@/lib/editorBooleans"));
  meshCore = await import("@/lib/editorMeshCore");
  foldingHandle = await import("@/lib/editorFoldingHandle");
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

/** The parts joined by the mesh kernel, as the editor joins a group: its volume. */
async function joined(parts: WorkplaneShape[]) {
  const runtime = await meshCore.getManifoldRuntime();
  const solids = parts.map((part) => manifoldFromMeshData(runtime, meshCore.meshForShape(part)));
  const union = runtime.Manifold.union(solids);
  const volume = union.volume();
  [...solids, union].forEach((solid) => solid.delete());
  return volume;
}

describe("the folding handle in the kernels (Discussion #1897)", () => {
  it.each(["external", "recessed"] as const)("%s: the handle does not touch what holds it, and the STEP file has the parts' volume", async (mount) => {
    const settings: FoldingHandleSettings = { ...FOLDING_HANDLE_DEFAULTS, mount };
    const parts = foldingHandle.foldingHandleParts(settings);
    const handle = await joined(parts.filter((part) => part.role === "handle").map((part) => part.shape));
    const fixed = await joined(parts.filter((part) => part.role !== "handle").map((part) => part.shape));
    const whole = await joined(parts.map((part) => part.shape));
    // Joined together, nothing is lost to an overlap: the handle and what holds it are apart, play all round.
    expect(whole).toBeCloseTo(handle + fixed, 0);

    const { blob, exportedCount, skipped } = await exportShapesToStep([foldingHandle.foldingHandleShape(settings)]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBeGreaterThanOrEqual(1);
    const read = await brep.importSTEP(blob);
    if (!read.ok) throw new Error("reimport failed");
    const volume = brep.measureVolume(read.value);
    if (!volume.ok) throw new Error("measureVolume failed");
    // A group goes out as its parts, each an exact body of its own: the file holds the parts' volumes added up. The
    // mesh draws the rounds with flat sides, so it is a little smaller than the exact bodies.
    let added = 0;
    for (const part of parts) added += await joined([part.shape]);
    expect(Math.abs(volume.value - added) / volume.value).toBeLessThan(0.01);
  });
});
