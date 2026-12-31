import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import type { OcctKernel } from "occt-wasm";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { groupedShape, visibleExportShapes } from "@/lib/editorBooleans";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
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
        const loaded = await OcctKernel.init({ wasm });
        raw = loaded;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(loaded));
        return brep;
      })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let importedShapeFromStep: typeof import("@/lib/stepImport").importedShapeFromStep;
let cad: OcctKernel;

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ importedShapeFromStep } = await import("@/lib/stepImport"));
  const brepKernel = await import("@/lib/brepKernel");
  await brepKernel.loadBrepWithOcct();
  cad = brepKernel.occtKernel()!;
}, 60_000);

function makeAsset(id: string, x = 0, z = 0, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((a) => a.id === id)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x, z, elevation: 0 }), ...extra });
}

describe("audit gp48-48: resized hole bundle keeps exportBundleOrigin in STEP export", () => {
  it("cuts the same stretched exact volume via visibleExportShapes({ keepExact: true }) as direct STEP export", async () => {
    const hostBox = makeAsset("box", 0, 0, { width: 100, depth: 100, height: 30, name: "Host" });
    const baseBundle = canonicalizeShape({
      ...groupedShape(
        [
          makeAsset("tube", -15, 0, { width: 20, depth: 20, height: 40 }),
          makeAsset("tube", 15, 0, { width: 20, depth: 20, height: 40 }),
        ],
        { name: "HoleBundle", groupOperation: "bundle" },
      ),
      groupOperation: "bundle",
      hole: true,
    });
    const holeBundle = canonicalizeShape({
      ...baseBundle,
      width: shapeWidth(baseBundle) * 1.5,
      height: baseBundle.height,
      depth: shapeDepth(baseBundle) * 1.5,
      size: Math.max(shapeWidth(baseBundle) * 1.5, shapeDepth(baseBundle) * 1.5),
    });

    const stepVol = async (shapes: WorkplaneShape[]) => {
      const res = await exportShapesToStep(shapes);
      expect(res.exportedCount).toBe(1);
      expect(res.skipped).toEqual([]);
      const imp = await importedShapeFromStep("hole-bundle.step", await res.blob.arrayBuffer());
      const body = cad.importStep(imp.importedMesh!.brepStep!);
      try {
        return cad.getVolume(body);
      } finally {
        cad.release(body);
      }
    };

    const directVol = await stepVol([hostBox, holeBundle]);
    const viaVisibleVol = await stepVol(visibleExportShapes([hostBox, holeBundle], { keepExact: true }).visible);
    expect(Math.abs(viaVisibleVol - directVol) / directVol).toBeLessThan(1e-4);
  });
});
