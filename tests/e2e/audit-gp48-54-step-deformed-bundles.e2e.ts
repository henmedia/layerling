import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import path, { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import { buildGroupedShapeFromSelection, groupedShape, visibleExportShapes } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { stepSkipNote } from "@/lib/stepSkipNote";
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
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);

  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function makeAsset(kind: string, x: number, z: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === kind);
  if (!asset) throw new Error(`Unknown asset: ${kind}`);
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x, z }), ...extra });
}

describe("Audit gp48-54: STEP export for deformed bundles with holes (real OCCT kernel)", () => {
  it("opens a deformed bundle holding a hole when nested inside a plain group", async () => {
    const taperedBundle = canonicalizeShape({
      ...groupedShape([
        makeAsset("box", 0, 0, { name: "BundleBox", width: 20, depth: 20, height: 20 }),
        makeAsset("box", 0, 0, { name: "BundleHole", width: 8, depth: 8, height: 26, elevation: -3, hole: true }),
      ])!,
      name: "TaperedBundle",
      groupOperation: "bundle",
      taperTopScale: 0.6,
    });
    const host = makeAsset("box", 0, 0, { name: "HostBox", width: 40, depth: 40, height: 10 });
    const outer = (await buildGroupedShapeFromSelection([host, taperedBundle], 400_000)).group!;
    const plainGroup = canonicalizeShape({ ...outer, name: "OuterGroup", groupOperation: "group" });

    const out = await exportShapesToStep([plainGroup]);
    expect(out.exportedCount).toBeGreaterThanOrEqual(1);
    expect(out.skipped).toEqual([]);
  });

  it("reports the twisted bundle's name and code 'twist' when a twisted bundle with a hole is skipped", async () => {
    const other = makeAsset("box", -40, 0, { name: "OtherBox", width: 20, depth: 20, height: 20 });
    const twistedBundle = canonicalizeShape({
      ...groupedShape([
        makeAsset("box", 20, 0, { name: "InnerBox", width: 20, depth: 20, height: 30 }),
        makeAsset("cylinder", 20, 0, { name: "InnerHole", width: 8, depth: 8, height: 34, elevation: -2, hole: true }),
      ])!,
      name: "TwistedBundle",
      groupOperation: "bundle",
      extrudeTwist: 45,
    });

    const scene = [other, twistedBundle];
    const expanded = visibleExportShapes(scene, { keepExact: true }).visible;
    const out = await exportShapesToStep(expanded);
    expect(out.exportedCount).toBe(1);
    expect(out.skipped.length).toBe(1);
    expect(out.skipped[0]!.name).toBe("TwistedBundle");
    expect(out.skipped[0]!.code).toBe("twist");
    const note = stepSkipNote(out.skipped, scene);
    expect(note).toContain("TwistedBundle");
    expect(note).not.toContain("InnerBox");
  });
});
