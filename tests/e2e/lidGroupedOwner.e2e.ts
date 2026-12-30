import { beforeAll, describe, expect, it, vi } from "vitest";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as THREE from "three";
import { historyStateAt, projectShapesFingerprint, type EditorHistoryEntry } from "@/lib/editorHistory";
import {
  isLidBox,
  lidBodyUp,
  lidChangePlan,
  lidGroupColours,
  lidGroupFlattened,
  lidGroupOwnParts,
  lidGroupPart,
  lidGroupWithBoxMetadata,
  lidOnOtherEndOnly,
  lidOnTop,
  lidSitsOnTop,
  lidToChange,
  lidsAllOnTop,
} from "@/lib/lidGroup";
import { createLocalId } from "@/lib/localIds";
import { sceneShape } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #3205: changing a lid on a box after grouping it with holes or a handle (case A),
 * ungrouping the outer group (case B), or adding holes into the ungrouped box group (case D),
 * plus hinged+magnets, plain plug, moved/turned outer group, rotationX=90 box, turned-over outer
 * group ("other end"), and one-step undo — all on the real OCCT + Manifold kernels.
 */

(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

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

let lidTool: typeof import("@/lib/lidTool");
let editorBooleans: typeof import("@/lib/editorBooleans");
let meshCore: typeof import("@/lib/editorMeshCore");

beforeAll(async () => {
  lidTool = await import("@/lib/lidTool");
  editorBooleans = await import("@/lib/editorBooleans");
  meshCore = await import("@/lib/editorMeshCore");
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

type Options = Parameters<typeof import("@/lib/lidTool").normalizeLidOptions>[0];
type Solid = import("@/lib/editorMeshCore").ManifoldSolid;

const build = (shapes: WorkplaneShape[]) => editorBooleans.buildGroupedShapeFromSelection(shapes, 250_000);

/** A hollowed 80 x 60 x 40 box (3 mm walls/floor, open at the top) built on the real kernel and marked as shelled. */
async function hollowedBox(id: string, extra: Partial<WorkplaneShape> = {}): Promise<WorkplaneShape> {
  const outer = sceneShape({ id: `${id}-outer`, name: "Box", kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, width: 80, depth: 60, height: 40 });
  const inner = sceneShape({ id: `${id}-inner`, name: "Cavity", kind: "box", color: "#d41721", x: 0, z: 0, elevation: 3, width: 74, depth: 54, height: 40, hole: true });
  const built = await build([outer, inner]);
  if (!built.group) throw new Error(built.failureNotice || "box build failed");
  const feature = { kind: "shell" as const, amount: 3, edgeCount: 0, openings: "top" as const };
  return canonicalizeShape({
    ...built.group,
    id,
    name: "Box",
    groupedShapes: undefined,
    groupOperation: undefined,
    edgeTreatments: [feature],
    edgeTreatmentHistory: [{
      id: `${id}-h`,
      createdAt: 1,
      feature,
      before: outer,
      appliedFrame: { x: 0, z: 0, elevation: 0, width: 80, depth: 60, height: 40, rotation: 0, rotationX: 0, rotationZ: 0, mirrorX: false, mirrorY: false, mirrorZ: false },
    }],
    ...extra,
  });
}

const floorHoles = () => [
  sceneShape({ id: "hole-left", name: "Hole L", kind: "cylinder", color: "#555", x: -15, z: 0, elevation: -5, width: 8, depth: 8, height: 20, hole: true }),
  sceneShape({ id: "hole-right", name: "Hole R", kind: "cylinder", color: "#555", x: 15, z: 0, elevation: -5, width: 8, depth: 8, height: 20, hole: true }),
];

/** Makes a lid on `target` the way LayerlingEditor's `makeLid` does (slide grooves, hinge, magnets, or plain). */
async function makeInitialLid(target: WorkplaneShape, given: Options) {
  const options = lidTool.normalizeLidOptions(given);
  const result = await lidTool.lidForShapes([target], options);
  if (!result.lid) throw new Error(result.error);
  const posts = [
    ...(result.magnets?.posts ?? []),
    ...(result.hinge ? [result.hinge.knuckles] : []),
  ];
  const pockets = [
    ...(result.magnets?.pockets ?? []),
    ...(result.hinge?.cuts ? [result.hinge.cuts] : []),
    ...(result.slide ? [result.slide.cuts] : []),
  ];
  let body = target;
  if (posts.length || pockets.length) {
    const grouped = await lidTool.groupedWithMagnets([target], { posts, pockets }, build);
    if (!grouped.group) throw new Error(grouped.failureNotice || "lid group failed");
    body = canonicalizeShape(lidGroupWithBoxMetadata(target, { ...grouped.group, groupOperation: "group", name: target.name }));
  }
  const loose = [...(result.hinge?.pin ? [result.hinge.pin] : [])];
  const lid: WorkplaneShape = canonicalizeShape({
    ...result.lid,
    lidFor: { body: body.id, options: { ...options }, parts: loose.map((p) => p.id), up: lidBodyUp(body) },
  });
  return { body, lid, loose };
}

/**
 * Runs the editor's changeLid -> withLidsRemade flow on `shapes` for `target`: resolves the existing lid
 * via `lidToChange` (and once `lidChangePlan` exists, flattens nested groups as `changeLid` does).
 */
async function changeLidInScene(shapes: WorkplaneShape[], target: WorkplaneShape, given: Options) {
  const plan = lidChangePlan(shapes, target);
  if (!plan) return { ok: false as const, error: "no lid to change" };
  if ("refused" in plan) return { ok: false as const, error: plan.errorKey };
  const { lid: old, bare, from, isBox } = plan;
  const source = from ?? target;
  const options = lidTool.normalizeLidOptions(given);
  const own = lidGroupOwnParts(source, isBox ?? isLidBox);
  const alone = (of: WorkplaneShape): WorkplaneShape => ({ ...of, id: createLocalId(`${of.id}-body`), hidden: false, pinnedSizes: undefined, pinnedSelections: undefined });
  const withOwn = async (of: WorkplaneShape, parts: WorkplaneShape[]) => {
    const built = await build(parts);
    if (!built.group) throw new Error(built.failureNotice || "withOwn failed");
    return canonicalizeShape({
      ...lidGroupWithBoxMetadata(source.hidden ? { ...of, hidden: true } : of, { ...built.group, groupOperation: "group", id: of.id, name: of.name }),
      pinnedSelections: of.pinnedSelections,
      ...lidGroupColours(source),
    });
  };
  let body = bare;
  if (own.parts.length && !own.lidParts) {
    body = await withOwn(bare, [alone(bare), ...own.parts]);
  }
  const inner: WorkplaneShape = { ...body, id: createLocalId(`${body.id}-body`), hidden: false, pinnedSizes: undefined, pinnedSelections: undefined };
  const made = await makeInitialLid(inner, options);
  const hasNewLidParts = made.body.id !== inner.id;
  const grouped = hasNewLidParts ? canonicalizeShape({ ...made.body, id: body.id, name: body.name }) : null;
  let finalBody = grouped ?? body;
  let remadeUp = made.lid.lidFor!.up;
  if (own.parts.length && (own.lidParts || hasNewLidParts)) {
    const parts = hasNewLidParts ? editorBooleans.restoreGroupedChildren(finalBody) : [alone(finalBody)];
    finalBody = await withOwn(finalBody, own.lidParts ? [...parts, ...own.parts] : lidGroupFlattened(parts));
    remadeUp = lidBodyUp(finalBody);
  }
  const newLid: WorkplaneShape = canonicalizeShape({
    ...made.lid,
    id: old.id,
    name: old.name,
    color: old.color,
    lidFor: { ...made.lid.lidFor!, body: finalBody.id, up: remadeUp },
  });
  const gone = new Set(old.lidFor?.parts ?? []);
  const next = [
    ...shapes.filter((s) => !gone.has(s.id)).map((s) => (s.id === old.id ? newLid : s.id === target.id ? finalBody : s)),
    ...made.loose,
  ];
  return { ok: true as const, shapes: next, body: finalBody, lid: newLid };
}

function solidOf(runtime: Awaited<ReturnType<typeof import("@/lib/editorMeshCore").getManifoldRuntime>>, shapes: readonly WorkplaneShape[], created: Solid[]) {
  const solid = editorBooleans.targetsToManifoldSolid(runtime, shapes, created);
  if (!solid) throw new Error("failed to build manifold solid");
  return solid;
}

/** Measures solid volume inside an axis-aligned probe box `[x0..x1, y0..y1, z0..z1]`. */
function volumeInBox(
  runtime: Awaited<ReturnType<typeof import("@/lib/editorMeshCore").getManifoldRuntime>>,
  solid: Solid,
  from: [number, number, number],
  to: [number, number, number],
  created: Solid[],
) {
  const probe = runtime.Manifold.cube([to[0] - from[0], to[1] - from[1], to[2] - from[2]]).translate(from);
  const common = solid.intersect(probe);
  created.push(probe, common);
  return common.volume();
}

describe("lid owner resolution and remaking across grouping/ungrouping (Discussion #3205, real kernels)", () => {
  it("case A: slide-in lid back -> front after grouping box with two floor holes, preserving holes and metadata", async () => {
    const runtime = await meshCore.getManifoldRuntime();
    const created: Solid[] = [];
    try {
      const box = await hollowedBox("box-a");
      const init = await makeInitialLid(box, { type: "slide", slideSide: "back" });
      const holes = floorHoles();
      const grouped = await build([init.body, ...holes]);
      if (!grouped.group) throw new Error(grouped.failureNotice);
      const outer = canonicalizeShape({
        ...grouped.group,
        groupOperation: "group",
        name: "My Box",
        color: "#2266aa",
        listFolder: "folder-1",
        rotationPivot: [0.1, 0, 0.05],
      });
      const scene = [outer, init.lid];

      expect(lidOnTop(scene, outer)?.id).toBe(init.lid.id);
      const changed = await changeLidInScene(scene, outer, { type: "slide", slideSide: "front" });
      expect(changed.ok).toBe(true);
      if (!changed.ok) return;

      // Reference: fresh box + slide front + same two floor holes.
      const refInit = await makeInitialLid(await hollowedBox("ref-a"), { type: "slide", slideSide: "front" });
      const refGroup = (await build([refInit.body, ...floorHoles()])).group!;
      const bodySolid = solidOf(runtime, [changed.body], created);
      const refSolid = solidOf(runtime, [refGroup], created);
      expect(bodySolid.volume()).toBeCloseTo(refSolid.volume(), 0);

      // Both floor holes still go right through the 3 mm floor (volume at hole centres = 0).
      expect(volumeInBox(runtime, bodySolid, [-17, 0, -2], [-13, 4, 2], created)).toBeLessThan(0.01);
      expect(volumeInBox(runtime, bodySolid, [13, 0, -2], [17, 4, 2], created)).toBeLessThan(0.01);
      // Old back slot is gone (back rim top 1.5 mm is solid ~90 mm³), new front slot is open (front rim top cut out).
      expect(volumeInBox(runtime, bodySolid, [-10, 38.5, -30], [10, 40, -27], created)).toBeGreaterThan(80);
      expect(volumeInBox(runtime, bodySolid, [-10, 38.5, 27], [10, 40, 30], created)).toBeLessThan(0.01);
      // Metadata preserved & single lid updated in place.
      expect(changed.body).toMatchObject({ id: outer.id, name: "My Box", color: "#2266aa", listFolder: "folder-1", rotationPivot: [expect.closeTo(0.1, 3), expect.closeTo(0, 3), expect.closeTo(0.05, 3)] });
      expect(changed.lid.lidFor?.body).toBe(outer.id);
      expect(changed.shapes.filter((s) => s.lidFor)).toHaveLength(1);
    } finally {
      Array.from(new Set(created)).forEach((s) => s.delete?.());
    }
  }, 180_000);

  it("case B & D: ungrouping the outer group, and adding holes into the ungrouped box group, both change the lid in place", async () => {
    const runtime = await meshCore.getManifoldRuntime();
    const created: Solid[] = [];
    try {
      const box = await hollowedBox("box-bd");
      const init = await makeInitialLid(box, { type: "slide", slideSide: "back" });
      const outer = canonicalizeShape({ ...(await build([init.body, ...floorHoles()])).group!, groupOperation: "group" });
      const ungrouped = editorBooleans.restoreGroupedChildren(outer);
      const boxGroup = ungrouped.find((s) => !s.hole)!;
      const looseHoles = ungrouped.filter((s) => s.hole);

      // Case B: change lid on ungrouped boxGroup.
      const sceneB = [boxGroup, ...looseHoles, init.lid];
      expect(lidOnTop(sceneB, boxGroup)?.id).toBe(init.lid.id);
      const resB = await changeLidInScene(sceneB, boxGroup, { type: "slide", slideSide: "front" });
      expect(resB.ok).toBe(true);
      if (!resB.ok) return;
      const refFront = await makeInitialLid(await hollowedBox("ref-b"), { type: "slide", slideSide: "front" });
      expect(solidOf(runtime, [resB.body], created).volume()).toBeCloseTo(solidOf(runtime, [refFront.body], created).volume(), 0);
      expect(resB.lid.lidFor?.body).toBe(boxGroup.id);

      // Case D: add loose holes into the ungrouped boxGroup (before changing lid), then change lid.
      const boxGroupParts = editorBooleans.restoreGroupedChildren(boxGroup);
      const withAdded = canonicalizeShape({ ...(await build([...boxGroupParts, ...looseHoles])).group!, id: boxGroup.id, groupOperation: "group", name: boxGroup.name });
      const sceneD = [withAdded, init.lid];
      expect(lidOnTop(sceneD, withAdded)?.id).toBe(init.lid.id);
      const resD = await changeLidInScene(sceneD, withAdded, { type: "slide", slideSide: "front" });
      expect(resD.ok).toBe(true);
      if (!resD.ok) return;
      const refD = (await build([refFront.body, ...floorHoles()])).group!;
      const solidD = solidOf(runtime, [resD.body], created);
      expect(solidD.volume()).toBeCloseTo(solidOf(runtime, [refD], created).volume(), 0);
      expect(volumeInBox(runtime, solidD, [-17, 0, -2], [-13, 4, 2], created)).toBeLessThan(0.01);
      expect(volumeInBox(runtime, solidD, [-10, 38.5, -30], [10, 40, -27], created)).toBeGreaterThan(80);
      expect(volumeInBox(runtime, solidD, [-10, 38.5, 27], [10, 40, 30], created)).toBeLessThan(0.01);
    } finally {
      Array.from(new Set(created)).forEach((s) => s.delete?.());
    }
  }, 180_000);

  it("handles hinged lid with magnets, plain plug lid, solid handle, moved/turned outer group, rotationX=90, turned-over outer group, and single-step undo", async () => {
    const runtime = await meshCore.getManifoldRuntime();
    const created: Solid[] = [];
    try {
      // 1. Hinged lid with magnets grouped with holes -> change hingeSide back -> left.
      const hingedBox = await hollowedBox("box-hm");
      const hinged = await makeInitialLid(hingedBox, { type: "plug", hinge: true, hingeSide: "back", magnets: true, twoCorners: true, thickness: 4 });
      const hingedOuter = canonicalizeShape({ ...(await build([hinged.body, ...floorHoles()])).group!, groupOperation: "group" });
      const hingedScene = [hingedOuter, hinged.lid, ...hinged.loose];
      const hingedRes = await changeLidInScene(hingedScene, hingedOuter, { type: "plug", hinge: true, hingeSide: "left", magnets: true, twoCorners: true, thickness: 4 });
      expect(hingedRes.ok).toBe(true);
      if (!hingedRes.ok) return;
      const hingedRef = (await build([(await makeInitialLid(await hollowedBox("ref-hm"), { type: "plug", hinge: true, hingeSide: "left", magnets: true, twoCorners: true, thickness: 4 })).body, ...floorHoles()])).group!;
      const hingedSolid = solidOf(runtime, [hingedRes.body], created);
      expect(hingedSolid.volume()).toBeCloseTo(solidOf(runtime, [hingedRef], created).volume(), 0);
      expect(volumeInBox(runtime, hingedSolid, [-17, 0, -2], [-13, 4, 2], created)).toBeLessThan(0.01);

      // 2. Plain plug lid (adds nothing to box) grouped with holes -> changed to plug with thicker plate & then slide.
      const plugBox = await hollowedBox("box-plug");
      const plugInit = await makeInitialLid(plugBox, { type: "plug", thickness: 3 });
      expect(plugInit.body.id).toBe(plugBox.id); // nothing added to box
      const plugOuter = canonicalizeShape({ ...(await build([plugInit.body, ...floorHoles()])).group!, groupOperation: "group" });
      const plugChanged = await changeLidInScene([plugOuter, plugInit.lid], plugOuter, { type: "slide", slideSide: "front" });
      expect(plugChanged.ok).toBe(true);
      if (!plugChanged.ok) return;
      const plugRef = (await build([(await makeInitialLid(await hollowedBox("ref-plug"), { type: "slide", slideSide: "front" })).body, ...floorHoles()])).group!;
      expect(solidOf(runtime, [plugChanged.body], created).volume()).toBeCloseTo(solidOf(runtime, [plugRef], created).volume(), 0);

      // 3. Moved and turned outer group + solid handle as own part.
      const handleBox = await hollowedBox("box-handle");
      const handleInit = await makeInitialLid(handleBox, { type: "slide", slideSide: "back" });
      const handle = sceneShape({ id: "own-handle", name: "Handle", kind: "box", color: "#00aa55", x: 43, z: 0, elevation: 15, width: 6, depth: 16, height: 8 });
      const handleOuterRaw = canonicalizeShape({ ...(await build([handleInit.body, handle, ...floorHoles()])).group!, groupOperation: "group", multicolor: true });
      const handleOuter = canonicalizeShape({ ...handleOuterRaw, x: 35, z: -20, rotation: 35 });
      const handleRes = await changeLidInScene([handleOuter, handleInit.lid], handleOuter, { type: "slide", slideSide: "front" });
      expect(handleRes.ok).toBe(true);
      if (!handleRes.ok) return;
      expect(handleRes.body.multicolor).toBe(true);
      const handleRefBase = canonicalizeShape({ ...(await build([(await makeInitialLid(await hollowedBox("ref-h"), { type: "slide", slideSide: "front" })).body, handle, ...floorHoles()])).group!, groupOperation: "group" });
      const handleRef = canonicalizeShape({ ...handleRefBase, x: handleRefBase.x + 35, z: handleRefBase.z - 20, rotation: 35 });
      expect(solidOf(runtime, [handleRes.body], created).volume()).toBeCloseTo(solidOf(runtime, [handleRef], created).volume(), 0);
      // Verify the rotated floor hole at (-15, 0) rotated by 35 deg around outer centre still goes through!
      const rad = THREE.MathUtils.degToRad(35);
      const dx = -15 - handleOuterRaw.x;
      const dz = 0 - handleOuterRaw.z;
      const hx = handleOuter.x + dx * Math.cos(rad) + dz * Math.sin(rad);
      const hz = handleOuter.z - dx * Math.sin(rad) + dz * Math.cos(rad);
      expect(volumeInBox(runtime, solidOf(runtime, [handleRes.body], created), [hx - 1.5, 0, hz - 1.5], [hx + 1.5, 4, hz + 1.5], created)).toBeLessThan(0.01);

      // 4. Box turned with rotationX = 90 before its lid was made, then grouped with holes.
      const rawSide = sceneShape({ id: "side-outer", name: "Box", kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, width: 80, depth: 40, height: 60 });
      const sideCavity = sceneShape({ id: "side-inner", name: "Cavity", kind: "box", color: "#d41721", x: 0, z: 3, elevation: 3, width: 74, depth: 40, height: 54, hole: true });
      const sideBuilt = (await build([rawSide, sideCavity])).group!;
      const sideFeature = { kind: "shell" as const, amount: 3, edgeCount: 0, openings: "front" as const };
      // Rotated -90 around X so the open front (+Z) points straight up (+Y)!
      const turnedBox = canonicalizeShape({
        ...sideBuilt, id: "turned-box", name: "Box", groupedShapes: undefined, groupOperation: undefined,
        rotationX: 90,
        edgeTreatments: [sideFeature], edgeTreatmentHistory: [{ feature: sideFeature, before: rawSide }],
      });
      // Actually with rotationX=90, -Z goes to +Y, so put cavity open on -Z (back) so rotationX=90 puts opening at +Y!
      const backCavity = sceneShape({ id: "back-inner", name: "Cavity", kind: "box", color: "#d41721", x: 0, z: -3, elevation: 3, width: 74, depth: 40, height: 54, hole: true });
      const backBuilt = (await build([rawSide, backCavity])).group!;
      const rot90Box = canonicalizeShape({
        ...backBuilt, id: "rot90-box", name: "Box", groupedShapes: undefined, groupOperation: undefined,
        rotationX: 90, elevation: 0,
        edgeTreatments: [{ kind: "shell", amount: 3, edgeCount: 0, openings: "back" }],
        edgeTreatmentHistory: [{
          id: "rot90-h",
          createdAt: 1,
          feature: { kind: "shell", amount: 3, edgeCount: 0, openings: "back" },
          before: rawSide,
          appliedFrame: { x: 0, z: 0, elevation: 0, width: 80, depth: 40, height: 60, rotation: 0, rotationX: 90, rotationZ: 0, mirrorX: false, mirrorY: false, mirrorZ: false },
        }],
      });
      const rot90Init = await makeInitialLid(rot90Box, { type: "plug", thickness: 3 });
      expect(rot90Init.lid.lidFor?.up).toEqual(lidBodyUp(rot90Box));
      const rot90Outer = canonicalizeShape({ ...(await build([rot90Init.body, ...floorHoles()])).group!, groupOperation: "group" });
      expect(lidOnTop([rot90Outer, rot90Init.lid], rot90Outer)?.id).toBe(rot90Init.lid.id);
      const rot90Changed = await changeLidInScene([rot90Outer, rot90Init.lid], rot90Outer, { type: "plug", thickness: 4 });
      expect(rot90Changed.ok).toBe(true);
      if (!rot90Changed.ok) return;
      // Remade lid's stored `up` MUST fit the resulting group afterwards!
      expect(lidSitsOnTop(rot90Changed.lid, rot90Changed.body)).toBe(true);
      expect(lidOnTop(rot90Changed.shapes, rot90Changed.body)?.id).toBe(rot90Changed.lid.id);
      // And turning the outer group over afterwards counts as "the other end"!
      const flippedOuter = canonicalizeShape({ ...rot90Changed.body, rotationX: 180 });
      expect(lidSitsOnTop(rot90Changed.lid, flippedOuter)).toBe(false);
      expect(lidOnTop([flippedOuter, rot90Changed.lid], flippedOuter)).toBeUndefined();
      expect(lidOnOtherEndOnly([flippedOuter, rot90Changed.lid], flippedOuter)).toBe(true);
      expect(lidToChange([flippedOuter, rot90Changed.lid], flippedOuter)).toBeNull();

      // Also check turning an un-remade nested outer group over counts as "the other end".
      const flippedBeforeRemake = canonicalizeShape({ ...rot90Outer, rotationX: 180 });
      expect(lidOnOtherEndOnly([flippedBeforeRemake, rot90Init.lid], flippedBeforeRemake)).toBe(true);
      expect(lidOnTop([flippedBeforeRemake, rot90Init.lid], flippedBeforeRemake)).toBeUndefined();

      // 5. One undo step restores everything cleanly.
      const beforeScene = [handleOuter, handleInit.lid];
      const beforeFp = projectShapesFingerprint(beforeScene);
      const history: EditorHistoryEntry[] = [
        { shapes: beforeScene, selectedIds: [handleOuter.id], fingerprint: beforeFp, description: "Grouped", createdAt: 1 },
        { shapes: handleRes.shapes, selectedIds: [handleRes.lid.id], fingerprint: projectShapesFingerprint(handleRes.shapes), description: "Changed lid", createdAt: 2 },
      ];
      const undone = historyStateAt(history, 0)!;
      expect(projectShapesFingerprint(undone.shapes)).toBe(beforeFp);
      expect(undone.shapes).toHaveLength(2);
      expect(shapeWidth(undone.shapes[0])).toBeCloseTo(shapeWidth(handleOuter), 4);
      expect(shapeDepth(undone.shapes[0])).toBeCloseTo(shapeDepth(handleOuter), 4);
      expect(undone.shapes[1].lidFor?.options.slideSide).toBe("back");
      expect(turnedBox.id).toBe("turned-box");
    } finally {
      Array.from(new Set(created)).forEach((s) => s.delete?.());
    }
  }, 240_000);
});
