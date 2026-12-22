// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SketchWorkspace, type SketchTool } from "@/components/SketchWorkspace";
import { setLengthUnit } from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SIZE = 800;
const rect = { left: 0, top: 0, right: SIZE, bottom: SIZE, width: SIZE, height: SIZE, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
const saved = {
  point: SVGSVGElement.prototype.createSVGPoint,
  ctm: SVGSVGElement.prototype.getScreenCTM,
  rect: SVGSVGElement.prototype.getBoundingClientRect,
};

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  // jsdom lays nothing out: the sketch fills a square of 800 px, and its viewBox says what that square shows.
  SVGSVGElement.prototype.getBoundingClientRect = () => rect;
  SVGSVGElement.prototype.createSVGPoint = function () {
    return { x: 0, y: 0, matrixTransform(m: DOMMatrix) { return { x: m.a * this.x + m.e, y: m.d * this.y + m.f }; } } as unknown as DOMPoint;
  };
  SVGSVGElement.prototype.getScreenCTM = function () {
    const [x, y, width, height] = this.getAttribute("viewBox")!.split(" ").map(Number);
    const scale = Math.min(SIZE / width, SIZE / height);
    const e = SIZE / 2 - (x + width / 2) * scale;
    const f = SIZE / 2 - (y + height / 2) * scale;
    return { a: scale, b: 0, c: 0, d: scale, e, f, inverse: () => ({ a: 1 / scale, b: 0, c: 0, d: 1 / scale, e: -e / scale, f: -f / scale }) } as unknown as DOMMatrix;
  };
});
afterAll(() => {
  SVGSVGElement.prototype.createSVGPoint = saved.point;
  SVGSVGElement.prototype.getScreenCTM = saved.ctm;
  SVGSVGElement.prototype.getBoundingClientRect = saved.rect;
});

let root: Root | null = null;
let host: HTMLElement | null = null;
beforeEach(() => setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE));
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const started: SketchProfile = { points: [{ id: "p0", x: 0, z: 0, mode: "corner" }], segments: [] };

function drawing() {
  const onPlanePoint = vi.fn();
  const props = {
    profile: started,
    referenceShapes: [],
    tool: "line" as SketchTool,
    activePointId: "p0",
    selected: null,
    measurement: null,
    pendingMeasurementStart: null,
    onPlanePoint,
    onAddPrimitive: vi.fn(),
    onPointPress: vi.fn(),
    onSelectSegment: vi.fn(),
    onSelectMany: vi.fn(),
    onToggleSelect: vi.fn(),
    onSelectImage: vi.fn(),
    onUpdateImage: vi.fn(),
    onDeleteImage: vi.fn(),
    onDeletePoint: vi.fn(),
    onDeleteSegment: vi.fn(),
    onMovePoint: vi.fn(),
    onTransformPoints: vi.fn(),
    onMoveHandle: vi.fn(),
    onInsertPoint: vi.fn(),
    onSetPointMode: vi.fn(),
    onClearMeasurement: vi.fn(),
    onMeasureTool: vi.fn(),
  } as unknown as Parameters<typeof SketchWorkspace>[0];
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(SketchWorkspace, props)));
  const svg = host.querySelector<SVGSVGElement>("svg.sketch-plate")!;
  const at = (type: string, x: number, y: number, more: PointerEventInit = {}) => act(() => {
    svg.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", isPrimary: true, ...more }));
  });
  return {
    onPlanePoint,
    move: (x: number, y: number) => at("pointermove", x, y),
    press: (x: number, y: number) => at("pointerdown", x, y, { button: 0, buttons: 1 }),
    wheel: (x: number, y: number, deltaY: number) => act(() => {
      svg.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaY }));
    }),
    key: (type: string, init: KeyboardEventInit) => act(() => { window.dispatchEvent(new KeyboardEvent(type, { bubbles: true, ...init })); }),
    shown: () => Number(svg.getAttribute("viewBox")!.split(" ")[2]),
    end: () => {
      const circle = svg.querySelector(".sketch-cursor-point")!;
      return { x: Number(circle.getAttribute("cx")), z: Number(circle.getAttribute("cy")) };
    },
  };
}

