// @vitest-environment jsdom
import { act, createElement, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { useBuildPlates } from "@/components/workplane/useBuildPlates";
import { plateCenterX } from "@/lib/buildPlates";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { HistoryPlateChange } from "@/lib/editorHistory";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Antigravity round 32, point 21.2: the plates are written only after the bodies' step was taken. A refused step
// (History view, a shape lock) left the plates moved, removed or added under bodies that were not.

const box = (id: string, x: number): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#ff0000", x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0,
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

type Plates = ReturnType<typeof useBuildPlates>;

function mount(accept: boolean, workspace: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, plates: ["A", "B", "C"] }) {
  const shapes = [box("a", 0), box("b", plateCenterX(workspace, 1)), box("c", plateCenterX(workspace, 2))];
  const commits: Array<{ shapes: WorkplaneShape[]; plateChange?: HistoryPlateChange }> = [];
  const writes: WorkplaneWorkspaceSettings[] = [];
  const hook: { current: Plates | null } = { current: null };
  function Harness() {
    const workspaceRef = useRef(workspace);
    const snapGridRef = useRef(DEFAULT_SNAP_GRID);
    const shapesRef = useRef(shapes);
    const selectedIdsRef = useRef<string[]>(["a"]);
    hook.current = useBuildPlates({
      workspace,
      workspaceRef,
      snapGridRef,
      shapes,
      shapesRef,
      selectedIdsRef,
      selectedCount: 1,
      overhangs: [],
      roundPlate: false,
      commitShapes: (next, _selection, _message, plateChange) => {
        commits.push({ shapes: next, plateChange });
        return accept;
      },
      updateWorkspace: ({ workspace: next }) => {
        workspaceRef.current = next;
        writes.push(next);
      },
      setNotice: () => {},
    });
    return null;
  }
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(Harness)));
  return { hook, commits, writes };
}

describe("build plates are written after the bodies' step (round 32, 21.2)", () => {
  it("a refused step leaves the plates as they were", () => {
    for (const run of [
      (plates: Plates) => plates.move(2, 0),
      (plates: Plates) => plates.remove(1),
      (plates: Plates) => plates.moveSelectionToPlate(-1),
      (plates: Plates) => plates.arrange(),
    ]) {
      const { hook, commits, writes } = mount(false);
      act(() => void run(hook.current!));
      expect(commits.length).toBe(1);
      expect(writes).toEqual([]);
      act(() => root?.unmount());
      root = null;
    }
  });

  it("a taken step writes the plates it recorded for Undo", () => {
    const moved = mount(true);
    act(() => moved.hook.current!.move(2, 0));
    expect(moved.writes.map((entry) => entry.plates)).toEqual([["C", "A", "B"]]);
    expect(moved.commits[0].plateChange).toEqual({ before: ["A", "B", "C"], after: ["C", "A", "B"] });
    act(() => root?.unmount());
    root = null;

    const removed = mount(true);
    act(() => removed.hook.current!.remove(1));
    expect(removed.writes.map((entry) => entry.plates)).toEqual([["A", "C"]]);
    expect(removed.commits[0].plateChange).toEqual({ before: ["A", "B", "C"], after: ["A", "C"] });
    act(() => root?.unmount());
    root = null;

    const added = mount(true);
    let index: number | null = null;
    act(() => {
      index = added.hook.current!.moveSelectionToPlate(-1);
    });
    expect(index).toBe(3);
    expect(added.writes.map((entry) => entry.plates)).toEqual([["A", "B", "C", ""]]);
    expect(added.commits[0].plateChange).toEqual({ before: ["A", "B", "C"], after: ["A", "B", "C", ""] });
  });

  it("a commit that says nothing (void) counts as taken, as before", () => {
    const { hook, writes } = mount(undefined as unknown as boolean);
    act(() => hook.current!.remove(2));
    expect(writes.length).toBe(1);
  });
});
