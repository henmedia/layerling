// @vitest-environment jsdom
import { act, createElement, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { useBuildPlates } from "@/components/workplane/useBuildPlates";
import { editorHistoryEntry, historyPlateChange, historyWithPlatesWritten, platesAcrossHistory, withHistoryPlateChange, type EditorHistoryEntry } from "@/lib/editorHistory";
import { plateCenterX, plateOfShape } from "@/lib/buildPlates";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Gesamtprüfung 15, package 05 (#2849): a plate added or renamed is no step of its own. Undo over a step that changed the
// plates (a body onto a new plate) and Redo again put back that step's older names: the added plate was gone, the body on
// it fell onto the plate before, and the new name was lost.

const box = (id: string, x: number): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#ff0000", x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0,
});

describe("plates written outside the history survive Undo and Redo (gp15-05)", () => {
  const workspace = { ...DEFAULT_WORKPLANE_WORKSPACE };
  const three = { ...workspace, plates: ["", "Lid", ""] };
  const a0 = box("a", 0);
  const a1 = box("a", plateCenterX(three, 1));
  const b2 = box("b", plateCenterX(three, 2));
  // 0: the start; 1: A onto a new plate 2; then plate 3 added and plate 2 named by hand; 2: B made on plate 3.
  const start = (): EditorHistoryEntry[] => [
    editorHistoryEntry([a0], []),
    withHistoryPlateChange(editorHistoryEntry([a1], ["a"]), historyPlateChange(undefined, ["", ""])),
  ];

  it("Redo back to the last step brings the added plate and its name back, and B stands on plate 3", () => {
    const entries = [...historyWithPlatesWritten(start(), 1, ["", "Lid", ""]), editorHistoryEntry([a1, b2], ["b"])];
    const back = platesAcrossHistory(entries, 2, 0, three.plates);
    expect(back.plates).toBeUndefined();
    const forward = platesAcrossHistory(entries, 0, 2, back.plates);
    expect(forward.plates).toEqual(["", "Lid", ""]);
    expect(plateOfShape({ ...workspace, plates: forward.plates }, b2)).toBe(2);
  });

  it("Undo of the later step alone leaves the plates as they are", () => {
    const entries = [...historyWithPlatesWritten(start(), 1, ["", "Lid", ""]), editorHistoryEntry([a1, b2], ["b"])];
    expect(platesAcrossHistory(entries, 2, 1, three.plates).changed).toBe(false);
  });

  it("leaves a history without a plate step, and one already in step, as it is", () => {
    const plain = [editorHistoryEntry([a0], [])];
    expect(historyWithPlatesWritten(plain, 0, ["", ""])).toBe(plain);
    const entries = start();
    expect(historyWithPlatesWritten(entries, 1, ["", ""])).toBe(entries);
  });
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

describe("the plate bar tells the history when it adds or renames a plate (gp15-05)", () => {
  it("add and rename report the plates written", () => {
    const workspace: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, plates: ["", ""] };
    const told: Array<string[] | undefined> = [];
    const hook: { current: ReturnType<typeof useBuildPlates> | null } = { current: null };
    function Harness() {
      const workspaceRef = useRef(workspace);
      hook.current = useBuildPlates({
        workspace,
        workspaceRef,
        snapGridRef: useRef(DEFAULT_SNAP_GRID),
        shapes: [],
        shapesRef: useRef<WorkplaneShape[]>([]),
        selectedIdsRef: useRef<string[]>([]),
        selectedCount: 0,
        overhangs: [],
        roundPlate: false,
        commitShapes: () => true,
        updateWorkspace: ({ workspace: next }) => {
          workspaceRef.current = next;
        },
        setNotice: () => {},
        platesWrittenOutsideHistory: (plates) => told.push(plates),
      });
      return null;
    }
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root!.render(createElement(Harness)));
    act(() => {
      hook.current!.add();
    });
    act(() => hook.current!.rename(1, "Lid"));
    expect(told).toEqual([["", "", ""], ["", "Lid", ""]]);
  });
});
