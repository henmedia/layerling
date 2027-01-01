import * as THREE from "three";
import { describe, expect, it } from "vitest";
import * as cable from "@/lib/cableChannel";
import * as faceTool from "@/lib/faceTool";
import * as sectionMeasure from "@/lib/sectionMeasure";
import * as sectionSvg from "@/lib/sectionSvg";
import { runMcpAction } from "./helpers/mcpActionHarness";

// A coordinate that is missing, empty or a switch is no coordinate; it was taken as 0 or 1. A number given as text still counts.
const body = { id: "a", kind: "box", x: 0, z: 0, height: 10 };
const scene = {
  currentShapes: () => [body], mcpShapeSummary: (shape: unknown) => shape, committedSummary: (shape: unknown) => shape, commitShapes: () => undefined, bodyLocked: () => false, isNonSolidShape: () => false, workspaceSettingsRef: { current: {} },
  projectInfoRef: { current: { projectId: "one" } }, historyJumpRef: { current: 0 }, projectShapesFingerprint: () => "same", geometryAbortRef: { current: null }, faceReadPositionsOffThread: async () => [], notesRef: { current: [] as unknown[] },
};
const none = [null, "", true];

describe("places on the plate", () => {
  const points = (point: unknown) => {
    let given: unknown;
    return runMcpAction("add_reference_points", { points: [point] }, { ...scene, addReferencePoints: (positions: unknown) => { given = positions; return []; }, referencePoints: () => [], mcpPointInfo: (point: unknown) => point }).then(() => given);
  };
  const lines = (params: Record<string, unknown>) => {
    let given: unknown;
    return runMcpAction("add_guide_lines", params, { ...scene, GUIDE_LINE_EDGES: ["left", "right", "front", "back"], addGuideLines: (segments: unknown) => { given = segments; return []; }, guideLines: () => [], mcpLineInfo: (line: unknown) => line, mcpGuideLineInfo: (line: unknown) => line }).then(() => given);
  };
  const note = (at: unknown) => runMcpAction("add_note", { text: "here", at }, { ...scene, NOTE_COUNT_LIMIT: 9, NOTE_TEXT_LIMIT: 99, createNoteId: () => "n", showNotes: () => undefined, commitNotes: () => undefined, mcpNoteInfo: (made: unknown) => made });

  it.each(none)("refuses %j", async (bad) => {
    await expect(points({ x: bad, z: 2 })).rejects.toThrow("needs a number for x and z");
    await expect(lines({ lines: [{ x: 1, z: bad, x2: 5, z2: 5 }] })).rejects.toThrow("needs numbers for x, z, x2 and z2");
    await expect(note({ x: 1, z: bad })).rejects.toThrow("needs a number for x and z");
    if (bad !== null) await expect(lines({ edges: ["left"], offset: bad })).rejects.toThrow("offset must be a finite number");
  });

  it("takes numbers, also as text, and a null height as the plate", async () => {
    await expect(points({ x: "1.5", z: 2, elevation: null })).resolves.toEqual([{ x: 1.5, y: 0, z: 2 }]);
    await expect(note({ x: "3", z: 4 })).resolves.toMatchObject({ added: { x: 3, y: 0, z: 4 } });
  });
});

describe("plate numbers", () => {
  const plates = (params: Record<string, unknown>, calls: unknown[]) => runMcpAction("build_plates", params, {
    ...scene, buildPlateCount: () => 3, MAX_BUILD_PLATES: 9, PLATE_GAP: 5, openGroupsRef: { current: [] }, viewedWorkspace: () => ({}), viewedShapes: () => [], printerPresetById: () => null, plateName: () => "", plateDisplayLabel: () => "", plateCenterX: () => 0, plateCenterZ: () => 0, hiddenPlates: () => [false, false, false],
    buildPlates: { remove: (index: number) => calls.push(index), setPerRow: (count: number) => calls.push(count) },
  });
  it("are not guessed from a switch or an empty text", async () => {
    const calls: unknown[] = [];
    await expect(plates({ action: "remove", plate: true }, calls)).rejects.toThrow("plate must be a plate number");
    for (const perRow of ["", false]) await expect(plates({ action: "layout", perRow }, calls)).rejects.toThrow("perRow must be a whole number");
    expect(calls).toEqual([]);
    await plates({ action: "remove", plate: "2" }, calls);
    await plates({ action: "layout", perRow: 0 }, calls);
    expect(calls).toEqual([1, 0]);
  });
});

