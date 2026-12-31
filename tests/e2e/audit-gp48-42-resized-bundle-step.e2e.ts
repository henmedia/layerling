import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import type { OcctKernel } from "occt-wasm";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { closedMeshSolid, visibleExportShapes } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { pipeFittingResolvedPatch } from "@/lib/pipeFittingPlan";
import { pipeTestRingsShape } from "@/lib/pipeTestRings";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";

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
let importedShapeFromStep: typeof import("@/lib/stepImport").importedShapeFromStep;
let cad: OcctKernel;
let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ importedShapeFromStep } = await import("@/lib/stepImport"));
  const brepKernel = await import("@/lib/brepKernel");
  await brepKernel.loadBrepWithOcct();
  cad = brepKernel.occtKernel()!;
}, 60_000);

function makeScaledTestRings() {
  const asset = libraryShapeAssets.find((entry) => entry.id === "pipeFitting")!;
  const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
  const fitting = canonicalizeShape({
    ...base,
    ...pipeFittingResolvedPatch(base, {
      pipeFittingType: "elbow",
      pipeFittingAngle: 135,
      pipeFittingEndADiameter: 25,
      pipeFittingEndBDiameter: 20,
      pipeFittingEndACentre: 35,
      pipeFittingEndBCentre: 30,
    }),
  });
  const rings = canonicalizeShape(pipeTestRingsShape(fitting));
  const scaledResult = scaleShapesByPercent([rings], 120, "each", () => 1000);
  if (!scaledResult.ok) throw new Error("scaleShapesByPercent failed");
  return canonicalizeShape({ ...rings, ...scaledResult.patches[0]!.patch });
}

describe("audit gp48-42: resized pipe test rings bundle STEP export matches mesh volume", () => {
  it("preserves scaled wall thickness in STEP both directly and via visibleExportShapes", async () => {
    const scaled = makeScaledTestRings();
    const mesh = meshForShape(scaled);
    const meshSolid = closedMeshSolid(runtime, mesh);
    const meshVolume = meshSolid.volume();
    meshSolid.delete();

    for (const input of [[scaled], visibleExportShapes([scaled], { keepExact: true }).visible]) {
      const stepRes = await exportShapesToStep(input);
      expect(stepRes.exportedCount).toBe(2);
      expect(stepRes.skipped).toEqual([]);
      const buf = await stepRes.blob.arrayBuffer();
      const imported = await importedShapeFromStep("rings.step", buf);
      const body = cad.importStep(imported.importedMesh!.brepStep!);
      try {
        const brepVolume = cad.getVolume(body);
        const relErr = Math.abs(brepVolume - meshVolume) / meshVolume;
        expect(relErr).toBeLessThan(0.015);
      } finally {
        cad.release(body);
      }
    }
  });
});
