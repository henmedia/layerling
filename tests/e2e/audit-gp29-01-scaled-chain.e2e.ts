import ManifoldModule from "manifold-3d";
import type { OcctKernel } from "occt-wasm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { applyCadTransform, cadTransformRequiresGeneralTransform, selectableCadModifierEdge } from "@/lib/cadModifierRuntime";
import { cadModifierEnergyChainForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch } from "@/lib/cadProfileSolid";
import { cadBrepTransformForShape } from "@/lib/cadBakeMetadata";
import { DEFAULT_ENERGY_CHAIN, normalizeEnergyChain } from "@/lib/energyChain";
import { energyChainShape } from "@/lib/editorEnergyChain";
import { energyChainPartSolid } from "@/lib/energyChainSolid";
import { meshForShape } from "@/lib/editorMeshCore";
import { shapeFromCadMesh } from "@/lib/editorSketchCad";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { ungroupedParts } from "@/lib/ungroupAllLevels";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { WorkplaneShape } from "@/types/layerling";

const manifold = vi.hoisted(() => ({ runtime: null as unknown }));
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => manifold.runtime,
}));

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => {
  const { dirname } = await import("node:path");
  const { fileURLToPath, pathToFileURL } = await import("node:url");
  return {
    ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
    CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(dirname(fileURLToPath(import.meta.resolve("occt-wasm")))).href,
  };
});

vi.mock("occt-wasm", async (importOriginal) => {
  const { dirname, join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(occtDir, "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const { dirname, join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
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

type WorkerSelf = {
  postMessage: (message: unknown) => void;
  onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null;
};
const replies: CadModifierWorkerResponse[] = [];
const workerSelf: WorkerSelf = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: WorkerSelf }).self = workerSelf;

let requestId = 0;
async function askWorker(request: Omit<CadModifierWorkerRequest, "requestId"> & { type: string }) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await workerSelf.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply from cadModifier.worker");
  return reply;
}

function meshTransferPart(shape: WorkplaneShape): CadModifierMeshPart {
  const mesh = meshForShape(shape);
  return {
    positions: new Float32Array(mesh.vertices.flat()),
    indices: new Uint32Array(mesh.faces.flat()),
    hole: Boolean(shape.hole),
  };
}

/** Matches LayerlingEditor.tsx edge preparation dispatch for an energy chain piece (exact -> cadBrep -> mesh). */
function editorPartInput(shape: WorkplaneShape): CadModifierMeshPart {
  const exact = cadModifierEnergyChainForShape(shape);
  if (exact) {
    const mesh = meshForShape(shape);
    return {
      energyChain: { ...exact, expected: cadProfileExpectation(mesh.vertices, mesh.faces) },
      positions: new Float32Array(mesh.vertices.flat()),
      indices: new Uint32Array(mesh.faces.flat()),
      hole: Boolean(shape.hole),
    };
  }
  if (shape.cadBrep && shape.cadBrepFrame) {
    return { brep: shape.cadBrep, brepTransform: cadBrepTransformForShape(shape), hole: Boolean(shape.hole) };
  }
  return meshTransferPart(shape);
}

function scaleUniform(shape: WorkplaneShape, s: number): WorkplaneShape {
  const width = shapeWidth(shape) * s;
  const depth = shapeDepth(shape) * s;
  const height = shape.height * s;
  return canonicalizeShape({ ...shape, width, depth, height, size: Math.max(width, depth) });
}

let cad: OcctKernel;
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  const runtime = await ManifoldModule();
  runtime.setup();
  manifold.runtime = runtime;
  rememberManifoldRuntime(runtime);
  const brepKernel = await import("@/lib/brepKernel");
  await brepKernel.loadBrepWithOcct();
  cad = brepKernel.occtKernel()!;
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  vi.stubGlobal("WebAssembly", WebAssembly);
  await import("@/workers/cadModifier.worker");
});

