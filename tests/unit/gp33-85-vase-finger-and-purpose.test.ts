// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { LeafEditor } from "@/components/workplane/VasePatternParts";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { forgetVases, vaseAsAsked } from "@/lib/vaseDraft";
import { normalizeVaseSettings } from "@/lib/vaseSettings";
import { DEFAULT_LEAF_POINTS } from "@/lib/vase/vase-patterns.mjs";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Package 85: a second finger on the leaf's outline", () => {
  let root: Root;
  let host: HTMLElement;
  let captured: Set<number>;
  const held: boolean[] = [];
  const committed: number[][][] = [];
  beforeEach(() => {
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    captured = new Set();
    held.length = 0;
    committed.length = 0;
    act(() => root.render(createElement(LeafEditor, {
      points: null,
      labels: { title: "Leaf", hint: "Drag", reset: "Reset" },
      onChange: (points: number[][] | null) => { committed.push(points!); },
      onInteractionActiveChange: (active: boolean) => { held.push(active); },
    })));
    const svg = board();
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 120, height: 150, right: 120, bottom: 150, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    svg.setPointerCapture = (id: number) => { captured.add(id); };
    svg.hasPointerCapture = (id: number) => captured.has(id);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });
  const board = () => host.querySelector<SVGSVGElement>(".vase-leaf-editor svg")!;
  const send = (type: string, pointerId: number, target: Element = board(), clientX = 80, clientY = 100) => act(() => {
    target.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX, clientY }), { pointerId }));
  });
  const point = (index: number) => board().querySelectorAll("circle")[index];

  it("the first finger's drag goes on to its own end, and the vase is held once and let go of once", () => {
    send("pointerdown", 1, point(1));
    send("pointermove", 1, board(), 108, 95);
    send("pointerdown", 2, point(2));
    send("pointermove", 2, board(), 62, 40);
    send("pointerup", 2);
    expect(held).toEqual([true]);
    expect(committed).toHaveLength(0);
    send("pointermove", 1, board(), 100, 95);
    send("pointerup", 1);
    expect(held).toEqual([true, false]);
    expect(committed).toHaveLength(1);
    // Point 1 went where the first finger took it; the second finger moved nothing.
    expect(committed[0][1][1]).toBeCloseTo((100 - 60) / 48, 3);
    expect(committed[0][2]).toEqual(DEFAULT_LEAF_POINTS[2]);
  });

  it("a drag whose end never came gives way to the next press, and is counted once", () => {
    send("pointerdown", 1, point(1));
    captured.clear();
    send("pointerdown", 2, point(2));
    send("pointermove", 2, board(), 90, 60);
    send("pointerup", 2);
    expect(held).toEqual([true, false]);
    expect(committed).toHaveLength(1);
  });
});

describe("Package 85: a vase's Purpose chosen right after a number was typed", () => {
  let root: Root;
  let host: HTMLElement;
  beforeEach(() => {
    vi.useFakeTimers();
    // A worker that is still building: the number is on its way to the vase when the purpose is chosen.
    vi.stubGlobal("Worker", class { onmessage = null; onerror = null; onmessageerror = null; postMessage() {} terminate() {} });
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    Element.prototype.scrollTo ??= () => {};
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    forgetVases();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function open(settings: Record<string, unknown>) {
    const made = makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "vase")!, { x: 0, z: 0 }) as WorkplaneShape;
    const shape = canonicalizeShape({ ...made, id: "vase-85", vase: normalizeVaseSettings({ ...made.vase, ...settings }) });
    act(() => root.render(createElement(ShapeInspector, {
      shape,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate: () => {},
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
    } as never)));
    return () => normalizeVaseSettings(vaseAsAsked(shape).vase);
  }
  const write = (id: string, value: string) => {
    const input = host.querySelector<HTMLInputElement>(`[data-property="${id}"] input[type="text"]`)!;
    act(() => input.focus());
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    return input;
  };
  const tile = (label: string) => [...host.querySelectorAll<HTMLElement>("button")].find((button) => !button.classList.contains("property-card-header") && button.textContent === label)!;

  // The panel is not drawn again between the two: the tile still knows the vase from before the number.
  it("keeps the number", () => {
    const asked = open({ section: "vieleck", polySides: 6 });
    const input = write("vase.polySides", "9");
    act(() => {
      input.blur();
      tile("Plant pot").click();
    });
    expect(asked().purpose).toBe("topf");
    expect(asked().polySides).toBe(9);
  });

  it("goes back to the purpose the panel still shows", () => {
    const asked = open({ section: "vieleck", polySides: 6 });
    act(() => {
      tile("Plant pot").click();
      tile("Vase").click();
    });
    expect(asked().purpose).toBe("vase");
  });
});
