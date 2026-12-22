import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import type { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { meshForShape } from "@/lib/editorMeshCore";
import type { MeshData } from "@/lib/meshGeometry";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { brickNaturalSize, type BrickFields } from "@/lib/brick";
import { brickSolid } from "@/lib/brickSolid";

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
let stepSourceForShape: typeof import("@/lib/stepExport").stepSourceForShape;
let cad: OcctKernel;

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  ({ exportShapesToStep, stepSourceForShape } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
}, 60_000);

function meshMetrics(mesh: MeshData) {
  let xmin = Infinity, ymin = Infinity, zmin = Infinity;
  let xmax = -Infinity, ymax = -Infinity, zmax = -Infinity;
  for (const [x, y, z] of mesh.vertices) {
    xmin = Math.min(xmin, x); ymin = Math.min(ymin, y); zmin = Math.min(zmin, z);
    xmax = Math.max(xmax, x); ymax = Math.max(ymax, y); zmax = Math.max(zmax, z);
  }
  let vol6 = 0;
  for (const [a, b, c] of mesh.faces) {
    const p0 = mesh.vertices[a], p1 = mesh.vertices[b], p2 = mesh.vertices[c];
    vol6 += p0[0] * (p1[1] * p2[2] - p1[2] * p2[1]) + p0[1] * (p1[2] * p2[0] - p1[0] * p2[2]) + p0[2] * (p1[0] * p2[1] - p1[1] * p2[0]);
  }
  return { vol: Math.abs(vol6) / 6, dx: xmax - xmin, dy: ymax - ymin, dz: zmax - zmin };
}

function brick(fields: BrickFields, box?: Partial<WorkplaneShape>): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "brick")!;
  const base = { ...makeShapeFromAsset(asset), hole: false, ...fields } as WorkplaneShape;
  return { ...base, ...brickNaturalSize(base), size: undefined, ...box } as WorkplaneShape;
}

const LEGACY_CASES: Array<{ name: string; fields: BrickFields }> = [
  { name: "axle 4 normal", fields: { brickType: "axle", brickLength: 4 } },
  { name: "axle 8 mini play", fields: { brickType: "axle", brickLength: 8, brickScale: "mini", brickPlay: 0.25 } },
  { name: "pin 2 normal", fields: { brickType: "pin", brickLength: 2 } },
  { name: "pin 4 large", fields: { brickType: "pin", brickLength: 4, brickScale: "large" } },
  { name: "beam 5 normal", fields: { brickType: "beam", brickLength: 5 } },
  { name: "beam 1 disc", fields: { brickType: "beam", brickLength: 1 } },
  { name: "crank 3 normal", fields: { brickType: "crank", brickLength: 3, brickPlates: 2 } },
];

describe("Audit gp30-03: legacy brick types exact OCCT solids and STEP export (#2942)", () => {
  it.each(LEGACY_CASES)("builds $name with single handle, exact mesh parity and STEP export", async ({ name, fields }) => {
    const shape = brick(fields);
    const mark = cad.checkpoint();
    try {
      const before = cad.shapeCount;
      const direct = brickSolid(cad, fields);
      expect(cad.shapeCount - before, `${name} handle count`).toBe(1);
      cad.release(direct);
      expect(cad.shapeCount, `${name} released`).toBe(before);

      expect(stepSourceForShape(shape), name).toBe("enclosure");
      const part = cadModifierEnclosureForShape(shape);
      expect(part, name).not.toBeNull();
      const solid = applyCadTransform(cad, enclosurePartSolid(cad, part!), part!.transform);
      const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid");
      expect(solids.length, `${name} solid count`).toBe(1);
      expect(cad.isValid(solid), `${name} valid`).toBe(true);

      const disp = meshMetrics(meshForShape(shape));
      const vol = cad.getVolume(solid);
      const box = cad.getBoundingBox(solid, { precise: true });
      expect(Math.abs(vol - disp.vol) / disp.vol, `${name} volume parity`).toBeLessThan(0.02);
      expect(Math.abs((box.xmax - box.xmin) - disp.dx), `${name} dx`).toBeLessThan(0.15);
      expect(Math.abs((box.ymax - box.ymin) - disp.dy), `${name} dy`).toBeLessThan(0.15);
      expect(Math.abs((box.zmax - box.zmin) - disp.dz), `${name} dz`).toBeLessThan(0.15);

      const exported = await exportShapesToStep([shape]);
      expect(exported.skipped, `${name} skipped`).toEqual([]);
      expect(exported.exportedCount, `${name} exportedCount`).toBe(1);
      expect(exported.blob.size, `${name} STEP bytes`).toBeGreaterThan(1000);
    } finally {
      cad.releaseSince(mark);
    }
  }, 30_000);
});
