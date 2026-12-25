import { beforeAll, expect, it, vi } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import type { OcctKernel } from "occt-wasm";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { exportShapesToStep } from "@/lib/stepExport";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { LOOSE_PLASTER_NAME, looseBricks } from "@/lib/surfaceTextureLooseBricks";
import { looseBricksBundle, surfaceTextureInput } from "@/lib/surfaceTextureShape";
import { canonicalizeShape } from "@/lib/workplaneShapes";

/**
 * The plaster over loose bricks (PR #3064) in a STEP file: a solid of flat faces made straight from its mesh. Looking
 * for round faces in it first took the export's whole time on a wall of 120 mm, and the plaster was left out.
 */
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
        raw = await OcctKernel.init({ wasm });
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(raw));
        return brep;
      })()),
  };
});
// The way for any other mesh, which must not be needed for the plaster.
const exact = vi.hoisted(() => ({ calls: 0 }));
vi.mock("@/lib/cadMeshExact", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/cadMeshExact")>();
  return { ...real, exactSolidFromMesh: (...given: Parameters<typeof real.exactSolidFromMesh>) => { exact.calls += 1; return real.exactSolidFromMesh(...given); } };
});

let cad: OcctKernel;
let runtime: ManifoldToplevel;
beforeAll(async () => {
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
}, 60_000);

const soupVolume = (positions: ArrayLike<number>) => {
  let sum = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from({ length: 9 }, (_, k) => positions[i + k]);
    sum += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return sum;
};

it.each([0, 30])("goes into a STEP file whole, turned by %i degrees", async (turn) => {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  const wall = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "wall", name: "Wall", width: 40, depth: 30, size: 40, height: 25 });
  const settings = normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, brickPlaster: 0.6, spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1 });
  const { bricks, plaster } = looseBricks(runtime, surfaceTextureInput(wall), settings);
  const bundle = (await looseBricksBundle(wall, bricks, settings, { color: "#ffffff", name: "Loose brick" }, { positions: plaster!, color: "#33983d", name: LOOSE_PLASTER_NAME }, () => { throw new Error("no brick of a box is cut"); }))!;
  exact.calls = 0;
  const { blob, exportedCount, skipped } = await exportShapesToStep([{ ...bundle, rotation: turn, rotationX: turn / 2 }]);
  expect({ exportedCount, skipped, exact: exact.calls }).toEqual({ exportedCount: bricks.length + 2, skipped: [], exact: 0 });
  // A mesh read from a file that happens to have this name goes the way of any other mesh.
  const mesh = bundle.groupedShapes![1];
  await exportShapesToStep([{ ...mesh, importedMesh: { ...mesh.importedMesh!, sourceFormat: "stl" } }]);
  expect(exact.calls).toBeGreaterThan(0);
  const expected = soupVolume(surfaceTextureInput(wall)) + soupVolume(plaster!) + bricks.reduce((sum, { size: [x, y, z] }) => sum + x * y * z, 0);
  const read = cad.importStep(await blob.text());
  expect(cad.isValid(read)).toBe(true);
  expect(Math.abs(cad.getVolume(read) / expected - 1)).toBeLessThan(1e-3);
}, 60_000);
