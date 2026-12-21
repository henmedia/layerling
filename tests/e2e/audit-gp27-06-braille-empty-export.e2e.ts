import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { brailleNaturalSize, type BrailleFields } from "@/lib/braille";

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
let StepExportEmptyError: typeof import("@/lib/stepExport").StepExportEmptyError;

beforeAll(async () => {
  await loadTextFonts();
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  ({ exportShapesToStep, StepExportEmptyError } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
}, 60_000);

function braille(fields: BrailleFields, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;
  const base = { ...makeShapeFromAsset(asset), ...fields } as WorkplaneShape;
  const size = brailleNaturalSize(base);
  return { ...base, width: size.width, depth: size.depth, height: size.height, size: Math.max(size.width, size.depth), ...extra };
}

describe("Audit gp27-06: STEP export of empty plateless Braille matches empty text", () => {
  it("throws StepExportEmptyError alone and exports only sibling solids alongside a box", async () => {
    const emptyBraille = braille({ brailleText: "", braillePlate: false }, { id: "eb", name: "EmptyBraille" });
    const emptyText = sceneShape({ id: "et", name: "EmptyText", kind: "text", color: "#3b82f6", x: 0, z: 0, elevation: 0, width: 40, depth: 10, height: 5, text: "", font: "Sans" });
    const box = sceneShape({ id: "bx", name: "Box", kind: "box", color: "#ef4444", x: 30, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });

    await expect(exportShapesToStep([emptyBraille])).rejects.toBeInstanceOf(StepExportEmptyError);
    await expect(exportShapesToStep([emptyText])).rejects.toBeInstanceOf(StepExportEmptyError);

    const withBoxBraille = await exportShapesToStep([box, emptyBraille]);
    const withBoxText = await exportShapesToStep([box, emptyText]);
    expect(withBoxBraille.exportedCount).toBe(1);
    expect(withBoxText.exportedCount).toBe(1);
    expect(withBoxBraille.skipped.map((s) => s.code)).toEqual(["noExact"]);
    expect(withBoxText.skipped.map((s) => s.code)).toEqual(["noExact"]);
  }, 30_000);
});
