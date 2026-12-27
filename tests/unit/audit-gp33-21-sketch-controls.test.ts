// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SketchWorkspace, type SketchTool } from "@/components/SketchWorkspace";
import { spaceMouseReportState, startSpaceMouseReport, stopSpaceMouseReport } from "@/lib/spaceMouseReport";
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

/*
 * From the cross-read of gp33-05 (no. 2 and 4) and from gp33-04 (held back): a list, slider or tick kept the keys after a
 * press on the sheet, the place of Z was forgotten with the sketch, and the 3D mouse report measured nothing in a sketch.
 */

const started: SketchProfile = { points: [{ id: "p0", x: 0, z: 0, mode: "corner" }], segments: [] };

function openSketch(more: Record<string, unknown> = {}) {
  const none = () => {};
  const props = {
    profile: started, referenceShapes: [], tool: "line" as SketchTool, activePointId: "p0", selected: null, measurement: null, pendingMeasurementStart: null,
    onOperationChange: none, onPlanePoint: none, onAddArc: none, onAddPrimitive: none, onPointPress: none, onSelectSegment: none, onSelectMany: none, onToggleSelect: none,
    onSelectImage: none, onUpdateImage: none, onDeleteImage: none, onDeletePoint: none, onDeleteSegment: none, onMovePoint: none, onTransformPoints: none, onMoveHandle: none,
    onInsertPoint: none, onSetPointMode: none, onClearMeasurement: none, onMeasureTool: none, onFinishLine: none, ...more,
  } as unknown as Parameters<typeof SketchWorkspace>[0];
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(SketchWorkspace, props)));
  const svg = host.querySelector<SVGSVGElement>("svg.sketch-plate")!;
  const pointer = (type: string, x: number, y: number, init: PointerEventInit = {}) => act(() => {
    svg.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", isPrimary: true, ...init }));
  });
  const wheel = (deltaY: number) => act(() => { svg.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: 600, clientY: 400, deltaY })); });
  const key = (type: string, init: KeyboardEventInit) => act(() => { window.dispatchEvent(new KeyboardEvent(type, { bubbles: true, ...init })); });
  const shown = () => svg.getAttribute("viewBox");
  return {
    host, svg, pointer, wheel, shown,
    /** Whether the wheel makes a fine step, not a zoom, while this key is held. */
    steps: (init: KeyboardEventInit) => {
      const before = shown();
      key("keydown", init);
      wheel(-100);
      const stepped = shown() === before;
      key("keyup", init);
      return stepped;
    },
    close: () => { act(() => root!.unmount()); host!.remove(); root = null; host = null; },
  };
}

describe("A list used in the sketch", () => {
  it.each(["mouse", "touch", "pen"])("gives the keys back when the sheet is pressed (%s)", (pointerType) => {
    const { host: page, pointer } = openSketch({ operation: "sweep", onSweepAnchorChange: () => {} });
    const list = page.querySelector<HTMLSelectElement>(".sketch-mode-badge select")!;
    list.focus();
    expect(document.activeElement).toBe(list);
    pointer("pointerdown", 600, 400, { button: 0, buttons: 1, pointerType });
    expect(document.activeElement).not.toBe(list);
    pointer("pointerup", 600, 400, { button: 0, buttons: 0, pointerType });
  });

  it("also takes the keys back from a text field when the sheet is pressed (S8-1)", () => {
    const { pointer } = openSketch();
    const field = document.createElement("input");
    document.body.appendChild(field);
    field.focus();
    pointer("pointerdown", 600, 400, { button: 0, buttons: 1 });
    expect(document.activeElement).not.toBe(field);
    field.remove();
  });
});

describe("Z for the fine step with Option held first", () => {
  it("is found on a German Mac before Z was pressed on its own, and on an American one", () => {
    const sketch = openSketch();
    sketch.pointer("pointermove", 600, 400);
    expect(sketch.steps({ key: "¥", code: "KeyZ", altKey: true })).toBe(false);
    expect(sketch.steps({ key: "Ω", code: "KeyY", altKey: true })).toBe(true);
    expect(sketch.steps({ key: "Ω", code: "KeyZ", altKey: true })).toBe(true);
    expect(sketch.steps({ key: "y", code: "KeyY", altKey: true })).toBe(false);
  });

  it("is remembered for the next sketch once Z was pressed on its own", () => {
    const first = openSketch();
    first.pointer("pointermove", 600, 400);
    expect(first.steps({ key: "z", code: "KeyY" })).toBe(true);
    first.close();
    const next = openSketch();
    next.pointer("pointermove", 600, 400);
    expect(next.steps({ key: "ż", code: "KeyY", altKey: true })).toBe(true);
    expect(next.steps({ key: "ż", code: "KeyZ", altKey: true })).toBe(false);
    // Another keyboard: what Z says on its own counts.
    expect(next.steps({ key: "z", code: "KeyZ" })).toBe(true);
    expect(next.steps({ key: "ż", code: "KeyZ", altKey: true })).toBe(true);
  });
});

describe("The 3D mouse report in a sketch", () => {
  let clock = 0;
  let frames: FrameRequestCallback[] = [];
  beforeEach(() => {
    clock = 1000;
    frames = [];
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => frames.push(run));
    vi.stubGlobal("cancelAnimationFrame", (id: number) => { frames[id - 1] = () => {}; });
  });
  afterEach(() => {
    act(() => stopSpaceMouseReport());
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const drawFrame = () => {
    const due = frames;
    frames = [];
    act(() => due.forEach((run) => run(clock)));
  };

  it("measures how fast the sheet slides and that it zooms", () => {
    const { pointer, wheel, shown } = openSketch();
    act(() => startSpaceMouseReport(10));
    drawFrame();
    const left = () => { const [x, , width] = shown()!.split(" ").map(Number); return x + width / 2; };
    const from = left();
    pointer("pointerdown", 400, 400, { button: 1, buttons: 4 });
    for (let step = 1; step <= 10; step += 1) {
      clock += 100;
      pointer("pointermove", 400 - step * 10, 400, { button: -1, buttons: 4 });
      drawFrame();
    }
    pointer("pointerup", 300, 400, { button: 1, buttons: 0 });
    const slid = Math.abs(left() - from);
    expect(slid).toBeGreaterThan(5);
    clock += 100;
    wheel(-100);
    drawFrame();
    act(() => stopSpaceMouseReport());
    const { summary, data } = spaceMouseReportState().result!;
    expect(data.samples.reduce((sum, sample) => sum + sample[3], 0)).toBeGreaterThanOrEqual(slid - 0.01);
    expect(summary.moveMmPerSecond).toBeGreaterThan(5);
    expect(summary.turnDegPerSecond).toBe(0);
    expect(data.samples.at(-1)![4]).toBeGreaterThan(1.01);
    // Nothing goes on once it has stopped.
    drawFrame();
    expect(frames).toHaveLength(0);
  });
});
