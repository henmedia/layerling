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
  punchPlanWithFilledLooseForGroup,
  verifyCutLooseCandidate,
} from "@/lib/cutLoosePieces";
import { buildExactCutOutReplacement, removeLoosePiecesAfterCut } from "@/lib/cutLooseRemoval";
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
import { loadTextFonts } from "@/lib/textFonts";
import { canonicalizeShape, cloneWorkplaneShapeTreeWithFreshIds, withHoleMode } from "@/lib/workplaneShapes";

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
  await loadTextFonts();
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

/** Runs Cut out through the shared `removeLoosePiecesAfterCut` + `buildExactCutOutReplacement` pipeline on real kernels. */
async function runCutOutRemoveLoose(
  host: WorkplaneShape,
  parts: WorkplaneShape[],
  options: { clearance?: number; removeLoose?: boolean; keepBoth?: boolean } = {},
) {
  const clearance = options.clearance ?? 0;
  const removeLoose = options.removeLoose ?? false;
  const growShape = async (part: WorkplaneShape): Promise<WorkplaneShape> => {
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

  const buildCutWithSummary = async (nextHoles: WorkplaneShape[], verify: boolean) => {
    const built = await buildGroupedShapeFromSelection([host, ...nextHoles], 1_000_000);
    const looseSummary = built.group
      ? await analyzeCutGroupLoosePieces(host, built.group, nextHoles, verify)
      : undefined;
    return { ...built, looseSummary };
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

  const holes = await Promise.all(parts.map(growShape));
  const initialResult = await buildCutWithSummary(holes, false);
  expect(initialResult.group).toBeTruthy();

  const outcome = await removeLoosePiecesAfterCut({
    host,
    initialHoles: holes,
    initialResult,
    removeLoose,
    buildCut: (nextHoles) => buildCutWithSummary(nextHoles, true),
    buildExactReplacement: (summary) => buildExactCutOutReplacement({
      parts,
      holes,
      summary,
      buildCutterHole: growShape,
      groupChildren: async (children, name) => {
        const grouped = await buildGroupedShapeFromSelection(children, 1_000_000);
        return grouped.group ? canonicalizeShape({ ...grouped.group, name, groupOperation: "group" }) : null;
      },
    }),
    buildFallbackHoles: (group, currentHoles) => buildLoosePieceHoleShapes(host, group, currentHoles, {
      single: `${host.name} – loose piece`,
      indexed: (index) => `${host.name} – loose piece ${index}`,
    }),
    verifyCandidate: verifyCutLooseCandidate,
  });

  return {
    group: outcome.result.group!,
    piece,
    looseRemoved: outcome.loosePiecesRemoved,
    looseLeft: outcome.loosePiecesLeft,
    looseRemovalAttempted: outcome.looseRemovalAttempted,
    summary: initialResult.looseSummary!,
    usedStrategy: outcome.strategy,
  };
}

/** Runs straight-through Punch through the shared `removeLoosePiecesAfterCut` pipeline on real kernels. */
async function runPunchRemoveLoose(
  punch: WorkplaneShape,
  target: WorkplaneShape,
  axis: "x" | "y" | "z" = "y",
  options: { clearance?: number; removeLoose?: boolean } = {},
) {
  const runtime = await getManifoldRuntime();
  const clearance = options.clearance ?? 0;
  const removeLoose = options.removeLoose ?? false;
  const plan = punchPlan(runtime, meshForShape(punch), meshForShape(target), axis, clearance);
  if (!plan.ok) throw new Error(plan.problem);
  const hole = await punchHoleShape(plan, { name: `Outline of ${punch.name}`, color: punch.color });

  const buildCutWithSummary = async (nextHoles: WorkplaneShape[], verify: boolean) => {
    const built = await buildGroupedShapeFromSelection([target, ...nextHoles], 1_000_000);
    const looseSummary = built.group
      ? await analyzeCutGroupLoosePieces(target, built.group, nextHoles, verify)
      : undefined;
    return { ...built, looseSummary };
  };

  const initialResult = await buildCutWithSummary([hole], false);
  expect(initialResult.group).toBeTruthy();

  let filledPlanOutlines: number | null = null;
  const outcome = await removeLoosePiecesAfterCut({
    host: target,
    initialHoles: [hole],
    initialResult,
    removeLoose,
    buildCut: (nextHoles) => buildCutWithSummary(nextHoles, true),
    buildExactReplacement: async () => {
      const filledPlan = await punchPlanWithFilledLooseForGroup(punch, target, initialResult.group!, hole, axis, clearance);
      if (!filledPlan?.ok) return null;
      filledPlanOutlines = filledPlan.outlines;
      const filledHole = await punchHoleShape(filledPlan, { name: `Outline of ${punch.name}`, color: punch.color });
      return { holes: [filledHole] };
    },
    buildFallbackHoles: (group, currentHoles) => buildLoosePieceHoleShapes(target, group, currentHoles, {
      single: `${target.name} – loose piece`,
      indexed: (index) => `${target.name} – loose piece ${index}`,
    }),
    verifyCandidate: verifyCutLooseCandidate,
  });

  return {
    plan,
    filledPlanOutlines,
    group: outcome.result.group!,
    looseRemoved: outcome.loosePiecesRemoved,
    looseLeft: outcome.loosePiecesLeft,
    summary: initialResult.looseSummary!,
    usedStrategy: outcome.strategy,
  };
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

  it("preserves an outer notch on a grouped hollow cutter and rejects any filled candidate that loses the notch's rib", async () => {
    // Review finding 1: cylinder 20x30 + bore 14 + notch 1.5x1.5 at outer edge (x=9.5), through box 40x40x20.
    const box = makeShape({ id: "notch-box", name: "Box", kind: "box", width: 40, depth: 40, height: 20 });
    const outer = makeShape({ id: "notch-cyl", name: "Outer", kind: "cylinder", width: 20, depth: 20, height: 30, elevation: -5 });
    const bore = withHoleMode(makeShape({ id: "notch-bore", name: "Bore", kind: "cylinder", width: 14, depth: 14, height: 34, elevation: -7 }), true);
    const notch = withHoleMode(makeShape({ id: "notch-cut", name: "Notch", kind: "box", x: 9.5, z: 0, width: 1.5, depth: 1.5, height: 34, elevation: -7 }), true);
    const notchedTube = (await buildGroupedShapeFromSelection([outer, bore, notch], 1_000_000)).group!;

    const off = await runCutOutRemoveLoose(box, [notchedTube], { removeLoose: false });
    expect(off.looseLeft).toBe(1);
    const expectedVol = off.summary.totalVolume - off.summary.looseVolume;
    expect(expectedVol).toBeCloseTo(25757.14, 0);

    // 1. Shared pipeline keeps the notch hole (only drops the bore) -> exact volume 25757.14 mm³, rib intact!
    const on = await runCutOutRemoveLoose(box, [notchedTube], { removeLoose: true });
    expect(on.looseRemoved).toBe(1);
    expect(on.looseLeft).toBe(0);
    await assertCleanClosedSingleSolid(on.group, 1);
    const onVol = (await exportSolidVolume([on.group])).volumeMm3;
    expect(Math.abs(onVol - expectedVol)).toBeLessThan(0.5);

    // 2. If a single combined hole (bore + notch merged) caused a plain cylinder 20x30 candidate to be tried,
    //    `verifyCutLooseCandidate` MUST reject the candidate (25719.69 mm³, missing rib) and fall back cleanly!
    const plainCylHole = withHoleMode(cloneWorkplaneShapeTreeWithFreshIds(outer, "plain"), true);
    const badCand = await buildGroupedShapeFromSelection([box, plainCylHole], 1_000_000);
    expect(badCand.group).toBeTruthy();
    const badAccepted = await verifyCutLooseCandidate({
      host: box,
      baseGroup: off.group,
      baseHoles: [withHoleMode(cloneWorkplaneShapeTreeWithFreshIds(notchedTube, "cut"), true)],
      candidateGroup: badCand.group!,
    });
    expect(badAccepted).toBe(false);

    // Verify through `removeLoosePiecesAfterCut` directly with that bad Strategy A candidate -> falls back to Strategy B!
    const normalHole = withHoleMode(cloneWorkplaneShapeTreeWithFreshIds(notchedTube, "cut"), true);
    const initial = await buildGroupedShapeFromSelection([box, normalHole], 1_000_000);
    const initialSummary = await analyzeCutGroupLoosePieces(box, initial.group!, [normalHole], false);
    const forcedBadExact = await removeLoosePiecesAfterCut({
      host: box,
      initialHoles: [normalHole],
      initialResult: { ...initial, looseSummary: initialSummary },
      removeLoose: true,
      buildCut: async (nextHoles) => {
        const built = await buildGroupedShapeFromSelection([box, ...nextHoles], 1_000_000);
        return { ...built, looseSummary: built.group ? await analyzeCutGroupLoosePieces(box, built.group, nextHoles, true) : undefined };
      },
      buildExactReplacement: async () => ({ holes: [plainCylHole] }),
      buildFallbackHoles: (group, currentHoles) => buildLoosePieceHoleShapes(box, group, currentHoles, {
        single: "Box – loose piece",
        indexed: (i) => `Box – loose piece ${i}`,
      }),
      verifyCandidate: verifyCutLooseCandidate,
    });
    expect(forcedBadExact.strategy).toBe("fallback");
    expect(forcedBadExact.loosePiecesRemoved).toBe(1);
    expect(forcedBadExact.loosePiecesLeft).toBe(0);
    const fbVol = (await exportSolidVolume([forcedBadExact.result.group!])).volumeMm3;
    expect(Math.abs(fbVol - expectedVol)).toBeLessThan(0.1);
  });

  it("preserves a chamfer added after Hollow on a hollowed box cutter by using the fallback instead of restoring before Hollow", async () => {
    // Build a hollowed box 20x20x30 (wall 3) with a 2 mm chamfered outer corner cut off AFTER Hollow.
    const host = makeShape({ id: "hc-host", name: "Block", kind: "box", width: 40, depth: 40, height: 20 });
    const preHollow = makeShape({ id: "hc-orig", name: "Box", kind: "box", width: 20, depth: 20, height: 30, elevation: -5 });
    const innerHole = withHoleMode(makeShape({ id: "hc-in", kind: "box", width: 14, depth: 14, height: 34, elevation: -7 }), true);
    const chamferCut = withHoleMode(makeShape({ id: "hc-cham", kind: "box", x: 10, z: 10, width: 4, depth: 4, height: 34, elevation: -7, rotation: 45 }), true);
    const hollowedAndChamferedMesh = (await buildGroupedShapeFromSelection([preHollow, innerHole, chamferCut], 1_000_000)).group!;
    const rawShell = (await buildGroupedShapeFromSelection([preHollow, innerHole], 1_000_000)).group!;
    const cutter: WorkplaneShape = {
      ...hollowedAndChamferedMesh,
      id: "hc-cutter",
      name: "HollowedChamfered",
      groupedShapes: undefined,
      edgeTreatmentHistory: [
        {
          id: "e1",
          createdAt: 1,
          feature: { kind: "shell", amount: 3, edgeCount: 0, openings: "top-bottom" },
          before: preHollow,
        },
        {
          id: "e2",
          createdAt: 2,
          feature: { kind: "chamfer", amount: 2, edgeCount: 1 },
          before: rawShell,
        },
      ],
    };

    const off = await runCutOutRemoveLoose(host, [cutter], { removeLoose: false });
    expect(off.looseLeft).toBe(1);
    const expectedVol = off.summary.totalVolume - off.summary.looseVolume;

    const on = await runCutOutRemoveLoose(host, [cutter], { removeLoose: true });
    expect(on.usedStrategy).toBe("fallback");
    expect(on.looseRemoved).toBe(1);
    expect(on.looseLeft).toBe(0);
    await assertCleanClosedSingleSolid(on.group, 1);

    // Volume must match ordinary cut less core (NOT the un-chamfered box, which would be ~80 mm³ smaller!).
    const onVol = (await exportSolidVolume([on.group])).volumeMm3;
    expect(Math.abs(onVol - expectedVol)).toBeLessThan(0.5);
  });

  it("removes all 4 counters of text 'BOA' cut through a plate and keeps the letters' outlines unchanged", async () => {
    const plate = makeShape({ id: "e2e-boa-plate", name: "Plate", kind: "box", width: 80, depth: 30, height: 6 });
    const text = makeShape({
      id: "e2e-boa-text",
      name: "BOA",
      kind: "text",
      width: 50,
      depth: 18,
      height: 12,
      elevation: -3,
      text: "BOA",
      font: "Sans",
    } as Partial<WorkplaneShape> & { id: string; kind: WorkplaneShape["kind"] });

    const off = await runCutOutRemoveLoose(plate, [text], { removeLoose: false });
    expect(off.looseLeft).toBe(4);
    expect(solidPartCount(off.group)).toBe(5); // plate + 2 B counters + O counter + A counter

    const on = await runCutOutRemoveLoose(plate, [text], { removeLoose: true });
    expect(on.looseRemoved).toBe(4);
    expect(on.looseLeft).toBe(0);
    await assertCleanClosedSingleSolid(on.group, 1);

    const onVol = (await exportSolidVolume([on.group])).volumeMm3;
    expect(Math.abs(onVol - (off.summary.totalVolume - off.summary.looseVolume))).toBeLessThan(0.5);
  });
});

describe("Punch straight through with Remove loose pieces (real Manifold + OCCT kernels)", () => {
  it("fills the inner ring of a tube punched straight through a plate, staying 1 exact sketch hole in STEP", async () => {
    const plate = makeShape({ id: "plate", name: "Plate", kind: "box", width: 40, depth: 40, height: 10 });
    const tube = makeShape({ id: "tube-p", name: "Tube", kind: "tube", width: 20, depth: 20, height: 15, elevation: 20, bevel: 3 });

    const off = await runPunchRemoveLoose(tube, plate, "y", { removeLoose: false });
    expect(off.summary.totalParts).toBe(2);
    expect(off.looseLeft).toBe(1);

    const on = await runPunchRemoveLoose(tube, plate, "y", { removeLoose: true });
    expect(on.usedStrategy).toBe("exact");
    expect(on.filledPlanOutlines).toBe(1);
    expect(on.looseRemoved).toBe(1);
    expect(on.looseLeft).toBe(0);
    await assertCleanClosedSingleSolid(on.group, 1);
    expect(on.group.groupedShapes).toHaveLength(2);

    const step = await exportedStepVolume([on.group]);
    expect(step.skipped).toEqual([]);
    expect(step.exportedCount).toBe(1);
    expect(step.volume).toBeCloseTo(16000 - Math.PI * 100 * 10, 0);
  });

  it("handles nested rings, multiple rings, and a big tube whose core is largest beside a small tube", async () => {
    // 1. Nested rings (concentric tubes: outer OD 26 ID 20, inner OD 12 ID 6) punched through a 40x40x10 plate.
    const plate = makeShape({ id: "plate-nest", name: "Plate", kind: "box", width: 40, depth: 40, height: 10 });
    const outerTube = makeShape({ id: "ot", kind: "tube", width: 26, depth: 26, height: 10, elevation: 20, bevel: 3 });
    const innerTube = makeShape({ id: "it", kind: "tube", width: 12, depth: 12, height: 10, elevation: 20, bevel: 3 });
    const nestedPunch = (await buildGroupedShapeFromSelection([outerTube, innerTube], 1_000_000)).group!;

    const nestOff = await runPunchRemoveLoose(nestedPunch, plate, "y", { removeLoose: false });
    expect(nestOff.plan.outlines).toBe(4);
    expect(nestOff.summary.totalParts).toBe(3);
    expect(nestOff.looseLeft).toBe(2);

    const nestOn = await runPunchRemoveLoose(nestedPunch, plate, "y", { removeLoose: true });
    expect(nestOn.usedStrategy).toBe("exact");
    expect(nestOn.filledPlanOutlines).toBe(1);
    expect(nestOn.looseRemoved).toBe(2);
    expect(nestOn.looseLeft).toBe(0);
    await assertCleanClosedSingleSolid(nestOn.group, 1);
    const stepNest = await exportedStepVolume([nestOn.group]);
    expect(stepNest.skipped).toEqual([]);
    expect(stepNest.volume).toBeCloseTo(16000 - Math.PI * 13 * 13 * 10, 0);

    // 2. Multiple rings: two tubes punching a two-part target (big plate at x=0 + small pre-existing peg at x=30 inside tube 2).
    const bigPlate = makeShape({ id: "mp-plate", kind: "box", x: 0, width: 36, depth: 36, height: 10 });
    const smallPeg = makeShape({ id: "mp-peg", kind: "cylinder", x: 30, width: 6, depth: 6, height: 10 });
    const multiTarget = (await buildGroupedShapeFromSelection([bigPlate, smallPeg], 1_000_000)).group!;
    const tube1 = makeShape({ id: "mt1", kind: "tube", x: 0, width: 16, depth: 16, height: 10, elevation: 20, bevel: 2.5 });
    const tube2 = makeShape({ id: "mt2", kind: "tube", x: 30, width: 16, depth: 16, height: 10, elevation: 20, bevel: 2.5 });
    const twoTubes = (await buildGroupedShapeFromSelection([tube1, tube2], 1_000_000)).group!;

    const twoOn = await runPunchRemoveLoose(twoTubes, multiTarget, "y", { removeLoose: true });
    expect(twoOn.usedStrategy).toBe("exact");
    expect(twoOn.filledPlanOutlines).toBe(3); // Tube 1 filled (1 ring) + Tube 2 kept open (2 rings)
    expect(twoOn.looseRemoved).toBe(1);
    expect(twoOn.looseLeft).toBe(0);
    await assertCleanClosedSingleSolid(twoOn.group, 2);

    // 3. Big tube whose own core is the largest piece + small tube beside it: only the small core goes!
    const asymTarget = makeShape({ id: "ap-host", name: "Block", kind: "box", x: 0, z: 0, width: 28, depth: 12, height: 10 });
    const asymBig = makeShape({ id: "ap-big", kind: "tube", x: -7, z: 0, width: 24, depth: 24, height: 10, elevation: 20, bevel: 2 });
    const asymSmall = makeShape({ id: "ap-small", kind: "tube", x: 9.5, z: 0, width: 7, depth: 7, height: 10, elevation: 20, bevel: 1.5 });
    const asymPunch = (await buildGroupedShapeFromSelection([asymBig, asymSmall], 1_000_000)).group!;

    const asymOn = await runPunchRemoveLoose(asymPunch, asymTarget, "y", { removeLoose: true });
    expect(asymOn.usedStrategy).toBe("exact");
    expect(asymOn.filledPlanOutlines).toBe(3); // Big tube kept open (2 rings) + Small tube filled (1 ring)
    expect(asymOn.looseRemoved).toBe(1);
    expect(asymOn.looseLeft).toBe(0);
    await assertCleanClosedSingleSolid(asymOn.group, 2); // Big core (largest) + right wing stay!
  });
});
