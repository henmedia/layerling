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
import { exactFilledCutterShape, findLooseCutPieces } from "@/lib/cutLoosePieces";
import { cutResultNotice } from "@/lib/cutResultNotice";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { cloneWorkplaneShapeTreeWithFreshIds, withHoleMode } from "@/lib/workplaneShapes";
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

  it("cutResultNotice appends the loose-piece hint when switch is off and count when removed, leaving clean cuts unchanged", async () => {
    expect(cutResultNotice("Done.", { group: {}, loosePiecesRemoved: 0, loosePiecesLeft: 0 })).toBe("Done.");
    expect(cutResultNotice("Done.", { group: {}, loosePiecesLeft: 1 })).toContain("1 loose piece was left inside");
    expect(cutResultNotice("Done.", { group: {}, loosePiecesLeft: 1 })).toContain("Separate Parts");
    expect(cutResultNotice("Done.", { group: {}, loosePiecesLeft: 2 })).toContain("2 loose pieces were left inside");
    expect(cutResultNotice("Done.", { group: {}, loosePiecesRemoved: 1 })).toBe("Done. 1 loose piece removed.");
    expect(cutResultNotice("Done.", { group: {}, loosePiecesRemoved: 3 })).toBe("Done. 3 loose pieces removed.");

    await setLanguage("de", false);
    expect(cutResultNotice("Fertig.", { group: {}, loosePiecesLeft: 1 })).toContain("Teile trennen");
    expect(cutResultNotice("Fertig.", { group: {}, loosePiecesRemoved: 2 })).toBe("Fertig. 2 lose Teile entfernt.");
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