describe("Audit gp29-01: uniformly scaled energy chain STEP export and edge ID preservation", () => {
  it("exports all solids of a uniformly scaled energy chain group and ungrouped pieces without volume loss", async () => {
    const chain = await energyChainShape(normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, size: "10x15", windows: false, pinPlay: 0.3, links: 2, ends: true })!);

    const unscaledStep = await exportShapesToStep([chain]);
    expect(unscaledStep.exportedCount).toBe(6);
    expect(unscaledStep.skipped).toHaveLength(0);
    const uImp = cad.importStep(await unscaledStep.blob.text());
    const uSolids = cad.getSubShapes(uImp, "solid");
    const uVol = uSolids.reduce((acc, h) => acc + cad.getVolume(h), 0);
    uSolids.forEach((h) => cad.release(h));
    cad.release(uImp);
    expect(uSolids).toHaveLength(6);

    // 1.5x uniformly scaled group (previously lost 4/6 solids and 73.55% of volume).
    const s = 1.5;
    const scaledGroup = scaleUniform(chain, s);
    const scaledStep = await exportShapesToStep([scaledGroup]);
    expect(scaledStep.exportedCount).toBe(6);
    expect(scaledStep.skipped).toHaveLength(0);
    const sImp = cad.importStep(await scaledStep.blob.text());
    const sSolids = cad.getSubShapes(sImp, "solid");
    const sVol = sSolids.reduce((acc, h) => acc + cad.getVolume(h), 0);
    for (const h of sSolids) expect(cad.isValid(h)).toBe(true);
    sSolids.forEach((h) => cad.release(h));
    cad.release(sImp);
    expect(sSolids).toHaveLength(6);
    expect(sVol).toBeCloseTo(uVol * s ** 3, 1);

    // 1.5x scaled + rotated + mirrored group exports all 6 valid solids with exact volume.
    const turnedMirrored = canonicalizeShape({ ...scaledGroup, rotation: 37, rotationX: 18, rotationZ: -12, mirrorX: true });
    const tmStep = await exportShapesToStep([turnedMirrored]);
    expect(tmStep.exportedCount).toBe(6);
    expect(tmStep.skipped).toHaveLength(0);
    const tmImp = cad.importStep(await tmStep.blob.text());
    const tmSolids = cad.getSubShapes(tmImp, "solid");
    const tmVol = tmSolids.reduce((acc, h) => acc + cad.getVolume(h), 0);
    tmSolids.forEach((h) => cad.release(h));
    cad.release(tmImp);
    expect(tmSolids).toHaveLength(6);
    expect(tmVol).toBeCloseTo(uVol * s ** 3, 1);

    // Every ungrouped piece kind at 0.5x and 1.5x (including mirrored + rotated) builds validly via rigid transform.
    const seen = new Set<string>();
    for (const part of ungroupedParts(chain)) {
      const piece = part.energyChainPart!.piece;
      if (seen.has(piece)) continue;
      seen.add(piece);
      for (const variant of [
        scaleUniform(part, 0.5),
        scaleUniform(part, 1.5),
        canonicalizeShape({ ...scaleUniform(part, 1.5), mirrorX: true, rotation: 35, rotationX: 20 }),
      ]) {
        const exact = cadModifierEnergyChainForShape(variant)!;
        expect(exact, piece).not.toBeNull();
        expect(cadTransformRequiresGeneralTransform(exact.transform!), piece).toBe(false);
        const solid = energyChainPartSolid(cad, exact);
        const placed = applyCadTransform(cad, solid, exact.transform);
        expect(cad.isValid(placed), piece).toBe(true);
        const mesh = meshForShape(variant);
        expect(cadProfileSolidMismatch(cad, placed, cadProfileExpectation(mesh.vertices, mesh.faces)), piece).toBeNull();
        if (placed !== solid) cad.release(placed);
        cad.release(solid);
      }
    }
    expect(seen.size).toBe(4);
  }, 180_000);

  it("keeps edge IDs unchanged for a scaled energy chain piece that already carries edge treatments or history without cadBrep", async () => {
    const chain = await energyChainShape(normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, size: "10x15", links: 2, ends: true })!);
    const door = ungroupedParts(chain).find((p) => p.energyChainPart?.piece === "door")!;
    const scaledDoor = scaleUniform(door, 1.5);

    // Baseline: how the mesh path numbered the scaled door's edges before uniform-scale exact support.
    const baseline = await askWorker({ type: "prepare", parts: [meshTransferPart(scaledDoor)], sharpAngle: 25 });
    expect(baseline.type).toBe("ready");
    const baselineEdges = (baseline as Extract<CadModifierWorkerResponse, { type: "ready" }>).edges;
    expect(baselineEdges.length).toBeGreaterThan(0);

    // 1. Scaled piece carrying edgeTreatments without cadBrep stays on the mesh path and keeps identical edge IDs.
    const withTreatments: WorkplaneShape = {
      ...scaledDoor,
      cadBrep: undefined,
      edgeTreatments: [{ kind: "fillet", amount: 0.3, edgeCount: 1, edgeIds: [baselineEdges[0].id] }],
    };
    expect(cadModifierEnergyChainForShape(withTreatments)).toBeNull();
    const prepTreatments = await askWorker({ type: "prepare", parts: [editorPartInput(withTreatments)], sharpAngle: 25 });
    expect(prepTreatments.type).toBe("ready");
    const edgesTreatments = (prepTreatments as Extract<CadModifierWorkerResponse, { type: "ready" }>).edges;
    expect(edgesTreatments).toEqual(baselineEdges);

    // 2. Scaled piece carrying only edgeTreatmentHistory without cadBrep also stays on the mesh path with identical edge IDs.
    const withHistory: WorkplaneShape = {
      ...scaledDoor,
      cadBrep: undefined,
      edgeTreatmentHistory: [{
        id: "hist-door",
        createdAt: 1,
        feature: { kind: "fillet", amount: 0.3, edgeCount: 1, edgeIds: [baselineEdges[0].id] },
        before: scaledDoor,
      }],
    };
    expect(cadModifierEnergyChainForShape(withHistory)).toBeNull();
    const prepHistory = await askWorker({ type: "prepare", parts: [editorPartInput(withHistory)], sharpAngle: 25 });
    expect(prepHistory.type).toBe("ready");
    const edgesHistory = (prepHistory as Extract<CadModifierWorkerResponse, { type: "ready" }>).edges;
    expect(edgesHistory).toEqual(baselineEdges);

    // 3. Apply a real fillet on the mesh-prepared scaled door, bake with shapeFromCadMesh, and verify re-preparing keeps exact edge IDs
    // even if a pre-round-1 shape still carried energyChainPart (with or without cadBrep).
    const selectableId = baselineEdges.find((e) => selectableCadModifierEdge(e, 25))!.id;
    const preview = await askWorker({
      type: "preview",
      kind: "fillet",
      edgeIds: [selectableId],
      amount: 0.3,
      chamferAngle: 45,
      quality: "standard",
    });
    expect(preview.type).toBe("preview");
    const treated = preview as Extract<CadModifierWorkerResponse, { type: "preview" }>;
    const baked = shapeFromCadMesh(scaledDoor, treated.positions, treated.normals, treated.indices, treated.brep, treated.deflection)!;
    const legacyTreatedWithBrep: WorkplaneShape = {
      ...baked,
      energyChainPart: scaledDoor.energyChainPart,
      edgeTreatments: [{ kind: "fillet", amount: 0.3, edgeCount: 1, edgeIds: [selectableId] }],
    };
    expect(cadModifierEnergyChainForShape(legacyTreatedWithBrep)).toBeNull();
    const prepBrep = await askWorker({ type: "prepare", parts: [editorPartInput(legacyTreatedWithBrep)], sharpAngle: 25 });
    expect(prepBrep.type).toBe("ready");
    const expectedBrepPrep = await askWorker({
      type: "prepare",
      parts: [{ brep: baked.cadBrep!, brepTransform: cadBrepTransformForShape(baked), hole: false }],
      sharpAngle: 25,
    });
    expect(expectedBrepPrep.type).toBe("ready");
    expect((prepBrep as Extract<CadModifierWorkerResponse, { type: "ready" }>).edges).toEqual(
      (expectedBrepPrep as Extract<CadModifierWorkerResponse, { type: "ready" }>).edges,
    );
  }, 180_000);
});
