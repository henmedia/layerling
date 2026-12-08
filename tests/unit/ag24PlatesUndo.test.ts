import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import {
  appendEditorHistorySnapshot,
  editorHistoryEntry,
  historyPlateChange,
  historyWithPlateChangesFolded,
  hydrateEditorHistoryState,
  platesAcrossHistory,
  withHistoryPlateChange,
  type EditorHistoryEntry,
} from "@/lib/editorHistory";
import { deleteHistoryEntries } from "@/lib/historyStepSizes";
import { exportLylProject, importLylProject, type LylProjectDocumentV1, type LylProjectExportInput } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

// Antigravity round 24, #4.3: Undo and Redo keep the build plates in step with the bodies that moved with them.

function box(id: string, x: number): WorkplaneShape {
  return {
    id,
    name: "box",
    kind: "box",
    color: "#12a4cc",
    x,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    locked: false,
    hidden: false,
  };
}

const state = (x: number, plates?: { before?: string[]; after?: string[] }) =>
  withHistoryPlateChange(editorHistoryEntry([box("a", x)], []), plates ? historyPlateChange(plates.before, plates.after) : undefined);

describe("plate changes in the history", () => {
  it("takes no change for plates that stayed, and an empty list for the one unnamed plate", () => {
    expect(historyPlateChange(["", ""], ["", ""])).toBeUndefined();
    expect(historyPlateChange(undefined, [""])).toBeUndefined();
    expect(historyPlateChange(["", "Lid"], ["Lid", ""])).toEqual({ before: ["", "Lid"], after: ["Lid", ""] });
    expect(historyPlateChange(["", ""], undefined)).toEqual({ before: ["", ""], after: [] });
  });

  it("puts back the plates of the steps taken back, and leaves them for steps that did not change them", () => {
    // 0: start, 1: a plate removed with the bodies (3 -> 2 plates), 2: an ordinary move.
    const entries = [state(0), state(10, { before: ["", "", ""], after: ["", ""] }), state(20)];
    // An ordinary step taken back leaves the plates, also ones added since without a step.
    expect(platesAcrossHistory(entries, 2, 1, ["", "", "New"])).toEqual({ plates: ["", "", "New"], changed: false });
    expect(platesAcrossHistory(entries, 1, 0, ["", ""])).toEqual({ plates: ["", "", ""], changed: true });
    expect(platesAcrossHistory(entries, 2, 0, ["", ""])).toEqual({ plates: ["", "", ""], changed: true });
    expect(platesAcrossHistory(entries, 0, 1, ["", "", ""])).toEqual({ plates: ["", ""], changed: true });
    expect(platesAcrossHistory(entries, 0, 2, ["", "", ""])).toEqual({ plates: ["", ""], changed: true });
    expect(platesAcrossHistory(entries, 1, 2, ["", ""])).toEqual({ plates: ["", ""], changed: false });
  });

  it("goes back to one unnamed plate as no plate list at all", () => {
    const entries = [state(0), state(10, { before: [], after: ["", ""] })];
    expect(platesAcrossHistory(entries, 1, 0, ["", ""])).toEqual({ plates: undefined, changed: true });
  });

  it("takes the earliest change back and the latest one forward over several steps", () => {
    const entries = [
      state(0),
      state(10, { before: ["A", "B"], after: ["B", "A"] }),
      state(20),
      state(30, { before: ["B", "A"], after: ["B", "A", ""] }),
    ];
    expect(platesAcrossHistory(entries, 3, 0, ["B", "A", ""]).plates).toEqual(["A", "B"]);
    expect(platesAcrossHistory(entries, 3, 2, ["B", "A", ""]).plates).toEqual(["B", "A"]);
    expect(platesAcrossHistory(entries, 0, 3, ["A", "B"]).plates).toEqual(["B", "A", ""]);
    expect(platesAcrossHistory(entries, 0, 2, ["A", "B"]).plates).toEqual(["B", "A"]);
  });

  it("keeps the change when the step is appended, and joins it when a run replaces the step", () => {
    const start = [state(0)];
    const appended = appendEditorHistorySnapshot(start, 0, state(10, { before: ["", ""], after: ["", "", ""] }), "unlimited", 1);
    expect(appended.entries[1].plateChange).toEqual({ before: ["", ""], after: ["", "", ""] });
    // A later replacement of the newest step (a run of arrow keys, amendNewest) without plates of its own keeps the change.
    const replaced = appendEditorHistorySnapshot(appended.entries, 1, state(11), "unlimited", 2, true);
    expect(replaced.entries).toHaveLength(2);
    expect(replaced.entries[1].plateChange).toEqual({ before: ["", ""], after: ["", "", ""] });
    const replacedAgain = appendEditorHistorySnapshot(replaced.entries, 1, state(12, { before: ["", "", ""], after: ["", "", "", ""] }), "unlimited", 3, true);
    expect(replacedAgain.entries[1].plateChange).toEqual({ before: ["", ""], after: ["", "", "", ""] });
  });

  it("reads a stored change back, and a history without changes (or with a broken one) as before", () => {
    const stored = [state(0), state(10, { before: ["", "", ""], after: ["", ""] })];
    const hydrated = hydrateEditorHistoryState([box("a", 10)], stored, 1);
    expect(hydrated.entries).toHaveLength(2);
    expect(hydrated.entries[1].plateChange).toEqual({ before: ["", "", ""], after: ["", ""] });

    const old = [editorHistoryEntry([box("a", 0)], []), editorHistoryEntry([box("a", 10)], [])];
    const oldHydrated = hydrateEditorHistoryState([box("a", 10)], old, 1);
    expect(oldHydrated.entries).toHaveLength(2);
    expect(oldHydrated.entries.every((entry) => entry.plateChange === undefined)).toBe(true);
    expect(platesAcrossHistory(oldHydrated.entries, 1, 0, ["", ""])).toEqual({ plates: ["", ""], changed: false });

    const broken = [old[0], { ...old[1], plateChange: { before: "x", after: 3 } } as unknown as EditorHistoryEntry];
    const brokenHydrated = hydrateEditorHistoryState([box("a", 10)], broken, 1);
    expect(brokenHydrated.entries).toHaveLength(2);
    expect(brokenHydrated.entries[1].plateChange).toBeUndefined();
  });

  it("hands a deleted step's change to the next step that stays", () => {
    const entries = [
      state(0),
      state(10, { before: ["", "", ""], after: ["", ""] }),
      state(20),
      state(30),
    ];
    const folded = historyWithPlateChangesFolded(entries, [1]);
    expect(entries[2].plateChange).toBeUndefined();
    const result = deleteHistoryEntries(folded, 3, [1]);
    expect(result).not.toBeNull();
    // Undo from the last state all the way back still puts the third plate back.
    expect(platesAcrossHistory(result!.entries, result!.index, 0, ["", ""])).toEqual({ plates: ["", "", ""], changed: true });
    // Two deleted steps in a row join into one change.
    const twice = [state(0), state(10, { before: ["A"], after: ["A", "B"] }), state(20, { before: ["A", "B"], after: ["B", "A"] }), state(30)];
    const foldedTwice = historyWithPlateChangesFolded(twice, [1, 2]);
    expect(foldedTwice[3].plateChange).toEqual({ before: ["A"], after: ["B", "A"] });
    // A change that ends where it began is none.
    const back = [state(0), state(10, { before: ["A", ""], after: ["", "A"] }), state(20, { before: ["", "A"], after: ["A", ""] })];
    expect(historyWithPlateChangesFolded(back, [1])[2].plateChange).toBeUndefined();
  });

  it("round-trips the change through a project file, and reads a file without it", async () => {
    const shapes = [box("a", 10)];
    const exportInput: LylProjectExportInput = {
      projectId: "p",
      projectName: "Plates",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes,
      history: [state(0), state(10, { before: ["", "Lid", ""], after: ["", ""] })],
      historyIndex: 1,
      assets: [],
      workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, plates: ["", ""] },
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    };
    const bytes = await exportLylProject(exportInput);
    const document = JSON.parse(strFromU8(unzipSync(bytes)["project.json"])) as LylProjectDocumentV1;
    expect(document.history.entries[0].plates).toBeUndefined();
    expect(document.history.entries[1].plates).toEqual({ before: ["", "Lid", ""], after: ["", ""] });
    const restored = await importLylProject(bytes);
    expect(restored.history[1].plateChange).toEqual({ before: ["", "Lid", ""], after: ["", ""] });
    expect(restored.history[0].plateChange).toBeUndefined();
  });
});

