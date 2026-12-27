import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import type { OcctKernel } from "occt-wasm";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { brickNaturalSize, brickSettings, type BrickFields } from "@/lib/brick";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { meshForShape } from "@/lib/editorMeshCore";
import type { MeshData } from "@/lib/meshGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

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
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
}, 60_000);

function meshVolume(mesh: MeshData) {
  let vol6 = 0;
  for (const [a, b, c] of mesh.faces) {
    const p0 = mesh.vertices[a], p1 = mesh.vertices[b], p2 = mesh.vertices[c];
    vol6 += p0[0] * (p1[1] * p2[2] - p1[2] * p2[1]) + p0[1] * (p1[2] * p2[0] - p1[0] * p2[2]) + p0[2] * (p1[0] * p2[1] - p1[1] * p2[0]);
  }
  return Math.abs(vol6) / 6;
}

function makeBrick(fields: BrickFields): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "brick")!;
  const settings = brickSettings(fields);
  const base = { ...makeShapeFromAsset(asset), hole: false, ...settings } as WorkplaneShape;
  return { ...base, ...brickNaturalSize(settings), size: undefined } as WorkplaneShape;
}

describe("Audit gp39-07: large free-size brick figure exact solid and STEP export", () => {
  it("builds a valid OCCT solid matching mesh volume and box at pitch 150..160 across heights and fits", async () => {
    for (const [brickPlates, brickPitch, brickPlayUnder] of [
      [7, 160, 0],
      [10, 150, -0.3],
      [10, 160, 0.5],
      [15, 160, 0.2],
    ] as const) {
      const shape = makeBrick({ brickType: "figure", brickScale: "free", brickPitch, brickPlates, brickPlayUnder });
      const label = `plates=${brickPlates} pitch=${brickPitch} under=${brickPlayUnder}`;
      const mark = cad.checkpoint();
      try {
        const part = cadModifierEnclosureForShape(shape)!;
        const solid = applyCadTransform(cad, enclosurePartSolid(cad, part), part.transform);
        expect(cad.isValid(solid), label).toBe(true);
        const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid");
        expect(solids, label).toHaveLength(1);
        const vol = cad.getVolume(solid);
        const dispVol = meshVolume(meshForShape(shape));
        expect(Math.abs(vol - dispVol) / dispVol, label).toBeLessThan(0.01);
        const box = cad.getBoundingBox(solid, { precise: true });
        const nat = brickNaturalSize(shape);
        expect(box.xmax - box.xmin, `${label} width`).toBeCloseTo(nat.width, 1);
        expect(box.ymax - box.ymin, `${label} height`).toBeCloseTo(nat.height, 1);
        expect(box.zmax - box.zmin, `${label} depth`).toBeCloseTo(nat.depth, 1);
      } finally {
        cad.releaseSince(mark);
      }
    }

    // STEP export succeeds without skipping the giant figure.
    const giant = makeBrick({ brickType: "figure", brickScale: "free", brickPitch: 160, brickPlates: 10 });
    const step = await exportShapesToStep([giant]);
    expect(step.exportedCount).toBe(1);
    expect(step.skipped).toEqual([]);
    expect(step.blob.size).toBeGreaterThan(10_000);
  }, 60_000);

  it("keeps normal and mini figures unchanged in volume and edge count", () => {
    for (const brickScale of ["normal", "mini", "large"] as const) {
      const shape = makeBrick({ brickType: "figure", brickScale, brickPlates: 10 });
      const mark = cad.checkpoint();
      try {
        const part = cadModifierEnclosureForShape(shape)!;
        const solid = applyCadTransform(cad, enclosurePartSolid(cad, part), part.transform);
        expect(cad.isValid(solid), brickScale).toBe(true);
        const dispVol = meshVolume(meshForShape(shape));
        expect(Math.abs(cad.getVolume(solid) - dispVol) / dispVol, brickScale).toBeLessThan(0.01);
        expect(cad.getSubShapes(solid, "edge").length, brickScale).toBe(104);
      } finally {
        cad.releaseSince(mark);
      }
    }
  }, 60_000);
});