describe("the mouse wheel while a sketch line is drawn (#2975)", () => {
  it("zooms, and with Z held makes the line longer; the step stays through a zoom and goes with the click", () => {
    const sketch = drawing();
    sketch.move(600, 400);
    const width = sketch.shown();
    const start = sketch.end();
    sketch.wheel(600, 400, -100);
    expect(sketch.shown()).toBeLessThan(width);
    expect(sketch.end().x).toBeCloseTo(start.x, 6);

    const zoomed = sketch.shown();
    sketch.key("keydown", { key: "z", code: "KeyZ" });
    sketch.wheel(600, 400, -100);
    sketch.key("keyup", { key: "z", code: "KeyZ" });
    expect(sketch.shown()).toBe(zoomed);
    expect(sketch.end().x).toBeCloseTo(start.x + 0.01, 6);

    sketch.wheel(600, 400, 100);
    expect(sketch.shown()).toBeGreaterThan(zoomed);
    expect(sketch.end().x).toBeCloseTo(start.x + 0.01, 6);
    sketch.press(600, 400);
    expect(sketch.onPlanePoint.mock.calls[0][0].x).toBeCloseTo(start.x + 0.01, 6);
  });

  it("shows the end of the line where a click puts it when the sheet's edge stops the view", () => {
    const sketch = drawing();
    // In at the right edge, out at the left: the view would go past the sheet and is held there.
    sketch.move(790, 400);
    for (let index = 0; index < 12; index += 1) sketch.wheel(790, 400, -100);
    sketch.move(60, 400);
    const before = sketch.end();
    for (let index = 0; index < 12; index += 1) sketch.wheel(60, 400, 100);
    const shown = sketch.end();
    expect(Math.abs(shown.x - before.x)).toBeGreaterThan(1);
    sketch.press(60, 400);
    expect(sketch.onPlanePoint.mock.calls[0][0]).toEqual(shown);
  });

  it("keeps the direction of a line whose length is being typed when the view zooms", () => {
    const sketch = drawing();
    sketch.move(790, 300);
    for (let index = 0; index < 12; index += 1) sketch.wheel(790, 300, -100);
    sketch.move(60, 300);
    sketch.key("keydown", { key: "2", code: "Digit2" });
    expect(host!.querySelector("input")).toBeTruthy();
    const before = sketch.end();
    for (let index = 0; index < 12; index += 1) sketch.wheel(60, 300, 100);
    expect(sketch.end()).toEqual(before);
  });

  it.each(["Escape", "Enter"])("shows where a click goes again once the typed length is closed with %s after a zoom", (key) => {
    const sketch = drawing();
    sketch.move(790, 300);
    for (let index = 0; index < 12; index += 1) sketch.wheel(790, 300, -100);
    sketch.move(60, 300);
    sketch.key("keydown", { key: "2", code: "Digit2" });
    for (let index = 0; index < 12; index += 1) sketch.wheel(60, 300, 100);
    act(() => { host!.querySelector("input")!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); });
    expect(host!.querySelector(".sketch-typed-line")).toBeNull();
    const shown = sketch.end();
    sketch.onPlanePoint.mockClear();
    sketch.press(60, 300);
    expect(sketch.onPlanePoint.mock.calls[0][0]).toEqual(shown);
  });

  it("leaves the arrow keys' cursor alone when a typed length is closed without a zoom", () => {
    const sketch = drawing();
    sketch.move(600, 300);
    const pointed = sketch.end();
    for (let index = 0; index < 3; index += 1) sketch.key("keydown", { key: "ArrowDown", code: "ArrowDown" });
    const steered = sketch.end();
    expect(steered).not.toEqual(pointed);
    sketch.key("keydown", { key: "2", code: "Digit2" });
    act(() => { host!.querySelector("input")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    expect(sketch.end()).toEqual(steered);
  });

  it("lets Z go when Option gives its key another sign (Mac)", () => {
    const sketch = drawing();
    sketch.move(600, 400);
    sketch.key("keydown", { key: "z", code: "KeyY" });
    sketch.key("keyup", { key: "\u201a", code: "KeyY", altKey: true });
    const width = sketch.shown();
    sketch.wheel(600, 400, -100);
    expect(sketch.shown()).toBeLessThan(width);
  });
});
