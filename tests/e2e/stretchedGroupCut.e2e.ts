import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { buildGroupedShapeFromSelection, restoreGroupedChildren, shapeToManifoldSolid } from "@/lib/editorBooleans";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";

/*
 * A resized group whose parts keep measures in millimetres is cut as it is drawn, up to version 1.215.0 it was cut with its parts at
 * their own measures. The STEP file is the body on the screen either way, with exact faces.
 */
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () => (ready ??= (async () => {
      raw = await OcctKernel.init({ wasm });
      brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(raw));
      return brep;
    })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let brepApi: Awaited<ReturnType<typeof import("@/lib/brepKernel").loadBrepWithOcct>>;
let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  brepApi = await (await import("@/lib/brepKernel")).loadBrepWithOcct();
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const box = (more: Partial<WorkplaneShape>) => canonicalizeShape({
  id: "box", name: "Box", kind: "box", color: "#d97706", x: 0, z: 0, elevation: 0, rotation: 0, size: 20, width: 20, depth: 20, height: 10, ...more,
} as WorkplaneShape);
const group = async (parts: WorkplaneShape[]) => (await buildGroupedShapeFromSelection(parts, 1_000_000)).group!;
const stretched = (shape: WorkplaneShape, by: number) => canonicalizeShape({
  ...shape, width: shape.width * by, depth: shape.depth * by, height: shape.height * by, size: Math.max(shape.width, shape.depth) * by,
});
const expectAsDrawn = async (shape: WorkplaneShape) => {
  const solid = shapeToManifoldSolid(runtime, shape, [])!;
  const drawn = solid.volume();
  solid.delete();
  const { blob, skipped } = await exportShapesToStep([shape]);
  expect(skipped).toEqual([]);
  const read = await brepApi.importSTEP(blob);
  if (!read.ok) throw new Error("STEP not readable");
  const volume = brepApi.measureVolume(read.value as Parameters<typeof brepApi.measureVolume>[0]);
  expect((volume.ok ? volume.value : NaN) / drawn).toBeCloseTo(1, 2);
  expect(await blob.text()).not.toContain("B_SPLINE_SURFACE");
};

describe("a hole in a resized group whose parts keep measures in millimetres, in the STEP file", () => {
  for (const id of ["skadis", "skadisBin", "skadisCup", "tube", "counterbore", "screwBoss", "windowFrame", "roundedBox"]) {
    it(id, async () => {
      const part = canonicalizeShape({ ...makeShapeFromAsset(libraryShapeAssets.find((each) => each.id === id)!, { x: 0, z: 0, elevation: 0 }), id: "part", hole: false } as WorkplaneShape);
      const resized = stretched(await group([part, box({ id: "side", x: part.width / 2 })]), 1.5);
      const drill = box({ id: "drill", hole: true, x: resized.x + resized.width / 2 - 6, z: resized.z, width: 4, depth: 4, size: 4, height: 400 });
      const cut = await group([resized, drill]);
      await expectAsDrawn(cut);
      await expectAsDrawn(stretched(cut, 1.2));
      await expectAsDrawn({ ...await group([...restoreGroupedChildren(resized), drill]), groupedShapes: cut.groupedShapes!.map(({ cutAsDrawn: _mark, ...part }) => part) });
    }, 60000);
  }
});
