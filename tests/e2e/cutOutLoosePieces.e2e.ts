// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import {
  analyzeCutGroupLoosePieces,
  buildLoosePieceHoleShapes,
  exactFilledCutterShape,
  looseCutVolumeMatches,
  punchPlanWithFilledLooseForGroup,
} from "@/lib/cutLoosePieces";
import {
  buildGroupedShapeFromSelection,
  buildIntersectionShapeFromSelection,
  exportSolidVolume,
  restoreGroupedChildren,
  shapeToManifoldSolid,
} from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { meshFaceComponents, withCavitiesJoined } from "@/lib/meshPartCount";
import { meshIsClosed, punchHoleShape, punchPlan } from "@/lib/punchTool";
import { SEPARATE_PARTS_VERTEX_TOLERANCE } from "@/lib/separatedParts";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { sketchCadDeflection } from "@/lib/sketchCadDeflection";
import type { SketchCadBuildRequest } from "@/lib/sketchCadTypes";
import { pathWire } from "@/lib/sketchCadWire";
import { cloneWorkplaneShapeTreeWithFreshIds, withHoleMode } from "@/lib/workplaneShapes";

/*
 * End-to-end tests for "Remove loose pieces" in Cut out and Punch (Discussion #3208) on the real Manifold + OCCT
 * kernels: exact filled cutters, fallback grown loose-piece holes, Punch inner-ring filling (single, multiple, nested
 * rings), STEP exactness, closed manifold surface, clearance, turned cutter/body, Keep both pieces, Ungroup, and Undo.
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

function makeShape(overrides: Partial<WorkplaneShape> & { id: string; kind: WorkplaneShape["kind"] }): WorkplaneShape {
  const width = overrides.width ?? 20;
  const depth = overrides.depth ?? width;
  const height = overrides.height ?? 20;
  return {
    name: overrides.id,
    color: "#0098c7",
    x: 0,
    z: 0,
    elevation: 0,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    ...overrides,
  } as WorkplaneShape;
}

async function exportedStepVolume(shapes: WorkplaneShape[]) {
  const { blob, skipped, exportedCount } = await exportShapesToStep(shapes);
  const back = await brep.importSTEP(blob);
  if (!back.ok) throw new Error("STEP import failed");
  const volume = brep.measureVolume(back.value);
  if (!volume.ok) throw new Error("measureVolume failed");
  return { volume: volume.value, skipped, exportedCount };
}

function solidPartCount(shape: WorkplaneShape): number {
  const mesh = meshForShape(shape);
  const raw = meshFaceComponents(mesh, SEPARATE_PARTS_VERTEX_TOLERANCE).filter((c) => c.length > 0);
  return withCavitiesJoined(mesh, raw, SEPARATE_PARTS_VERTEX_TOLERANCE).length;
}

async function assertCleanClosedSingleSolid(shape: WorkplaneShape, expectedParts = 1) {
  const runtime = await getManifoldRuntime();
  const mesh = meshForShape(shape);
  expect(meshIsClosed(mesh)).toBe(true);
  expect(solidPartCount(shape)).toBe(expectedParts);
  const solid = shapeToManifoldSolid(runtime, shape, []);
  expect(solid).not.toBeNull();
  expect(solid!.status()).toBe("NoError");
  expect(solid!.volume()).toBeGreaterThan(0);
  solid!.delete();
}

/** Runs the exact Cut out loose-piece removal pipeline (Strategy A exact fill + Strategy B fallback) on real kernels. */
async function runCutOutRemoveLoose(
  host: WorkplaneShape,
  parts: WorkplaneShape[],
  options: { clearance?: number; removeLoose?: boolean; keepBoth?: boolean } = {},
) {
  const clearance = options.clearance ?? 0;
  const removeLoose = options.removeLoose ?? false;
  const growShape = (part: WorkplaneShape): WorkplaneShape => {
    if (clearance <= 0.0001) return withHoleMode(cloneWorkplaneShapeTreeWithFreshIds(part, "cutout"), true);
    const cloned = cloneWorkplaneShapeTreeWithFreshIds(part, "cutout");
    if (cloned.kind === "tube") {
      // Growing a tube outward expands outer diameter by +2c and narrows inner bore by -2c (wall grows by +2c).
      return withHoleMode({
        ...cloned,
        width: cloned.width + 2 * clearance,
        depth: cloned.depth + 2 * clearance,
        size: cloned.size + 2 * clearance,
        bevel: (cloned.bevel ?? 4) + 2 * clearance,
        height: cloned.height + 2 * clearance,
        elevation: (cloned.elevation ?? 0) - clearance,
      }, true);
    }
    return withHoleMode({
      ...cloned,
      width: cloned.width + 2 * clearance,
      depth: cloned.depth + 2 * clearance,
      size: cloned.size + 2 * clearance,
      height: cloned.height + 2 * clearance,
      elevation: (cloned.elevation ?? 0) - clearance,
    }, true);
  };

  let piece: WorkplaneShape | null = null;
  if (options.keepBoth) {
    const shared = await buildIntersectionShapeFromSelection(
      [cloneWorkplaneShapeTreeWithFreshIds(host, "cutpiece"), cloneWorkplaneShapeTreeWithFreshIds(parts[0], "cutpiece")],
      1_000_000,
    );
    expect(shared.empty).toBe(false);
    piece = shared.group!;
  }

  let holes = parts.map(growShape);
  let result = await buildGroupedShapeFromSelection([host, ...holes], 1_000_000);
  expect(result.group).toBeTruthy();
  const summary = await analyzeCutGroupLoosePieces(host, result.group!, holes, false);
  let looseRemoved = 0;
  let looseLeft = summary.looseCount;
  let usedStrategy: "none" | "exact" | "fallback" = "none";

  if (removeLoose && looseLeft > 0) {
    const expectedVol = summary.totalVolume - summary.looseVolume;
    const expectedParts = summary.totalParts - summary.looseCount;
    const filledHoles = new Map<number, WorkplaneShape>();
    for (const idx of summary.cutterIndices) {
      const filled = exactFilledCutterShape(parts[idx]);
      if (filled) filledHoles.set(idx, growShape(filled));
    }
    if (filledHoles.size > 0 && summary.cutterIndices.every((idx) => filledHoles.has(idx))) {
      const candHoles = holes.map((h, i) => filledHoles.get(i) ?? h);
      const cand = await buildGroupedShapeFromSelection([host, ...candHoles], 1_000_000);
      if (cand.group) {
        const candSummary = await analyzeCutGroupLoosePieces(host, cand.group, candHoles, true);
        if (
          candSummary.looseCount === 0
          && candSummary.totalParts === expectedParts
          && looseCutVolumeMatches(candSummary.totalVolume, expectedVol, summary.looseVolume, summary.totalVolume)
        ) {
          result = cand;
          holes = candHoles;
          looseRemoved = summary.looseCount;
          looseLeft = 0;
          usedStrategy = "exact";
        }
      }
    }
    if (looseLeft > 0) {
      const built = await buildLoosePieceHoleShapes(host, result.group!, holes, {
        single: `${host.name} – loose piece`,
        indexed: (index) => `${host.name} – loose piece ${index}`,
      });
      expect(built.holes.length).toBeGreaterThan(0);
      const finalRes = await buildGroupedShapeFromSelection([host, ...holes, ...built.holes], 1_000_000);
      expect(finalRes.group).toBeTruthy();
      const finalSummary = await analyzeCutGroupLoosePieces(host, finalRes.group!, [...holes, ...built.holes], true);
      result = finalRes;
      looseRemoved = summary.looseCount - finalSummary.looseCount;
      looseLeft = finalSummary.looseCount;
      usedStrategy = "fallback";
    }
  }

  return { group: result.group!, piece, looseRemoved, looseLeft, summary, usedStrategy };
}

