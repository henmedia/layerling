import { beforeAll, expect, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { sceneShape } from "@/lib/shapeCatalog";
import { meshForShape } from "@/lib/editorMeshCore";
import type { MeshData } from "@/lib/meshGeometry";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { outwardEdgeSolid } from "@/lib/cadOutwardEdge";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { cadHasSolidBody } from "@/lib/cadSolidBody";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import manifoldModule from "manifold-3d";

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

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let stepSourceForShape: typeof import("@/lib/stepExport").stepSourceForShape;
let cad: OcctKernel;

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep, stepSourceForShape } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
});

function meshMetrics(mesh: MeshData) {
  let xmin = Infinity,
    ymin = Infinity,
    zmin = Infinity;
  let xmax = -Infinity,
    ymax = -Infinity,
    zmax = -Infinity;
  for (const [x, y, z] of mesh.vertices) {
    if (x < xmin) xmin = x;
    if (y < ymin) ymin = y;
    if (z < zmin) zmin = z;
    if (x > xmax) xmax = x;
    if (y > ymax) ymax = y;
    if (z > zmax) zmax = z;
  }
  let vol6 = 0;
  for (const [a, b, c] of mesh.faces) {
    const p0 = mesh.vertices[a],
      p1 = mesh.vertices[b],
      p2 = mesh.vertices[c];
    if (!p0 || !p1 || !p2) continue;
    vol6 += p0[0] * (p1[1] * p2[2] - p1[2] * p2[1]) + p0[1] * (p1[2] * p2[0] - p1[0] * p2[2]) + p0[2] * (p1[0] * p2[1] - p1[1] * p2[0]);
  }
  return { vol: Math.abs(vol6) / 6, xmin, ymin, zmin, xmax, ymax, zmax, dx: xmax - xmin, dy: ymax - ymin, dz: zmax - zmin };
}

function metricsMatch(solid: ShapeHandle, shape: WorkplaneShape, step = false) {
  const mesh = meshMetrics(meshForShape(shape));
  const box = cad.getBoundingBox(solid, { precise: true });
  const volume = cad.getVolume(solid);
  expect(cad.isValid(solid)).toBe(true);
  expect(Math.abs(volume / mesh.vol - 1)).toBeLessThan(0.02);
  expect(Math.abs(box.xmax - box.xmin - mesh.dx)).toBeLessThan(0.1);
  expect(Math.abs(box.ymax - box.ymin - (step ? mesh.dz : mesh.dy))).toBeLessThan(0.1);
  expect(Math.abs(box.zmax - box.zmin - (step ? mesh.dy : mesh.dz))).toBeLessThan(0.1);
  if (!step) {
    expect(Math.abs(box.xmin - mesh.xmin)).toBeLessThan(0.1);
    expect(Math.abs(box.ymin - mesh.ymin)).toBeLessThan(0.1);
    expect(Math.abs(box.zmin - mesh.zmin)).toBeLessThan(0.1);
  }
}

function exact(shape: WorkplaneShape) {
  const part = cadModifierEnclosureForShape(shape);
  expect(part?.kind).toBe(shape.kind);
  const solid = applyCadTransform(cad, enclosurePartSolid(cad, part!), part!.transform);
  metricsMatch(solid, shape);
  return solid;
}

async function stepBody(shapes: WorkplaneShape[]) {
  const out = await exportShapesToStep(shapes);
  expect(out.skipped).toEqual([]);
  expect(out.exportedCount).toBe(1);
  const back = await brep.importSTEP(out.blob);
  if (!back.ok) throw new Error("STEP did not import");
  const handle = (back.value as { wrapped?: { id?: number } }).wrapped?.id;
  expect(typeof handle).toBe("number");
  return handle as ShapeHandle;
}

async function verifyCut(shape: WorkplaneShape) {
  const m = meshMetrics(meshForShape(shape));
  const box = sceneShape({
    name: "Host",
    kind: "box",
    color: "#cccccc",
    x: (m.xmin + m.xmax) / 2,
    z: (m.zmin + m.zmax) / 2,
    elevation: m.ymin - 4,
    width: m.dx + 8,
    depth: m.dz + 8,
    height: m.dy + 8,
  });
  const result = await stepBody([box, { ...shape, hole: true }]);
  const removed = (m.dx + 8) * (m.dy + 8) * (m.dz + 8) - cad.getVolume(result);
  expect(Math.abs(removed / m.vol - 1)).toBeLessThan(0.02);
}

function checkEdges(solid: ShapeHandle) {
  const edges = cad.getSubShapes(solid, "edge").filter((e) => cad.getLength(e) > 4);
  const size = 0.2;
  for (const operation of [
    (e: ShapeHandle) => cad.fillet(solid, [e], size),
    (e: ShapeHandle) => cad.chamfer(solid, [e], size),
    (e: ShapeHandle) => outwardEdgeSolid(cad, solid, [e], size, false),
  ]) {
    expect(
      edges.slice(0, 10).some((edge) => {
        const mark = cad.checkpoint();
        try {
          const result = operation(edge);
          return cadHasSolidBody(cad, result) && cad.isValid(result) && Math.abs(cad.getVolume(result) - cad.getVolume(solid)) > 1e-4;
        } catch (error) {
          if (isKernelMemoryFault(error)) throw error;
          return false;
        } finally {
          cad.releaseSince(mark);
        }
      }),
    ).toBe(true);
  }
}

beforeAll(async () => {
  const manifold = await manifoldModule();
  manifold.setup();
  rememberManifoldRuntime(manifold);
});

export { cad, stepSourceForShape, exact, stepBody, metricsMatch, verifyCut, checkEdges };
