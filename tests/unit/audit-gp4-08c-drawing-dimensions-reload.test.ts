// @vitest-environment jsdom
import * as THREE from "three";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { DrawingDimensionsWindow, type DrawingDimensionSource } from "@/components/workplane/DrawingDimensionsWindow";
import { generateDrawing } from "@/lib/drawingExport";
import type { DrawingDimension } from "@/lib/drawingInfo";
import type { DrawingMesh } from "@/lib/drawingProjection";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The window reads the board's screen matrix; jsdom has none. The board is drawn at one pixel per mm, from (0, 0).
beforeAll(() => {
  class Point {
    constructor(public x = 0, public y = 0) {}
    matrixTransform() { return this; }
  }
  (globalThis as { DOMPoint?: unknown }).DOMPoint ??= Point;
  const identity = { a: 1, inverse() { return identity; } };
  (SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => identity;
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} disconnect() {} };
});

function box(width: number): DrawingMesh {
  const geometry = new THREE.BoxGeometry(width, 10, 10).translate(width / 2, 5, 5).toNonIndexed();
  const positions = geometry.getAttribute("position");
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i < positions.count; i++) vertices.push([positions.getX(i), positions.getY(i), positions.getZ(i)]);
  for (let i = 0; i < positions.count; i += 3) faces.push([i, i + 1, i + 2]);
  return { vertices, faces };
}

function sourceOf(width: number): DrawingDimensionSource {
  return { views: generateDrawing([box(width)], "Box").views, selection: true };
}

const roots: Array<{ root: Root; host: HTMLElement }> = [];
afterEach(() => {
  for (const { root, host } of roots.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
  vi.useRealTimers();
});

async function settle() {
  await act(async () => {
    vi.advanceTimersByTime(50);
    await Promise.resolve();
    await Promise.resolve();
  });
}

/** A click on the front view at a point of the stored frame (x right, y up from the view's lower left corner). */
function clickAt(view: { projection: { width: number; height: number } }, x: number, y: number) {
  const svg = document.querySelector<SVGSVGElement>("[data-testid='drawing-dimensions-board']");
  if (!svg) throw new Error("no board");
  const clientX = x - view.projection.width / 2;
  const clientY = view.projection.height / 2 - y;
  act(() => {
    svg.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: 0, clientX, clientY }));
  });
}

describe("dimensions window when what the export draws changes (gp4-08c)", () => {
  it("does not finish a dimension begun on the views drawn before", async () => {
    vi.useFakeTimers();
    const first = sourceOf(20);
    const second = sourceOf(40);
    const onChange = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    roots.push({ root, host });
    const render = (load: () => Promise<DrawingDimensionSource>, key: number) => act(() => root.render(createElement(DrawingDimensionsWindow, {
      load, sourceKey: key, dimensions: [], onChange, onClose: () => {},
    })));
    render(async () => first, 1);
    await settle();
    const frontBefore = first.views.find((view) => view.id === "F")!;
    expect(frontBefore.projection.width).toBeCloseTo(20, 3);
    // The right lower corner of the 20 mm box: a dimension begins there.
    clickAt(frontBefore, 20, 0);

    // Another body is picked in the view: the window draws the 40 mm box.
    render(async () => second, 2);
    await settle();
    const frontAfter = second.views.find((view) => view.id === "F")!;
    expect(frontAfter.projection.width).toBeCloseTo(40, 3);
    // A corner of the new box, then a click far off: with the old begin kept, this made a 20 mm dimension on a box
    // that has no corner at 20.
    clickAt(frontAfter, 40, 0);
    clickAt(frontAfter, 30, 40);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("offers no stale dimensions to remove by the old views when the new ones cannot be drawn", async () => {
    vi.useFakeTimers();
    const first = sourceOf(20);
    const dimensions: DrawingDimension[] = [
      { view: "F", kind: "horizontal", a: [0, 0], b: [20, 0], at: -5 },
      { view: "F", kind: "horizontal", a: [0, 0], b: [33, 0], at: -5 },
    ];
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    roots.push({ root, host });
    const render = (load: () => Promise<DrawingDimensionSource>, key: number) => act(() => root.render(createElement(DrawingDimensionsWindow, {
      load, sourceKey: key, dimensions, onChange: () => {}, onClose: () => {},
    })));
    render(async () => first, 1);
    await settle();
    const removeStale = () => [...document.querySelectorAll<HTMLButtonElement>(".drawing-dimensions-action")].filter((button) => /1/.test(button.textContent ?? ""));
    expect(removeStale()).toHaveLength(1);

    render(async () => { throw new Error("Nothing to draw"); }, 2);
    await settle();
    expect(document.querySelector(".drawing-dimensions-message")?.textContent).toBe("Nothing to draw");
    expect(removeStale()).toHaveLength(0);
  });
});
