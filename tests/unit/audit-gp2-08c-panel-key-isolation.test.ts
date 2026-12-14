// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { LayerCheckPanel, type LayerCheckToolState } from "@/components/workplane/LayerCheckPanel";
import { ObjectListPanel } from "@/components/workplane/ObjectListPanel";
import { ShapeMenuPanel } from "@/components/workplane/ShapeMenuPanel";
import { escapeWasHandled } from "@/lib/escapeHandled";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const WORKSPACE: WorkplaneWorkspaceSettings = {
  units: "Metric (Default)",
  scale: "1:1 (millimeters)",
  accuracy: 2,
} as WorkplaneWorkspaceSettings;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mount(element: ReturnType<typeof createElement>, parent: HTMLElement = document.body) {
  const host = document.createElement("div");
  parent.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

function box(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    kind: "box",
    name: id,
    x: 0,
    y: 0,
    z: 0,
    width: 20,
    depth: 20,
    height: 20,
    color: "#cccccc",
    mode: "solid",
    ...extra,
  } as unknown as WorkplaneShape;
}

describe("Panel keyboard handlers do not leak handled keys to window", () => {
  it("LayerCheckPanel layer view keeps Arrow, Home, Space, and N from reaching window", () => {
    const windowKey = vi.fn();
    window.addEventListener("keydown", windowKey);
    cleanups.push(() => window.removeEventListener("keydown", windowKey));

    const onView = vi.fn();
    const onStep = vi.fn();
    const state: LayerCheckToolState = {
      settings: { layerHeight: 0.2, nozzle: 0.4, overhangHint: 45, overhangProblem: 60, bridgeSpan: 5, minWall: 0.8, smallIsland: 1, minArea: 0.1 },
      result: {
        layerHeight: 0.2,
        coarsened: false,
        layers: [
          { number: 1, z: 0.1, top: 0.2, islands: 1, areaMm2: 100 },
          { number: 2, z: 0.3, top: 0.4, islands: 1, areaMm2: 100 },
          { number: 3, z: 0.5, top: 0.6, islands: 1, areaMm2: 100 },
        ],
        findings: [],
        unchecked: [],
      } as unknown as LayerCheckToolState["result"],
      running: false,
      progress: 1,
      stopped: false,
      error: null,
      checked: null,
      scopeIds: null,
      activeId: null,
      request: 0,
      filterKind: "",
      filterPart: "",
      view: { open: true, layer: 2, mode: "upTo", from: 1, ghost: false, playing: false, speed: 10 },
    };

    const host = mount(createElement(LayerCheckPanel, {
      scope: "All",
      state,
      workspace: WORKSPACE,
      stale: false,
      onChange: () => {},
      onCheck: () => {},
      onStop: () => {},
      onFinding: () => {},
      onStep,
      onAction: () => {},
      onFilter: () => {},
      onView,
      onClose: () => {},
    }));

    const slider = host.querySelector<HTMLElement>('.layer-view-track[role="slider"]')!;
    expect(slider).toBeTruthy();
    slider.focus();

    for (const key of ["ArrowUp", "ArrowDown", "Home", " ", "n"]) {
      act(() => {
        slider.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      });
    }
    expect(onView).toHaveBeenCalled();
    expect(onStep).toHaveBeenCalledTimes(1);
    expect(windowKey).not.toHaveBeenCalled();
  });

  it("ObjectListPanel shape and folder drag handles keep Arrow keys from reaching window and expose a11y attributes", () => {
    const windowKey = vi.fn();
    window.addEventListener("keydown", windowKey);
    cleanups.push(() => window.removeEventListener("keydown", windowKey));

    const onMoveShape = vi.fn();
    const onArrange = vi.fn();
    const groupChild = box("c1");
    const shapes = [
      box("s1", { listFolder: "Folder A" }),
      box("s2", { groupedShapes: [groupChild] }),
      box("s3"),
      box("s4"),
      box("s5"),
    ];

    const host = mount(createElement(ObjectListPanel, {
      shapes,
      selectedIds: ["s2"],
      onSelectShape: () => {},
      onToggleLock: () => {},
      onToggleHidden: () => {},
      onRenameShape: () => {},
      onMoveShape,
      folders: {
        onCreate: () => {},
        onArrange,
        onRename: () => {},
        onRemove: () => {},
        onToggleHidden: () => {},
        onToggleLock: () => {},
      },
      onClose: () => {},
    }));

    // Shape and folder drag handles keep Arrow keys from bubbling to window.
    const folderHandle = host.querySelector<HTMLButtonElement>('li[data-folder="Folder A"] .outliner-drag-handle')!;
    const shapeHandle = host.querySelector<HTMLButtonElement>('li[data-shape-id="s2"] .outliner-drag-handle')!;
    expect(folderHandle).toBeTruthy();
    expect(shapeHandle).toBeTruthy();

    act(() => {
      folderHandle.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
      shapeHandle.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
    });
    expect(onArrange).toHaveBeenCalled();
    expect(windowKey).not.toHaveBeenCalled();

    // Group expand toggle has aria-expanded; search input and shape rename input have aria-label.
    const expandBtn = host.querySelector<HTMLButtonElement>('li[data-shape-id="s2"] .outliner-expand-toggle')!;
    expect(expandBtn.getAttribute("aria-expanded")).toBe("false");

    const searchInput = host.querySelector<HTMLInputElement>(".outliner-search-input")!;
    expect(searchInput.getAttribute("aria-label")).toBeTruthy();

    const renameBtn = host.querySelector<HTMLButtonElement>('li[data-shape-id="s2"] .rename-btn')!;
    act(() => renameBtn.click());
    const renameInput = host.querySelector<HTMLInputElement>('li[data-shape-id="s2"] .outliner-rename-input')!;
    expect(renameInput.getAttribute("aria-label")).toBeTruthy();
  });

  it("ShapeMenuPanel resize handle keeps Arrow keys from reaching window", () => {
    const windowKey = vi.fn();
    window.addEventListener("keydown", windowKey);
    cleanups.push(() => window.removeEventListener("keydown", windowKey));

    const editor = document.createElement("div");
    editor.className = "layerling-editor";
    Object.defineProperty(editor, "clientWidth", { value: 1200, configurable: true });
    Object.defineProperty(editor, "clientHeight", { value: 800, configurable: true });
    document.body.appendChild(editor);
    cleanups.push(() => editor.remove());

    const host = mount(createElement(ShapeMenuPanel, {
      title: "Shapes",
      helpSection: "addShape",
      pinned: false,
      onTogglePinned: () => {},
      resizable: true,
      children: createElement("div", null, "content"),
    }), editor);

    const handle = host.querySelector<HTMLElement>(".shape-menu-resize-right")!;
    expect(handle).toBeTruthy();
    handle.focus();
    act(() => {
      handle.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    });
    expect(windowKey).not.toHaveBeenCalled();
  });

  it("EdgeModifierSlider marks Escape handled when reverting a typed draft", () => {
    const onChange = vi.fn();
    const host = mount(createElement(EdgeModifierSlider, {
      label: "Radius",
      value: 2,
      min: 0.1,
      max: 10,
      step: 0.1,
      workspace: WORKSPACE,
      length: true,
      onChange,
    }));

    const input = host.querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => input.focus());
    const ev = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      input.dispatchEvent(ev);
    });
    expect(escapeWasHandled(ev)).toBe(true);
    expect(ev.defaultPrevented).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
  });
});
