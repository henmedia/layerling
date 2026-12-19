import { describe, expect, it } from "vitest";
import {
  editorHistoryEntry,
  historyPlateChange,
  historyWithPlatesWritten,
  platesAcrossHistory,
  withHistoryPlateChange,
  type EditorHistoryEntry,
} from "@/lib/editorHistory";
import { plateCenterX } from "@/lib/buildPlates";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const box = (id: string, x: number): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#ff0000", x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0,
});

describe("audit gp15-12: plates written after Undo survive Redo and Undo again", () => {
  const workspace = { ...DEFAULT_WORKPLANE_WORKSPACE };
  const a0 = box("a", 0);
  const a1 = box("a", plateCenterX({ ...workspace, plates: ["", ""] }, 1));

  it("keeps a plate added or renamed at an undone state after Redo over a later plate step and Undo back", () => {
    // 0: start (1 plate); 1: A moved onto new plate 2; 2: plate 2 removed (back to 1 plate).
    const entries: EditorHistoryEntry[] = [
      editorHistoryEntry([a0], []),
      withHistoryPlateChange(editorHistoryEntry([a1], ["a"]), historyPlateChange(undefined, ["", ""])),
      withHistoryPlateChange(editorHistoryEntry([a0], ["a"]), historyPlateChange(["", ""], undefined)),
    ];
    // Undo to step 1 (2 plates), then rename plate 2 to "Lid" and add plate 3.
    const written = historyWithPlatesWritten(entries, 1, ["", "Lid", ""]);
    // Redo to step 2 (plate removed -> 1 plate), then Undo back to step 1: "Lid" and plate 3 must come back.
    const forward = platesAcrossHistory(written, 1, 2, ["", "Lid", ""]);
    expect(forward.plates).toBeUndefined();
    const back = platesAcrossHistory(written, 2, 1, forward.plates);
    expect(back.plates).toEqual(["", "Lid", ""]);
  });

  it("keeps a plate renamed at step 0 (before the first plate step) after Redo and Undo back", () => {
    const entries: EditorHistoryEntry[] = [
      editorHistoryEntry([a0], []),
      withHistoryPlateChange(editorHistoryEntry([a1], ["a"]), historyPlateChange(undefined, ["", ""])),
    ];
    // At step 0, rename plate 1 to "Base".
    const written = historyWithPlatesWritten(entries, 0, ["Base"]);
    const forward = platesAcrossHistory(written, 0, 1, ["Base"]);
    expect(forward.plates).toEqual(["", ""]);
    const back = platesAcrossHistory(written, 1, 0, forward.plates);
    expect(back.plates).toEqual(["Base"]);
  });
});
