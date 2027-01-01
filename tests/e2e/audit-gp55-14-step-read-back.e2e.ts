import { readFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { meshMeasures } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets, libraryShapeAssets } from "@/lib/shapeCatalog";
import { exportShapesToStep, StepExportEmptyError } from "@/lib/stepExport";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import * as readBack from "@/lib/stepReadBack";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A body can be sound in the kernel and come back from its STEP file as another one, without a word: a mesh made exact
 * with an edge of a few millionths of a millimetre lost a part of its volume, and so did a ball cut three times. The
 * file is read back; such a body goes in with flat faces, and is left out and named where that does not help either.
 */

vi.mock("@/lib/stepReadBack", async (original) => {
  const real = await original<typeof readBack>();
  return { ...real, bodiesComeBack: vi.fn(real.bodiesComeBack), facettedBrep: vi.fn(real.facettedBrep) };
});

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

let cad: OcctKernel;

beforeAll(async () => {
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
  setManifoldAssetBase(pathToFileURL(resolve("node_modules/manifold-3d") + sep).href);
  await getManifoldRuntime();
}, 60_000);

function part(kind: string, fields: Partial<WorkplaneShape>): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.kind === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...fields } as WorkplaneShape);
}

/**
 * What a stand for a picture and a latch share, 1.3 times as large, with the mesh it was drawn with: the body made of it
 * has an edge of 0.000,000,4 mm, and built anew it does not, so the triangles are kept (tests/fixtures).
 */
function standAndLatch(rounded = false): WorkplaneShape {
  const { shape, points, corners } = JSON.parse(readFileSync(resolve("tests/fixtures/audit-gp55-14-stand-and-latch.json"), "utf8"));
  const positions = corners.flatMap((corner: number) => points.slice(corner * 3, corner * 3 + 3));
  return canonicalizeShape({ ...shape, importedMesh: { ...shape.importedMesh, positions: rounded ? positions.map(Math.fround) : positions } });
}

describe("Audit gp55-14: no body goes into a STEP file that comes back from it as another one", () => {
  // Rounded to single numbers, the first way to flat faces does not close.
  it.each([false, true])("gives flat faces to a mesh made exact that lost a part of itself (rounded: %s)", async (rounded) => {
    const shape = standAndLatch(rounded);
    const file = await exportShapesToStep([shape]);
    expect(file.skipped).toEqual([]);
    const read = cad.importStep(await file.blob.text());
    expect(cad.isValid(read)).toBe(true);
    const drawn = Math.abs(meshMeasures(meshForShape(shape), [1, 1, 1]).volume);
    const volumes = cad.getSubShapes(read, "solid").map((solid) => cad.getVolume(solid));
    expect(Math.min(...volumes)).toBeGreaterThan(0);
    expect(Math.abs(volumes.reduce((sum, volume) => sum + volume, 0) / drawn - 1)).toBeLessThan(0.005);
    cad.release(read);
  }, 120_000);

  it("keeps one that only comes back unsound as it is where flat faces do not help", async () => {
    vi.mocked(readBack.facettedBrep).mockReturnValue(null);
    try {
      const file = await exportShapesToStep([standAndLatch()]);
      expect(file.skipped).toEqual([]);
      expect(file.exportedCount).toBe(1);
    } finally {
      vi.mocked(readBack.facettedBrep).mockRestore();
    }
  }, 120_000);

  it("leaves one out and names it that comes back as another body whatever is done", async () => {
    // Everything but a plain box comes back wrong.
    vi.mocked(readBack.bodiesComeBack).mockImplementation((kernel, bodies) => bodies.every((body) => kernel.subShapeCount(body, "face") === 6));
    vi.mocked(readBack.facettedBrep).mockReturnValue(null);
    try {
      const shape = standAndLatch();
      const error = await exportShapesToStep([shape]).catch((thrown: unknown) => thrown);
      expect(error).toBeInstanceOf(StepExportEmptyError);
      expect((error as StepExportEmptyError).skipped).toMatchObject([{ name: shape.name, code: "failed" }]);
      // The rest of the design goes into the file.
      const file = await exportShapesToStep([shape, part("box", { x: 60 })]);
      expect(file.exportedCount).toBe(1);
      expect(file.skipped).toMatchObject([{ name: shape.name, code: "failed" }]);
    } finally {
      vi.mocked(readBack.bodiesComeBack).mockRestore();
      vi.mocked(readBack.facettedBrep).mockRestore();
    }
  }, 120_000);

  it("has a way for a ball cut three times that no other repair helps", async () => {
    const real = await vi.importActual<typeof readBack>("@/lib/stepReadBack");
    const turned = (shape: ShapeHandle, a: number, b: number) => {
      const point = { x: 0, y: 0, z: 0 };
      return cad.rotate(cad.rotate(shape, { point, direction: { x: 1, y: 0, z: 0 } }, a), { point, direction: { x: 0, y: 0, z: 1 } }, b);
    };
    let body = turned(cad.makeSphere(11), 125.11930397018757, 120.1418269426291);
    body = cad.fuse(body, turned(cad.translate(cad.makeCylinder(5.529121696729735, 30), 2.9225354049925394, 3.0525517096056376, -17.65243059147728), 67.68684690244815, 12.835889446007036));
    body = cad.cut(body, turned(cad.translate(cad.makeBox(6.365735949187417, 6, 30), -5, -3, -17.310244982275293), 59.66940312630935, 83.65834388120953));
    body = cad.fuse(body, turned(cad.translate(cad.makeCylinder(4.3534170027605334, 30), 2.819348094435105, 2.7834231708121595, -20.805132666511987), 157.42602768234258, 39.24725713173266));
    const [solid] = cad.getSubShapes(body, "solid");
    expect(real.bodiesToReadBack(cad, [solid])).toEqual([0]);
    expect(real.bodiesComeBack(cad, [solid], cad.exportStep(solid))).toBe(false);
    const flat = cad.fromBREP(real.facettedBrep(cad, solid, real.FACET_WAYS[0])!);
    expect(real.bodiesComeBack(cad, [flat], cad.exportStep(flat))).toBe(true);
    expect(Math.abs(cad.getVolume(flat) / cad.getVolume(solid) - 1)).toBeLessThan(0.01);
  }, 120_000);

  it("reads a large body back only with a sign that it can break, and a file that is right only once", async () => {
    const blocks = Array.from({ length: 30 }, (_, index) => cad.translate(cad.makeBox(2, 2, 2), index * 3, 0, 0));
    const hair = cad.makeBox(5, 5, 0.01);
    expect(readBack.bodiesToReadBack(cad, blocks.slice(0, 20))).toHaveLength(20);
    expect(readBack.bodiesToReadBack(cad, [...blocks, hair])).toEqual([30]);
    vi.mocked(readBack.bodiesComeBack).mockClear();
    vi.mocked(readBack.facettedBrep).mockClear();
    await exportShapesToStep([part("box", {}), part("cylinder", { x: 50 })]);
    expect(readBack.bodiesComeBack).toHaveBeenCalledTimes(1);
    expect(readBack.facettedBrep).not.toHaveBeenCalled();
  }, 60_000);
});
