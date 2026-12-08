// @vitest-environment jsdom
import { act, createElement, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { PlateBar } from "@/components/workplane/PlateBar";
import { plateDisplayLabel, useBuildPlates } from "@/components/workplane/useBuildPlates";
import { plateCenterX, plateOfShape } from "@/lib/buildPlates";
import { MAX_BUILD_PLATES } from "@/lib/buildPlateNames";
import { t } from "@/lib/i18n";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const box = (id: string, x: number, z: number, width = 20, depth = 20): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#ff0000", x, z, elevation: 0, size: Math.max(width, depth), width, depth, height: 10, rotation: 0,
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

type Commit = { shapes: WorkplaneShape[]; message?: string };

/** The plate bar wired to the build-plates hook the way the editor wires it. */
function mount(shapes: WorkplaneShape[], selected: string[] = [], workspace: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, plates: ["", ""] }) {
  const commits: Commit[] = [];
  const workspaces: WorkplaneWorkspaceSettings[] = [];
  const notices: string[] = [];
  function Harness() {
    const workspaceRef = useRef(workspace);
    const snapGridRef = useRef(DEFAULT_SNAP_GRID);
    const shapesRef = useRef(shapes);
    const selectedIdsRef = useRef(selected);
    const plates = useBuildPlates({
      workspace,
      workspaceRef,
      snapGridRef,
      shapes,
      shapesRef,
      selectedIdsRef,
      selectedCount: selected.length,
      overhangs: [],
      roundPlate: false,
      commitShapes: (next, _selection, message) => commits.push({ shapes: next, message }),
      updateWorkspace: ({ workspace: next }) => workspaces.push(next),
      setNotice: (message) => notices.push(message),
    });
    return createElement(PlateBar, {
      plates: plates.plates,
      active: plates.active,
      selectionCount: selected.length,
      perRow: plates.perRow,
      onPerRow: plates.setPerRow,
      onSelect: plates.select,
      onAdd: plates.add,
      onShowAll: plates.showAll,
      onSelectBodies: () => {},
      onRename: plates.rename,
      onMove: plates.move,
      onRemove: plates.remove,
      onArrange: plates.arrange,
      onExport: () => {},
      onClose: plates.closeBar,
    });
  }
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(Harness)));
  const label = selected.length ? t("plates.arrangeSelected", { count: selected.length }) : t("plates.arrange");
  const button = [...container.querySelectorAll<HTMLButtonElement>("button")].find((entry) => entry.textContent?.trim() === label)!;
  const plateTab = (index: number) => container!.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index]!;
  return { button, plateTab, commits, workspaces, notices, workspace };
}

describe("Arrange on plates button", () => {
  it("arranges every body when nothing is selected", () => {
    const { button, commits } = mount([box("a", 0, 0), box("b", 0, 0)]);
    expect(button).toBeTruthy();
    act(() => button.click());
    expect(commits).toHaveLength(1);
    const [a, b] = commits[0].shapes;
    // Both were stacked on the same spot; laid out in a row they no longer are.
    expect(a.x !== b.x || a.z !== b.z).toBe(true);
  });

  it("arranges only the selection", () => {
    const { button, commits } = mount([box("a", 0, 0), box("b", 0, 0), box("c", 0, 0)], ["a", "b"]);
    act(() => button.click());
    expect(commits).toHaveLength(1);
    const c = commits[0].shapes.find((shape) => shape.id === "c")!;
    expect([c.x, c.z]).toEqual([0, 0]);
  });

  it("keeps a selection on plate 2 on plate 2 instead of moving it onto plate 1", () => {
    const workspace: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, width: 200, depth: 200, plates: ["", ""] };
    const p2x = plateCenterX(workspace, 1);
    const { button, commits } = mount(
      [box("on-p1", 0, 0), box("a", p2x, 0), box("b", p2x, 0)],
      ["a", "b"],
      workspace,
    );
    act(() => button.click());
    expect(commits).toHaveLength(1);
    const after = commits[0].shapes;
    const onP1 = after.find((shape) => shape.id === "on-p1")!;
    const a = after.find((shape) => shape.id === "a")!;
    const b = after.find((shape) => shape.id === "b")!;
    expect([onP1.x, onP1.z]).toEqual([0, 0]);
    expect(plateOfShape(workspace, a)).toBe(1);
    expect(plateOfShape(workspace, b)).toBe(1);
    expect(a.x !== b.x || a.z !== b.z).toBe(true);
    // The message names the plate they went onto, not the design's two plates.
    expect(commits[0].message).toBe(t("status.platesArrangedOnPlate", { count: 2, plate: plateDisplayLabel(workspace, 1) }));
  });

  it("spills a selection on plate 2 onto plate 3 rather than back onto plate 1", () => {
    const workspace: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, width: 200, depth: 200, plates: ["", ""] };
    const p2x = plateCenterX(workspace, 1);
    const { button, commits, workspaces } = mount(
      [box("a", p2x, 0, 150, 150), box("b", p2x, 0, 150, 150)],
      ["a", "b"],
      workspace,
    );
    act(() => button.click());
    expect(commits).toHaveLength(1);
    expect(workspaces).toHaveLength(1);
    const afterWorkspace = workspaces[0];
    expect(afterWorkspace.plates).toHaveLength(3);
    const plates = commits[0].shapes.map((shape) => plateOfShape(afterWorkspace, shape));
    expect(plates.sort((x, y) => x - y)).toEqual([1, 2]);
  });

  it("starts on the active plate when the selection spans several plates", () => {
    const workspace: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, width: 200, depth: 200, plates: ["", ""] };
    const p2x = plateCenterX(workspace, 1);
    const { button, plateTab, commits } = mount(
      [box("a", 0, 0), box("b", p2x, 0)],
      ["a", "b"],
      workspace,
    );
    act(() => plateTab(1).click());
    act(() => button.click());
    expect(commits).toHaveLength(1);
    expect(commits[0].shapes.map((shape) => plateOfShape(workspace, shape))).toEqual([1, 1]);
  });

  const lastPlates = (): WorkplaneWorkspaceSettings => ({ ...DEFAULT_WORKPLANE_WORKSPACE, width: 200, depth: 200, plates: Array<string>(MAX_BUILD_PLATES).fill("") });

  it("says a selection on the last plate found no room, not that it is larger than a plate", () => {
    const workspace = lastPlates();
    const last = plateCenterX(workspace, MAX_BUILD_PLATES - 1);
    const { button, commits } = mount([box("a", last, 0, 150, 150), box("b", last, 0, 150, 150)], ["a", "b"], workspace);
    act(() => button.click());
    expect(commits).toHaveLength(1);
    const message = commits[0].message ?? "";
    expect(message).toContain(t("status.platesArrangedNoRoom", { count: 1 }));
    expect(message).not.toContain(t("status.platesArrangedLeftOver", { count: 1 }));
    expect(commits[0].shapes.map((shape) => plateOfShape(workspace, shape))).toEqual([MAX_BUILD_PLATES - 1, MAX_BUILD_PLATES - 1]);
  });

  it("says there is no room when nothing of the selection fits on its plate or after it", () => {
    const workspace = lastPlates();
    const last = plateCenterX(workspace, MAX_BUILD_PLATES - 1);
    const { button, commits, notices } = mount([box("held", last, 0, 190, 190), box("a", last, 0, 150, 150)], ["a"], workspace);
    act(() => button.click());
    expect(commits).toHaveLength(0);
    expect(notices).toEqual([t("status.platesArrangeNoRoom")]);
  });
});
