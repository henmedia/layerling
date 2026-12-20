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

function meshBounds(shape: WorkplaneShape) {
  const mesh = meshForShape(shape);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, y, z] of mesh.vertices) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  return { minX, maxX, minY, maxY, minZ, maxZ };
}

describe("Audit gp19-45: negative-angle hinge exact body matches mesh position", () => {
  it.each<[string, Partial<WorkplaneShape>]>([
    [
      "raised hinge folded down -45°",
      { hingeStyle: "pin", hingeLeafStyle: "raised", hingeAngle: -45, x: 5, z: -3, elevation: 2 },
    ],
    [
      "raised hinge folded down -90° and rotated",
      { hingeStyle: "pin", hingeLeafStyle: "raised", hingeAngle: -90, rotation: 30, rotationX: 15, rotationZ: -10, x: 5, z: -3, elevation: 2 },
    ],
    [
      "finger hinge folded down -60° with rounded corners",
      { hingeStyle: "cone", hingeLeafStyle: "fingers", hingeAngle: -60, hingeCornerRadius: 2, mirrorY: true },
    ],
    [
      "flat hinge at 0° (baseline unchanged)",
      { hingeStyle: "pin", hingeLeafStyle: "plate", hingeAngle: 0, x: 5, z: -3, elevation: 2 },
    ],
    [
      "positive-angle hinge at +90° (baseline unchanged)",
      { hingeStyle: "pin", hingeLeafStyle: "raised", hingeAngle: 90, rotation: 25, x: 5, z: -3, elevation: 2 },
    ],
  ])("STEP bounding box matches mesh bounding box for %s", async (_label, fields) => {
    const shape = makeHinge(fields);
    const mb = meshBounds(shape);
    const exported = await exportShapesToStep([shape]);
    expect(exported.skipped).toEqual([]);
    expect(exported.exportedCount).toBe(1);
    let raw: ShapeHandle | null = null;
    try {
      raw = kernel.importStep(await exported.blob.text());
      expect(kernel.isValid(raw)).toBe(true);
      const sb = kernel.getBoundingBox(raw);
      // Scene (x, y, z) maps to STEP (x, -z, y).
      expect(Math.abs(sb.xmin - mb.minX)).toBeLessThan(0.2);
      expect(Math.abs(sb.xmax - mb.maxX)).toBeLessThan(0.2);
      expect(Math.abs(sb.zmin - mb.minY)).toBeLessThan(0.2);
      expect(Math.abs(sb.zmax - mb.maxY)).toBeLessThan(0.2);
      expect(Math.abs(-sb.ymax - mb.minZ)).toBeLessThan(0.2);
      expect(Math.abs(-sb.ymin - mb.maxZ)).toBeLessThan(0.2);
    } finally {
      if (raw !== null) kernel.release(raw);
    }
  });
});
