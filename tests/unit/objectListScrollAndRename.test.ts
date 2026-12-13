// @vitest-environment jsdom
import { createElement, act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ObjectListPanel } from "@/components/workplane/ObjectListPanel";
import { SelectionSetsSection } from "@/components/workplane/SelectionSetsSection";
import { isRowFullyVisible, nextScrollTopForRow, targetRowIdForSelection } from "@/lib/objectListScroll";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const box = (id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id,
  name: id,
  kind: "box",
  color: "#ff0000",
  x: 0,
  z: 0,
  elevation: 0,
  size: 20,
  width: 20,
  depth: 20,
  height: 20,
  rotation: 0,
  ...extra,
});

let host: HTMLDivElement | null = null;
let root: Root | null = null;

afterEach(() => {
  if (root) {
    act(() => root!.unmount());
    root = null;
  }
  host?.remove();
  host = null;
});

function setNativeValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function dispatchPointerDown(target: EventTarget) {
  const event = new MouseEvent("pointerdown", { bubbles: true, cancelable: true });
  Object.assign(event, { pointerId: 1, pointerType: "mouse" });
  act(() => {
    target.dispatchEvent(event);
  });
}

describe("objectListScroll helpers (Discussion #2662)", () => {
  it("picks the newly added row, skips multi-add when any added row is visible, and skips removals/same-set/guards", () => {
    const shown = ["s1", "s2", "s3", "s4", "s5", "s6"];
    const base = { dragging: false, collapsed: false };

    // Single add from empty
    expect(targetRowIdForSelection([], ["s3"], shown, base)).toBe("s3");
    // Single add via ctrl-click far away (does not jump back to s1)
    expect(targetRowIdForSelection(["s1"], ["s1", "s6"], shown, base)).toBe("s6");
    // Range with offscreen anchor s1 and visible clicked row s5 -> no scroll
    expect(
      targetRowIdForSelection(["s1"], ["s1", "s2", "s3", "s4", "s5"], shown, {
        ...base,
        isRowVisible: (id) => id === "s5",
      }),
    ).toBeNull();
    // Multi-add where none of the added rows is visible -> LAST added row in list order
    expect(
      targetRowIdForSelection(["s1"], ["s1", "s4", "s5", "s6"], shown, {
        ...base,
        isRowVisible: () => false,
      }),
    ).toBe("s6");
    // Multi-add from empty (e.g. box select in 3D view) where none is visible -> LAST added in list order
    expect(
      targetRowIdForSelection([], ["s5", "s3"], shown, {
        ...base,
        isRowVisible: () => false,
      }),
    ).toBe("s5");
    // Select all when some added rows are visible -> no scroll
    expect(
      targetRowIdForSelection(["s1"], shown, shown, {
        ...base,
        isRowVisible: (id) => id === "s2" || id === "s3",
      }),
    ).toBeNull();
    // Removal only (deselection) or selection cleared -> no scroll
    expect(targetRowIdForSelection(["s1", "s4"], ["s1"], shown, base)).toBeNull();
    expect(targetRowIdForSelection(["s1"], [], shown, base)).toBeNull();
    // Same selection re-set (including different order) -> no scroll
    expect(targetRowIdForSelection(["s1", "s4"], ["s1", "s4"], shown, base)).toBeNull();
    expect(targetRowIdForSelection(["s1", "s4"], ["s4", "s1"], shown, base)).toBeNull();
    // Dragging or collapsed -> no scroll
    expect(targetRowIdForSelection([], ["s3"], shown, { dragging: true, collapsed: false })).toBeNull();
    expect(targetRowIdForSelection([], ["s3"], shown, { dragging: false, collapsed: true })).toBeNull();
    // Added row hidden by search or inside a collapsed folder -> no scroll
    expect(targetRowIdForSelection(["s1"], ["s1", "s99"], shown, base)).toBeNull();
  });

  it("checks full visibility and computes nearest scrollTop otherwise", () => {
    const container = { top: 100, bottom: 300, scrollTop: 50 };
    expect(isRowFullyVisible(container, { top: 120, bottom: 160 })).toBe(true);
    expect(isRowFullyVisible(container, { top: 99.5, bottom: 300.5 })).toBe(true);
    expect(isRowFullyVisible(container, { top: 280, bottom: 320 })).toBe(false);
    expect(isRowFullyVisible({ top: 0, bottom: 0 }, { top: 10, bottom: 50 })).toBe(false);

    expect(nextScrollTopForRow(container, { top: 120, bottom: 160 })).toBeNull();
    expect(nextScrollTopForRow(container, { top: 100, bottom: 300 })).toBeNull();
    expect(nextScrollTopForRow(container, { top: 99.5, bottom: 300.5 })).toBeNull();
    // Row below the visible area: scroll down just enough to reveal its bottom
    expect(nextScrollTopForRow(container, { top: 310, bottom: 350 })).toBe(100);
    // Row partially below: scroll down by the overflow
    expect(nextScrollTopForRow(container, { top: 280, bottom: 320 })).toBe(70);
    // Row above the visible area: scroll up to align its top
    expect(nextScrollTopForRow(container, { top: 70, bottom: 110 })).toBe(20);
    // Row above near the very top clamps to 0
    expect(nextScrollTopForRow({ top: 100, bottom: 300, scrollTop: 10 }, { top: 50, bottom: 90 })).toBe(0);
    // Row taller than container aligns its top
    expect(nextScrollTopForRow({ top: 100, bottom: 150, scrollTop: 20 }, { top: 110, bottom: 210 })).toBe(30);
    // Unmeasured container does nothing
    expect(nextScrollTopForRow({ top: 0, bottom: 0, scrollTop: 0 }, { top: 10, bottom: 50 })).toBeNull();
  });
});

