// The tests of gp33-131-stores-no-stand-in.part1.test.ts to part4.test.ts, which share them out via partOfTests.ts.
import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, vi } from "vitest";
import { itOfPart } from "./partOfTests";
const it = itOfPart([1, 4, 8, 13]);
import { cylinderWrappedShapes, separateShapeParts, trianglesToWrap } from "@/components/LayerlingEditor";
import { coloredGroupAsPaintedBody, readyForGroupColors, withGroupColorsAsPaint } from "@/components/workplane/groupColorsAsPaint";
import { getPartColoredMeshGeometry, selectionFrameForShapes, turnCentreForFrame } from "@/components/workplane/viewportShapeObjects";
import { buildGroupedShapeFromSelection, buildHullShapeFromSelection, buildIntersectionShapeFromSelection, exportBodiesWithLooseHoles, groupedShape } from "@/lib/editorBooleans";
import { clearUnplacedMeshCache, getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { wholeOnThePage } from "@/lib/geometryWorker";
import { setLanguage } from "@/lib/i18n";
import { deformKeepingZones, scaleShapesByPercentKeepingZones, stretchPlaneClearOfZones } from "@/lib/keepShapeZone";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { forgetManifoldRuntime, loadedManifoldRuntime, madeToKeep, manifoldFaults, measuredForView } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { surfaceTextureInput, surfaceTextureMaskOf } from "@/lib/surfaceTextureShape";
import { loadTextFonts } from "@/lib/textFonts";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { breakManifold } from "./breakManifold";

/*
 * What a tool on the page stores of a body the kernel broke on (Antigravity, round 9 of the final acceptance): the body as
 * it is, or an error and nothing. Never the one that only stands in for it, without a word.
 */

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
vi.setConfig({ testTimeout: 60_000 });

const body = (kind: string, fields: Partial<WorkplaneShape> = {}) => canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === kind)!, { x: 0, z: 0 }), id: `kept-${kind}`, ...fields } as WorkplaneShape);
const box = (id: string, size: number, fields: Partial<WorkplaneShape> = {}) => canonicalizeShape({ id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size, width: size, depth: size, height: size, rotation: 0, ...fields } as WorkplaneShape);

const BODIES: Array<[string, () => WorkplaneShape]> = [
  ["double pipe clamp", () => body("pipeClamp", { pipeClampParts: "twoHalves", pipeClampDiameter2: 20 })],
  ["braille", () => body("braille")],
  ["caged ladder", () => body("cagedLadder")],
  ["box frame", () => body("roundedBox", { boxFrame: true, topBottomFillet: 2 })],
  ["text in its outline", () => body("text", { text: "ab", textSilhouette: true })],
];
const zone = () => box("zone", 6, { keepShapeZone: true, hole: true, elevation: 1 });

/** What was made, told short: the numbers of every mesh in it. */
function told(value: unknown): string {
  const parts: string[] = [];
  const sum = (numbers: Iterable<number>) => { let all = 0; let count = 0; for (const number of numbers) { all += Math.abs(number); count += 1; } return `${count}:${all.toFixed(1)}`; };
  const walk = (entry: unknown) => {
    if (typeof entry === "number") parts.push(entry.toFixed(2));
    else if (typeof entry === "string" || typeof entry === "boolean") parts.push(String(entry));
    else if (ArrayBuffer.isView(entry)) parts.push(sum(entry as unknown as Iterable<number>));
    else if (Array.isArray(entry)) { if (entry.length > 20 && typeof entry[0] === "number") parts.push(sum(entry)); else if (entry.length > 20 && Array.isArray(entry[0])) parts.push(sum((entry as number[][]).flat())); else entry.forEach(walk); }
    else if (entry && typeof entry === "object") for (const [key, inner] of Object.entries(entry)) if (key !== "id" && !(inner instanceof Map)) walk(inner);
  };
  walk(value);
  return parts.join(" ");
}