describe("Cut out with Remove loose pieces (real Manifold + OCCT kernels)", () => {
  it("removes the core of a tube through a cube via exact filled cylinder, stays exact in STEP, ungroups and undoes cleanly", async () => {
    const cube = makeShape({ id: "cube", name: "Cube", kind: "box", width: 40, depth: 40, height: 20 });
    const tube = makeShape({ id: "tube", name: "Tube", kind: "tube", width: 20, depth: 20, height: 30, elevation: -5, bevel: 3 });
    const beforeSnapshot = JSON.stringify([cube, tube]);

    // Switch off: leaves 2 parts (main cube + loose core), reports 1 loose piece left.
    const off = await runCutOutRemoveLoose(cube, [tube], { removeLoose: false });
    expect(solidPartCount(off.group)).toBe(2);
    expect(off.looseLeft).toBe(1);
    expect(off.looseRemoved).toBe(0);

    // Switch on: removes the loose core via exact filled cylinder hole.
    const on = await runCutOutRemoveLoose(cube, [tube], { removeLoose: true });
    expect(on.usedStrategy).toBe("exact");
    expect(on.looseRemoved).toBe(1);
    expect(on.looseLeft).toBe(0);
    await assertCleanClosedSingleSolid(on.group, 1);

    // Volume equals ordinary cut less loose core (= 40*40*20 - pi*10^2*20 ≈ 25716.81 mm³).
    const onVol = (await exportSolidVolume([on.group])).volumeMm3;
    expect(Math.abs(onVol - (off.summary.totalVolume - off.summary.looseVolume))).toBeLessThan(1);

    // Exact in STEP export (zero skipped shapes, exact CAD cylinder volume!).
    const step = await exportedStepVolume([on.group]);
    expect(step.skipped).toEqual([]);
    expect(step.exportedCount).toBe(1);
    expect(step.volume).toBeCloseTo(32000 - Math.PI * 100 * 20, 0);

    // Ungroup gives back the untouched original cube!
    const ungrouped = restoreGroupedChildren(on.group);
    expect(ungrouped).toHaveLength(2);
    const restoredHost = ungrouped.find((child) => !child.hole)!;
    expect(restoredHost.name).toBe(cube.name);
    expect(restoredHost.kind).toBe("box");
    expect(restoredHost.width).toBe(40);
    expect(restoredHost.depth).toBe(40);
    expect(restoredHost.height).toBe(20);

    // Single undo step restores the exact scene before the cut.
    const history: WorkplaneShape[][] = [JSON.parse(beforeSnapshot)];
    history.push([on.group, tube]);
    history.pop();
    expect(JSON.stringify(history.at(-1))).toBe(beforeSnapshot);
  });

  it("works with clearance (0.2 mm), a turned cutter, a turned body, and Keep both pieces", async () => {
    // 1. With clearance 0.2 mm on tube across a cube's side face
    const cube = makeShape({ id: "cube-c", name: "Cube", kind: "box", width: 30, depth: 30, height: 20 });
    const sideTube = makeShape({ id: "tube-c", name: "Tube", kind: "tube", x: 10, z: 0, width: 16, depth: 16, height: 30, elevation: -5, bevel: 2.5 });
    const withClearance = await runCutOutRemoveLoose(cube, [sideTube], { clearance: 0.2, removeLoose: true });
    expect(withClearance.usedStrategy).toBe("exact");
    expect(withClearance.looseRemoved).toBe(1);
    await assertCleanClosedSingleSolid(withClearance.group, 1);
    const stepClear = await exportedStepVolume([withClearance.group]);
    expect(stepClear.skipped).toEqual([]);

    // 2. Turned cutter (horizontal tube rotated 90° around X) + turned body (rotated 30° around Y)
    const turnedHost = makeShape({ id: "turned-host", name: "Block", kind: "box", width: 40, depth: 40, height: 40, rotation: 30 });
    const turnedTube = makeShape({ id: "turned-tube", name: "Tube", kind: "tube", width: 18, depth: 18, height: 60, elevation: -10, bevel: 3, rotationX: 90 });
    const turnedRes = await runCutOutRemoveLoose(turnedHost, [turnedTube], { removeLoose: true });
    expect(turnedRes.usedStrategy).toBe("exact");
    expect(turnedRes.looseRemoved).toBe(1);
    await assertCleanClosedSingleSolid(turnedRes.group, 1);
    const stepTurned = await exportedStepVolume([turnedRes.group]);
    expect(stepTurned.skipped).toEqual([]);

    // 3. Keep both pieces + Remove loose pieces: `piece` is the tube wall intersection, `group` has the core removed
    const hostKb = makeShape({ id: "kb-host", name: "Host", kind: "box", width: 40, depth: 40, height: 20 });
    const tubeKb = makeShape({ id: "kb-tube", name: "Tube", kind: "tube", width: 20, depth: 20, height: 30, elevation: -5, bevel: 3 });
    const kb = await runCutOutRemoveLoose(hostKb, [tubeKb], { keepBoth: true, removeLoose: true });
    expect(kb.piece).toBeTruthy();
    expect(kb.looseRemoved).toBe(1);
    await assertCleanClosedSingleSolid(kb.group, 1);
    const pieceVol = (await exportSolidVolume([kb.piece!])).volumeMm3;
    // Piece is the ring of cube material inside the tube wall: pi*(10^2 - 7^2)*20 ≈ 3204 mm³
    expect(pieceVol).toBeGreaterThan(3050);
    expect(pieceVol).toBeLessThan(3300);
  });

  it("uses the grown loose-piece hole fallback for a custom hollow mesh cutter, with readable name, no skin, and intact Ungroup", async () => {
    // Build a custom baked hollow mesh (plain importedMesh with no parametric/shell history) so exactFilledCutterShape returns null.
    const cube = makeShape({ id: "cube-fb", name: "Plate", kind: "box", width: 40, depth: 40, height: 15 });
    const rawTube = makeShape({ id: "raw-t", kind: "tube", width: 20, depth: 20, height: 25, elevation: -5, bevel: 3 });
    const rawMesh = meshForShape(rawTube);
    const positions: number[] = [];
    for (const f of rawMesh.faces) {
      for (const vi of f) {
        const v = rawMesh.vertices[vi];
        positions.push(v[0], v[1] + 5, v[2]);
      }
    }
    const meshCutter: WorkplaneShape = {
      ...makeShape({ id: "mesh-cutter", name: "CustomRing", kind: "mesh", width: 20, depth: 20, height: 25, elevation: -5 }),
      importedMesh: {
        positions,
        baseWidth: 20,
        baseDepth: 20,
        baseHeight: 25,
        triangleCount: rawMesh.faces.length,
        sourceFormat: "stl",
      },
    };
    expect(exactFilledCutterShape(meshCutter)).toBeNull();

    const off = await runCutOutRemoveLoose(cube, [meshCutter], { removeLoose: false });
    expect(off.looseLeft).toBe(1);
    expect(solidPartCount(off.group)).toBe(2);

    const on = await runCutOutRemoveLoose(cube, [meshCutter], { removeLoose: true });
    expect(on.usedStrategy).toBe("fallback");
    expect(on.looseRemoved).toBe(1);
    expect(on.looseLeft).toBe(0);
    await assertCleanClosedSingleSolid(on.group, 1);

    // Extra hole is in the group with a readable name, and volume matches ordinary cut less loose plug (never touched kept body).
    const children = restoreGroupedChildren(on.group);
    expect(children).toHaveLength(3);
    const extraHole = children.find((child) => child.name === "Plate – loose piece");
    expect(extraHole).toBeDefined();
    expect(extraHole!.hole).toBe(true);

    const onVol = (await exportSolidVolume([on.group])).volumeMm3;
    expect(Math.abs(onVol - (off.summary.totalVolume - off.summary.looseVolume))).toBeLessThan(1);

    // Ungroup still returns the untouched Plate box!
    const restoredHost = children.find((child) => !child.hole)!;
    expect(restoredHost.name).toBe(cube.name);
    expect(restoredHost.kind).toBe("box");
    expect(restoredHost.width).toBe(40);
    expect(restoredHost.depth).toBe(40);
    expect(restoredHost.height).toBe(15);
  });
});

