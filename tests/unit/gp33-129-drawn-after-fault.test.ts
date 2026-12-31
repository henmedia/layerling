import path from "node:path";
import { pathToFileURL } from "node:url";
import type { ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { separablePartCount } from "@/components/LayerlingEditor";
import { shapeMeshFootprint } from "@/components/SketchWorkspace";
import { createShapeObject, flushGroupDisplayMerges, forgetGroupDisplayMeshes, rebuildShapes } from "@/components/workplane/viewportShapeObjects";
import { measuredShapeExtent, measuredShapesExtent, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { DEFAULT_PAINT_TOOL } from "@/lib/paint";
import { alignBounds } from "@/lib/alignSize";
import { shapesOntoOwnPlates } from "@/lib/buildPlates";
import { clearPaintedMeshCache, paintColoursWholeFaces, paintStrokeAt } from "@/lib/paintMesh";
import { groupedShape } from "@/lib/editorBooleans";
import { boundsForShapes, clearUnplacedMeshCache, getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { buildGroupedShapeOffThread, exportSolidVolumeOffThread, faceReadPositionsOffThread, meshExportFileOffThread, overhangFiguresOffThread } from "@/lib/geometryWorker";
import { lidGroupStretched } from "@/lib/lidGroup";
import { drawnWithManifold, dropBrokenManifoldRuntime, forgetManifoldRuntime, loadedManifoldRuntime, madeToKeep, madeToKeepOrNull, manifoldBrokeOn, manifoldFaults, measuredForView, onManifoldReady, standInsMade } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { textBackFit, textEdgeFootFloats, textEdgePieceLetters } from "@/lib/textFill";
import { loadTextFonts } from "@/lib/textFonts";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { colorSplitSource } from "@/lib/colorSplitShapes";
import { coloredGroupAsPaintedBody } from "@/components/workplane/groupColorsAsPaint";
import { groupRoundHoles } from "@/lib/groupHoles";
import { widestRadiusOfBlend } from "@/lib/editorBooleans";
import { textLayerStack } from "@/lib/editorTextTags";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import { DEFAULT_HOLE_PATTERN, normalizeHolePattern, rectangleOutline, type HolePatternSettings } from "@/lib/holePattern";
import { holePatternAsksKernel, holePatternShapes, type PerforableFace } from "@/lib/holePatternShapes";
import { sketchReferenceShapeOnWorkplane } from "@/lib/editorSketchCad";
import type { ShellDividerWall } from "@/lib/shellGridLimits";
import { shellWallRoom } from "@/lib/shellWalls";
import { breakManifold } from "./breakManifold";

/*
 * Follow-up to gp33-123: shapes whose own code draws them plain after any error of the kernel said nothing of it. The
 * plain shape stood, the dead kernel stayed, and a plain group kept its separate parts, until something else was changed.
 */

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
vi.setConfig({ testTimeout: 60_000 });

const box10 = () => canonicalizeShape({ id: "ten", name: "ten", kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 } as WorkplaneShape);
const viewState = () => ({ scene: new THREE.Scene(), shapeLayer: new THREE.Group(), helperLayer: new THREE.Group(), shapeRecords: new Map(), sectionPlane: null, officialShapeLayerActive: false, needsRender: false }) as unknown as ThreeState;
/** What stands in the view for the shape: how many corners, and where they lie. */
function drawn(state: ThreeState, shape: WorkplaneShape) {
  rebuildShapes(state, [shape], []);
  const told: string[] = [];
  state.shapeRecords.get(shape.id)!.object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const at = child.geometry.getAttribute("position");
    let sum = 0;
    for (let index = 0; index < at.array.length; index += 1) sum += Math.abs(at.array[index]);
    told.push(`${at.count}:${sum.toFixed(2)}`);
  });
  return told.join(" ");
}
const freshKernel = () => vi.waitFor(() => expect(loadedManifoldRuntime()).not.toBeNull());

/** Settings that need the kernel, for kinds drawn without it as they come from the library. */
const KERNEL_SETTINGS: Partial<Record<string, Partial<WorkplaneShape>>> = {
  skadis: { skadisSnapLock: true },
  pipeClamp: { pipeClampParts: "twoHalves", pipeClampDiameter2: 20 },
  gridfinity: { gridfinityScoopBack: true, gridfinityScoopFront: true },
  roundedBox: { boxFrame: true, topBottomFillet: 2 },
  pictureFrame: { pictureFrame: { hangers: "two" } } as Partial<WorkplaneShape>,
};

const shapes: WorkplaneShape[] = [];
beforeAll(async () => {
  setLanguage("en");
  await loadTextFonts();
  for (const kind of new Set(toolbarShapeAssets.map((asset) => asset.kind))) {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
    // Its marks are drawn on a canvas, which is not there.
    if (kind === "ruler") continue;
    shapes.push(canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: `drawn-${kind}`, ...KERNEL_SETTINGS[kind] } as WorkplaneShape));
  }
});