const NOW: Array<[string, (shape: WorkplaneShape) => unknown]> = [
  ["wrapped around a cylinder", (shape) => cylinderWrappedShapes([shape], 80, false, false, false, trianglesToWrap([shape]).built)],
  ["wrapped, by a command", (shape) => cylinderWrappedShapes([shape], 80, false)],
  ["separated", (shape) => separateShapeParts(shape)],
  ["deformed around a zone", (shape) => deformKeepingZones({ ...shape, taperTopScale: 0.7 }, [shape, zone()])],
  ["scaled around a zone", (shape) => scaleShapesByPercentKeepingZones([shape], 150, "together", () => 1000, [shape, zone()])],
  ["taken as a mask", (shape) => surfaceTextureMaskOf(shape, "only")],
  ["textured", (shape) => surfaceTextureInput(shape)],
];
const WAITING: Array<[string, (shape: WorkplaneShape) => Promise<unknown>]> = [
  ["intersected", (shape) => wholeOnThePage(() => buildIntersectionShapeFromSelection([shape, box("around", 60)], 1e9))],
  ["in a hull", (shape) => wholeOnThePage(() => buildHullShapeFromSelection([shape, box("beside", 5, { x: 90 })], 1e9))],
  ["written to a file", (shape) => wholeOnThePage(() => exportBodiesWithLooseHoles([shape]))],
];

/** Another brick each time: one that broke two kernels is drawn without. */
let bricks = 0;

/**
 * The page as it is after a fault: `missing`, the fresh kernel on its way; `drawn without`, a sound one there after the
 * view broke two on this very body and draws it without for good; else one that breaks at its next call.
 */
const STATES = ["missing", "breaks", "breaks after it was shown", "drawn without"] as const;
async function after(state: (typeof STATES)[number], shape: WorkplaneShape, view: () => unknown = () => meshForShape(shape)) {
  if (state === "drawn without") {
    // Until it breaks none any more; a state before may have been its first.
    for (let faults = -1; faults !== manifoldFaults();) {
      faults = manifoldFaults();
      clearUnplacedMeshCache();
      forgetManifoldRuntime();
      breakManifold(await getManifoldRuntime(), 1);
      measuredForView(() => meshForShape(shape));
    }
    clearUnplacedMeshCache();
    forgetManifoldRuntime();
    await getManifoldRuntime();
    measuredForView(view);
    return;
  }
  clearUnplacedMeshCache();
  forgetManifoldRuntime();
  breakManifold(await getManifoldRuntime(), 1);
  measuredForView(() => meshForShape(body("brick", { id: "broke-it", height: 20 + (bricks += 1) })));
  if (state === "missing") {
    measuredForView(view);
    return;
  }
  await vi.waitFor(() => expect(loadedManifoldRuntime()).not.toBeNull());
  breakManifold(loadedManifoldRuntime()!, 1);
  if (state === "breaks") return;
  measuredForView(view);
}