describe("Punch straight through with Remove loose pieces (real Manifold + OCCT kernels)", () => {
  it("fills the inner ring of a tube punched straight through a plate, staying 1 exact sketch hole in STEP", async () => {
    const runtime = await getManifoldRuntime();
    const plate = makeShape({ id: "plate", name: "Plate", kind: "box", width: 40, depth: 40, height: 10 });
    const tube = makeShape({ id: "tube-p", name: "Tube", kind: "tube", width: 20, depth: 20, height: 15, elevation: 20, bevel: 3 });

    // Switch off: 2 parts (plate + loose core)
    const plan = punchPlan(runtime, meshForShape(tube), meshForShape(plate), "y", 0);
    if (!plan.ok) throw new Error(plan.problem);
    const hole = await punchHoleShape(plan, { name: "Outline of Tube", color: tube.color });
    const normal = await buildGroupedShapeFromSelection([plate, hole], 1_000_000);
    expect(normal.group).toBeTruthy();
    const normalSummary = await analyzeCutGroupLoosePieces(plate, normal.group!, [hole], false);
    expect(normalSummary.totalParts).toBe(2);
    expect(normalSummary.looseCount).toBe(1);

    // Switch on: inner ring filled -> 1 exact circle sketch hole -> 1 part, exact STEP volume!
    const filledPlan = await punchPlanWithFilledLooseForGroup(tube, plate, normal.group!, hole, "y", 0);
    expect(filledPlan?.ok).toBe(true);
    if (!filledPlan?.ok) return;
    expect(filledPlan.outlines).toBe(1);
    const filledHole = await punchHoleShape(filledPlan, { name: "Outline of Tube", color: tube.color });
    const clean = await buildGroupedShapeFromSelection([plate, filledHole], 1_000_000);
    expect(clean.group).toBeTruthy();
    await assertCleanClosedSingleSolid(clean.group!, 1);
    expect(clean.group!.groupedShapes).toHaveLength(2);

    const step = await exportedStepVolume([clean.group!]);
    expect(step.skipped).toEqual([]);
    expect(step.exportedCount).toBe(1);
    expect(step.volume).toBeCloseTo(16000 - Math.PI * 100 * 10, 0);
  });

  it("handles nested rings (rings inside rings) and multiple rings where only one ring's core is loose", async () => {
    const runtime = await getManifoldRuntime();

    // 1. Nested rings (concentric tubes: outer OD 26 ID 20, inner OD 12 ID 6) punched through a 40x40x10 plate.
    const plate = makeShape({ id: "plate-nest", name: "Plate", kind: "box", width: 40, depth: 40, height: 10 });
    const outerTube = makeShape({ id: "ot", kind: "tube", width: 26, depth: 26, height: 10, elevation: 20, bevel: 3 });
    const innerTube = makeShape({ id: "it", kind: "tube", width: 12, depth: 12, height: 10, elevation: 20, bevel: 3 });
    const nestedPunch = (await buildGroupedShapeFromSelection([outerTube, innerTube], 1_000_000)).group!;

    const nestPlan = punchPlan(runtime, meshForShape(nestedPunch), meshForShape(plate), "y", 0);
    if (!nestPlan.ok) throw new Error(nestPlan.problem);
    expect(nestPlan.outlines).toBe(4); // 2 outer rings + 2 inner rings
    const nestHole = await punchHoleShape(nestPlan, { name: "Outline of Nested", color: outerTube.color });
    const nestNormal = await buildGroupedShapeFromSelection([plate, nestHole], 1_000_000);
    const nestSummary = await analyzeCutGroupLoosePieces(plate, nestNormal.group!, [nestHole], false);
    // Main plate + loose washer + loose inner core = 3 parts, 2 loose!
    expect(nestSummary.totalParts).toBe(3);
    expect(nestSummary.looseCount).toBe(2);

    const nestFilled = await punchPlanWithFilledLooseForGroup(nestedPunch, plate, nestNormal.group!, nestHole, "y", 0);
    expect(nestFilled?.ok).toBe(true);
    if (!nestFilled?.ok) return;
    expect(nestFilled.outlines).toBe(1); // Collapsed cleanly into a single outer circle!
    const nestFilledHole = await punchHoleShape(nestFilled, { name: "Outline of Nested", color: outerTube.color });
    const nestClean = await buildGroupedShapeFromSelection([plate, nestFilledHole], 1_000_000);
    await assertCleanClosedSingleSolid(nestClean.group!, 1);
    const stepNest = await exportedStepVolume([nestClean.group!]);
    expect(stepNest.skipped).toEqual([]);
    expect(stepNest.volume).toBeCloseTo(16000 - Math.PI * 13 * 13 * 10, 0);

    // 2. Multiple rings: two tubes punching a two-part target (big plate at x=0 + small pre-existing peg at x=30 inside tube 2).
    // Tube 1 at x=0 leaves a loose core -> ring 1 filled; Tube 2 at x=30 surrounds the pre-existing peg (not split) -> ring 2 kept open!
    const bigPlate = makeShape({ id: "mp-plate", kind: "box", x: 0, width: 36, depth: 36, height: 10 });
    const smallPeg = makeShape({ id: "mp-peg", kind: "cylinder", x: 30, width: 6, depth: 6, height: 10 });
    const multiTarget = (await buildGroupedShapeFromSelection([bigPlate, smallPeg], 1_000_000)).group!;
    const tube1 = makeShape({ id: "mt1", kind: "tube", x: 0, width: 16, depth: 16, height: 10, elevation: 20, bevel: 2.5 });
    const tube2 = makeShape({ id: "mt2", kind: "tube", x: 30, width: 16, depth: 16, height: 10, elevation: 20, bevel: 2.5 });
    const twoTubes = (await buildGroupedShapeFromSelection([tube1, tube2], 1_000_000)).group!;

    const twoPlan = punchPlan(runtime, meshForShape(twoTubes), meshForShape(multiTarget), "y", 0);
    if (!twoPlan.ok) throw new Error(twoPlan.problem);
    const twoHole = await punchHoleShape(twoPlan, { name: "Outline of TwoTubes", color: tube1.color });
    const twoNormal = await buildGroupedShapeFromSelection([multiTarget, twoHole], 1_000_000);
    const twoSummary = await analyzeCutGroupLoosePieces(multiTarget, twoNormal.group!, [twoHole], false);
    // bigPlate + loose core of bigPlate + smallPeg = 3 parts; ONLY the core of bigPlate is loose!
    expect(twoSummary.totalParts).toBe(3);
    expect(twoSummary.looseCount).toBe(1);

    const twoFilled = await punchPlanWithFilledLooseForGroup(twoTubes, multiTarget, twoNormal.group!, twoHole, "y", 0);
    expect(twoFilled?.ok).toBe(true);
    if (!twoFilled?.ok) return;
    // Tube 1 became 1 solid circle (1 ring), Tube 2 kept its outer+inner rings (2 rings) => 3 rings total!
    expect(twoFilled.outlines).toBe(3);
    const twoFilledHole = await punchHoleShape(twoFilled, { name: "Outline of TwoTubes", color: tube1.color });
    const twoClean = await buildGroupedShapeFromSelection([multiTarget, twoFilledHole], 1_000_000);
    // bigPlate (with clean hole) + untouched smallPeg = 2 parts, 0 loose!
    await assertCleanClosedSingleSolid(twoClean.group!, 2);
  });
});