describe("what is drawn with the kernel when it breaks", () => {
  beforeEach(() => {
    forgetGroupDisplayMeshes();
    clearUnplacedMeshCache();
    forgetManifoldRuntime();
    vi.stubGlobal("window", { location: { href: "http://localhost/" }, dispatchEvent: () => true });
  });
  afterAll(() => vi.unstubAllGlobals());

  it("is drawn whole again by a fresh one, for every shape of the library", async () => {
    const used: string[] = [];
    for (const shape of shapes) {
      forgetManifoldRuntime();
      const calls = breakManifold(await getManifoldRuntime(), Infinity);
      const whole = drawn(viewState(), shape);
      if (calls.calls === 0) continue;
      for (const at of [1, Math.ceil(calls.calls / 2), calls.calls]) {
        forgetManifoldRuntime();
        // Each break by itself: a shape that broke two kernels is drawn without one, which the next test is about.
        for (let other = 0; other < 64; other += 1) manifoldBrokeOn(`another ${other}`);
        const faults = manifoldFaults();
        breakManifold(await getManifoldRuntime(), at);
        const state = viewState();
        drawn(state, shape);
        await freshKernel();
        // Letters are kept once they are drawn: they do not ask the kernel again.
        if (manifoldFaults() > faults) used.push(shape.kind);
        expect(manifoldFaults(), `${shape.kind}, broken at call ${at}`).toBeLessThanOrEqual(faults + 1);
        expect(drawn(state, shape), `${shape.kind}, broken at call ${at}`).toBe(whole);
      }
    }
    expect([...new Set(used)].sort()).toEqual(["archPart", "braille", "brick", "cagedLadder", "entryStairs", "gratingPlatform", "gridfinity", "latticeTower", "pictureFrame", "pipeClamp", "rim", "roundedBox", "skadis", "tyre"]);
  });

  it("is drawn without the kernel once it broke two of them, not for ever anew", async () => {
    for (const kind of ["brick", "archPart", "skadis", "pictureFrame", "roundedBox"]) {
      const shape = { ...shapes.find((entry) => entry.kind === kind)!, id: `breaks-each-${kind}`, height: 33 };
      const state = viewState();
      const faults = manifoldFaults();
      const broken = new Set<unknown>();
      forgetManifoldRuntime();
      for (let round = 0; round < 5; round += 1) {
        const runtime = await getManifoldRuntime();
        if (!broken.has(runtime)) breakManifold(runtime, 1);
        broken.add(runtime);
        expect(drawn(state, shape), kind).not.toBe("");
        await freshKernel();
      }
      expect(manifoldFaults(), kind).toBe(faults + 2);
    }
  });

  it("does not leave a plain group in its parts, nor the group waiting behind it", async () => {
    const part = (id: string, x: number, height: number) => canonicalizeShape({ id, name: id, kind: "box", color: "#d41721", x, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height, rotation: 0 } as WorkplaneShape);
    const groups = ["one", "two"].map((id, index) => ({ ...groupedShape([part(`${id}-a`, 0, 11 + index), part(`${id}-b`, 5, 11 + index)])!, id }));
    const state = viewState();
    const inParts = () => groups.filter(({ id }) => state.shapeRecords.get(id)!.object.children.some((child) => child.userData.groupedShapeContent)).map(({ id }) => id);
    breakManifold(await getManifoldRuntime(), 1);
    rebuildShapes(state, groups, []);
    flushGroupDisplayMerges();
    rebuildShapes(state, groups, []);
    expect(inParts()).toEqual(["one", "two"]);
    await freshKernel();
    rebuildShapes(state, groups, []);
    flushGroupDisplayMerges();
    rebuildShapes(state, groups, []);
    expect(inParts()).toEqual([]);
  });

  it("keeps no stand-in for the export and the measures either", async () => {
    const shape = { ...shapes.find((entry) => entry.kind === "brick")!, id: "measured" };
    await getManifoldRuntime();
    const whole = meshForShape(shape)!.faces.length;
    clearUnplacedMeshCache();
    forgetManifoldRuntime();
    breakManifold(await getManifoldRuntime(), 1);
    try { meshForShape(shape); } catch { /* told as a memory fault */ }
    await getManifoldRuntime();
    expect(meshForShape(shape)!.faces.length).toBe(whole);
  });

  /* Antigravity's second round, gap 4: the fill of a back text was drawn as a dot of 0.001 mm where its first call failed, and its properties threw. */
  const letters = (id: string, more: Partial<WorkplaneShape>) => canonicalizeShape({ ...shapes.find((entry) => entry.kind === "text")!, id, text: "Ab", ...more } as WorkplaneShape);
  const TEXTS: Array<[string, Partial<WorkplaneShape>]> = [
    ["line", { textStroke: { width: 1, align: "outside", join: "round", cap: "round" } }],
    ["plate", { textSilhouette: true }],
    ["edge", { textEdge: { kind: "chamfer", size: 0.4, side: "both" } }],
    ["back", { textStroke: { width: 3, align: "outside", join: "round", cap: "round" }, textBack: { text: "x", size: 5, depth: 0.4 } }],
    ["back fill", { textStroke: { width: 3, align: "outside", join: "round", cap: "round" }, textBack: { text: "xyz", size: 5, depth: 0.4 }, textBackFill: true }],
    ["tag with a channel", { textStroke: { width: 3, align: "outside", join: "round", cap: "round" }, textCable: { diameter: 3, grip: 0.5, play: 0.1 } }],
  ];
  const wide = (state: ThreeState, shape: WorkplaneShape) => {
    rebuildShapes(state, [shape], []);
    return new THREE.Box3().setFromObject(state.shapeRecords.get(shape.id)!.object).getSize(new THREE.Vector3()).x;
  };

  it.each(TEXTS)("a text with its %s is never a dot, and whole again with a fresh kernel", async (name, more) => {
    const calls = breakManifold(await getManifoldRuntime(), Infinity);
    const probe = letters(`${name}-probe`, more);
    const whole = drawn(viewState(), probe);
    expect(calls.calls, "it asks the kernel").toBeGreaterThan(0);
    for (const at of [1, 2, 3, Math.ceil(calls.calls / 2), calls.calls]) {
      forgetManifoldRuntime();
      for (let other = 0; other < 64; other += 1) manifoldBrokeOn(`another ${other}`);
      breakManifold(await getManifoldRuntime(), at);
      // Not seen before: the back text inside an outline is kept once it is worked out.
      const shape = letters(`${name}-${at}`, { ...more, height: probe.height + at / 100 });
      const state = viewState();
      expect(wide(state, shape), `broken at call ${at}`).toBeGreaterThan(3);
      await freshKernel();
      expect(drawn(state, shape).split(":")[0], `broken at call ${at}`).toBe(whole.split(":")[0]);
      clearUnplacedMeshCache();
      forgetManifoldRuntime();
      breakManifold(await getManifoldRuntime(), at);
      let mesh: ReturnType<typeof meshForShape> | null = null;
      const before = manifoldFaults();
      try { mesh = meshForShape(shape); } catch { /* told as a memory fault */ }
      // The fill of a back text has no plain form: it says so, a worker's answer with a dot in it went into the file.
      if (shape.textBackFill) expect(mesh === null || manifoldFaults() === before, `for the export, broken at call ${at}`).toBe(true);
      if (mesh) expect(Math.max(...mesh.vertices.map(([x]) => x)) - Math.min(...mesh.vertices.map(([x]) => x)), `for the export, broken at call ${at}`).toBeGreaterThan(shape.textBackFill ? 1 : 5);
    }
  });

  it("the fill of a back text that broke the kernel is told, not measured as a dot", async () => {
    const fill = { ...TEXTS[4][1], textStroke: { width: 3.4, align: "outside", join: "round", cap: "round" } } as Partial<WorkplaneShape>;
    breakManifold(await getManifoldRuntime(), 1);
    expect(() => meshForShape(letters("told", fill))).toThrow("memory access out of bounds");
    await freshKernel();
    const across = (mesh: ReturnType<typeof meshForShape>) => Math.max(...mesh.vertices.map(([x]) => x)) - Math.min(...mesh.vertices.map(([x]) => x));
    expect(across(meshForShape(letters("told", fill)))).toBeGreaterThan(1);
  });

  it.each([["line", TEXTS[0][1], 3], ["fill of a back text", TEXTS[4][1], 3]] as Array<[string, Partial<WorkplaneShape>, number]>)("its loose parts are counted without an error, anew with a fresh kernel, and break no more than two: a text with its %s", async (name, more, parts) => {
    const of = (width: number) => letters(`parts-${name}`, { ...more, textStroke: { ...more.textStroke!, width } });
    const once = of(3.61);
    breakManifold(await getManifoldRuntime(), 1);
    expect(separablePartCount(once)).toBe(2);
    await freshKernel();
    expect(separablePartCount(once)).toBe(parts);
    // The editor counts again whenever a kernel arrives: one that breaks each time must not go on for ever.
    const ever = of(3.62);
    const faults = manifoldFaults();
    const broken = new Set<unknown>();
    for (let round = 0; round < 5; round += 1) {
      const runtime = await getManifoldRuntime();
      if (!broken.has(runtime)) breakManifold(runtime, 1);
      broken.add(runtime);
      expect(separablePartCount({ ...ever })).toBe(2);
      await freshKernel();
    }
    expect(manifoldFaults()).toBe(faults + 2);
  });

  /* Antigravity's third round: what the page measures while it draws threw out of the drawing, or lost one kernel after the other. */
  it.each([["line", TEXTS[0][1]], ["fill of a back text", TEXTS[4][1]]] as Array<[string, Partial<WorkplaneShape>]>)("is measured for the view without an error, and breaks no more than two kernels: a text with its %s", async (name, more) => {
    const axes = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)] as const;
    const box = canonicalizeShape({ id: "beside", name: "beside", kind: "box", color: "#d41721", x: 60, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 } as WorkplaneShape);
    const groups = new Map<string, WorkplaneShape>();
    const views: Array<[string, (text: WorkplaneShape) => number]> = [
      ["reach", (text) => { const { min, max } = measuredShapeExtent({ ...text, rotation: 30 }, ...axes, new THREE.Vector3()); return max.x - min.x; }],
      ["footprint", (text) => shapeMeshFootprint({ ...text })?.outlineD.length ?? 0],
      ["footprint in a bundle", (text) => shapeMeshFootprint({ ...groups.get(text.id)!, id: `shown-${text.id}`, groupedShapes: groups.get(text.id)!.groupedShapes!.map((part) => ({ ...part, hidden: false })) })?.outlineD.length ?? 0],
      ["hidden part", (text) => wide(viewState(), { ...groups.get(text.id)!, id: `hidden-${text.id}` })],
    ];
    for (const [index, [view, measure]] of views.entries()) {
      await getManifoldRuntime();
      const text = letters(`${name}-${view}`, { ...more, textStroke: { ...more.textStroke!, width: 3.8 + index / 100 } });
      // Put together with plain letters: worked out once, the back text asks the kernel no more.
      const group = groupedShape([{ ...letters(text.id, {}), hidden: true }, box])!;
      groups.set(text.id, { ...group, groupedShapes: group.groupedShapes!.map((part) => (part.kind === "text" ? { ...part, ...more, textStroke: text.textStroke } : part)) });
      forgetManifoldRuntime();
      const faults = manifoldFaults();
      const broken = new Set<unknown>();
      for (let round = 0; round < 5; round += 1) {
        const runtime = await getManifoldRuntime();
        if (!broken.has(runtime)) breakManifold(runtime, 1);
        broken.add(runtime);
        expect(measure(text), `${view}, round ${round}`).toBeGreaterThan(3);
        await freshKernel();
      }
      expect(manifoldFaults(), view).toBe(faults + 2);
      // What is made of it still fails instead of taking the stand-in.
      forgetManifoldRuntime();
      breakManifold(await getManifoldRuntime(), 1);
      expect(() => meshForShape(letters("made", { ...more, textStroke: { ...more.textStroke!, width: 3.9 + index / 100 } })), view).toThrow();
      await freshKernel();
    }
  });

  /* Antigravity's fourth round. */
  it.each([["line", TEXTS[0][1]], ["fill of a back text", TEXTS[4][1]]] as Array<[string, Partial<WorkplaneShape>]>)("a stand-in measured for the view is not what is aligned or placed: a text with its %s", async (name, more) => {
    const text = letters(`aligned-${name}`, { ...more, textStroke: { ...more.textStroke!, width: 4.21 } });
    const wideOf = (box: { minX: number; maxX: number }) => box.maxX - box.minX;
    // Twice: a third kernel is not asked any more, and a break laid for it would wait for the next one who does.
    for (let round = 0; round < 2; round += 1) {
      breakManifold(await getManifoldRuntime(), 1);
      expect(wideOf(measuredForView(() => alignBounds(text)))).toBeGreaterThan(3);
      await freshKernel();
    }
    const shown = wideOf(measuredForView(() => alignBounds(text)));
    clearUnplacedMeshCache();
    const made = wideOf(alignBounds(text));
    expect(made).toBeCloseTo(wideOf(boundsForShapes([{ ...text }])), 6);
    expect(Math.abs(made - shown)).toBeGreaterThan(0.5);
  });

  it("a body the kernel breaks on leaves the others measured whole", async () => {
    const more = TEXTS[0][1];
    const bad = letters("bad", { ...more, textStroke: { ...more.textStroke!, width: 4.31 } });
    const good = letters("good", { ...more, textStroke: { ...more.textStroke!, width: 4.32 } });
    await getManifoldRuntime();
    const whole = boundsForShapes([{ ...good }]);
    // Twice: a third kernel is not asked any more, and a break laid for it would wait for the next one who does.
    for (let round = 0; round < 2; round += 1) {
      clearUnplacedMeshCache();
      breakManifold(await getManifoldRuntime(), 1);
      measuredForView(() => boundsForShapes([bad]));
      await freshKernel();
    }
    const faults = manifoldFaults();
    clearUnplacedMeshCache();
    const both = measuredForView(() => [boundsForShapes([bad]), boundsForShapes([good])]);
    expect(both[1]).toEqual(whole);
    expect(manifoldFaults()).toBe(faults);
  });

  it("the paint panel asks about a painted text without an error, and breaks no more than two kernels", async () => {
    const more = TEXTS[0][1];
    const stroke = paintStrokeAt(box10(), new THREE.Vector3(0, 10, 0), new THREE.Vector3(0, 1, 0), { ...DEFAULT_PAINT_TOOL, mode: "circle" })!;
    const text = { ...letters("panel", { ...more, textStroke: { ...more.textStroke!, width: 4.41 } }), paint: [stroke] } as WorkplaneShape;
    const faults = manifoldFaults();
    const broken = new Set<unknown>();
    for (let round = 0; round < 5; round += 1) {
      clearUnplacedMeshCache();
      clearPaintedMeshCache();
      const runtime = await getManifoldRuntime();
      if (!broken.has(runtime)) breakManifold(runtime, 1);
      broken.add(runtime);
      expect(() => paintColoursWholeFaces(text)).not.toThrow();
      await freshKernel();
    }
    expect(manifoldFaults()).toBeLessThanOrEqual(faults + 2);
    expect(manifoldFaults()).toBeGreaterThan(faults);
  });

  /* Antigravity's fifth round: what is stored went by a stand-in, or took it where the kernel broke. */
  const clamp = (id: string) => canonicalizeShape({ ...shapes.find((entry) => entry.kind === "pipeClamp")!, id, x: 0, z: 0, pipeClampDiameter2: 20 } as WorkplaneShape);
  const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)] as const;

  it("what is measured to be stored fails with the kernel, for a clamp for two pipes as for a text on a tilted workplane", async () => {
    const tilted = { x: { x: 1, y: 0, z: 0 }, y: { x: 0, y: Math.SQRT1_2, z: Math.SQRT1_2 }, z: { x: 0, y: -Math.SQRT1_2, z: Math.SQRT1_2 } };
    const line = letters("stored", { ...TEXTS[0][1], extrudeTwist: 30, rotationX: 45 });
    const ways: Array<[string, () => unknown]> = [
      ["clamp", () => madeToKeep(() => boundsForShapes([clamp("stored-clamp")]))],
      ["aligned on the plate", () => alignBounds({ ...line })],
      ["aligned on a tilted workplane", () => alignBounds({ ...line }, tilted)],
      ["reach", () => measuredShapesExtent([{ ...line }], ...AXES, new THREE.Vector3(), true)],
    ];
    for (const [name, measure] of ways) {
      clearUnplacedMeshCache();
      breakManifold(await getManifoldRuntime(), 1);
      expect(measure, name).toThrow();
      // Nor by the plain letters while the fresh one is on its way.
      expect(loadedManifoldRuntime(), name).toBeNull();
      expect(measure, name).toThrow();
      await freshKernel();
      expect(measure, name).not.toThrow();
    }
  });

  it("the reach shown for a text that broke two kernels is not the one stored", async () => {
    const text = letters("reach-stored", { ...TEXTS[0][1], textStroke: { ...TEXTS[0][1].textStroke!, width: 4.51 }, extrudeTwist: 30, rotationX: 45 });
    const wideOf = (toKeep: boolean) => { const { min, max } = measuredShapeExtent(text, ...AXES, new THREE.Vector3(), toKeep); return max.x - min.x; };
    const real = await getManifoldRuntime().then(() => wideOf(true));
    for (let round = 0; round < 2; round += 1) {
      clearUnplacedMeshCache();
      breakManifold(await getManifoldRuntime(), 1);
      wideOf(false);
      await freshKernel();
    }
    clearUnplacedMeshCache();
    expect(Math.abs(wideOf(false) - real)).toBeGreaterThan(0.5);
    expect(wideOf(true)).toBeCloseTo(real, 6);
  });

  it("a body too large for the bed is not given a plate by its stand-in", async () => {
    await getManifoldRuntime();
    const plate = { width: 400, depth: 400, plates: [] } as unknown as Parameters<typeof shapesOntoOwnPlates>[0];
    for (const body of [clamp("on-a-plate"), letters("on-a-plate-too", { ...TEXTS[0][1], textStroke: { ...TEXTS[0][1].textStroke!, width: 8 } })]) {
      const reach = (shape: WorkplaneShape) => { const box = boundsForShapes([shape]); return Math.hypot(box.maxX - box.minX, box.maxZ - box.minZ); };
      const bed = { width: reach(body) * 0.8, depth: reach(body) * 0.8, round: true };
      expect(shapesOntoOwnPlates(plate, [body], [body.id], bed), body.kind).toBeNull();
      clearUnplacedMeshCache();
      breakManifold(await getManifoldRuntime(), 1);
      expect(shapesOntoOwnPlates(plate, [{ ...body }], [body.id], bed), body.kind).toBeNull();
      await freshKernel();
    }
  });

  /* Antigravity's sixth round: the page went down where it measured a group with such a body, and some stand-ins still got through. */
  const inGroup = (id: string, part: WorkplaneShape, more: Partial<WorkplaneShape> = {}) => ({ ...groupedShape([part, box10()])!, id, ...more });

  it.each([["clamp", () => clamp("grouped-clamp")], ["line", () => letters("grouped-line", TEXTS[0][1])], ["back fill", () => letters("grouped-fill", TEXTS[4][1])]] as Array<[string, () => WorkplaneShape]>)("a group with a body that breaks the kernel is drawn, merged and asked for its lid without an error: %s", async (name, part) => {
    await getManifoldRuntime();
    const inner = inGroup(`inner-${name}`, part());
    const outer = inGroup(`outer-${name}`, inner, { multicolor: false });
    for (const missing of [false, true]) {
      clearUnplacedMeshCache();
      forgetGroupDisplayMeshes();
      breakManifold(await getManifoldRuntime(), 1);
      if (missing) dropBrokenManifoldRuntime();
      expect(() => { rebuildShapes(viewState(), [outer, inner], []); flushGroupDisplayMerges(); }, `${name} ${missing}`).not.toThrow();
      expect(() => madeToKeepOrNull(inner, () => lidGroupStretched(inner))).not.toThrow();
      await freshKernel();
    }
    expect(madeToKeepOrNull({ ...inner }, () => lidGroupStretched(inner))).toBe(false);
  });

  it("no stand-in gets into what is kept: a frame drawn before, dots given up for the view, a channel in a bevelled tag", async () => {
    const frame = canonicalizeShape({ ...shapes.find((entry) => entry.kind === "pictureFrame")!, id: "kept-frame" } as WorkplaneShape);
    const hung = { ...frame, pictureFrame: { ...frame.pictureFrame!, pictures: "joined" } } as WorkplaneShape;
    const dots = canonicalizeShape({ ...shapes.find((entry) => entry.kind === "braille")!, id: "kept-dots" } as WorkplaneShape);
    const cable = letters("kept-cable", { ...TEXTS[5][1], textStroke: undefined, bevel: 0.4 });
    for (const shape of [hung, dots, cable]) {
      await getManifoldRuntime();
      clearUnplacedMeshCache();
      const whole = meshForShape(shape).faces.length;
      for (let round = 0; round < 2; round += 1) {
        clearUnplacedMeshCache();
        breakManifold(await getManifoldRuntime(), 1);
        measuredForView(() => meshForShape(shape));
        // A frame kept as it was built asks the kernel for nothing: broken by another body then.
        try { loadedManifoldRuntime()?.Manifold.cube(1); } catch { /* broken */ }
        dropBrokenManifoldRuntime();
        measuredForView(() => meshForShape(shape));
        expect(() => madeToKeep(() => meshForShape(shape)), shape.id).toThrow();
        await freshKernel();
      }
      measuredForView(() => meshForShape(shape));
      expect(madeToKeep(() => meshForShape(shape)).faces.length, shape.id).toBe(whole);
    }
  });

  it("a task on the page tells of a stand-in instead of handing it on", async () => {
    const body = clamp("on-the-page");
    clearUnplacedMeshCache();
    breakManifold(await getManifoldRuntime(), 1);
    const before = standInsMade();
    meshForShape(body);
    expect(standInsMade()).toBe(before + 1);
    await freshKernel();
    clearUnplacedMeshCache();
    // Each new kernel breaks as well: nothing whole to hand on.
    const stop = onManifoldReady(() => { breakManifold(loadedManifoldRuntime()!, 1); });
    breakManifold(await getManifoldRuntime(), 1);
    await expect(faceReadPositionsOffThread({ ...body })).rejects.toThrow("memory access out of bounds");
    stop();
    forgetManifoldRuntime();
    await getManifoldRuntime();
    expect((await faceReadPositionsOffThread({ ...body })).length).toBeGreaterThan(0);
    const after = standInsMade();
    meshForShape({ ...body });
    expect(standInsMade()).toBe(after);
  });

  /* Antigravity's seventh round. */
  it("a task on the page uses the fresh kernel for a body the view gave up on, and makes whole what broke it once", async () => {
    const dots = canonicalizeShape({ ...shapes.find((entry) => entry.kind === "braille")!, id: "task-dots", text: "seven", brailleText: "seven" } as WorkplaneShape);
    for (const body of [dots, letters("task-line", TEXTS[0][1])]) {
      await getManifoldRuntime();
      const whole = (await faceReadPositionsOffThread(body)).length;
      for (let round = 0; round < 2; round += 1) {
        clearUnplacedMeshCache();
        // Dots are kept with the kernel that made them.
        forgetManifoldRuntime();
        breakManifold(await getManifoldRuntime(), 1);
        measuredForView(() => meshForShape(body));
      }
      // Whole, also where the view gave up on it before and left this one alone.
      forgetManifoldRuntime();
      await getManifoldRuntime();
      clearUnplacedMeshCache();
      expect((await faceReadPositionsOffThread({ ...body })).length, body.id).toBe(whole);
      // A filled text says itself that the kernel broke on it.
      if (body.kind === "text") continue;
      clearUnplacedMeshCache();
      forgetManifoldRuntime();
      breakManifold(await getManifoldRuntime(), 1);
      expect((await faceReadPositionsOffThread({ ...body })).length, body.id).toBe(whole);
    }
  });

  it("a task on the page is not told of another one's stand-in", async () => {
    const body = clamp("beside");
    const stop = onManifoldReady(() => { breakManifold(loadedManifoldRuntime()!, 1); });
    try {
      for (let round = 0; round < 2; round += 1) {
        clearUnplacedMeshCache();
        forgetManifoldRuntime();
        await getManifoldRuntime();
        const [bad, good, figures] = await Promise.allSettled([faceReadPositionsOffThread({ ...body }), buildGroupedShapeOffThread([box10(), { ...box10(), id: "eleven", x: 4 }], 100_000), overhangFiguresOffThread([box10()], 45)]);
        expect([bad.status, good.status, figures.status]).toEqual(["rejected", "fulfilled", "fulfilled"]);
      }
    } finally {
      stop();
      forgetManifoldRuntime();
    }
  });

  it("a mesh file and the estimate are written with whole bodies, or not at all", async () => {
    // Apart from each other: bodies in each other are joined, which makes them anew.
    const design = [clamp("exported"), { ...letters("exported-letters", {}), x: 200 }];
    await getManifoldRuntime();
    const size = (await meshExportFileOffThread(design, "stl", "x")).bytes.length;
    const volume = await exportSolidVolumeOffThread(design);
    clearUnplacedMeshCache();
    forgetManifoldRuntime();
    breakManifold(await getManifoldRuntime(), 1);
    expect((await meshExportFileOffThread(design.map((shape) => ({ ...shape })), "stl", "x")).bytes.length).toBe(size);
    clearUnplacedMeshCache();
    forgetManifoldRuntime();
    breakManifold(await getManifoldRuntime(), 1);
    expect(await exportSolidVolumeOffThread(design.map((shape) => ({ ...shape })))).toEqual(volume);
    const stop = onManifoldReady(() => { breakManifold(loadedManifoldRuntime()!, 1); });
    try {
      clearUnplacedMeshCache();
      forgetManifoldRuntime();
      await getManifoldRuntime();
      await expect(meshExportFileOffThread(design.map((shape) => ({ ...shape })), "stl", "x")).rejects.toThrow("out of bounds");
      await expect(exportSolidVolumeOffThread(design.map((shape) => ({ ...shape })))).rejects.toThrow("out of bounds");
    } finally {
      stop();
      forgetManifoldRuntime();
    }
  });

  it("the panels' measuring of a selected body throws at no call of the kernel", async () => {
    const parts = ["pictureFrame", "brick", "cagedLadder", "gratingPlatform", "entryStairs", "archPart"].map((kind) => shapes.find((entry) => entry.kind === kind)!);
    const bodies = [...parts, letters("panel-line", TEXTS[0][1]), letters("panel-fill", TEXTS[4][1])];
    for (const body of bodies) {
      const group = inGroup(`panel-${body.id}`, body);
      const asks: Array<[string, () => unknown]> = [["colours", () => colorSplitSource([group].map(coloredGroupAsPaintedBody))], ["holes", () => groupRoundHoles(group)], ["blend", () => widestRadiusOfBlend(group)], ["layers", () => textLayerStack(group)]];
      if (body.kind === "pictureFrame") asks.push(["size", () => pictureFrameNaturalSize({ ...body.pictureFrame!, margin: undefined } as typeof body.pictureFrame)]);
      for (const [name, ask] of asks) for (const at of [1, 2, 3]) {
        clearUnplacedMeshCache();
        breakManifold(await getManifoldRuntime(), at);
        expect(() => measuredForView(ask), `${body.id} ${name} ${at}`).not.toThrow();
        forgetManifoldRuntime();
      }
    }
  });

  /* Antigravity's eighth round, and what a look through every measuring hook found beside it. */
  it("a task called off while the fresh kernel is on its way is not made", async () => {
    forgetManifoldRuntime();
    breakManifold(await getManifoldRuntime(), 1);
    measuredForView(() => meshForShape(clamp("called-off")));
    forgetManifoldRuntime();
    let made = 0;
    // Its size is read by whoever builds it.
    const watched = new Proxy(clamp("watched"), { get: (target, key) => { if (key === "pipeClampWall") made += 1; return Reflect.get(target, key); } });
    const controller = new AbortController();
    void overhangFiguresOffThread([watched, letters("beside-it", {})], 45, controller.signal);
    await Promise.resolve();
    await Promise.resolve();
    controller.abort();
    await getManifoldRuntime();
    expect((await overhangFiguresOffThread([box10(), letters("after-it", {})], 45))).toBeTruthy();
    expect(made).toBe(0);
    void overhangFiguresOffThread([watched, letters("beside-it", {})], 45);
    await overhangFiguresOffThread([box10(), letters("after-that", {})], 45);
    expect(made).toBeGreaterThan(0);
  });

  it("a hole pattern that asks the kernel says so, so Create waits for it instead of leaving the top layer out", async () => {
    const face = { workplane: { origin: { x: 0, y: 6, z: 0 }, normal: { x: 0, y: 1, z: 0 }, xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 } }, outline: rectangleOutline(-30, -30, 30, 30), thickness: 6 } as PerforableFace;
    for (const patch of [{ topLayer: true }, { arrangement: "perimeter" }, { margin: 0, depth: null, edgeBorder: 3 }] as Array<Partial<HolePatternSettings>>) {
      const settings = normalizeHolePattern({ ...DEFAULT_HOLE_PATTERN, ...patch });
      forgetManifoldRuntime();
      const without = holePatternShapes(face, settings, "hole");
      await getManifoldRuntime();
      const whole = holePatternShapes(face, settings, "hole");
      const differs = without.holes.length !== whole.holes.length || Boolean(without.topLayer) !== Boolean(whole.topLayer) || Boolean(without.frame) !== Boolean(whole.frame);
      expect(holePatternAsksKernel(face, settings), JSON.stringify(patch)).toBe(differs);
      expect(whole.holes.length).toBeGreaterThan(0);
    }
    expect(holePatternAsksKernel(face, normalizeHolePattern(DEFAULT_HOLE_PATTERN))).toBe(false);
  });

  it("slanted dividers and a sketch's references are shown while the kernel breaks", async () => {
    const walls = [{ dir: "z", at: 20, from: 0, to: 40, slant: 5 }] as ShellDividerWall[];
    forgetManifoldRuntime();
    await getManifoldRuntime();
    expect(shellWallRoom(40, 40, walls, 2)!.compartments).toHaveLength(2);
    for (const at of [1, 2, 3, 4]) {
      forgetManifoldRuntime();
      breakManifold(await getManifoldRuntime(), at);
      expect(shellWallRoom(40, 40, walls, 2 + at / 100)!.compartments, `call ${at}`).toHaveLength(1);
      await freshKernel();
      expect(shellWallRoom(40, 40, walls, 2 + at / 100)!.compartments, `after call ${at}`).toHaveLength(2);
    }
    const plane = { origin: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 }, xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: -1, z: 0 } } as Parameters<typeof sketchReferenceShapeOnWorkplane>[1];
    for (const [name, fields] of TEXTS) for (const at of [1, 2]) {
      clearUnplacedMeshCache();
      forgetManifoldRuntime();
      breakManifold(await getManifoldRuntime(), at);
      expect(() => measuredForView(() => sketchReferenceShapeOnWorkplane(letters(`reference-${name}`, fields), plane, true)), `${name} ${at}`).not.toThrow();
    }
    forgetManifoldRuntime();
  });

  it("a painted text of spaces only is drawn and chosen as without paint", async () => {
    await getManifoldRuntime();
    const blank = { ...letters("blank", {}), text: "   " } as WorkplaneShape;
    const stroke = paintStrokeAt(box10(), new THREE.Vector3(0, 10, 0), new THREE.Vector3(0, 1, 0), DEFAULT_PAINT_TOOL)!;
    const painted = { ...blank, paint: [stroke] } as WorkplaneShape;
    for (const chosen of [false, true]) {
      let corners = 0;
      createShapeObject(painted, chosen).traverse((node) => { corners += (node as THREE.Mesh).isMesh ? (node as THREE.Mesh).geometry.getAttribute("position")?.count ?? 0 : 0; });
      let plain = 0;
      createShapeObject(blank, chosen).traverse((node) => { plain += (node as THREE.Mesh).isMesh ? (node as THREE.Mesh).geometry.getAttribute("position")?.count ?? 0 : 0; });
      expect(corners).toBe(plain);
    }
  });

  it("a back text that breaks each kernel is not fitted for ever: its layer is read from the tag anew each time", async () => {
    const tag = letters("fitted", { ...TEXTS[3][1], textStroke: { width: 3.71, align: "outside", join: "round", cap: "round" } });
    forgetManifoldRuntime();
    const faults = manifoldFaults();
    const broken = new Set<unknown>();
    for (let round = 0; round < 5; round += 1) {
      const runtime = await getManifoldRuntime();
      if (!broken.has(runtime)) breakManifold(runtime, 1);
      broken.add(runtime);
      expect(textBackFit(runtime, { ...tag, x: round, color: `#00000${round}` })).toEqual({ clipped: false });
      await freshKernel();
    }
    expect(manifoldFaults()).toBe(faults + 2);
  });

  it.each(TEXTS)("a text with its %s whose very first call breaks the kernel is no dot", async (name, more) => {
    // Another line each: a back text once worked out for an outline asks the kernel no more.
    const shape = letters(`${name}-first`, { ...more, ...(more.textStroke ? { textStroke: { ...more.textStroke, width: 3.21 } } : {}) });
    breakManifold(await getManifoldRuntime(), 1);
    const faults = manifoldFaults();
    expect(wide(viewState(), shape)).toBeGreaterThan(3);
    expect(manifoldFaults()).toBe(faults + 1);
    await freshKernel();
  });

  it("a text whose fill broke two kernels stands there in its plain letters", async () => {
    const shape = letters("twice", TEXTS[0][1]);
    const state = viewState();
    for (let round = 0; round < 3; round += 1) {
      forgetManifoldRuntime();
      if (round < 2) breakManifold(await getManifoldRuntime(), 1);
      else await getManifoldRuntime();
      expect(wide(state, shape)).toBeGreaterThan(5);
      await freshKernel();
    }
  });

  it("the properties of a text ask a kernel that breaks and get no error", async () => {
    const back = { ...TEXTS[3][1], height: 4 };
    const edge = { textEdge: { kind: "chamfer", size: 0.4, side: "bottom" } } as Partial<WorkplaneShape>;
    const asks: Array<[string, Partial<WorkplaneShape>, (runtime: ManifoldToplevel, shape: WorkplaneShape) => unknown, unknown]> = [
      ["textBackFit", back, textBackFit, { clipped: false }],
      ["textEdgePieceLetters", edge, (runtime, shape) => textEdgePieceLetters(runtime, shape, [0]), ""],
      ["textEdgeFootFloats", edge, (_, shape) => textEdgeFootFloats(shape), null],
    ];
    for (const [name, more, ask, nothing] of asks) {
      forgetManifoldRuntime();
      const calls = breakManifold(await getManifoldRuntime(), Infinity);
      const wanted = ask(loadedManifoldRuntime()!, letters(`${name}-whole`, { ...more, text: "Cd" }));
      expect(calls.calls, name).toBeGreaterThan(1);
      for (let at = 1; at <= Math.min(calls.calls, 12); at += 1) {
        const faults = manifoldFaults();
        forgetManifoldRuntime();
        breakManifold(await getManifoldRuntime(), at);
        const shape = letters(`${name}-${at}`, { ...more, text: `C${"defghijklmnop"[at]}` });
        expect(ask(loadedManifoldRuntime()!, shape), `${name}, broken at call ${at}`).toEqual(nothing);
        expect(manifoldFaults(), name).toBe(faults + 1);
        await freshKernel();
        expect(typeof ask(loadedManifoldRuntime()!, shape), name).toBe(typeof wanted);
      }
    }
  });

  it("lets every other error through", async () => {
    await getManifoldRuntime();
    expect(() => drawnWithManifold("wrong", () => { throw new TypeError("wrong"); })).toThrow("wrong");
    expect(loadedManifoldRuntime()).not.toBeNull();
  });
});
