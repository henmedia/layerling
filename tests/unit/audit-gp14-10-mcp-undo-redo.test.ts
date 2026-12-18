import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  appendEditorHistorySnapshot,
  editorHistoryEntry,
  historyPlateChange,
  historyPlateLayoutChange,
  historyStateAt,
  jumpEditorHistoryState,
  platesAcrossHistory,
  projectSceneFingerprint,
  withHistoryPlateChange,
  workspaceAcrossHistory,
  type EditorHistoryEntry,
  type HistoryPlateChange,
} from "@/lib/editorHistory";
import { horizontalPlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneNote, WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

const editorSource = readFileSync(
  path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"),
  "utf8",
).replace(/\r\n/g, "\n");

function mcpActionBlock(action: string): string {
  const marker = `if (command.action === "${action}") {`;
  const start = editorSource.indexOf(marker);
  expect(start, `Missing handler for ${action}`).toBeGreaterThan(-1);
  const next = editorSource.indexOf('\n      if (command.action === "', start + marker.length);
  return editorSource.slice(start, next > 0 ? next : start + 8000);
}

function shape(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#d41721",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    locked: false,
    hidden: false,
    ...overrides,
  } as WorkplaneShape);
}

type SceneState = {
  shapes: WorkplaneShape[];
  selectedIds?: string[];
  notes?: WorkplaneNote[];
  workplane?: PlacementWorkplane;
  workspace?: WorkplaneWorkspaceSettings;
};

function makeEntry(state: SceneState, plateChange?: HistoryPlateChange): EditorHistoryEntry {
  return withHistoryPlateChange(
    editorHistoryEntry(state.shapes, state.selectedIds ?? [], state.notes ?? [], state.workplane ?? horizontalPlacementWorkplane()),
    plateChange,
  );
}

function assertUndoRedoLaws(
  label: string,
  baseState: SceneState,
  beforeState: SceneState,
  afterState: SceneState,
  plateChange?: HistoryPlateChange,
) {
  const wsBefore = beforeState.workspace ?? DEFAULT_WORKPLANE_WORKSPACE;
  const wsAfter = afterState.workspace ?? wsBefore;
  const e0 = makeEntry(baseState);
  const s1 = appendEditorHistorySnapshot([e0], 0, makeEntry(beforeState), "unlimited", 1000);
  const s2 = appendEditorHistorySnapshot(s1.entries, s1.index, makeEntry(afterState, plateChange), "unlimited", 2000);

  expect(s2.changed, `${label}: step must record a history change`).toBe(true);
  expect(s2.index, `${label}: step must advance index by 1`).toBe(s1.index + 1);

  const fpBefore = projectSceneFingerprint(beforeState.shapes, beforeState.notes ?? [], beforeState.workplane ?? horizontalPlacementWorkplane());
  const fpAfter = projectSceneFingerprint(afterState.shapes, afterState.notes ?? [], afterState.workplane ?? horizontalPlacementWorkplane());

  // 1. No-op repeat adds no history entry
  const repeat = appendEditorHistorySnapshot(s2.entries, s2.index, makeEntry(afterState), "unlimited", 3000);
  expect(repeat.changed, `${label}: repeating identical state must not add history`).toBe(false);
  expect(repeat.entries.length, `${label}: repeat keeps history length`).toBe(s2.entries.length);

  // 2. Undo once -> exact before fingerprint, shapes, notes, workplane, plates/layout
  const undo1 = jumpEditorHistoryState(s2.entries, s2.index, s2.index - 1);
  const resolvedBefore = historyStateAt(undo1.entries, undo1.index)!;
  expect(resolvedBefore.entry.fingerprint, `${label}: undo fingerprint`).toBe(fpBefore);
  expect(resolvedBefore.shapes, `${label}: undo shapes`).toEqual(beforeState.shapes);
  expect(resolvedBefore.notes, `${label}: undo notes`).toEqual(beforeState.notes ?? []);
  const wsAfterUndo1 = workspaceAcrossHistory(s2.entries, s2.index, undo1.index, wsAfter);
  expect(wsAfterUndo1.plates, `${label}: undo plates`).toEqual(wsBefore.plates);
  expect(wsAfterUndo1.platesPerRow, `${label}: undo platesPerRow`).toEqual(wsBefore.platesPerRow);

  // 3. Redo once -> exact after fingerprint, shapes, notes, workplane, plates/layout
  const redo1 = jumpEditorHistoryState(undo1.entries, undo1.index, undo1.index + 1);
  const resolvedAfter = historyStateAt(redo1.entries, redo1.index)!;
  expect(resolvedAfter.entry.fingerprint, `${label}: redo fingerprint`).toBe(fpAfter);
  expect(resolvedAfter.shapes, `${label}: redo shapes`).toEqual(afterState.shapes);
  expect(resolvedAfter.notes, `${label}: redo notes`).toEqual(afterState.notes ?? []);
  const wsAfterRedo1 = workspaceAcrossHistory(redo1.entries, undo1.index, redo1.index, wsAfterUndo1);
  expect(wsAfterRedo1.plates, `${label}: redo plates`).toEqual(wsAfter.plates);
  expect(wsAfterRedo1.platesPerRow, `${label}: redo platesPerRow`).toEqual(wsAfter.platesPerRow);

  // 4. Undo twice, then redo twice -> returns to base, then before, then after
  const undo2 = jumpEditorHistoryState(redo1.entries, redo1.index, redo1.index - 1);
  const undo3 = jumpEditorHistoryState(undo2.entries, undo2.index, undo2.index - 1);
  expect(historyStateAt(undo3.entries, undo3.index)!.entry.fingerprint, `${label}: undo twice reaches base`).toBe(e0.fingerprint);
  const redo2a = jumpEditorHistoryState(undo3.entries, undo3.index, undo3.index + 1);
  expect(historyStateAt(redo2a.entries, redo2a.index)!.entry.fingerprint, `${label}: redo 1 of 2`).toBe(fpBefore);
  const redo2b = jumpEditorHistoryState(redo2a.entries, redo2a.index, redo2a.index + 1);
  expect(historyStateAt(redo2b.entries, redo2b.index)!.entry.fingerprint, `${label}: redo 2 of 2`).toBe(fpAfter);
}

