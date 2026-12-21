// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { SelectionSetsSection } from "@/components/workplane/SelectionSetsSection";
import type { SelectionSet } from "@/lib/selectionSets";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Harness({
  initialSets,
  shapes,
  selectedIds = ["a"],
}: {
  initialSets: SelectionSet[];
  shapes: readonly { id: string }[];
  selectedIds?: string[];
}) {
  const [sets, setSets] = useState<SelectionSet[]>(initialSets);
  return createElement(SelectionSetsSection, {
    sets,
    shapes,
    selectedIds,
    onSave: () => {},
    onSelect: () => {},
    onRename: (name, next) => {
      const trimmed = next.trim();
      if (!trimmed) return;
      setSets((prev) => prev.map((s) => (s.name === name ? { ...s, name: trimmed } : s)));
    },
    onRemove: (name) => {
      setSets((prev) => prev.filter((s) => s.name !== name));
    },
  });
}

describe("audit gp14-18: SelectionSetsSection focus retention", () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  afterEach(() => {
    if (root) {
      act(() => root!.unmount());
      root = null;
    }
    if (host) {
      host.remove();
      host = null;
    }
  });

  const mount = (initialSets: SelectionSet[], shapes: readonly { id: string }[] = [{ id: "a" }, { id: "b" }], selectedIds = ["a"]) => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root!.render(createElement(Harness, { initialSets, shapes, selectedIds }));
    });
    return host;
  };

  it("keeps focus on the row after committing or cancelling inline rename with Enter or Escape", () => {
    const el = mount([
      { name: "SetA", ids: ["a"] },
      { name: "SetB", ids: ["b"] },
    ]);
    const renameBtns = () => Array.from(el.querySelectorAll<HTMLButtonElement>(".outliner-set .outliner-action-btn")).filter((_, i) => i % 2 === 0);

    // Rename SetA and commit with Enter
    act(() => renameBtns()[0].click());
    const input = el.querySelector<HTMLInputElement>(".outliner-set-input")!;
    expect(input).not.toBeNull();
    input.focus();
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(el.querySelector(".outliner-set-input")).toBeNull();
    expect(document.activeElement).toBe(el.querySelectorAll(".outliner-set-name")[0]);

    // Rename SetB and cancel with Escape
    act(() => renameBtns()[1].click());
    const input2 = el.querySelector<HTMLInputElement>(".outliner-set-input")!;
    input2.focus();
    act(() => {
      input2.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(el.querySelector(".outliner-set-input")).toBeNull();
    expect(document.activeElement).toBe(el.querySelectorAll(".outliner-set-name")[1]);
  });

  it("falls back to an enabled row button when renaming an empty set (disabled name button)", () => {
    const el = mount([{ name: "EmptySet", ids: ["missing"] }], [{ id: "a" }]);
    const renameBtn = el.querySelector<HTMLButtonElement>(".outliner-set .outliner-action-btn")!;
    act(() => renameBtn.click());
    const input = el.querySelector<HTMLInputElement>(".outliner-set-input")!;
    input.focus();
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(document.activeElement).not.toBe(document.body);
    expect(el.querySelector(".outliner-set")!.contains(document.activeElement)).toBe(true);
  });

  it("moves focus to the next row, previous row, or save button when deleting selection sets", () => {
    const el = mount([
      { name: "SetA", ids: ["a"] },
      { name: "SetB", ids: ["b"] },
    ]);
    const deleteBtns = () => Array.from(el.querySelectorAll<HTMLButtonElement>(".outliner-set .outliner-action-btn")).filter((_, i) => i % 2 === 1);

    // Delete first row -> focus moves to the next row (now index 0, SetB)
    deleteBtns()[0].focus();
    act(() => deleteBtns()[0].click());
    expect(el.querySelectorAll(".outliner-set")).toHaveLength(1);
    expect(document.activeElement).not.toBe(document.body);
    expect(el.querySelectorAll(".outliner-set")[0].contains(document.activeElement)).toBe(true);

    // Delete last remaining row -> focus moves to the save button
    deleteBtns()[0].focus();
    act(() => deleteBtns()[0].click());
    expect(el.querySelectorAll(".outliner-set")).toHaveLength(0);
    expect(document.activeElement).toBe(el.querySelector(".outliner-set-save"));
  });

  it("does not steal focus when outside pointerdown commits rename", () => {
    const el = mount([{ name: "SetA", ids: ["a"] }]);
    const outsideBtn = document.createElement("button");
    document.body.appendChild(outsideBtn);
    try {
      const renameBtn = el.querySelector<HTMLButtonElement>(".outliner-set .outliner-action-btn")!;
      act(() => renameBtn.click());
      const input = el.querySelector<HTMLInputElement>(".outliner-set-input")!;
      input.focus();
      act(() => {
        outsideBtn.focus();
        outsideBtn.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      });
      expect(el.querySelector(".outliner-set-input")).toBeNull();
      expect(document.activeElement).toBe(outsideBtn);
    } finally {
      outsideBtn.remove();
    }
  });
});
