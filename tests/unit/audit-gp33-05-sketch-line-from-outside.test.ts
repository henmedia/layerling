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

/** The sketch with a tool in hand and, unless said otherwise, a line begun at the middle of the plate. */
function sketchWith(more: Record<string, unknown> = {}) {
  const onPlanePoint = vi.fn();
  const onAddArc = vi.fn();
  const onAddPrimitive = vi.fn();
  let props = {
    profile: started,
    referenceShapes: [],
    tool: "line" as SketchTool,
    activePointId: "p0",
    selected: null,
    measurement: null,
    pendingMeasurementStart: null,
    onPlanePoint,
    onAddArc,
    onAddPrimitive,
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
    onFinishLine: vi.fn(),
    ...more,
  } as unknown as Parameters<typeof SketchWorkspace>[0];
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  const render = () => act(() => root!.render(createElement(SketchWorkspace, props)));
  render();
  const svg = host.querySelector<SVGSVGElement>("svg.sketch-plate")!;
  const at = (type: string, x: number, y: number, init: PointerEventInit = {}) => act(() => {
    svg.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", isPrimary: true, ...init }));
  });
  return {
    onPlanePoint,
    onAddArc,
    onAddPrimitive,
    change: (next: Record<string, unknown>) => { props = { ...props, ...next }; render(); },
    move: (x: number, y: number, init: PointerEventInit = {}) => at("pointermove", x, y, init),
    press: (x: number, y: number) => { at("pointerdown", x, y, { button: 0, buttons: 1 }); at("pointerup", x, y, { button: 0, buttons: 0 }); },
    pan: (from: [number, number], to: [number, number]) => {
      at("pointerdown", ...from, { button: 1, buttons: 4 });
      at("pointermove", ...to, { button: -1, buttons: 4 });
      at("pointerup", ...to, { button: 1, buttons: 0 });
    },
    /** The middle button down without a move, and what happens meanwhile. */
    hold: (x: number, y: number, meanwhile: () => void) => {
      at("pointerdown", x, y, { button: 1, buttons: 4 });
      meanwhile();
      at("pointerup", x, y, { button: 1, buttons: 0 });
    },
    wheel: (x: number, y: number, deltaY: number, times = 1) => {
      for (let index = 0; index < times; index += 1) act(() => {
        svg.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaY }));
      });
    },
    step: (x: number, y: number, times = 1) => {
      act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "z", code: "KeyZ", bubbles: true })); });
      for (let index = 0; index < times; index += 1) act(() => {
        svg.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaY: -100 }));
      });
      act(() => { window.dispatchEvent(new KeyboardEvent("keyup", { key: "z", code: "KeyZ", bubbles: true })); });
    },
    key: (type: string, init: KeyboardEventInit) => act(() => { window.dispatchEvent(new KeyboardEvent(type, { bubbles: true, ...init })); }),
    shown: () => Number(svg.getAttribute("viewBox")!.split(" ")[2]),
    end: () => {
      // The picked ends of an arc look the same and come first.
      const circle = [...svg.querySelectorAll(".sketch-cursor-point")].pop()!;
      return { x: Number(circle.getAttribute("cx")), z: Number(circle.getAttribute("cy")) };
    },
  };
}

