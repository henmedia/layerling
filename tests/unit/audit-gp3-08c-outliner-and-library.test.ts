// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ObjectListPanel } from "@/components/workplane/ObjectListPanel";
import { ShapeLibraryList } from "@/components/workplane/ShapeLibraryList";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { setLanguage } from "@/lib/i18n";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  setLanguage("en");
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return { host, root };
}

function makeBox(id: string, name?: string): WorkplaneShape {
  return {
    id,
    kind: "box",
    name: name ?? "",
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    dimensions: { width: 20, depth: 20, height: 20 },
    color: "#3b82f6",
    mode: "solid",
  } as WorkplaneShape;
}

function setNativeValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("Audit gp3-08c: ObjectListPanel search and ShapeLibraryList clear focus", () => {
  it("ObjectListPanel keeps search visible when shapes drop <= 4 while filtered, clears/blurs on Escape, and updates filter on language switch", () => {
    const five = [makeBox("1"), makeBox("2"), makeBox("3"), makeBox("4"), makeBox("5")];
    const props = (shapes: WorkplaneShape[]) => ({
      shapes,
      selectedIds: [],
      onSelect: () => {},
      onRename: () => {},
      onToggleVisible: () => {},
      onToggleLocked: () => {},
      onDelete: () => {},
      onDuplicate: () => {},
      onReorder: () => {},
      onClose: () => {},
    });

    const { host, root } = mount(createElement(ObjectListPanel, props(five) as never));
    const search = host.querySelector<HTMLInputElement>(".outliner-search-input")!;
    expect(search).not.toBeNull();

    // Filter for German "Quader" while in English -> 0 matches
    act(() => { setNativeValue(search, "Quader"); });
    expect(host.querySelectorAll(".outliner-item")).toHaveLength(0);

    // Switch language to German -> filteredShapes recomputes and finds all 5 boxes
    act(() => {
      setLanguage("de");
      root.render(createElement(ObjectListPanel, props(five) as never));
    });
    expect(host.querySelectorAll(".outliner-item")).toHaveLength(5);

    // Drop shapes to 2 while filter is active -> search input stays visible so user is not locked out
    act(() => {
      root.render(createElement(ObjectListPanel, props(five.slice(0, 2)) as never));
    });
    const stillSearch = host.querySelector<HTMLInputElement>(".outliner-search-input")!;
    expect(stillSearch).not.toBeNull();

    // First Escape clears filter and marks Escape handled
    stillSearch.focus();
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { stillSearch.dispatchEvent(esc); });
    expect(escapeWasHandled(esc)).toBe(true);
    // Filter is now empty and shapes.length <= 4, so search bar hides cleanly
    expect(host.querySelector(".outliner-search-input")).toBeNull();
    expect(host.querySelectorAll(".outliner-item")).toHaveLength(2);
  });

  it("ShapeLibraryList returns focus to search input when clicking Clear button", () => {
    const { host } = mount(createElement(ShapeLibraryList, {
      shapes: [{ id: "box", name: "Box" }] as never,
      label: (shape: { name: string }) => shape.name,
      renderTile: (shape: { id: string }) => createElement("button", { key: shape.id, type: "button" }, shape.id),
    } as never));

    const search = host.querySelector<HTMLInputElement>('.shape-library-search input[type="search"]')!;
    act(() => { setNativeValue(search, "box"); });
    const clearBtn = host.querySelector<HTMLButtonElement>(".shape-library-clear")!;
    expect(clearBtn).not.toBeNull();
    clearBtn.focus();
    act(() => { clearBtn.click(); });
    expect(search.value).toBe("");
    expect(document.activeElement).toBe(search);
  });
});
