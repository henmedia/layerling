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
let threadNaturalFootprint: typeof import("@/lib/threadGeometry").threadNaturalFootprint;
let threadNaturalHeight: typeof import("@/lib/threadGeometry").threadNaturalHeight;
let threadSettings: typeof import("@/lib/threadGeometry").threadSettings;

beforeAll(async () => {
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  kernel = occtKernel()!;
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ meshForShape } = await import("@/lib/editorMeshCore"));
  ({ canonicalizeShape } = await import("@/lib/workplaneShapes"));
  ({ makeShapeFromAsset, toolbarShapeAssets } = await import("@/lib/shapeCatalog"));
  ({ threadNaturalFootprint, threadNaturalHeight, threadSettings } = await import("@/lib/threadGeometry"));
});

function makeThread(fields: Partial<WorkplaneShape>): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "thread")!;
  const settings = threadSettings(fields as WorkplaneShape);
  const fp = threadNaturalFootprint(settings);
  const height = fields.height ?? threadNaturalHeight(settings);
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0 }),
    ...fields,
    width: fp.width,
    depth: fp.depth,
    size: Math.max(fp.width, fp.depth),
    height,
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

describe("Audit gp16-02: small-pitch threads (M1.4-M2.5) sew into valid exact STEP solids", () => {
  it.each<[string, Partial<WorkplaneShape>]>([
    ["M2x0.4 rod", { threadRole: "rod", threadDiameter: 2, threadPitch: 0.4, threadProfile: "v" }],
    ["M2x0.4 nut", { threadRole: "nut", threadDiameter: 2, threadPitch: 0.4, threadProfile: "v" }],
    ["M2x0.4 screw", { threadRole: "screw", threadDiameter: 2, threadPitch: 0.4, threadProfile: "v" }],
    ["M2.5x0.45 rod", { threadRole: "rod", threadDiameter: 2.5, threadPitch: 0.45, threadProfile: "v" }],
    ["M2.5x0.45 nut", { threadRole: "nut", threadDiameter: 2.5, threadPitch: 0.45, threadProfile: "v" }],
    ["M1.4x0.3 nut", { threadRole: "nut", threadDiameter: 1.4, threadPitch: 0.3, threadProfile: "v" }],
    ["M1.4x0.38 3-start round nut (shrunken seeded failure)", { threadRole: "nut", threadDiameter: 1.4, threadPitch: 0.38, threadStarts: 3, threadHand: "left", threadHead: "round", threadProfile: "v", height: 5 }],
    // Cases the old code already handled: must stay valid and match volume.
    ["M3x0.5 rod (baseline)", { threadRole: "rod", threadDiameter: 3, threadPitch: 0.5, threadProfile: "v" }],
    ["M6x1 nut (baseline)", { threadRole: "nut", threadDiameter: 6, threadPitch: 1, threadProfile: "v" }],
  ])("exports a valid STEP solid matching mesh volume for %s", async (_label, fields) => {
    const shape = makeThread(fields);
    const expectedVol = meshVolume(shape);
    const exported = await exportShapesToStep([shape]);
    expect(exported.skipped).toEqual([]);
    expect(exported.exportedCount).toBe(1);
    let raw: ShapeHandle | null = null;
    try {
      raw = kernel.importStep(await exported.blob.text());
      expect(kernel.isValid(raw)).toBe(true);
      const stepVol = kernel.getVolume(raw);
      expect(Math.abs(stepVol - expectedVol) / expectedVol).toBeLessThan(0.03);
    } finally {
      if (raw !== null) kernel.release(raw);
    }
  });
});

describe("Audit gp16-02: the editor keeps small-pitch threads on their mesh", () => {
  it("builds no exact body for M2x0.4 outside the STEP export, so stored edge numbers stay on the mesh", async () => {
    const { threadPartSolid } = await import("@/lib/threadSolid");
    const { cadModifierThreadForShape } = await import("@/lib/cadProfileExtrusion");
    const part = cadModifierThreadForShape(makeThread({ threadRole: "rod", threadDiameter: 2, threadPitch: 0.4, threadProfile: "v", height: 3 }))!;
    expect(part).not.toBeNull();
    expect(() => threadPartSolid(kernel, part)).toThrow();
    const solid = threadPartSolid(kernel, part, { retrySew: true });
    try {
      expect(kernel.isValid(solid)).toBe(true);
    } finally {
      kernel.release(solid);
    }
  });
});
