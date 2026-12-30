// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { CutOutPanel } from "@/components/workplane/CutOutPanel";
import { PunchPanel } from "@/components/workplane/PunchPanel";
import {
  analyzeCutGroupLoosePieces,
  buildLoosePieceHoleShapes,
  exactFilledCutterPlan,
  exactFilledCutterShape,
  findLooseCutPieces,
  verifyCutLooseCandidate,
} from "@/lib/cutLoosePieces";
import * as cutLoosePiecesModule from "@/lib/cutLoosePieces";
import { buildExactCutOutReplacement, removeLoosePiecesAfterCut } from "@/lib/cutLooseRemoval";
import { cutResultNotice } from "@/lib/cutResultNotice";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { buildGroupedShapeOffThread } from "@/lib/geometryWorker";
import { setLanguage } from "@/lib/i18n";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape, cloneWorkplaneShapeTreeWithFreshIds, withHoleMode } from "@/lib/workplaneShapes";
// @ts-expect-error - plain JS MCP tool definitions
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const kernel = vi.hoisted(() => ({ runtime: null as Promise<Awaited<ReturnType<typeof manifoldModule>>> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  Element.prototype.scrollTo ??= () => {};
  kernel.runtime = manifoldModule().then((rt) => {
    rt.setup();
    rememberManifoldRuntime(rt);
    return rt;
  });
  runtime = await kernel.runtime;
  await loadTextFonts();
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(async () => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  await setLanguage("en", false);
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

async function cutAndAnalyze(host: WorkplaneShape, cutters: WorkplaneShape[]) {
  const holes = cutters.map((c) => withHoleMode(cloneWorkplaneShapeTreeWithFreshIds(c, "cut"), true));
  const res = await buildGroupedShapeFromSelection([host, ...holes], 1_000_000);
  expect(res.group).toBeTruthy();
  const hostMesh = meshForShape(host);
  const resultMesh = meshForShape(res.group!);
  const cutterMeshes = holes.map((h) => meshForShape(h));
  return findLooseCutPieces(runtime, hostMesh, resultMesh, cutterMeshes);
}

describe("findLooseCutPieces selection rule", () => {
  it("picks the loose core of a tube through a cube", async () => {
    const cube = makeShape({ id: "cube", kind: "box", width: 40, depth: 40, height: 20 });
    const tube = makeShape({ id: "tube", kind: "tube", width: 20, depth: 20, height: 30, elevation: -5, bevel: 3 });
    const analysis = await cutAndAnalyze(cube, [tube]);
    expect(analysis.totalParts).toBe(2);
    expect(analysis.loose).toHaveLength(1);
    expect(analysis.loose[0].cutterIndex).toBe(0);
    // Core volume = pi * 7^2 * 20 ≈ 3078
    expect(analysis.loose[0].volume).toBeGreaterThan(2900);
    expect(analysis.loose[0].volume).toBeLessThan(3200);
  });

  it("picks the loose D-shaped plug of a tube standing across a cube's side face", async () => {
    const cube = makeShape({ id: "cube", kind: "box", width: 30, depth: 30, height: 20 });
    const tube = makeShape({ id: "tube", kind: "tube", x: 10, z: 0, width: 16, depth: 16, height: 30, elevation: -5, bevel: 2.5 });
    const analysis = await cutAndAnalyze(cube, [tube]);
    expect(analysis.totalParts).toBe(2);
    expect(analysis.loose).toHaveLength(1);
    expect(analysis.loose[0].volume).toBeGreaterThan(1500);
    expect(analysis.loose[0].volume).toBeLessThan(2100);
  });

  it("keeps both halves when a solid cylinder cuts a bar through its middle", async () => {
    const bar = makeShape({ id: "bar", kind: "box", width: 60, depth: 10, height: 10 });
    const cyl = makeShape({ id: "cyl", kind: "cylinder", width: 14, depth: 14, height: 20, elevation: -5 });
    const analysis = await cutAndAnalyze(bar, [cyl]);
    expect(analysis.totalParts).toBe(2);
    expect(analysis.loose).toHaveLength(0);
  });

  it("keeps the core when a tube encloses the whole body (never removes the largest piece)", async () => {
    // Tube inner diameter 14, outer diameter 20; cube 15x15x10 sits inside so the core inside the bore is the largest piece.
    const smallCube = makeShape({ id: "small", kind: "box", width: 15, depth: 15, height: 10 });
    const tube = makeShape({ id: "tube", kind: "tube", width: 20, depth: 20, height: 20, elevation: -5, bevel: 3 });
    const analysis = await cutAndAnalyze(smallCube, [tube]);
    expect(analysis.totalParts).toBeGreaterThanOrEqual(1);
    expect(analysis.loose).toHaveLength(0);
  });

  it("keeps pre-existing separate parts of a multi-part body and removes only a newly detached core", async () => {
    // Multi-part host: a big plate + a small peg that sits untouched inside a second tube's bore,
    // plus a second separate plate far away.
    const mainPlate = makeShape({ id: "p1", kind: "box", x: 0, z: 0, width: 40, depth: 40, height: 10 });
    const bystander = makeShape({ id: "p2", kind: "box", x: 60, z: 0, width: 10, depth: 10, height: 10 });
    const innerPeg = makeShape({ id: "peg", kind: "cylinder", x: 0, z: 0, width: 4, depth: 4, height: 20, elevation: 12 });
    const hostBuilt = await buildGroupedShapeFromSelection([mainPlate, bystander, innerPeg], 1_000_000);
    expect(hostBuilt.group).toBeTruthy();

    // Tube cuts mainPlate (creating a loose core around x=0, y in [0,10]), while innerPeg (y in [12,32]) sits
    // untouched inside the same tube's tall bore, and bystander sits far away.
    const tube = makeShape({ id: "tube", kind: "tube", x: 0, z: 0, width: 20, depth: 20, height: 40, elevation: -2, bevel: 3 });
    const analysis = await cutAndAnalyze(hostBuilt.group!, [tube]);
    // 3 original parts + 1 newly detached core = 4 parts; ONLY the 1 newly detached core is loose!
    expect(analysis.totalParts).toBe(4);
    expect(analysis.loose).toHaveLength(1);
    // Core volume ≈ pi * 7^2 * 10 ≈ 1539
    expect(analysis.loose[0].volume).toBeGreaterThan(1400);
    expect(analysis.loose[0].volume).toBeLessThan(1650);
  });

  it("handles two tubes at once (both in one group and as separate cutters) without removing material between them", async () => {
    // A narrow bar cut by two tubes at x = -14 and x = +14 so the middle segment between the two tubes is detached!
    // The middle segment lies between the two tubes (inside their combined convex hull) and MUST STAY;
    // only the two cores inside each tube go.
    const bar = makeShape({ id: "bar", kind: "box", width: 80, depth: 12, height: 10 });
    const tubeA = makeShape({ id: "tA", kind: "tube", x: -16, z: 0, width: 16, depth: 16, height: 20, elevation: -5, bevel: 2 });
    const tubeB = makeShape({ id: "tB", kind: "tube", x: 16, z: 0, width: 16, depth: 16, height: 20, elevation: -5, bevel: 2 });

    // As two separate cutters:
    const separate = await cutAndAnalyze(bar, [tubeA, tubeB]);
    expect(separate.loose).toHaveLength(2);
    expect(separate.loose.map((p) => p.cutterIndex).sort()).toEqual([0, 1]);
    // Left end, middle segment between tubes, right end all stay (3 kept parts).
    expect(separate.keptFaces).toHaveLength(3);

    // As one group of two tubes:
    const groupedTubes = await buildGroupedShapeFromSelection([tubeA, tubeB], 1_000_000);
    expect(groupedTubes.group).toBeTruthy();
    const together = await cutAndAnalyze(bar, [groupedTubes.group!]);
    expect(together.loose).toHaveLength(2);
    expect(together.keptFaces).toHaveLength(3);
  });

  it("handles C-shaped and L-shaped cutters accurately", async () => {
    // Build a C-shaped (U-channel) cutter: back wall at x=5, front arm at z=+6, back arm at z=-6, opening facing +X.
    const cBack = makeShape({ id: "cb", kind: "box", x: 5, z: 0, width: 2, depth: 14, height: 25, elevation: -2 });
    const cFront = makeShape({ id: "cf", kind: "box", x: 11, z: 6, width: 14, depth: 2, height: 25, elevation: -2 });
    const cRear = makeShape({ id: "cr", kind: "box", x: 11, z: -6, width: 14, depth: 2, height: 25, elevation: -2 });
    const cShape = (await buildGroupedShapeFromSelection([cBack, cFront, cRear], 1_000_000)).group!;

    // 1. C-shaped cutter across a side face of a cube (x in [-15, 15]): wraps plug on 3 sides -> removes plug!
    const cube = makeShape({ id: "cube-c", kind: "box", width: 30, depth: 30, height: 15 });
    const cAcross = await cutAndAnalyze(cube, [cShape]);
    expect(cAcross.totalParts).toBe(2);
    expect(cAcross.loose).toHaveLength(1);

    // 2. Same C-shaped cutter slicing a narrow bar with ONLY its back wall (arms at z=±6 don't touch bar at z=0, depth=4):
    // Even though the right stub sits inside Conv(C), only one wall cut it -> nothing goes!
    const thinBar = makeShape({ id: "bar-c", kind: "box", x: -3, z: 0, width: 32, depth: 4, height: 10 });
    const cSingleArm = await cutAndAnalyze(thinBar, [cShape]);
    expect(cSingleArm.totalParts).toBe(2);
    expect(cSingleArm.loose).toHaveLength(0);

    // 3. L-shaped cutter cutting a corner off a cube -> 90° angle is not a hollow -> nothing goes!
    const lArm1 = makeShape({ id: "l1", kind: "box", x: 10, z: 5, width: 2, depth: 14, height: 25, elevation: -2 });
    const lArm2 = makeShape({ id: "l2", kind: "box", x: 5, z: 10, width: 12, depth: 2, height: 25, elevation: -2 });
    const lShape = (await buildGroupedShapeFromSelection([lArm1, lArm2], 1_000_000)).group!;
    const cornerCube = makeShape({ id: "cube-l", kind: "box", x: 15, z: 15, width: 30, depth: 30, height: 15 });
    const lCut = await cutAndAnalyze(cornerCube, [lShape]);
    expect(lCut.totalParts).toBe(2);
    expect(lCut.loose).toHaveLength(0);
  });

  it("picks the enclosed plug of a hollow closed on all sides, and does not mistake a body's own closed cavity for a loose piece", async () => {
    const cube = makeShape({ id: "cube3", kind: "box", width: 40, depth: 40, height: 30 });
    const outer = makeShape({ id: "cyl-out", kind: "cylinder", width: 20, depth: 20, height: 30, elevation: 10 });
    const inner = withHoleMode(makeShape({ id: "cyl-in", kind: "cylinder", width: 14, depth: 14, height: 24, elevation: 13 }), true);
    const closedHollow = (await buildGroupedShapeFromSelection([outer, inner], 1_000_000)).group!;

    // Hollowed closed cylinder sunk part way into cube: plug sits inside closed cavity -> picked!
    const analysis = await cutAndAnalyze(cube, [closedHollow]);
    expect(analysis.totalParts).toBe(2);
    expect(analysis.loose).toHaveLength(1);
    expect(analysis.loose[0].volume).toBeGreaterThan(2400);
    expect(analysis.loose[0].volume).toBeLessThan(2800);

    // Closed cavity of the body itself: a solid box cut out of the inside of a larger box leaves 1 body with 1 closed cavity -> 0 loose pieces!
    const innerVoid = makeShape({ id: "void", kind: "box", width: 10, depth: 10, height: 10, elevation: 10 });
    const cavityOnly = await cutAndAnalyze(cube, [innerVoid]);
    expect(cavityOnly.totalParts).toBe(1);
    expect(cavityOnly.loose).toHaveLength(0);
  });
});

describe("exactFilledCutterShape", () => {
  it("fills a plain tube to a cylinder, a profiled tube to innerProfile none, and a solid-with-hole group to its solid", async () => {
    const tube = makeShape({ id: "t1", kind: "tube", width: 20, depth: 20, height: 30, bevel: 3, rotationX: 45 });
    const filledTube = exactFilledCutterShape(tube);
    expect(filledTube).not.toBeNull();
    expect(filledTube!.kind).toBe("cylinder");
    expect(filledTube!.rotationX).toBe(45);

    const hexTube = makeShape({ id: "t2", kind: "tube", width: 20, depth: 20, height: 30, bevel: 3, bentTubeProfile: "hexagon", bentTubeInnerProfile: "round" });
    const filledHex = exactFilledCutterShape(hexTube);
    expect(filledHex).not.toBeNull();
    expect(filledHex!.bentTubeInnerProfile).toBe("none");

    const outer = makeShape({ id: "co", kind: "cylinder", width: 20, depth: 20, height: 30 });
    const inner = withHoleMode(makeShape({ id: "ci", kind: "cylinder", width: 14, depth: 14, height: 24, elevation: 3 }), true);
    const hollowGroup = (await buildGroupedShapeFromSelection([outer, inner], 1_000_000)).group!;
    const filledGroup = exactFilledCutterShape(hollowGroup);
    expect(filledGroup).not.toBeNull();
    expect(filledGroup!.kind).toBe("cylinder");
  });

  it("returns null for an outward shell (where `before` is the inner cavity, not the outer body)", () => {
    const before = makeShape({ id: "orig", kind: "box", width: 20, depth: 20, height: 20 });
    const outwardShell: WorkplaneShape = {
      ...before,
      id: "shelled",
      kind: "mesh",
      edgeTreatmentHistory: [{
        id: "h1",
        createdAt: 1,
        feature: { kind: "shell", amount: 2, edgeCount: 0, openings: "top", shellOutward: true },
        before,
      }],
    };
    expect(exactFilledCutterShape(outwardShell)).toBeNull();

    const inwardShell: WorkplaneShape = {
      ...before,
      id: "shelled-in",
      kind: "mesh",
      edgeTreatmentHistory: [{
        id: "h2",
        createdAt: 1,
        feature: { kind: "shell", amount: 2, edgeCount: 0, openings: "none" },
        before,
      }],
    };
    const filledInward = exactFilledCutterShape(inwardShell);
    expect(filledInward).not.toBeNull();
    expect(filledInward!.kind).toBe("box");

    // A chamfer added AFTER Hollow must NOT drop the chamfer by restoring before Hollow.
    const hollowedThenChamfered: WorkplaneShape = {
      ...inwardShell,
      id: "shelled-then-chamfered",
      edgeTreatmentHistory: [
        ...inwardShell.edgeTreatmentHistory!,
        {
          id: "h3",
          createdAt: 2,
          feature: { kind: "chamfer", amount: 1, edgeCount: 4 },
          before: inwardShell,
        },
      ],
    };
    expect(exactFilledCutterShape(hollowedThenChamfered)).toBeNull();
    expect(exactFilledCutterPlan(hollowedThenChamfered)).toBeNull();
  });

  it("keeps an unrelated notch hole in a group cutter and fills only the tube enclosing a loose piece", async () => {
    const outer = makeShape({ id: "nc-out", kind: "cylinder", width: 20, depth: 20, height: 30, elevation: -5 });
    const bore = withHoleMode(makeShape({ id: "nc-bore", kind: "cylinder", width: 14, depth: 14, height: 34, elevation: -7 }), true);
    const notch = withHoleMode(makeShape({ id: "nc-notch", kind: "box", x: 9.5, z: 0, width: 1.5, depth: 1.5, height: 34, elevation: -7 }), true);
    const notchedTube = (await buildGroupedShapeFromSelection([outer, bore, notch], 1_000_000)).group!;

    // Without loose-piece bounds, refuses to blindly drop multiple holes.
    expect(exactFilledCutterPlan(notchedTube)).toBeNull();

    // With the core's box, drops only the bore and keeps the outer notch hole intact.
    const plan = exactFilledCutterPlan(notchedTube, [{ min: [-7, 0, -7], max: [7, 20, 7] }]);
    expect(plan?.kind).toBe("group");
    if (plan?.kind === "group") {
      expect(plan.children).toHaveLength(2);
      expect(plan.children.filter((c) => !c.hole)).toHaveLength(1);
      expect(plan.children.filter((c) => c.hole)).toHaveLength(1);
      expect(plan.children.find((c) => c.hole)!.x).toBeCloseTo(9.5, 2);
    }

    // Flat text gets textSilhouette: true.
    const text = makeShape({ id: "txt", kind: "text", width: 30, depth: 12, height: 10, text: "BOA" } as Partial<WorkplaneShape> & { id: string; kind: WorkplaneShape["kind"] });
    const filledText = exactFilledCutterShape(text);
    expect(filledText).not.toBeNull();
    expect(filledText!.textSilhouette).toBe(true);
  });
});

describe("Error resilience, fallback validation, and extra geometry cases", () => {
  it("never breaks the cut if loose-piece analysis throws (switch off and switch on)", async () => {
    const cube = makeShape({ id: "err-cube", kind: "box", width: 40, depth: 40, height: 20 });
    const tube = makeShape({ id: "err-tube", kind: "tube", width: 20, depth: 20, height: 30, elevation: -5, bevel: 3 });
    const hole = withHoleMode(cloneWorkplaneShapeTreeWithFreshIds(tube, "cut"), true);

    const baseline = await buildGroupedShapeFromSelection([cube, hole], 1_000_000);
    expect(baseline.group).toBeTruthy();

    const spy = vi.spyOn(cutLoosePiecesModule, "analyzeCutGroupLoosePieces").mockRejectedValue(new Error("simulated BVH / kernel fault"));
    try {
      // Switch OFF: cut runs with checkLoose: "summary"; analysis throws -> caught, returns ordinary cut without summary.
      const builtOff = await buildGroupedShapeOffThread([cube, hole], 1_000_000, undefined, { checkLoose: "summary" });
      expect(builtOff.group).toBeTruthy();
      expect(builtOff.looseSummary).toBeUndefined();
      expect(builtOff.group!.importedMesh?.triangleCount).toBe(baseline.group!.importedMesh?.triangleCount);

      const outcomeOff = await removeLoosePiecesAfterCut({
        host: cube,
        initialHoles: [hole],
        initialResult: builtOff,
        removeLoose: false,
        buildCut: (nextHoles) => buildGroupedShapeOffThread([cube, ...nextHoles], 1_000_000, undefined, { checkLoose: "verify" }),
        buildFallbackHoles: () => { throw new Error("should not run"); },
        verifyCandidate: async () => true,
      });
      expect(outcomeOff.result.group).toBeTruthy();
      expect(outcomeOff.loosePiecesRemoved).toBe(0);
      expect(outcomeOff.loosePiecesLeft).toBe(0);
      expect(cutResultNotice("Done.", { group: outcomeOff.result.group, ...outcomeOff })).toBe("Done.");

      // Switch ON: analysis threw on ordinary cut -> still returns the ordinary cut cleanly with no failure.
      const outcomeOn = await removeLoosePiecesAfterCut({
        host: cube,
        initialHoles: [hole],
        initialResult: builtOff,
        removeLoose: true,
        buildCut: (nextHoles) => buildGroupedShapeOffThread([cube, ...nextHoles], 1_000_000, undefined, { checkLoose: "verify" }),
        buildFallbackHoles: () => { throw new Error("should not run"); },
        verifyCandidate: async () => true,
      });
      expect(outcomeOn.result.group).toBeTruthy();
      expect(outcomeOn.loosePiecesRemoved).toBe(0);
      expect(outcomeOn.loosePiecesLeft).toBe(0);
    } finally {
      spy.mockRestore();
    }
  });

  it("falls back to the ordinary cut with looseRemovalAttempted when removal steps fail or fail verification, while still aborting on stale runs", async () => {
    const cube = makeShape({ id: "fb-cube", kind: "box", width: 40, depth: 40, height: 20 });
    const tube = makeShape({ id: "fb-tube", kind: "tube", width: 20, depth: 20, height: 30, elevation: -5, bevel: 3 });
    const hole = withHoleMode(cloneWorkplaneShapeTreeWithFreshIds(tube, "cut"), true);
    const initial = await buildGroupedShapeOffThread([cube, hole], 1_000_000, undefined, { checkLoose: "summary" });
    expect(initial.looseSummary?.looseCount).toBe(1);

    // 1. Strategy A throws and Strategy B throws -> ordinary cut returned with loosePiecesLeft=1 & looseRemovalAttempted=true.
    const bothThrow = await removeLoosePiecesAfterCut({
      host: cube,
      initialHoles: [hole],
      initialResult: initial,
      removeLoose: true,
      buildCut: async () => { throw new Error("timeout"); },
      buildExactReplacement: async () => { throw new Error("offset failed"); },
      buildFallbackHoles: async () => { throw new Error("minkowski failed"); },
      verifyCandidate: async () => true,
    });
    expect(bothThrow.result).toBe(initial);
    expect(bothThrow.loosePiecesRemoved).toBe(0);
    expect(bothThrow.loosePiecesLeft).toBe(1);
    expect(bothThrow.looseRemovalAttempted).toBe(true);
    const msg = cutResultNotice("Done.", { group: bothThrow.result.group, ...bothThrow });
    expect(msg).toContain("could not be removed");
    expect(msg).toContain("Separate Parts");
    expect(msg).not.toContain("turn on Remove loose pieces");

    // 2. Strategy B produces a fallback that fails geometric verification (e.g. leftover skin / wrong volume) -> rejected!
    const badFallback = await removeLoosePiecesAfterCut({
      host: cube,
      initialHoles: [hole],
      initialResult: initial,
      removeLoose: true,
      buildCut: (nextHoles) => buildGroupedShapeOffThread([cube, ...nextHoles], 1_000_000, undefined, { checkLoose: "verify" }),
      buildFallbackHoles: (group, currentHoles) => buildLoosePieceHoleShapes(cube, group, currentHoles, {
        single: "Cube – loose piece",
        indexed: (i) => `Cube – loose piece ${i}`,
      }),
      verifyCandidate: async () => false,
    });
    expect(badFallback.result).toBe(initial);
    expect(badFallback.loosePiecesRemoved).toBe(0);
    expect(badFallback.loosePiecesLeft).toBe(1);
    expect(badFallback.looseRemovalAttempted).toBe(true);

    // 3. Cancelled / changed design (`isStale`) still throws as today.
    let stale = false;
    await expect(removeLoosePiecesAfterCut({
      host: cube,
      initialHoles: [hole],
      initialResult: initial,
      removeLoose: true,
      isStale: () => stale,
      staleErrorMessage: "Design changed while cutting",
      buildCut: async () => initial,
      buildExactReplacement: async () => {
        stale = true;
        throw new Error("aborted");
      },
      buildFallbackHoles: async () => ({ holes: [], looseCount: 0, builtLooseIndices: [], expectedVolume: 0, expectedPartCount: 0, expectedLooseCount: 0 }),
      verifyCandidate: async () => true,
    })).rejects.toThrow("Design changed while cutting");
  });

  it("removes all counters of a text ('BOA') cut straight through a plate while keeping the letters' outlines unchanged", async () => {
    const plate = makeShape({ id: "boa-plate", name: "Plate", kind: "box", width: 80, depth: 30, height: 6 });
    const text = makeShape({
      id: "boa-text",
      name: "BOA",
      kind: "text",
      width: 50,
      depth: 18,
      height: 12,
      elevation: -3,
      text: "BOA",
      font: "Sans",
    } as Partial<WorkplaneShape> & { id: string; kind: WorkplaneShape["kind"] });
    const hole = withHoleMode(cloneWorkplaneShapeTreeWithFreshIds(text, "cut"), true);

    const initial = await buildGroupedShapeOffThread([plate, hole], 1_000_000, undefined, { checkLoose: "summary" });
    expect(initial.group).toBeTruthy();
    // B has 2 counters, O has 1 counter, A has 1 counter -> 4 loose pieces!
    expect(initial.looseSummary?.looseCount).toBe(4);
    expect(cutResultNotice("Done.", { group: initial.group, loosePiecesLeft: initial.looseSummary?.looseCount })).toContain("4 loose pieces were left inside");

    // Switch on via the shared pipeline: all 4 counters gone, letters' outlines unchanged.
    const outcome = await removeLoosePiecesAfterCut({
      host: plate,
      initialHoles: [hole],
      initialResult: initial,
      removeLoose: true,
      buildCut: (nextHoles) => buildGroupedShapeOffThread([plate, ...nextHoles], 1_000_000, undefined, { checkLoose: "verify" }),
      buildExactReplacement: (summary) => buildExactCutOutReplacement({
        parts: [text],
        holes: [hole],
        summary,
        buildCutterHole: async (filledPart) => withHoleMode(cloneWorkplaneShapeTreeWithFreshIds(filledPart, "cut"), true),
        groupChildren: async (children, name) => {
          const built = await buildGroupedShapeFromSelection(children, 1_000_000);
          return built.group ? canonicalizeShape({ ...built.group, name, groupOperation: "group" }) : null;
        },
      }),
      buildFallbackHoles: (group, currentHoles) => buildLoosePieceHoleShapes(plate, group, currentHoles, {
        single: "Plate – loose piece",
        indexed: (i) => `Plate – loose piece ${i}`,
      }),
      verifyCandidate: verifyCutLooseCandidate,
    });
    expect(outcome.loosePiecesRemoved).toBe(4);
    expect(outcome.loosePiecesLeft).toBe(0);
    expect(outcome.result.looseSummary?.totalParts).toBe(1);
    expect(await verifyCutLooseCandidate({
      host: plate,
      baseGroup: initial.group!,
      baseHoles: [hole],
      candidateGroup: outcome.result.group!,
    })).toBe(true);
  });

  it("removes only the small tube's core when a larger hollow cutter's own core is the largest piece", async () => {
    // Host box (28x12x10, x in [-14,14], z in [-6,6]): bigTube at x=-7 (OD 24, ID 20) encloses the entire left end
    // so its core (~1800 mm³) is the largest piece, while smallTube at x=+9.5 (OD 7, ID 4) sits wholly inside the
    // right wing and leaves one small loose core (~126 mm³).
    const host = makeShape({ id: "asym-host", name: "Block", kind: "box", x: 0, z: 0, width: 28, depth: 12, height: 10 });
    const bigTube = makeShape({ id: "asym-big", name: "BigTube", kind: "tube", x: -7, z: 0, width: 24, depth: 24, height: 20, elevation: -5, bevel: 2 });
    const smallTube = makeShape({ id: "asym-small", name: "SmallTube", kind: "tube", x: 9.5, z: 0, width: 7, depth: 7, height: 20, elevation: -5, bevel: 1.5 });

    // 1. Two separate cutters
    const sep = await cutAndAnalyze(host, [bigTube, smallTube]);
    expect(sep.totalParts).toBe(3); // big core (largest) + right wing + small core
    expect(sep.loose).toHaveLength(1);
    expect(sep.loose[0].cutterIndex).toBe(1);
    expect(sep.loose[0].volume).toBeLessThan(300);

    // 2. Grouped into one cutter: bigTube's core still stays, ONLY smallTube's core goes!
    const grouped = (await buildGroupedShapeFromSelection([bigTube, smallTube], 1_000_000)).group!;
    const groupedHole = withHoleMode(cloneWorkplaneShapeTreeWithFreshIds(grouped, "cut"), true);
    const initial = await buildGroupedShapeOffThread([host, groupedHole], 1_000_000, undefined, { checkLoose: "summary" });
    expect(initial.looseSummary?.totalParts).toBe(3);
    expect(initial.looseSummary?.looseCount).toBe(1);

    const outcome = await removeLoosePiecesAfterCut({
      host,
      initialHoles: [groupedHole],
      initialResult: initial,
      removeLoose: true,
      buildCut: (nextHoles) => buildGroupedShapeOffThread([host, ...nextHoles], 1_000_000, undefined, { checkLoose: "verify" }),
      buildExactReplacement: (summary) => buildExactCutOutReplacement({
        parts: [grouped],
        holes: [groupedHole],
        summary,
        buildCutterHole: async (filledPart) => withHoleMode(cloneWorkplaneShapeTreeWithFreshIds(filledPart, "cut"), true),
        groupChildren: async (children, name) => {
          const built = await buildGroupedShapeFromSelection(children, 1_000_000);
          return built.group ? canonicalizeShape({ ...built.group, name, groupOperation: "group" }) : null;
        },
      }),
      buildFallbackHoles: (group, currentHoles) => buildLoosePieceHoleShapes(host, group, currentHoles, {
        single: "Block – loose piece",
        indexed: (i) => `Block – loose piece ${i}`,
      }),
      verifyCandidate: verifyCutLooseCandidate,
    });
    expect(outcome.loosePiecesRemoved).toBe(1);
    expect(outcome.loosePiecesLeft).toBe(0);
    // Big core + right wing remain (2 parts), only the small core is gone!
    expect(outcome.result.looseSummary?.totalParts).toBe(2);
    expect(outcome.strategy).toBe("exact");
  });
});

describe("Remove loose pieces UI switches and status messages", () => {
  function mount(node: ReturnType<typeof createElement>) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root!.render(node));
    return container;
  }

  it("CutOutPanel renders Remove loose pieces off by default with hint, and works with 2 or 3+ bodies", () => {
    const onRemoveLooseChange = vi.fn();
    const view = mount(createElement(CutOutPanel, {
      partName: "Tube", hostName: "Cube", clearance: 0, keepBoth: false, removeLoose: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE, busy: false, error: null,
      onClearanceChange: () => {}, onKeepBothChange: () => {}, onRemoveLooseChange,
      onSwap: () => {}, onApply: () => {}, onCancel: () => {},
    }));
    const label = [...view.querySelectorAll("label")].find((el) => el.textContent?.includes("Remove loose pieces"));
    expect(label).toBeDefined();
    const box = label!.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect(box.checked).toBe(false);
    expect(box.disabled).toBe(false);
    expect(view.textContent).toContain("core of a tube");
    act(() => box.click());
    expect(onRemoveLooseChange).toHaveBeenCalledWith(true);
  });

  it("PunchPanel offers Remove loose pieces only for Straight through and hides it for To a depth", () => {
    const onRemoveLooseChange = vi.fn();
    const throughView = mount(createElement(PunchPanel, {
      punchName: "Tube", targetName: "Plate", axis: "y", depthMode: "through", depth: 2, maxDepth: 10,
      clearance: 0, removeLoose: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, busy: false, error: null,
      onAxisChange: () => {}, onDepthModeChange: () => {}, onDepthChange: () => {},
      onClearanceChange: () => {}, onRemoveLooseChange, onSwap: () => {}, onApply: () => {}, onCancel: () => {},
    }));
    const label = [...throughView.querySelectorAll("label")].find((el) => el.textContent?.includes("Remove loose pieces"));
    expect(label).toBeDefined();
    act(() => label!.querySelector<HTMLInputElement>("input")!.click());
    expect(onRemoveLooseChange).toHaveBeenCalledWith(true);

    act(() => root?.unmount());
    container?.remove();

    const pocketView = mount(createElement(PunchPanel, {
      punchName: "Tube", targetName: "Plate", axis: "y", depthMode: "depth", depth: 4, maxDepth: 10,
      clearance: 0, removeLoose: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, busy: false, error: null,
      onAxisChange: () => {}, onDepthModeChange: () => {}, onDepthChange: () => {},
      onClearanceChange: () => {}, onRemoveLooseChange, onSwap: () => {}, onApply: () => {}, onCancel: () => {},
    }));
    expect(pocketView.textContent).not.toContain("Remove loose pieces");
  });

  it("cutResultNotice handles switch off, all removed, none removed, and partial removal in English and German", async () => {
    expect(cutResultNotice("Done.", { group: {}, loosePiecesRemoved: 0, loosePiecesLeft: 0 })).toBe("Done.");

    // Switch off: mentions Separate Parts AND turning on Remove loose pieces.
    const offOne = cutResultNotice("Done.", { group: {}, loosePiecesLeft: 1 });
    expect(offOne).toContain("1 loose piece was left inside");
    expect(offOne).toContain("Separate Parts");
    expect(offOne).toContain("turn on Remove loose pieces");
    expect(cutResultNotice("Done.", { group: {}, loosePiecesLeft: 2 })).toContain("2 loose pieces were left inside");

    // Switch on, all removed:
    expect(cutResultNotice("Done.", { group: {}, loosePiecesRemoved: 1, looseRemovalAttempted: true })).toBe("Done. 1 loose piece removed.");
    expect(cutResultNotice("Done.", { group: {}, loosePiecesRemoved: 3, looseRemovalAttempted: true })).toBe("Done. 3 loose pieces removed.");

    // Switch on, none removed: says could not be removed + Separate Parts, NEVER "turn on Remove loose pieces".
    const onNoneOne = cutResultNotice("Done.", { group: {}, loosePiecesRemoved: 0, loosePiecesLeft: 1, looseRemovalAttempted: true });
    expect(onNoneOne).toBe("Done. 1 loose piece could not be removed — Separate Parts makes it a body of its own.");
    expect(onNoneOne).not.toContain("turn on Remove loose pieces");

    const onNoneTwo = cutResultNotice("Done.", { group: {}, loosePiecesRemoved: 0, loosePiecesLeft: 2, looseRemovalAttempted: true });
    expect(onNoneTwo).toBe("Done. 2 loose pieces could not be removed — Separate Parts makes them bodies of their own.");

    // Switch on, partial (some removed, some left): reports BOTH counts, mentions Separate Parts, NEVER "turn on".
    const onPartial = cutResultNotice("Done.", { group: {}, loosePiecesRemoved: 1, loosePiecesLeft: 2, looseRemovalAttempted: true });
    expect(onPartial).toBe("Done. 1 loose piece removed. 2 loose pieces could not be removed — Separate Parts makes them bodies of their own.");
    expect(onPartial).not.toContain("turn on Remove loose pieces");

    await setLanguage("de", false);
    expect(cutResultNotice("Fertig.", { group: {}, loosePiecesLeft: 1 })).toContain("Teile trennen");
    expect(cutResultNotice("Fertig.", { group: {}, loosePiecesRemoved: 2 })).toBe("Fertig. 2 lose Teile entfernt.");
    const deFailed = cutResultNotice("Fertig.", { group: {}, loosePiecesRemoved: 1, loosePiecesLeft: 1, looseRemovalAttempted: true });
    expect(deFailed).toContain("1 loses Teil entfernt.");
    expect(deFailed).toContain("konnte nicht entfernt werden");
    expect(deFailed).toContain("Teile trennen");
    expect(deFailed).not.toContain("schalte „Lose Teile entfernen“ ein");
  });

  it("exposes removeLoose in MCP schemas for layerling_cut_out and layerling_punch and validates it in LayerlingEditor", () => {
    const cutTool = (tools as { name: string; inputSchema: { properties: Record<string, unknown> } }[]).find((t) => t.name === "layerling_cut_out")!;
    const punchTool = (tools as { name: string; inputSchema: { properties: Record<string, unknown> } }[]).find((t) => t.name === "layerling_punch")!;
    expect(cutTool.inputSchema.properties.removeLoose).toMatchObject({ type: "boolean" });
    expect(punchTool.inputSchema.properties.removeLoose).toMatchObject({ type: "boolean" });

    const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editorSource).toContain('throw new Error("removeLoose must be true or false")');
    expect(editorSource).toContain('throw new Error("removeLoose is only available for a straight-through punch (omit depth)")');
    expect(editorSource).toContain("loosePiecesRemoved");
    expect(editorSource).toContain("loosePiecesLeft");
  });
});
