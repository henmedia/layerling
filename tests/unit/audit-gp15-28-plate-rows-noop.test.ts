import { describe, expect, it } from "vitest";
import { plateCount, plateLayoutChangesHistory, plateOfShape, platesLieAlike, platesRemoved } from "@/lib/buildPlates";
import {
  appendEditorHistorySnapshot,
  editorHistoryEntry,
  historyPlateChange,
  historyPlateLayoutChange,
  historyWithPlateLayoutWritten,
  withHistoryPlateChange,
  workspaceAcrossHistory,
  type EditorHistoryEntry,
} from "@/lib/editorHistory";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";
import { DEFAULT_WORKPLANE_WORKSPACE, normalizeWorkspaceSettings } from "@/lib/workplaneSettings";

function makeBox(id: string, x: number, z: number): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#12a4cc",
    x,
    z,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 15,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    locked: false,
    hidden: false,
    hole: false,
  };
}

describe("audit gp15-28: no empty undo step for no-op platesPerRow changes", () => {
  it("returns false for platesPerRow changes with a single plate", () => {
    const one = { width: 200, depth: 200 };
    expect(plateLayoutChangesHistory(one, { ...one, platesPerRow: 2 })).toBe(false);
    expect(plateLayoutChangesHistory({ ...one, platesPerRow: 1 }, { ...one, platesPerRow: 2 })).toBe(false);
    expect(plateLayoutChangesHistory({ ...one, platesPerRow: 2 }, one)).toBe(false);
    expect(plateLayoutChangesHistory({ ...one, plates: ["Main"], platesPerRow: 1 }, { ...one, plates: ["Main"], platesPerRow: 3 })).toBe(false);
  });

  it("returns false when platesPerRow changes on multiple plates without changing effective layout", () => {
    const two = { width: 200, depth: 200, plates: ["", ""] };
    // With 2 plates, perRow 2, 3, 4 and undefined (0 / all in one row) all lay the 2 plates in one row.
    expect(platesLieAlike({ ...two, platesPerRow: 3 }, two)).toBe(true);
    expect(plateLayoutChangesHistory({ ...two, platesPerRow: 3 }, two)).toBe(false);
    expect(plateLayoutChangesHistory({ ...two, platesPerRow: 3 }, { ...two, platesPerRow: 2 })).toBe(false);
    expect(plateLayoutChangesHistory({ ...two, platesPerRow: 3 }, { ...two, platesPerRow: 4 })).toBe(false);
    expect(plateLayoutChangesHistory(two, { ...two, platesPerRow: 2 })).toBe(false);
    expect(plateLayoutChangesHistory(two, { ...two, platesPerRow: 3 })).toBe(false);

    const three = { width: 200, depth: 200, plates: ["", "", ""] };
    expect(plateLayoutChangesHistory({ ...three, platesPerRow: 3 }, { ...three, platesPerRow: 4 })).toBe(false);
    expect(plateLayoutChangesHistory({ ...three, platesPerRow: 4 }, three)).toBe(false);
  });

  it("returns true when platesPerRow or plate size moves at least one plate", () => {
    const two = { width: 200, depth: 200, plates: ["", ""] };
    expect(plateLayoutChangesHistory(two, { ...two, platesPerRow: 1 })).toBe(true);
    expect(plateLayoutChangesHistory({ ...two, platesPerRow: 3 }, { ...two, platesPerRow: 1 })).toBe(true);
    expect(plateLayoutChangesHistory({ ...two, platesPerRow: 1 }, two)).toBe(true);
    expect(plateLayoutChangesHistory({ ...two, platesPerRow: 1 }, { ...two, platesPerRow: 2 })).toBe(true);
    expect(plateLayoutChangesHistory(two, { width: 250, depth: 200, plates: ["", ""] })).toBe(true);
    expect(plateLayoutChangesHistory({ ...two, platesPerRow: 1 }, { width: 200, depth: 250, plates: ["", ""], platesPerRow: 1 })).toBe(true);

    const three = { width: 200, depth: 200, plates: ["", "", ""] };
    expect(plateLayoutChangesHistory({ ...three, platesPerRow: 2 }, { ...three, platesPerRow: 3 })).toBe(true);
    expect(plateLayoutChangesHistory({ ...three, platesPerRow: 2 }, three)).toBe(true);
    expect(plateLayoutChangesHistory(three, { ...three, platesPerRow: 2 })).toBe(true);
  });

  it("keeps Undo/Redo consistent without adding an empty step when platesPerRow changes on 1 plate after removing plate 2", () => {
    const base: WorkplaneWorkspaceSettings = normalizeWorkspaceSettings({ ...DEFAULT_WORKPLANE_WORKSPACE, width: 200, depth: 200 });
    const twoRow1: WorkplaneWorkspaceSettings = normalizeWorkspaceSettings({ ...base, plates: ["", ""], platesPerRow: 1 });
    const s0OnPlate2 = makeBox("s0", 0, 220);
    expect(plateOfShape(twoRow1, s0OnPlate2)).toBe(1);

    // Step 0: 2 plates, perRow: 1, s0 on plate 2.
    let entries: EditorHistoryEntry[] = [editorHistoryEntry([s0OnPlate2], [])];
    let index = 0;

    // Step 1: remove plate 2 -> 1 plate, perRow still 1, s0 moved to plate 1.
    const removed = platesRemoved(twoRow1, [s0OnPlate2], 1, "move");
    const oneRow1 = normalizeWorkspaceSettings({ ...twoRow1, plates: removed.plates });
    expect(plateCount(oneRow1)).toBe(1);
    const appended = appendEditorHistorySnapshot(
      entries,
      index,
      withHistoryPlateChange(editorHistoryEntry(removed.shapes, []), historyPlateChange(twoRow1.plates, oneRow1.plates)),
      "unlimited",
      1_700_000_000_001,
    );
    entries = appended.entries;
    index = appended.index;
    expect(entries).toHaveLength(2);

    // No-op platesPerRow change on 1 plate: 1 -> 2. Must NOT add a history step.
    const oneRow2 = normalizeWorkspaceSettings({ ...oneRow1, platesPerRow: 2 });
    expect(plateLayoutChangesHistory(oneRow1, oneRow2)).toBe(false);
    entries = historyWithPlateLayoutWritten(entries, index, oneRow1, oneRow2);
    expect(entries).toHaveLength(2);

    // Undo step 1 restores 2 plates AND perRow: 1, so s0 stays on plate 2.
    const undone = workspaceAcrossHistory(entries, 1, 0, oneRow2);
    expect(plateCount(undone)).toBe(2);
    expect(undone.platesPerRow).toBe(1);
    expect(plateOfShape(undone, s0OnPlate2)).toBe(1);

    // Redo step 1 restores 1 plate AND perRow: 2.
    const redone = workspaceAcrossHistory(entries, 0, 1, undone);
    expect(plateCount(redone)).toBe(1);
    expect(redone.platesPerRow).toBe(2);
  });

  it("amends forward and backward plate steps cleanly and returns the same array when layout is unchanged", () => {
    const base: WorkplaneWorkspaceSettings = normalizeWorkspaceSettings({ ...DEFAULT_WORKPLANE_WORKSPACE, width: 200, depth: 200 });
    const twoRow1 = normalizeWorkspaceSettings({ ...base, plates: ["", ""], platesPerRow: 1 });
    const twoRow3 = normalizeWorkspaceSettings({ ...base, plates: ["", ""], platesPerRow: 3 });
    const twoRow0 = normalizeWorkspaceSettings({ ...base, plates: ["", ""], platesPerRow: undefined });

    const s0 = makeBox("s0", 0, 0);
    const entries: EditorHistoryEntry[] = [
      editorHistoryEntry([s0], []),
      withHistoryPlateChange(editorHistoryEntry([s0], []), historyPlateLayoutChange(twoRow1, twoRow3)),
    ];

    // Identical layout is a no-op with reference equality.
    expect(historyWithPlateLayoutWritten(entries, 1, twoRow3, twoRow3)).toBe(entries);

    // No-op perRow 3 -> undefined (UI 0) on 2 plates amends layoutAfter without adding a step.
    const amended = historyWithPlateLayoutWritten(entries, 1, twoRow3, twoRow0);
    expect(amended).toHaveLength(2);
    expect(workspaceAcrossHistory(amended, 1, 0, twoRow0).platesPerRow).toBe(1);
    expect(workspaceAcrossHistory(amended, 0, 1, twoRow1).platesPerRow).toBeUndefined();

    // At an undone state (index 0), changing platesPerRow on 1 plate amends the forward step's layoutBefore.
    const oneUndef = base;
    const oneRow2 = normalizeWorkspaceSettings({ ...base, platesPerRow: 2 });
    const twoUndef = normalizeWorkspaceSettings({ ...base, plates: ["", ""] });
    const undoneEntries: EditorHistoryEntry[] = [
      editorHistoryEntry([s0], []),
      withHistoryPlateChange(editorHistoryEntry([s0], []), historyPlateChange(oneUndef.plates, twoUndef.plates)),
    ];
    const amendedForward = historyWithPlateLayoutWritten(undoneEntries, 0, oneUndef, oneRow2);
    // Redo to step 1 restores the layout step 1 was built with (undefined), Undo back restores perRow: 2.
    expect(workspaceAcrossHistory(amendedForward, 0, 1, oneRow2).platesPerRow).toBeUndefined();
    expect(workspaceAcrossHistory(amendedForward, 1, 0, twoUndef).platesPerRow).toBe(2);
  });
});
