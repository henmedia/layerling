import { beforeAll, describe, expect, it, vi } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => {
      raw = null;
      ready = null;
    },
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let kernel: OcctKernel;
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let meshForShape: typeof import("@/lib/editorMeshCore").meshForShape;
let canonicalizeShape: typeof import("@/lib/workplaneShapes").canonicalizeShape;
let makeShapeFromAsset: typeof import("@/lib/shapeCatalog").makeShapeFromAsset;
let toolbarShapeAssets: typeof import("@/lib/shapeCatalog").toolbarShapeAssets;

beforeAll(async () => {
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  kernel = occtKernel()!;
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ meshForShape } = await import("@/lib/editorMeshCore"));
  ({ canonicalizeShape } = await import("@/lib/workplaneShapes"));
  ({ makeShapeFromAsset, toolbarShapeAssets } = await import("@/lib/shapeCatalog"));
});

function makeHinge(fields: Partial<WorkplaneShape>): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "hinge")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0 }),
    ...fields,
  } as WorkplaneShape);
}

function meshVolume(shape: WorkplaneShape): number {
  const mesh = meshForShape(shape);
  let volume = 0;
  for (const [ia, ib, ic] of mesh.faces) {
    const a = mesh.vertices[ia], b = mesh.vertices[ib], c = mesh.vertices[ic];
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return volume;
}

describe("Audit gp16-02: folded raised hinges export valid STEP solids", () => {
  it.each<[string, Partial<WorkplaneShape>]>([
    [
      "pin raised hinge folded to 152° (shrunken seeded failure)",
      { hingeStyle: "pin", hingeLeafStyle: "raised", width: 23, depth: 29, size: 29, height: 8, hingeKnuckles: 9, hingeLeafThickness: 3, hingeClearance: 0.4, hingeAngle: 152, hingeScrewHoles: 0 },
    ],
    [
      "liftOff raised hinge folded to 120°",
      { hingeStyle: "liftOff", hingeLeafStyle: "raised", width: 30, depth: 32, size: 32, height: 8, hingeKnuckles: 5, hingeAngle: 120, hingeScrewHoles: 0 },
    ],
    [
      "pin raised hinge flat at 0° (baseline)",
      { hingeStyle: "pin", hingeLeafStyle: "raised", width: 23, depth: 29, size: 29, height: 8, hingeKnuckles: 9, hingeLeafThickness: 3, hingeClearance: 0.4, hingeAngle: 0, hingeScrewHoles: 0 },
    ],
  ])("exports a valid STEP body with 2 valid solids matching volume for %s", async (_label, fields) => {
    const shape = makeHinge(fields);
    const expectedVol = meshVolume(shape);
    const exported = await exportShapesToStep([shape]);
    expect(exported.skipped).toEqual([]);
    expect(exported.exportedCount).toBe(1);
    let raw: ShapeHandle | null = null;
    try {
      raw = kernel.importStep(await exported.blob.text());
      expect(kernel.isValid(raw)).toBe(true);
      const solids = kernel.getSubShapes(raw, "solid");
      expect(solids).toHaveLength(2);
      for (const s of solids) {
        expect(kernel.isValid(s)).toBe(true);
        kernel.release(s);
      }
      const stepVol = kernel.getVolume(raw);
      expect(Math.abs(stepVol - expectedVol) / expectedVol).toBeLessThan(0.02);
    } finally {
      if (raw !== null) kernel.release(raw);
    }
  });
});
