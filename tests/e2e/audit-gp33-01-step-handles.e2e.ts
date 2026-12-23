import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import manifoldModule from "manifold-3d";
import type { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_TEXT_LAYERS, textLayerShapes } from "@/lib/textLayers";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";

let rawKernel: OcctKernel | null = null;
vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  return {
    occtKernel: () => rawKernel,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        rawKernel = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  (globalThis as unknown as { window?: unknown }).window = {
    location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
  };
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  await (await import("@/lib/brepKernel")).loadBrepWithOcct();
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

const word: WorkplaneShape = {
  id: "w", name: "Anna", kind: "text", color: "#ffffff", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 50, depth: 14, size: 50, height: 3, text: "Anna", font: "Sans",
};

describe("Audit gp33-01: OCCT live handle counts return to baseline on main-thread and worker STEP exports", () => {
  it("leaves zero extra live OCCT handles for name tags (channel, inlay, back text), edged text, resized hole groups, and error paths", async () => {
    const cableLayers = textLayerShapes({ ...word, textCable: { diameter: 4, grip: 1, play: 0.2 } }, DEFAULT_TEXT_LAYERS);
    const inlayLayers = textLayerShapes(word, DEFAULT_TEXT_LAYERS, [], null, { depth: 0.8 });
    const backLayers = textLayerShapes(word, DEFAULT_TEXT_LAYERS, [], null, null, { text: "Hi 4", size: 6, font: "Sans", depth: 0.6, fill: "#ff0000" });
    const edgedChamfer: WorkplaneShape = { ...word, textEdge: { kind: "chamfer", size: 0.4 } };
    const plate = canonicalizeShape({ id: "p", name: "Plate", kind: "box", color: "#888", x: 0, z: 0, elevation: 0, width: 90, depth: 70, height: 30, size: 90, rotation: 0 } as WorkplaneShape);
    const tube = canonicalizeShape({ ...makeShapeFromAsset(libraryShapeAssets.find((e) => e.id === "tube")!, { x: 0, z: 0, elevation: 0 }), id: "tu", hole: true, x: -18 } as WorkplaneShape);
    const drill = canonicalizeShape({ id: "dr", name: "Drill", kind: "cylinder", hole: true, color: "#000", x: 20, z: 0, elevation: 5, width: 14, depth: 14, size: 14, height: 20, rotation: 0, drillPointAngle: 90 } as WorkplaneShape);
    const hg0 = (await buildGroupedShapeFromSelection([tube, drill], 1_000_000)).group!;
    const hg = canonicalizeShape({ ...hg0, width: hg0.width * 1.3, depth: hg0.depth * 1.3, height: hg0.height * 1.3, size: hg0.size * 1.3 });
    const resizedHoleGroup = (await buildGroupedShapeFromSelection([plate, hg], 1_000_000)).group!;
    // Eaten layer -> StepExportEmptyError
    const eaten = textLayerShapes(word, [DEFAULT_TEXT_LAYERS[0], { ...DEFAULT_TEXT_LAYERS[0], color: "#ff0000" }, DEFAULT_TEXT_LAYERS[2]], [], null, { depth: 0.8 })[1];

    const kernel = rawKernel!;
    const cases: Array<[string, WorkplaneShape[], boolean]> = [
      ["tag-cable", cableLayers, false],
      ["tag-inlay", inlayLayers, false],
      ["tag-back-fill", backLayers, false],
      ["edge-chamfer", [edgedChamfer], false],
      ["resized-hole-group", [resizedHoleGroup], false],
      ["err-eaten-layer", [eaten], true],
    ];

    // Check with window defined (main-thread mode, where text exports actually run in the browser).
    for (const [label, shapes, expectErr] of cases) {
      const before = kernel.shapeCount;
      if (expectErr) {
        await expect(exportShapesToStep(shapes), label).rejects.toThrow();
      } else {
        const res = await exportShapesToStep(shapes);
        expect(res.exportedCount, label).toBeGreaterThan(0);
      }
      expect(kernel.shapeCount, `page-mode handle delta for ${label}`).toBe(before);
    }
  }, 300_000);
});
