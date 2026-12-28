import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { normalizeHolePattern, type HolePatternSettings } from "@/lib/holePattern";
import { holePatternCustomFootprint, holePatternShapes, readHolePatternFace } from "@/lib/holePatternShapes";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/* A random hole pattern with a spread in size and turn (Discussion #2262) goes into the STEP file as one exact body. */

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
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

beforeAll(async () => {
  const kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function make(kind: string, patch: Partial<WorkplaneShape>): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  const made = makeShapeFromAsset({ ...asset, name: kind }, { x: 0, z: 0, elevation: 0 }, { width: patch.width!, depth: patch.depth!, height: patch.height! });
  return canonicalizeShape({ ...made, size: Math.max(patch.width!, patch.depth!), ...patch });
}

const plate = make("box", { width: 100, depth: 80, height: 5 });

async function pattern(patch: Partial<HolePatternSettings>, custom?: WorkplaneShape) {
  const mesh = meshForShape(plate);
  const read = readHolePatternFace(new Float64Array(mesh.faces.flatMap((face) => face.flatMap((index) => mesh.vertices[index]))), new THREE.Vector3(1, 5, 1), new THREE.Vector3(0, 1, 0));
  if (!read.ok) throw new Error(read.reason);
  const settings = normalizeHolePattern({ arrangement: "random", randomCount: 14, randomSeed: 3, spacing: 1, margin: 2, randomSizeSpread: 40, randomTurnSpread: 180, ...patch, ...(custom ? holePatternCustomFootprint(custom) : {}) });
  const { holes } = holePatternShapes(read.face, settings, "Hole", undefined, custom);
  expect(holes.length).toBeGreaterThan(8);
  const { group } = await buildGroupedShapeFromSelection([plate, ...holes], 400_000);
  const { blob, skipped } = await exportShapesToStep([canonicalizeShape({ ...group!, groupOperation: "group" })]);
  expect(skipped).toEqual([]);
  const file = await brep.importSTEP(blob);
  if (!file.ok) throw new Error("reimport failed");
  const props = brep.measureVolumeProps(file.value as never);
  if (!props.ok) throw new Error("no volume");
  return { holes, solids: brep.getSolids(file.value as never).length, faces: brep.getFaces(file.value as never).length, volume: props.value.volume };
}

describe("a random hole pattern with a spread in the STEP export", () => {
  it("cuts every rectangle in its own size and turn as four flat walls", async () => {
    const { holes, solids, faces, volume } = await pattern({ form: "rectangle", size: 9, height: 4 });
    expect(solids).toBe(1);
    expect(faces).toBe(6 + 4 * holes.length);
    expect(volume).toBeCloseTo(40000 - holes.reduce((sum, hole) => sum + shapeWidth(hole) * shapeDepth(hole) * 5, 0), 2);
  }, 60_000);

  it("joins copies of a grouped tree in different sizes with the plate into one body", async () => {
    const trunk = make("cylinder", { width: 3, depth: 3, height: 6 });
    const crown = make("cone", { width: 9, depth: 9, height: 10, topRadius: 0, baseRadius: 4.5, elevation: 5 });
    const tree = canonicalizeShape((await buildGroupedShapeFromSelection([trunk, crown], 400_000)).group!);
    const { holes, solids, volume } = await pattern({ form: "custom" }, tree);
    expect(solids).toBe(1);
    // The trunk reaches 1 mm into the crown, both that much larger or smaller, and stands 0.2 mm in the plate.
    const inCrown = (scale: number) => Math.PI * 1.5 ** 2 * 1 * scale ** 3;
    const own = (scale: number) => (Math.PI * 1.5 ** 2 * 6 + (Math.PI * 4.5 ** 2 * 10) / 3) * scale ** 3 - inCrown(scale) - Math.PI * (1.5 * scale) ** 2 * 0.2;
    expect(volume).toBeCloseTo(40000 + holes.reduce((sum, copy) => sum + own(shapeWidth(copy) / 9), 0), 1);
  }, 60_000);
});