describe("what is stored of a body the kernel broke on", () => {
  beforeAll(async () => {
    setLanguage("en");
    await loadTextFonts();
  });
  beforeEach(() => {
    clearUnplacedMeshCache();
    forgetManifoldRuntime();
    vi.stubGlobal("window", { location: { href: "http://localhost/" }, dispatchEvent: () => true });
  });
  afterAll(() => vi.unstubAllGlobals());

  const outcome = async (make: () => unknown) => {
    try {
      return told(await make());
    } catch (error) {
      expect(isKernelMemoryFault(error), String(error)).toBe(true);
      return "refused";
    }
  };

  it.each(BODIES)("%s: whole, or refused", async (_name, make) => {
    const refused = new Set<string>();
    // What the body does not take at all says so with any kernel: a clamp has no taper.
    const taken = new Set<string>();
    for (const [tool, run] of [...NOW, ...WAITING]) {
      const shape = make();
      clearUnplacedMeshCache();
      forgetManifoldRuntime();
      await getManifoldRuntime();
      const whole = await outcome(() => run(shape));
      expect(whole, tool).not.toBe("refused");
      if (whole && !whole.startsWith("false")) taken.add(tool);
      for (const state of STATES) {
        const faults = manifoldFaults();
        await after(state, shape);
        expect(manifoldFaults()).toBeGreaterThan(state === "drawn without" ? 1 : faults);
        const got = await outcome(() => run(shape));
        // With a sound kernel there it is never refused: that would be for good.
        if (got === "refused" && state !== "drawn without") refused.add(tool);
        else expect(got, `${tool}, kernel ${state}`).toBe(whole);
      }
      // Once a kernel lives again it is made as ever.
      clearUnplacedMeshCache();
      forgetManifoldRuntime();
      await getManifoldRuntime();
      expect(await outcome(() => run(shape)), `${tool}, afterwards`).toBe(whole);
    }
    const now = NOW.map(([tool]) => tool).filter((tool) => taken.has(tool));
    expect(now.length).toBeGreaterThan(3);
    expect(now.filter((tool) => !refused.has(tool))).toEqual([]);
  });

  it("a building part is not taken apart into pieces that were never joined", async () => {
    const part = body("archPart", { archPartPose: "mount" } as Partial<WorkplaneShape>);
    await getManifoldRuntime();
    const whole = told(separateShapeParts(part));
    expect(separateShapeParts(part).length).toBeGreaterThan(1);
    for (const state of STATES) {
      await after(state, part);
      const got = await outcome(() => separateShapeParts(part));
      expect(["refused", whole], state).toContain(got);
    }
    await vi.waitFor(() => expect(loadedManifoldRuntime()).not.toBeNull());
    expect(told(separateShapeParts(part))).toBe(whole);
  });

  it("a face picked before the body was changed under a busy tool is picked again once it is not busy", () => {
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editor).toContain("}, [shapes, holePatternTool?.busy, faceTool?.busy, supportRibTool?.busy]);");
  });

  const editorSource = () => readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\r\n/g, "\n");

  it("a stretch beside a zone finds its place, or says why not where the panel is let go again", async () => {
    const plane = { normal: [1, 0, 0] as [number, number, number], position: 0 };
    for (const [name, make] of BODIES) {
      const scene = [make(), zone()];
      const run = () => stretchPlaneClearOfZones(plane, [scene[0]], scene, { length: 5 });
      clearUnplacedMeshCache();
      forgetManifoldRuntime();
      await getManifoldRuntime();
      const whole = await outcome(run);
      expect(whole, name).not.toBe("refused");
      for (const state of STATES) {
        await after(state, scene[0]);
        expect(state === "drawn without" ? [whole] : ["refused", whole], `${name}, kernel ${state}`).toContain(await outcome(run));
        // No zone in the design: nothing is measured for one, and the cut, made off the page, goes on.
        expect(stretchPlaneClearOfZones(plane, [scene[0]], [scene[0]], { length: 5 })).toMatchObject({ moved: false, zones: 0 });
      }
    }
    // A zone at the second ring alone, which the clamp drawn meanwhile does not have.
    const clamp = BODIES[0][1]();
    clearUnplacedMeshCache();
    forgetManifoldRuntime();
    await getManifoldRuntime();
    const ends = () => [0, 1, 2].map((axis) => { const at = meshForShape(clamp).vertices.map((vertex) => vertex[axis]); return [Math.min(...at), Math.max(...at)]; });
    const whole = ends();
    await after("missing", clamp);
    const meanwhile = measuredForView(ends);
    // The axis the rings lie along, and the end that is not there meanwhile.
    const short = whole.map(([low, high], axis) => Math.max(high - meanwhile[axis][1], meanwhile[axis][0] - low));
    const axis = short.indexOf(Math.max(...short));
    const lost = whole[axis][1] - meanwhile[axis][1] > 4 ? whole[axis][1] - 2 : whole[axis][0] + 2;
    expect(lost < meanwhile[axis][0] - 1 || lost > meanwhile[axis][1] + 1, `${whole} | ${meanwhile}`).toBe(true);
    const middle = whole.map(([low, high]) => (low + high) / 2);
    middle[axis] = lost;
    const there = box("there", 2, { x: middle[0], elevation: middle[1] - 1, z: middle[2], keepShapeZone: true, hole: true });
    const across = { normal: [0, 1, 2].map((at) => (at === axis ? 1 : 0)) as [number, number, number], position: lost };
    const beside = () => stretchPlaneClearOfZones(across, [clamp], [clamp, there], { length: 5 });
    expect(await outcome(beside)).toBe("refused");
    await vi.waitFor(() => expect(loadedManifoldRuntime()).not.toBeNull());
    expect(beside()).toMatchObject({ moved: true, zones: 1 });
    const editor = editorSource();
    const apply = editor.slice(editor.indexOf("const applySplit = useCallback"), editor.indexOf("}, [commitShapes, splitColors, splitFit, splitPlane, splitSession, splitTargetShapes]);"));
    expect(apply.indexOf("stretchPlaneClearOfZones(")).toBeGreaterThan(apply.indexOf("    try {\n"));
  });

  it("a bundle has the size of its parts as they are", async () => {
    const parts = [body("pipeClamp", { pipeClampParts: "twoHalves", pipeClampDiameter2: 20 }), box("beside", 5, { x: 40 })];
    const run = () => madeToKeep(() => groupedShape(parts.map((part) => ({ ...part }))));
    await getManifoldRuntime();
    const size = async () => { try { const { width, depth, height } = run()!; return [width, depth, height]; } catch (error) { expect(isKernelMemoryFault(error)).toBe(true); return "refused"; } };
    const whole = await size();
    for (const state of STATES) {
      await after(state, parts[0]);
      const got = await size();
      if (state === "drawn without" || got !== "refused") expect(got, state).toEqual(whole);
    }
    const bundling = editorSource();
    expect(bundling.slice(bundling.indexOf("const bundleSelected = useCallback"), bundling.indexOf("const choosePortPresetWithScrewHoles"))).toContain("madeToKeep(() => groupedShape(selectedShapes))");
  });

  it("what is turned about, marked or pinned to is measured on the whole body", () => {
    // The box of a whole body, or an error: "a bundle has the size of its parts as they are" says so of the measuring.
    const editor = editorSource();
    const within = (from: string, to: string) => editor.slice(editor.indexOf(from), editor.indexOf(to, editor.indexOf(from)));
    expect(within("const rotateSelectedBy = useCallback", "const nextShapes")).toContain("madeToKeep(() => selectionCenterOnWorkplane(rotatableShapes, placementWorkplane))");
    for (const [action, measured] of [
      ["add_reference_points", "madeToKeep(() => unionReferenceBoxes(targets.map(meshAabb)))"],
      ["add_guide_lines", "madeToKeep(() => unionReferenceBoxes(targets.map(meshAabb)))"],
      ["add_note", "madeToKeep(() => meshAabb(target))"],
    ]) {
      const at = `command.action === "${action}"`;
      expect(editor.split(at).length, action).toBe(2);
      expect(editor.slice(editor.indexOf(at)).split("command.action ===")[1], action).toContain(measured);
    }
  });

  it("the middle several bodies turn about by an arrow or a typed angle is that of the bodies as they are", async () => {
    const parts = [body("pipeClamp", { pipeClampParts: "twoHalves", pipeClampDiameter2: 20, rotation: 30 }), box("beside", 5, { x: 40 })];
    const ids = parts.map((part) => part.id);
    const middle = (toKeep: boolean) => {
      // New objects each time: what was measured of a body is kept with it.
      const shapes = parts.map((part) => ({ ...part }));
      const frame = selectionFrameForShapes(shapes, ids)!;
      try {
        return (toKeep ? turnCentreForFrame(frame, shapes) : frame.center).toArray().map((at) => at.toFixed(3)).join();
      } catch (error) {
        expect(isKernelMemoryFault(error)).toBe(true);
        return "refused";
      }
    };
    await getManifoldRuntime();
    const whole = middle(true);
    let standIns = 0;
    for (const state of STATES) {
      await after(state, parts[0]);
      if (middle(false) !== whole) standIns += 1;
      const got = middle(true);
      if (state === "drawn without" || got !== "refused") expect(got, state).toBe(whole);
    }
    expect(standIns).toBeGreaterThan(0);
    const viewport = readFileSync(path.resolve("apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    // Both ways a drag of the arrow begins, and the typed angle, which closes its field first.
    expect(viewport.match(/kind === "rotate" \? turnCentreForFrame\(frame, shapesRef\.current, activeWorkplane\)/g)).toHaveLength(2);
    const typed = viewport.slice(viewport.indexOf("const commitRotationEdit = useCallback"), viewport.indexOf("const cancelRotationEdit = useCallback"));
    const at = (text: string) => { expect(typed, text).toContain(text); return typed.indexOf(text); };
    expect(at("setEditingRotation(null)")).toBeLessThan(at("turnCentreForFrame(drawn"));
    expect(at("turnCentreForFrame(drawn")).toBeLessThan(at("onInteractionActiveChange?.(true)"));
  });

  it("a whole body made at the second try is kept: the commit asks nothing of the first", () => {
    const editor = editorSource();
    const allowed = editor.slice(editor.indexOf("const checkShapeCommitAllowed"), editor.indexOf("const commitShapes = useCallback"));
    expect(allowed.length).toBeGreaterThan(200);
    expect(allowed).not.toMatch(/standIn|kernel/i);
  });

  const RED = { color: "#d41721" };
  const PARTS: Array<[string, () => WorkplaneShape, boolean]> = [
    ["a double pipe clamp", () => body("pipeClamp", { id: "clamp", pipeClampParts: "twoHalves", pipeClampDiameter2: 20, ...RED }), false],
    ["a clamp in a cut group within", () => body("pipeClamp", { id: "clamp", pipeClampParts: "twoHalves", pipeClampDiameter2: 20, ...RED }), true],
    ["braille", () => body("braille", { id: "braille", ...RED }), false],
  ];
  it.each(PARTS)("a group's colours go over from its parts as they are, on the first step and on a later one: %s", async (_name, make, nested) => {
    const clamp = make();
    const block = box("block", 12, { x: 30, color: "#1f6fd4" });
    await getManifoldRuntime();
    const cutInto = async (parts: WorkplaneShape[], at: number) => canonicalizeShape({ ...(await buildGroupedShapeFromSelection([...parts, box(`drill-${at}`, 4, { x: at, hole: true, elevation: -1 })], 1e9)).group!, multicolor: true });
    const inner = nested ? [await cutInto([clamp, block], 30), box("green", 12, { x: 50, color: "#2f9e44" })] : [clamp, block];
    const joined = await cutInto(inner, nested ? 50 : 30);
    expect(joined?.importedMesh).toBeTruthy();
    const cut = canonicalizeShape({ ...joined, multicolor: true });
    const uncut = canonicalizeShape({ ...cut, importedMesh: undefined, groupedShapes: cut.groupedShapes!.filter((part) => !part.hole) } as WorkplaneShape);
    const bare = canonicalizeShape({ ...joined, id: "made", groupedShapes: undefined, groupOperation: undefined, multicolor: undefined } as WorkplaneShape);
    const later = { ...bare, edgeTreatmentHistory: [{ id: "step", createdAt: 1, feature: { kind: "fillet", amount: 1, edgeCount: 1 }, before: cut, appliedFrame: undefined }] } as unknown as WorkplaneShape;
    const STEPS: Array<[string, () => WorkplaneShape]> = [
      ["cut", () => withGroupColorsAsPaint(cut, bare)],
      ["not cut", () => withGroupColorsAsPaint(uncut, bare)],
      ["a step before", () => withGroupColorsAsPaint(later, bare)],
    ];
    // What the view draws of them, and keeps the colours of.
    const view = () => { [cut, uncut].forEach((group) => coloredGroupAsPaintedBody(group)); getPartColoredMeshGeometry(cut); };
    for (const [name, run] of STEPS) {
      clearUnplacedMeshCache();
      forgetManifoldRuntime();
      await getManifoldRuntime();
      const whole = await outcome(run);
      expect(whole, name).not.toBe("refused");
      let refused = 0;
      for (const state of STATES) {
        await after(state, clamp, view);
        const got = await outcome(run);
        if (got === "refused" && state !== "drawn without") refused += 1;
        else expect(got, `${name}, kernel ${state}`).toBe(whole);
      }
      expect(refused, name).toBeGreaterThan(0);
      // Waited for, as each step does before: the colours are those of the parts again.
      await readyForGroupColors([cut, uncut, later]);
      expect(loadedManifoldRuntime()).not.toBeNull();
      expect(await outcome(run), `${name}, afterwards`).toBe(whole);
    }
    // The body of a later step has its parts in its history alone.
    await after("missing", clamp);
    await readyForGroupColors([later]);
    expect(loadedManifoldRuntime()).not.toBeNull();
  });

  it("a kernel that breaks on dividing the faces alone costs the exact edge of a colour, not the step", async () => {
    // Boxes need no kernel: only the faces two of them share are divided with it.
    clearUnplacedMeshCache();
    forgetManifoldRuntime();
    await getManifoldRuntime();
    const parts = [box("left", 20, { color: "#d41721" }), box("right", 20, { x: 20, color: "#1f6fd4" }), box("drill", 4, { hole: true, elevation: -1 })];
    const cut = canonicalizeShape({ ...(await buildGroupedShapeFromSelection(parts, 1e9)).group!, multicolor: true });
    // As a step leaves it: larger, so that no face lies where the group had a colour.
    const plain = { ...cut, id: "made", groupedShapes: undefined, groupOperation: undefined, multicolor: undefined } as WorkplaneShape;
    const made = canonicalizeShape({ ...plain, height: cut.height + 0.02, width: cut.width + 0.02, depth: cut.depth + 0.02, importedMesh: { ...cut.importedMesh!, positions: Array.from(cut.importedMesh!.positions, (value) => value * 1.0005) } } as WorkplaneShape);
    const step = () => withGroupColorsAsPaint(cut, made);
    expect(step().paint?.length).toBeGreaterThan(0);
    const faults = manifoldFaults();
    breakManifold(loadedManifoldRuntime()!, 1);
    const colored = step();
    expect(manifoldFaults()).toBe(faults + 1);
    expect(colored.paint?.length).toBeGreaterThan(0);
  });
});
