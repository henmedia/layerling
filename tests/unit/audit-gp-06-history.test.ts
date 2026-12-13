import { describe, expect, it } from "vitest";
import {
  appendEditorHistorySnapshot,
  editorHistoryEntry,
  historyPlateLayoutChange,
  platesAcrossHistory,
  withHistoryPlateChange,
} from "@/lib/editorHistory";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, x: number): WorkplaneShape {
  return {
    id,
    kind: "box",
    name: "Box",
    color: "#3b82f6",
    x,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
  };
}

describe("audit gp-06: appendEditorHistorySnapshot replaceCurrent plate layout", () => {
  it("preserves layoutBefore and layoutAfter when amending a plate-layout step", () => {
    const start = editorHistoryEntry([makeBox("a", 0)], ["a"], [], undefined, 1000);
    const layoutChange = historyPlateLayoutChange(
      { width: 200, depth: 200, plates: ["Plate 1", "Plate 2"] },
      { width: 250, depth: 250, plates: ["Plate 1", "Plate 2"], platesPerRow: 2 },
    );
    expect(layoutChange).toBeDefined();

    const resized = withHistoryPlateChange(
      editorHistoryEntry([makeBox("a", 10)], ["a"], [], undefined, 2000),
      layoutChange,
    );
    const step1 = appendEditorHistorySnapshot([start], 0, resized, "unlimited", 2000, false);
    expect(step1.entries).toHaveLength(2);
    expect(step1.entries[1].plateChange).toEqual(layoutChange);

    // Follow-up amend (e.g. rebuildKeepingParts / followGridfinityLabels / key run) has no plateChange of its own.
    const amendedEntry = editorHistoryEntry([makeBox("a", 12)], ["a"], [], undefined, 2100);
    const step2 = appendEditorHistorySnapshot(step1.entries, step1.index, amendedEntry, "unlimited", 2100, true);
    expect(step2.entries).toHaveLength(2);
    expect(step2.entries[1].plateChange).toEqual(layoutChange);

    // Undoing from step 1 back to step 0 must still restore the original plate layout.
    const undone = platesAcrossHistory(step2.entries, 1, 0, ["Plate 1", "Plate 2"]);
    expect(undone.changed).toBe(true);
    expect(undone.layout).toEqual({ width: 200, depth: 200 });
  });

  it("drops the replaced step when shapes and plate layout both return to before", () => {
    const start = editorHistoryEntry([makeBox("a", 0)], ["a"], [], undefined, 1000);
    const layoutForward = historyPlateLayoutChange(
      { width: 200, depth: 200, plates: ["Plate 1", "Plate 2"] },
      { width: 250, depth: 250, plates: ["Plate 1", "Plate 2"] },
    );
    const layoutBack = historyPlateLayoutChange(
      { width: 250, depth: 250, plates: ["Plate 1", "Plate 2"] },
      { width: 200, depth: 200, plates: ["Plate 1", "Plate 2"] },
    );
    const step1 = appendEditorHistorySnapshot(
      [start],
      0,
      withHistoryPlateChange(editorHistoryEntry([makeBox("a", 10)], ["a"]), layoutForward),
      "unlimited",
      2000,
      false,
    );
    const step2 = appendEditorHistorySnapshot(
      step1.entries,
      step1.index,
      withHistoryPlateChange(editorHistoryEntry([makeBox("a", 0)], ["a"]), layoutBack),
      "unlimited",
      2100,
      true,
    );
    expect(step2.entries).toHaveLength(1);
    expect(step2.index).toBe(0);
  });
});