describe("ObjectListPanel scroll-to-selection and outside-click rename (Discussion #2662)", () => {
  function mountPanel(props: Partial<Parameters<typeof ObjectListPanel>[0]> & { shapes: WorkplaneShape[]; selectedIds: string[] }) {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const fullProps = {
      onSelectShape: () => {},
      onToggleLock: () => {},
      onToggleHidden: () => {},
      onClose: () => {},
      ...props,
    };
    const renderWith = (override: Partial<typeof fullProps> = {}) => {
      act(() => {
        root!.render(createElement(ObjectListPanel, { ...fullProps, ...override }));
      });
    };
    renderWith();
    return { host, renderWith };
  }

  it("scrolls .outliner-list-wrap to an offscreen selected row and leaves already-visible rows alone", () => {
    const shapes = Array.from({ length: 10 }, (_, i) => box(`s${i}`));
    const { host, renderWith } = mountPanel({ shapes, selectedIds: [] });

    const wrap = host.querySelector(".outliner-list-wrap") as HTMLDivElement;
    wrap.scrollTop = 0;
    vi.spyOn(wrap, "getBoundingClientRect").mockImplementation(() => ({
      top: 100, bottom: 220, left: 0, right: 300, width: 300, height: 120, x: 0, y: 100, toJSON: () => {},
    }));

    const rows = Array.from(host.querySelectorAll<HTMLElement>("li[data-shape-id]"));
    rows.forEach((row, index) => {
      const main = row.querySelector<HTMLElement>(":scope > .outliner-row-main")!;
      vi.spyOn(main, "getBoundingClientRect").mockImplementation(() => {
        const top = 100 + index * 40 - wrap.scrollTop;
        return { top, bottom: top + 40, left: 0, right: 300, width: 300, height: 40, x: 0, y: top, toJSON: () => {} };
      });
    });

    // s8 is at y = 100 + 320 = 420..460, below container bottom (220) -> scrollTop should become 240
    renderWith({ selectedIds: ["s8"] });
    expect(wrap.scrollTop).toBe(240);

    // Selecting s7 (now at top = 100 + 280 - 240 = 140..180, fully visible inside 100..220) must not jump
    renderWith({ selectedIds: ["s7"] });
    expect(wrap.scrollTop).toBe(240);

    // Selecting s0 (now above container at 100 - 240 = -140..-100) scrolls back up to 0
    renderWith({ selectedIds: ["s0"] });
    expect(wrap.scrollTop).toBe(0);

    // User scrolls down manually so s6..s8 are visible (scrollTop = 240 -> visible indices 6, 7, 8)
    wrap.scrollTop = 240;
    // Shift-click range from offscreen anchor s0 to visible s8 must NOT jump back to s0
    renderWith({ selectedIds: ["s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"] });
    expect(wrap.scrollTop).toBe(240);

    // Deselecting s8 (removal only) must NOT jump back to s0
    renderWith({ selectedIds: ["s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7"] });
    expect(wrap.scrollTop).toBe(240);

    // Ctrl-click adding offscreen s9 scrolls down just enough to reveal s9 (280)
    renderWith({ selectedIds: ["s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7", "s9"] });
    expect(wrap.scrollTop).toBe(280);

    // Select all while s7..s9 are visible must NOT jump to top
    renderWith({ selectedIds: shapes.map((s) => s.id) });
    expect(wrap.scrollTop).toBe(280);

    // Clearing selection must NOT jump
    renderWith({ selectedIds: [] });
    expect(wrap.scrollTop).toBe(280);

    // Box-selecting two offscreen rows (s1, s2) scrolls to the LAST added row (s2 -> y = 180..220, scrollTop = 80)
    renderWith({ selectedIds: ["s1", "s2"] });
    expect(wrap.scrollTop).toBe(80);
  });

  it("does not expand a collapsed folder when a shape inside it is selected", () => {
    const shapes = [box("f1", { listFolder: "Parts" }), box("s2")];
    const { host, renderWith } = mountPanel({
      shapes,
      selectedIds: [],
      folders: {
        onCreate: () => {},
        onArrange: () => {},
        onRename: () => {},
        onRemove: () => {},
        onToggleHidden: () => {},
        onToggleLock: () => {},
      },
    });

    // Collapse the folder
    const toggle = host.querySelector('[data-testid="outliner-folder"] .outliner-expand-toggle') as HTMLButtonElement;
    act(() => toggle.click());
    expect(host.querySelector('li[data-shape-id="f1"]')).toBeNull();

    // Selecting f1 must keep the folder collapsed
    renderWith({ selectedIds: ["f1"] });
    expect(host.querySelector('li[data-shape-id="f1"]')).toBeNull();
  });

  it("commits object rename once on outside pointerdown (even without blur) and keeps Escape/Enter/rename-button working", () => {
    const renames: [string, string][] = [];
    const { host } = mountPanel({
      shapes: [box("a", { name: "Alpha" }), box("b", { name: "Beta" })],
      selectedIds: ["a"],
      onRenameShape: (id, name) => renames.push([id, name]),
    });

    const outside = document.createElement("canvas");
    document.body.appendChild(outside);
    try {
      // 1. Outside pointerdown (like clicking the 3D canvas which calls preventDefault and never blurs)
      const btnA = host.querySelector('li[data-shape-id="a"] .rename-btn') as HTMLButtonElement;
      act(() => btnA.click());
      const input = host.querySelector(".outliner-rename-input") as HTMLInputElement;
      expect(input).not.toBeNull();

      act(() => setNativeValue(input, "AlphaNew"));
      // Clicking inside the input must NOT commit
      dispatchPointerDown(input);
      expect(host.querySelector(".outliner-rename-input")).not.toBeNull();
      expect(renames).toEqual([]);

      // Pointerdown outside commits once; a trailing blur must NOT double-commit
      dispatchPointerDown(outside);
      act(() => input.dispatchEvent(new FocusEvent("blur", { bubbles: true })));
      expect(renames).toEqual([["a", "AlphaNew"]]);
      expect(host.querySelector(".outliner-rename-input")).toBeNull();

      // 2. Escape cancels without calling onRenameShape
      act(() => (host.querySelector('li[data-shape-id="a"] .rename-btn') as HTMLButtonElement).click());
      const input2 = host.querySelector(".outliner-rename-input") as HTMLInputElement;
      act(() => setNativeValue(input2, "Discarded"));
      act(() => {
        input2.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      expect(renames).toEqual([["a", "AlphaNew"]]);
      expect(host.querySelector(".outliner-rename-input")).toBeNull();

      // 3. Enter commits once
      act(() => (host.querySelector('li[data-shape-id="b"] .rename-btn') as HTMLButtonElement).click());
      const input3 = host.querySelector(".outliner-rename-input") as HTMLInputElement;
      act(() => setNativeValue(input3, "BetaEnter"));
      act(() => {
        input3.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      });
      expect(renames).toEqual([["a", "AlphaNew"], ["b", "BetaEnter"]]);
      expect(host.querySelector(".outliner-rename-input")).toBeNull();

      // 4. Clicking another row's rename button commits the open one and opens the second
      act(() => (host.querySelector('li[data-shape-id="a"] .rename-btn') as HTMLButtonElement).click());
      const input4 = host.querySelector(".outliner-rename-input") as HTMLInputElement;
      act(() => setNativeValue(input4, "AlphaAgain"));
      const btnB = host.querySelector('li[data-shape-id="b"] .rename-btn') as HTMLButtonElement;
      dispatchPointerDown(btnB);
      act(() => btnB.click());
      expect(renames).toEqual([["a", "AlphaNew"], ["b", "BetaEnter"], ["a", "AlphaAgain"]]);
      const inputB = host.querySelector('li[data-shape-id="b"] .outliner-rename-input') as HTMLInputElement;
      expect(inputB).not.toBeNull();
    } finally {
      outside.remove();
    }
  });

  it("commits folder rename once on outside pointerdown and supports Escape", () => {
    const folderRenames: [string, string][] = [];
    const { host } = mountPanel({
      shapes: [box("a", { listFolder: "FolderA" })],
      selectedIds: ["a"],
      folders: {
        onCreate: () => {},
        onArrange: () => {},
        onRename: (folder, next) => folderRenames.push([folder, next]),
        onRemove: () => {},
        onToggleHidden: () => {},
        onToggleLock: () => {},
      },
    });

    const outside = document.createElement("canvas");
    document.body.appendChild(outside);
    try {
      const btn = host.querySelector('[data-testid="outliner-folder"] .rename-btn') as HTMLButtonElement;
      act(() => btn.click());
      const input = host.querySelector('[data-testid="outliner-folder"] .outliner-rename-input') as HTMLInputElement;
      expect(input).not.toBeNull();
      input.value = "FolderRenamed";

      // Outside pointerdown + trailing blur commits once
      dispatchPointerDown(outside);
      act(() => input.dispatchEvent(new FocusEvent("blur", { bubbles: true })));
      expect(folderRenames).toEqual([["FolderA", "FolderRenamed"]]);
      expect(host.querySelector('[data-testid="outliner-folder"] .outliner-rename-input')).toBeNull();

      // Escape cancels
      act(() => (host.querySelector('[data-testid="outliner-folder"] .rename-btn') as HTMLButtonElement).click());
      const input2 = host.querySelector('[data-testid="outliner-folder"] .outliner-rename-input') as HTMLInputElement;
      input2.value = "CancelledFolder";
      act(() => {
        input2.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      expect(folderRenames).toEqual([["FolderA", "FolderRenamed"]]);
      expect(host.querySelector('[data-testid="outliner-folder"] .outliner-rename-input')).toBeNull();
    } finally {
      outside.remove();
    }
  });

  it("commits selection set rename once on outside pointerdown and supports Escape/Enter/rename-button", () => {
    const setRenames: [string, string][] = [];
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const sets = [
      { name: "SetA", ids: ["a"] },
      { name: "SetB", ids: ["b"] },
    ];
    const shapes = [box("a"), box("b")];
    act(() => {
      root!.render(
        createElement(SelectionSetsSection, {
          sets,
          shapes,
          selectedIds: ["a"],
          onSave: () => {},
          onSelect: () => {},
          onRename: (name, next) => setRenames.push([name, next]),
          onRemove: () => {},
        }),
      );
    });

    const outside = document.createElement("canvas");
    document.body.appendChild(outside);
    try {
      const getRenameBtns = () => Array.from(host!.querySelectorAll<HTMLButtonElement>(".outliner-set .outliner-action-btn")).filter((_, idx) => idx % 2 === 0);

      // 1. Outside pointerdown commits once; clicking inside input does not commit; trailing blur does not double-commit
      act(() => getRenameBtns()[0].click());
      const input = host.querySelector(".outliner-set-input") as HTMLInputElement;
      expect(input).not.toBeNull();
      act(() => setNativeValue(input, "SetANew"));
      dispatchPointerDown(input);
      expect(host.querySelector(".outliner-set-input")).not.toBeNull();
      expect(setRenames).toEqual([]);

      dispatchPointerDown(outside);
      act(() => input.dispatchEvent(new FocusEvent("blur", { bubbles: true })));
      expect(setRenames).toEqual([["SetA", "SetANew"]]);
      expect(host.querySelector(".outliner-set-input")).toBeNull();

      // 2. Escape cancels without committing
      act(() => getRenameBtns()[0].click());
      const input2 = host.querySelector(".outliner-set-input") as HTMLInputElement;
      act(() => setNativeValue(input2, "Discarded"));
      act(() => {
        input2.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      expect(setRenames).toEqual([["SetA", "SetANew"]]);
      expect(host.querySelector(".outliner-set-input")).toBeNull();

      // 3. Enter commits once
      act(() => getRenameBtns()[1].click());
      const input3 = host.querySelector(".outliner-set-input") as HTMLInputElement;
      act(() => setNativeValue(input3, "SetBEnter"));
      act(() => {
        input3.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      });
      expect(setRenames).toEqual([["SetA", "SetANew"], ["SetB", "SetBEnter"]]);
      expect(host.querySelector(".outliner-set-input")).toBeNull();

      // 4. Clicking another set's rename button commits the open one and opens the second
      act(() => getRenameBtns()[0].click());
      const input4 = host.querySelector(".outliner-set-input") as HTMLInputElement;
      act(() => setNativeValue(input4, "SetAAgain"));
      const btnB = getRenameBtns()[1];
      dispatchPointerDown(btnB);
      act(() => btnB.click());
      expect(setRenames).toEqual([["SetA", "SetANew"], ["SetB", "SetBEnter"], ["SetA", "SetAAgain"]]);
      expect(host.querySelector(".outliner-set-input")).not.toBeNull();
    } finally {
      outside.remove();
    }
  });
});