describe("plate-only steps (review round 24, R2)", () => {
  it("records a step that changed only the plates, so Undo past it puts them back", () => {
    // 0: start, 1: the box onto a new plate 2, 2: an empty plate 2 removed - the box did not move.
    const entries = [state(0), state(240, { before: [], after: ["", ""] })];
    const removed = appendEditorHistorySnapshot(entries, 1, state(240, { before: ["", ""], after: [] }));
    expect(removed.changed).toBe(true);
    expect(removed.entries).toHaveLength(3);
    expect(platesAcrossHistory(removed.entries, 2, 1, []).plates).toEqual(["", ""]);
    // Without a plate change the same bodies still make no step.
    const same = appendEditorHistorySnapshot(entries, 1, state(240));
    expect(same.changed).toBe(false);
    expect(same.entries).toHaveLength(2);
  });

  it("keeps a replaced step whose bodies went back but whose plates did not", () => {
    const entries = [state(0), state(10, { before: [], after: ["", ""] })];
    const replaced = appendEditorHistorySnapshot(entries, 1, state(0), "unlimited", Date.now(), true);
    expect(replaced.entries).toHaveLength(2);
    expect(replaced.entries[1].plateChange).toEqual({ before: [], after: ["", ""] });
    // Bodies and plates both back where they were: no step is left.
    const undone = appendEditorHistorySnapshot(entries, 1, state(0, { before: ["", ""], after: [] }), "unlimited", Date.now(), true);
    expect(undone.entries).toHaveLength(1);
  });
});