describe("audit gp14-10: undo/redo laws across AI bridge scene operations", () => {
  const base: SceneState = { shapes: [] };
  const boxA = shape("box-a", { x: 0, z: 0 });
  const cylB = shape("cyl-b", { kind: "cylinder", x: 30, z: 10, sides: 32 });

  it("preserves exact scene fingerprint and every stored field across undo/redo for shape, edge, paint, texture, wrap, note, workplane, and plate steps", () => {
    // Create & update
    assertUndoRedoLaws("create_shape", base, { shapes: [boxA] }, { shapes: [boxA, cylB] });
    assertUndoRedoLaws(
      "update_object",
      base,
      { shapes: [boxA] },
      { shapes: [shape("box-a", { x: 15, z: -5, elevation: 4, rotation: 45, color: "#12a4cc", hidden: true, finish: "matte" })] },
    );
    // Move order in list
    assertUndoRedoLaws("move_object", base, { shapes: [boxA, cylB] }, { shapes: [cylB, boxA] });
    // Edge treatment
    const withEdge = shape("box-a", {
      edgeTreatments: [{ kind: "fillet", amount: 2, edgeCount: 4, edgeIds: [0, 1, 2, 3] }],
    });
    assertUndoRedoLaws("apply_edge_treatment", base, { shapes: [boxA] }, { shapes: [withEdge] });
    // Paint
    const withPaint = shape("box-a", {
      paint: [{ mode: "fill", color: "#00aa55", point: [0, 10, 0], normal: [0, 1, 0], angle: 30 }],
    });
    assertUndoRedoLaws("paint_object", base, { shapes: [boxA] }, { shapes: [withPaint] });
    // Notes & reference points
    const note1: WorkplaneNote = { id: "n1", text: "Check fit", x: 0, y: 20, z: 0, forAi: true };
    const refPt: WorkplaneNote = { id: "p1", text: "", x: 10, y: 0, z: 10, kind: "point", collapsed: true };
    assertUndoRedoLaws("add_note", base, { shapes: [boxA], notes: [] }, { shapes: [boxA], notes: [note1] });
    assertUndoRedoLaws("update_note", base, { shapes: [boxA], notes: [note1] }, { shapes: [boxA], notes: [{ id: "n1", text: "Check fit", x: 0, y: 20, z: 0, reply: "Done" }] });
    assertUndoRedoLaws("add_reference_points", base, { shapes: [boxA], notes: [] }, { shapes: [boxA], notes: [refPt] });
    // Placement workplane
    const faceWp: PlacementWorkplane = {
      origin: { x: 0, y: 20, z: 0 },
      normal: { x: 0, y: 1, z: 0 },
      xAxis: { x: 1, y: 0, z: 0 },
      zAxis: { x: 0, y: 0, z: 1 },
    };
    assertUndoRedoLaws("set_workplane", base, { shapes: [boxA], workplane: horizontalPlacementWorkplane() }, { shapes: [boxA], workplane: faceWp });
    // Build plates (add/move onto new plate & layout perRow)
    const ws1: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, plates: undefined };
    const ws2: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, plates: ["", "Lid"] };
    assertUndoRedoLaws(
      "build_plates move_objects to new plate",
      base,
      { shapes: [boxA], workspace: ws1 },
      { shapes: [shape("box-a", { x: 240 })], workspace: ws2 },
      historyPlateChange(ws1.plates, ws2.plates),
    );
    const ws3: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, plates: ["", "", ""], platesPerRow: undefined };
    const ws3Row2: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, plates: ["", "", ""], platesPerRow: 2 };
    assertUndoRedoLaws(
      "build_plates layout perRow",
      base,
      { shapes: [boxA], workspace: ws3 },
      { shapes: [boxA], workspace: ws3Row2 },
      historyPlateLayoutChange(ws3, ws3Row2),
    );
    expect(platesAcrossHistory([makeEntry({ shapes: [boxA] }), makeEntry({ shapes: [boxA] }, historyPlateLayoutChange(ws3, ws3Row2))], 1, 0, ws3Row2.plates).layout?.perRow).toBeUndefined();
  });

  it("demonstrates why amendNewest=true after a no-op commit overwrites the preceding history step", () => {
    const empty = makeEntry({ shapes: [] });
    const created = makeEntry({ shapes: [shape("sk-1", { kind: "box", x: 0 })] });
    const revolved = makeEntry({ shapes: [shape("sk-1", { kind: "box", x: 0, height: 35 })] });

    const h1 = appendEditorHistorySnapshot([empty], 0, created, "unlimited", 1);
    // First commitShapes in update_object is a no-op (only sketchOperation/revolveSmoothness/fill was passed):
    const hNoOp = appendEditorHistorySnapshot(h1.entries, h1.index, created, "unlimited", 2, false);
    expect(hNoOp.changed).toBe(false);
    expect(hNoOp.entries).toHaveLength(2);

    // Passing replaceCurrent=true when hNoOp did NOT add a step overwrites `created`:
    const broken = appendEditorHistorySnapshot(hNoOp.entries, hNoOp.index, revolved, "unlimited", 3, true);
    expect(broken.entries).toHaveLength(2);
    expect(historyStateAt(broken.entries, 0)!.shapes).toEqual([]); // undo deletes the object instead of restoring `created`!

    // Passing replaceCurrent=false (stepAdded=false) preserves `created` as its own undoable step:
    const fixed = appendEditorHistorySnapshot(hNoOp.entries, hNoOp.index, revolved, "unlimited", 3, false);
    expect(fixed.entries).toHaveLength(3);
    expect(historyStateAt(fixed.entries, 1)!.entry.fingerprint).toBe(created.fingerprint);
  });

  it("update_object validates sketchOperation and revolveSmoothness before committing any shape change", () => {
    const block = mcpActionBlock("update_object");
    const mainCommit = block.indexOf("commitShapes(\n          committedNextShapes,");
    expect(mainCommit).toBeGreaterThan(-1);

    const badOpThrow = block.indexOf('throw new Error("sketchOperation must be extrude, revolve or sweep")');
    // Second occurrence is the non-sketchProfileReplaced branch; must also be checked before mainCommit.
    const selectSketchThrow = block.indexOf('throw new Error(t("status.selectSketchShape"))');
    const badSmoothThrow = block.indexOf('throw new Error("revolveSmoothness must be standard, fine or extraFine")');
    const notRevolveThrow = block.indexOf('throw new Error("revolveSmoothness is for an exact revolved sketch body');

    expect(badOpThrow).toBeGreaterThan(-1);
    expect(selectSketchThrow).toBeGreaterThan(-1);
    expect(badSmoothThrow).toBeGreaterThan(-1);
    expect(notRevolveThrow).toBeGreaterThan(-1);

    expect(selectSketchThrow).toBeLessThan(mainCommit);
    expect(badSmoothThrow).toBeLessThan(mainCommit);
    expect(notRevolveThrow).toBeLessThan(mainCommit);
  });

  it("update_object tracks whether a step was added before passing amendNewest to follow-up commits and accessories", () => {
    const block = mcpActionBlock("update_object");
    const mainCommit = block.indexOf("commitShapes(\n          committedNextShapes,");
    expect(mainCommit).toBeGreaterThan(-1);
    const afterCommit = block.slice(mainCommit);

    // Must not unconditionally pass `undefined, true` to follow-up commitShapes calls when the first commit was a no-op.
    expect(afterCommit).not.toContain('t(dropped ? "status.sketchUpdatedEdgesLost" : "status.sketchUpdated"), undefined, true);');
    expect(afterCommit).not.toContain('t(dropped ? "status.sketchUpdatedEdgesLost" : "status.revolveUpdated"), undefined, true);');

    // Accessories and split in update_object must fold into the single update_object history step when one was already added.
    expect(afterCommit).toMatch(/layOutVaseAccessories\(updated\.id,\s*params\.vaseAssembled === true,\s*\w+\)/);
    expect(afterCommit).toMatch(/splitGridfinityPlate\(updated\.id,\s*params\.gridfinitySplitStaggered === true,\s*params\.gridfinitySplitStrips === true,\s*ownPlates,\s*\w+\)/);
    expect(afterCommit).toMatch(/makeSwallowtailKeys\(updated\.id,\s*\w+\)/);
    expect(afterCommit).toMatch(/makeGridfinityClips\(updated\.id,\s*undefined,\s*\w+\)/);
    expect(afterCommit).toMatch(/makeGridfinityLabels\(updated\.id,\s*\w+\)/);
  });

  it("splitGridfinityPlate accepts amend and commits shapes before mutating build plates", () => {
    const start = editorSource.indexOf("const splitGridfinityPlate = useCallback(");
    expect(start).toBeGreaterThan(-1);
    const end = editorSource.indexOf("const makeGridfinityClips = useCallback(", start);
    const block = editorSource.slice(start, end);

    expect(block).toMatch(/async \(plateId: string, staggered: boolean, strips: boolean, ownPlates: boolean, amend = false\)/);
    const ownPlateCommit = block.indexOf('t("status.gridfinitySplitOwnPlates"');
    const showPlatesCall = block.indexOf("showPlates(onPlates.plates);");
    expect(ownPlateCommit).toBeGreaterThan(-1);
    expect(showPlatesCall).toBeGreaterThan(-1);
    expect(ownPlateCommit).toBeLessThan(showPlatesCall);
  });

  it("set_workplane validates all parameters before mutating the workplane and commits at most one history step", () => {
    const block = mcpActionBlock("set_workplane");
    const calls = [...block.matchAll(/setActivePlacementWorkplane\(/g)];
    expect(calls.length).toBe(1);

    const setCallPos = calls[0].index!;
    const lastThrowPos = block.lastIndexOf("throw new Error(");
    expect(lastThrowPos).toBeGreaterThan(-1);
    expect(lastThrowPos).toBeLessThan(setCallPos);
  });
});