/* The end of the line on screen is where the next click goes: after everything that comes between two moves of the pointer. */
describe("a sketch line begun, seen from outside the wheel (audit gp33-05)", () => {
  it("keeps the fine step when the view is dragged along in the middle of it", () => {
    const sketch = sketchWith();
    sketch.move(600, 400);
    const start = sketch.end();
    sketch.step(600, 400, 3);
    expect(sketch.end().x).toBeCloseTo(start.x + 0.03, 6);
    sketch.pan([600, 400], [500, 400]);
    const shown = sketch.end();
    expect(shown.x).toBeCloseTo(start.x + 0.03, 6);
    sketch.press(500, 400);
    expect(sketch.onPlanePoint.mock.calls[0][0]).toEqual(shown);
  });

  it("shows where a click goes after the view was dragged against the edge of the sheet", () => {
    const sketch = sketchWith();
    sketch.wheel(400, 400, -100, 3);
    sketch.move(100, 400);
    // Far further than the sheet goes.
    sketch.pan([100, 400], [790, 400]);
    sketch.pan([100, 400], [790, 400]);
    const shown = sketch.end();
    sketch.press(790, 400);
    expect(sketch.onPlanePoint.mock.calls[0][0]).toEqual(shown);
  });

  it("stays on the locked axis when the view is dragged along", () => {
    const sketch = sketchWith();
    sketch.move(600, 300);
    sketch.key("keydown", { key: "x", code: "KeyX" });
    expect(sketch.end().z).toBe(0);
    sketch.pan([600, 300], [500, 320]);
    const shown = sketch.end();
    expect(shown.z).toBe(0);
    sketch.press(500, 320);
    expect(sketch.onPlanePoint.mock.calls[0][0]).toEqual(shown);
  });

  it("shows where a click goes after an undo that takes the last point back", () => {
    const two: SketchProfile = { points: [...started.points, { id: "p1", x: 20, z: 30, mode: "corner" }], segments: [{ id: "s", startId: "p0", endId: "p1", kind: "line" }] } as SketchProfile;
    for (const hold of ["step", "axis"]) {
      const sketch = sketchWith({ profile: two, activePointId: "p1" });
      sketch.move(600, 300);
      if (hold === "step") sketch.step(600, 300, 4);
      else sketch.key("keydown", { key: "x", code: "KeyX" });
      sketch.change({ profile: started, activePointId: "p0" });
      const shown = sketch.end();
      sketch.press(600, 300);
      expect(sketch.onPlanePoint.mock.calls[0][0], hold).toEqual(shown);
      act(() => root?.unmount());
      root = null;
      host?.remove();
    }
  });

  it.each<[string, Record<string, unknown>]>([
    ["the first point of a line", { activePointId: null, profile: { points: [], segments: [] } }],
    ["the first point of a measurement", { activePointId: null, profile: { points: [], segments: [] }, tool: "measure" }],
  ])("shows where %s goes when the edge of the sheet stops the zoom", (_name, more) => {
    const sketch = sketchWith(more);
    sketch.move(790, 400);
    sketch.wheel(790, 400, -100, 12);
    sketch.move(60, 400);
    const before = sketch.end();
    sketch.wheel(60, 400, 100, 12);
    const shown = sketch.end();
    expect(Math.abs(shown.x - before.x)).toBeGreaterThan(1);
    sketch.press(60, 400);
    expect(sketch.onPlanePoint.mock.calls[0][0]).toEqual(shown);
  });

  it("shows the bend of an arc where a click puts it when the edge of the sheet stops the zoom", () => {
    const sketch = sketchWith({ activePointId: null, profile: { points: [], segments: [] }, tool: "arc" });
    sketch.move(300, 400);
    sketch.press(300, 400);
    sketch.move(500, 400);
    sketch.press(500, 400);
    sketch.move(790, 300);
    sketch.wheel(790, 300, -100, 12);
    sketch.move(60, 300);
    const before = sketch.end();
    sketch.wheel(60, 300, 100, 12);
    const shown = sketch.end();
    expect(Math.abs(shown.x - before.x)).toBeGreaterThan(1);
    sketch.press(60, 300);
    expect(sketch.onAddArc.mock.calls[0][1]).toEqual(shown);
  });

  it("zooms again after Z was let go under Command, which a Mac does not tell", () => {
    const sketch = sketchWith();
    sketch.move(600, 400);
    sketch.key("keydown", { key: "z", code: "KeyZ" });
    sketch.key("keydown", { key: "Meta", code: "MetaLeft", metaKey: true });
    sketch.key("keyup", { key: "Meta", code: "MetaLeft" });
    const width = sketch.shown();
    sketch.wheel(600, 400, -100);
    expect(sketch.shown()).toBeLessThan(width);
  });

  it("makes the fine step with Option held before Z on a Mac, on the key Z has there", () => {
    const sketch = sketchWith();
    sketch.move(600, 400);
    const steps = (init: KeyboardEventInit) => {
      const width = sketch.shown();
      sketch.key("keydown", init);
      sketch.wheel(600, 400, -100);
      sketch.key("keyup", init);
      const stepped = sketch.shown() === width;
      if (!stepped) sketch.wheel(600, 400, 100);
      return stepped;
    };
    // An English Mac writes "Ω" there, a Polish one "ż".
    expect(steps({ key: "Ω", code: "KeyZ", altKey: true })).toBe(true);
    expect(steps({ key: "ż", code: "KeyZ", altKey: true })).toBe(true);
    // On a German one Z lies where English has Y; known once it was pressed on its own.
    expect(steps({ key: "z", code: "KeyY" })).toBe(true);
    expect(steps({ key: "Ω", code: "KeyY", altKey: true })).toBe(true);
    expect(steps({ key: "¥", code: "KeyZ", altKey: true })).toBe(false);
    // Another letter on that key is that letter.
    expect(steps({ key: "y", code: "KeyY", altKey: true })).toBe(false);
  });

  it("shows a shape about to be placed where a click puts it when the edge of the sheet stops the zoom", () => {
    const sketch = sketchWith({ tool: "select", activePointId: null, cruisePrimitive: "circle" });
    const middle = () => {
      const numbers = host!.querySelector(".sketch-cruise-preview path, path.sketch-cruise-preview")!.getAttribute("d")!.match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number);
      const xs = numbers.filter((_, index) => index % 2 === 0);
      return (Math.min(...xs) + Math.max(...xs)) / 2;
    };
    sketch.move(790, 300);
    sketch.wheel(790, 300, -100, 12);
    sketch.move(60, 300);
    const before = middle();
    sketch.wheel(60, 300, 100, 12);
    const shown = middle();
    expect(Math.abs(shown - before)).toBeGreaterThan(1);
    sketch.press(60, 300);
    expect(sketch.onAddPrimitive.mock.calls[0][1].x).toBeCloseTo(shown, 0);
  });

  it("shows where a click goes after an undo with the arrow keys' cursor out, and after one while the view is held", () => {
    const two: SketchProfile = { points: [...started.points, { id: "p1", x: 20, z: 30, mode: "corner" }], segments: [{ id: "s", startId: "p0", endId: "p1", kind: "line" }] } as SketchProfile;
    const sketch = sketchWith({ profile: two, activePointId: "p1" });
    sketch.move(600, 300);
    const free = sketch.end();
    sketch.key("keydown", { key: "ArrowRight", code: "ArrowRight" });
    expect(sketch.end().x).toBeGreaterThan(free.x);
    // The editor's undo leaves no point active.
    sketch.change({ profile: started, activePointId: null });
    const shown = sketch.end();
    sketch.press(600, 300);
    expect(sketch.onPlanePoint.mock.calls[0][0]).toEqual(shown);

    sketch.change({ profile: two, activePointId: "p1" });
    sketch.move(601, 300);
    sketch.key("keydown", { key: "x", code: "KeyX" });
    sketch.hold(601, 300, () => sketch.change({ profile: started, activePointId: null }));
    const held = sketch.end();
    sketch.press(601, 300);
    expect(sketch.onPlanePoint.mock.calls[1][0]).toEqual(held);
  });

  it("keeps a typed length's direction set with the arrow keys", () => {
    const sketch = sketchWith();
    sketch.move(600, 300);
    sketch.key("keydown", { key: "ArrowDown", code: "ArrowDown" });
    const aimed = sketch.end();
    sketch.key("keydown", { key: "5", code: "Digit5" });
    expect(sketch.end()).toEqual(aimed);
  });

  it("does not jump off a point just placed", () => {
    const sketch = sketchWith();
    sketch.move(600, 300);
    sketch.step(600, 300, 5);
    const placed = sketch.end();
    sketch.press(600, 300);
    expect(sketch.onPlanePoint.mock.calls[0][0]).toEqual(placed);
    sketch.change({ profile: { points: [...started.points, { id: "p1", ...placed, mode: "corner" }], segments: [{ id: "s", startId: "p0", endId: "p1", kind: "line" }] }, activePointId: "p1" });
    expect(sketch.end()).toEqual(placed);
  });
});
