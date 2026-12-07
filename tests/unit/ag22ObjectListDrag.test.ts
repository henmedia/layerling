// @vitest-environment jsdom
import { createElement } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ObjectListPanel, sameDropTarget } from "@/components/workplane/ObjectListPanel";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const box = (id: string): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#ff0000", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0,
});

// jsdom lays nothing out: every row is 20 px high, the list starts at `listTop` (scrolling moves it as a whole).
const ROW = 20;
let listTop = 0;
let measured = 0;
const originalRect = HTMLElement.prototype.getBoundingClientRect;

beforeEach(() => {
  listTop = 0;
  measured = 0;
  HTMLElement.prototype.setPointerCapture = () => {};
  HTMLElement.prototype.getBoundingClientRect = function rect(this: HTMLElement) {
    measured += 1;
    const list = this.closest("ul.outliner-list") as HTMLElement | null;
    const row = this.closest("li[data-shape-id]") as HTMLElement | null;
    let top = listTop;
    if (row && list) top = listTop + Array.from(list.children).indexOf(row) * ROW;
    const height = row ? ROW : 0;
    return { top, bottom: top + height, height, left: 0, right: 200, width: 200, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
  };
});

let host: HTMLDivElement | null = null;
let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  host = null;
  root = null;
  HTMLElement.prototype.getBoundingClientRect = originalRect;
});

function render(count: number) {
  const moved: unknown[][] = [];
  const shapes = Array.from({ length: count }, (_, index) => box(`s${index}`));
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(createElement(ObjectListPanel, {
      shapes,
      selectedIds: [],
      onSelectShape: () => {},
      onToggleLock: () => {},
      onToggleHidden: () => {},
      onMoveShape: (...args: unknown[]) => { moved.push(args); },
      onClose: () => {},
    }));
  });
  return { list: host, moved };
}

const handleOf = (list: HTMLElement, id: string) => list.querySelector(`li[data-shape-id="${id}"] > .outliner-row-main > .outliner-drag-handle`)!;
const pointer = (target: Element, type: string, clientY: number) =>
  act(() => {
    target.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0, clientY }));
  });

describe("dragging a row in a long object list (AG round 22, point 17)", { timeout: 30000 }, () => {
  it("measures the rows once while the pointer stays over the same place, not on every move", () => {
    const { list } = render(60);
    const handle = handleOf(list, "s0");
    pointer(handle, "pointerdown", 5);
    pointer(handle, "pointermove", 605); // in front of s30
    const afterFirst = measured;
    expect(afterFirst).toBeGreaterThanOrEqual(60);
    for (let step = 0; step < 50; step += 1) pointer(handle, "pointermove", 601 + (step % 8)); // still in the upper half of s30
    // The first move changed the drop place and so rendered: the rows are measured once more (61 + the list's top),
    // after that only the top of the list per move. Measured row by row on every move it was 50 × 31.
    expect(measured - afterFirst).toBe(62 + 49);
    expect(list.querySelector('li[data-shape-id="s30"]')!.classList.contains("drop-before")).toBe(true);
    pointer(handle, "pointerup", 605);
  });

  it("lands where the rows are after the list is scrolled during the drag", () => {
    const { list, moved } = render(60);
    const handle = handleOf(list, "s0");
    pointer(handle, "pointerdown", 5);
    pointer(handle, "pointermove", 605); // in front of s30, rows measured
    listTop = -200; // scrolled down by 10 rows
    pointer(handle, "pointermove", 605);
    expect(list.querySelector('li[data-shape-id="s40"]')!.classList.contains("drop-before")).toBe(true);
    pointer(handle, "pointerup", 605);
    expect(moved).toEqual([["s0", "s40"]]);
  });

  it("drops behind the last row below the list", () => {
    const { list, moved } = render(10);
    const handle = handleOf(list, "s0");
    pointer(handle, "pointerdown", 5);
    pointer(handle, "pointermove", 500);
    expect(list.querySelector('li[data-shape-id="s9"]')!.classList.contains("drop-after")).toBe(true);
    pointer(handle, "pointerup", 500);
    expect(moved).toEqual([["s0", null]]);
  });

  it("tells drop places apart", () => {
    expect(sameDropTarget({ before: "a" }, { before: "a" })).toBe(true);
    expect(sameDropTarget({ before: null }, { before: null })).toBe(true);
    expect(sameDropTarget({ before: "a" }, { before: "b" })).toBe(false);
    expect(sameDropTarget({ before: "a" }, { into: "a" })).toBe(false);
    expect(sameDropTarget({ into: "g" }, { into: "g" })).toBe(true);
  });
});