describe("make_cable_channel", () => {
  const channel = (params: Record<string, unknown>, asked: { options?: unknown; made?: boolean } = {}) => runMcpAction("make_cable_channel", { id: "a", entry: { x: 0, y: 0, z: 0 }, exit: { x: 9, y: 0, z: 0 }, ...params }, {
    ...scene, ...cable, cableEndNear: (_triangles: unknown, point: unknown) => ({ point }), searchCableChannel: async (_target: unknown, _entry: unknown, _exit: unknown, options: unknown) => { asked.options = options; return { ok: true, length: 9, minBend: 9, minWall: 2, segments: [], holes: 0, exit: { point: [9, 0, 0] } }; },
    makeCableChannel: async () => { asked.made = true; return { group: body, news: {} }; },
  });
  it("only looks where apply is false, also as text, and names what was brought to the limit", async () => {
    const asked: { options?: unknown; made?: boolean } = {};
    const answer = await channel({ apply: "false", diameter: 999, minWall: "2" }, asked);
    expect(asked.made).toBeUndefined();
    expect(answer.note).toBe(`Not every number could be used as given: diameter 999 became ${cable.MAX_CABLE_DIAMETER}.`);
    expect(asked.options).toMatchObject({ minWall: 2 });
    expect(await channel({}, asked)).not.toHaveProperty("note");
    expect(asked.made).toBe(true);
  });
  it.each([[{ entry: { x: null, y: 0, z: 0 } }, "Pass entry"], [{ exit: { x: "", y: 0, z: 0 } }, "Pass exit"], [{ diameter: "thick" }, "diameter must be a finite number"], [{ level: "flat" }, "level must be true or false"]])("refuses %j", async (params, message) => {
    await expect(channel(params)).rejects.toThrow(message);
  });
});

describe("push_face", () => {
  const push = (params: Record<string, unknown>) => runMcpAction("push_face", { targetId: "a", separate: "true", ...params }, {
    ...scene, ...faceTool, THREE, mcpTargetShape: () => ({ ...body, width: 10 }), mcpPushFaceTargets: () => null, mcpFacePoint: () => ({ point: new THREE.Vector3(), normal: new THREE.Vector3(0, 1, 0) }), mcpFaceSide: () => "top",
    readPerforableFace: () => ({ ok: true, face: { thickness: 10 } }), sameFace: () => false, faceToolBodies: async () => [{ id: "new" }], faceToolCreatedMessage: () => "", sameBodies: () => true,
  });
  it("names the measures brought to the limit, also where the body is thinner", async () => {
    await expect(push({ inset: -3 })).resolves.toMatchObject({ object: { id: "new" }, note: "Not every number could be used as given: inset -3 became 0." });
    await expect(push({ direction: "in", depth: 15 })).resolves.toMatchObject({ note: "Not every number could be used as given: depth 15 became 10." });
    expect(await push({ depth: 5 })).not.toHaveProperty("note");
    await expect(push({ depth: "deep" })).rejects.toThrow("depth must be a finite number");
  });
});

describe("measure_section", () => {
  const square = { points: [{ u: 0, v: 0 }, { u: 10, v: 0 }, { u: 10, v: 10 }, { u: 0, v: 10 }], closed: true };
  const measure = (params: Record<string, unknown>) => runMcpAction("measure_section", { axis: "x", offset: 0, from: { z: 0, elevation: 0 }, to: { z: 10, elevation: 0 }, ...params }, {
    ...scene, ...sectionMeasure, ...sectionSvg, window: { layerlingSectionView: () => ({}) }, sectionContours: async () => [square], sectionPointFromFrame: (point: unknown) => point,
    snapSectionPoint: (point: unknown) => ({ point, kind: "none" }), sectionMeasurement: () => ({ distance: 10, deltaX: 0, deltaDepth: 10, deltaHeight: 0, circle: null }),
  });
  it("refuses a point, plane or axis that is none instead of measuring at 0", async () => {
    await expect(measure({ from: { z: "left", elevation: 0 } })).rejects.toThrow("from.z must be a finite number");
    await expect(measure({ offset: "middle" })).rejects.toThrow("offset must be a finite number");
    await expect(measure({ axis: 1 })).rejects.toThrow("axis must be one of");
    await expect(measure({ snapRadius: -1 })).resolves.toMatchObject({ distance: 10, note: "Not every number could be used as given: snapRadius -1 became 0." });
    expect(await measure({ from: { z: 0, elevation: null } })).not.toHaveProperty("note");
  });
});
