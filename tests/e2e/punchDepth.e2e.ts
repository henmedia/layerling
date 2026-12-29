// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { punchHoleShape, punchPlan } from "@/lib/punchTool";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { sketchCadDeflection } from "@/lib/sketchCadDeflection";
import type { SketchCadBuildRequest } from "@/lib/sketchCadTypes";
import { pathWire } from "@/lib/sketchCadWire";

/*
 * Punch with a depth (#703), end-to-end with the real OCCT kernel and STEP export: a 40 x 40 x 10 plate punched from
 * above by a 10 x 10 stamp to a depth of 4 mm becomes a valid exact body grouped with its sketch hole, with volume
 * 15600 mm³ (and ungrouping keeps the plate and the exact sketch hole intact).
 */

let kernel: OcctKernel;

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel: Occt } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof Occt.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const initialized = await Occt.init({ wasm });
        raw = initialized;
        kernel = initialized;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(initialized));
        return brep;
      })()),
  };
});

/** Runs sketch extrusions in-process against the real OCCT kernel. */
class InProcessSketchWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  constructor() {
    queueMicrotask(() => this.onmessage?.({ data: { type: "kernel-ready" } } as MessageEvent));
  }
  postMessage(request: SketchCadBuildRequest) {
    queueMicrotask(() => this.onmessage?.({ data: this.answer(request) } as MessageEvent));
  }
  answer(request: SketchCadBuildRequest) {
    try {
      if (request.type !== "build" || request.stroke || request.revolve || request.sweep || request.loft) {
        throw new Error("Only plain extrusions supported here");
      }
      const solids = cadSketchRegions(request.profile).map((region) => {
        const face = kernel.makeFace(pathWire(kernel, region.outer));
        return kernel.extrude(
          region.holes.length ? kernel.addHolesInFace(face, region.holes.map((hole) => pathWire(kernel, hole))) : face,
          0,
          request.height,
          0,
        );
      });
      const solid = solids.length === 1 ? solids[0] : kernel.makeCompound(solids);
      const deflection = sketchCadDeflection(request.profile);
      const mesh = kernel.tessellate(solid, { linearDeflection: deflection.linear, angularDeflection: deflection.angular });
      return {
        type: "built",
        requestId: request.requestId,
        positions: new Float32Array(mesh.positions),
        normals: new Float32Array(mesh.normals),
        indices: new Uint32Array(mesh.indices),
        triangleCount: mesh.triangleCount,
        brep: kernel.toBREP(solid),
        deflection,
      };
    } catch (error) {
      return { type: "error", requestId: request.requestId, message: error instanceof Error ? error.message : String(error) };
    }
  }
  terminate() {}
}

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(join(dirname(fileURLToPath(import.meta.resolve("manifold-3d"))), "/")).href);
  (globalThis as { Worker?: unknown }).Worker = InProcessSketchWorker;
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function box(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return {
    id: Math.random().toString(36).slice(2),
    name: "Box",
    kind: "box",
    color: "#0098c7",
    x: 0,
    z: 0,
    elevation: 0,
    size: 10,
    width: 10,
    depth: 10,
    height: 10,
    rotation: 0,
    ...overrides,
  } as WorkplaneShape;
}

async function exportedVolume(shapes: WorkplaneShape[]) {
  const { blob, skipped, exportedCount } = await exportShapesToStep(shapes);
  const back = await brep.importSTEP(blob);
  if (!back.ok) throw new Error("STEP import failed");
  const volume = brep.measureVolume(back.value);
  if (!volume.ok) throw new Error("measureVolume failed");
  return { volume: volume.value, skipped, exportedCount };
}

describe("punch with depth produces a valid exact grouped body (real OCCT kernel)", () => {
  it("groups a 40 x 40 x 10 plate with a 10 x 10 depth-4 pocket into an exact body of 15600 mm³", async () => {
    const runtime = await getManifoldRuntime();
    const plate = box({ id: "plate", name: "Plate", width: 40, depth: 40, size: 40, height: 10, elevation: 0 });
    const stamp = box({ id: "stamp", name: "Stamp", width: 10, depth: 10, size: 10, height: 5, elevation: 20 });

    const plan = punchPlan(runtime, meshForShape(stamp), meshForShape(plate), "y", 0, 4);
    if (!plan.ok) throw new Error(plan.problem);
    expect(plan.through).toBe(false);
    expect(plan.workplane.origin.y).toBeCloseTo(6, 6);

    const hole = await punchHoleShape(plan, { name: "Outline of Stamp", color: stamp.color });
    expect(hole.hole).toBe(true);
    expect(hole.cadBrep).toBeTruthy();

    const grouped = await buildGroupedShapeFromSelection([plate, hole], 200_000);
    expect(grouped.group).toBeTruthy();
    expect(grouped.mergeWarning).toBeUndefined();
    expect(grouped.group!.groupedShapes?.length).toBe(2);

    const exported = await exportedVolume([grouped.group!]);
    expect(exported.skipped).toEqual([]);
    expect(exported.exportedCount).toBe(1);
    expect(exported.volume).toBeCloseTo(15600, 1);
  });

  it("groups a sideways pocket along X into an exact body of exact volume", async () => {
    const runtime = await getManifoldRuntime();
    const plate = box({ id: "plate-x", name: "Plate", width: 10, depth: 40, size: 40, height: 40, elevation: 0 });
    const stamp = box({ id: "stamp-x", name: "Stamp", width: 5, depth: 10, size: 10, height: 10, x: 25, z: 0, elevation: 15 });

    const plan = punchPlan(runtime, meshForShape(stamp), meshForShape(plate), "x", 0, 4);
    if (!plan.ok) throw new Error(plan.problem);
    expect(plan.through).toBe(false);
    expect(plan.side).toBe("max");

    const hole = await punchHoleShape(plan, { name: "Outline of Stamp", color: stamp.color });
    const grouped = await buildGroupedShapeFromSelection([plate, hole], 200_000);
    expect(grouped.group).toBeTruthy();

    const exported = await exportedVolume([grouped.group!]);
    expect(exported.skipped).toEqual([]);
    expect(exported.volume).toBeCloseTo(15600, 1);
  });
});
