// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace } from "@/components/SketchWorkspace";
import { escapeWasHandled } from "@/lib/escapeHandled";
import type { SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.PointerEvent ??= class extends MouseEvent {
    pointerId: number;
    pointerType: string;
    isPrimary: boolean;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? "mouse";
      this.isPrimary = init.isPrimary ?? true;
    }
  };
  const matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse() { return matrix; } };
  const element = Element.prototype as unknown as Record<string, unknown>;
  element.hasPointerCapture ??= () => false;
  element.setPointerCapture ??= () => undefined;
  element.releasePointerCapture ??= () => undefined;
  const proto = SVGElement.prototype as unknown as Record<string, unknown>;
  proto.getScreenCTM ??= () => matrix;
  proto.createSVGPoint ??= () => ({ x: 0, y: 0, matrixTransform(this: { x: number; y: number }) { return { x: this.x, y: this.y }; } });
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
});

let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
});

function mount(profile: SketchProfile, more: Record<string, unknown> = {}) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const calls = {
    onPlanePoint: vi.fn(), onAddArc: vi.fn(), onPointPress: vi.fn(), onSelectSegment: vi.fn(), onSelectMany: vi.fn(), onEraseMany: vi.fn(),
    onToggleSelect: vi.fn(), onDeletePoint: vi.fn(), onDeleteSegment: vi.fn(), onMovePoint: vi.fn(), onCornerDialogChange: vi.fn(),
  };
  let props: Record<string, unknown> = {
    profile, referenceShapes: [], tool: "select", activePointId: null, selected: null, measurement: null, pendingMeasurementStart: null, initialSnap: 1,
    onAddPrimitive: vi.fn(), onSelectImage: vi.fn(), onUpdateImage: vi.fn(), onDeleteImage: vi.fn(), onTransformPoints: vi.fn(), onMoveHandle: vi.fn(),
    onInsertPoint: vi.fn(), onSetPointMode: vi.fn(), onClearMeasurement: vi.fn(), onMeasureTool: vi.fn(), ...calls, ...more,
  };
  const render = (next: Record<string, unknown> = {}) => {
    props = { ...props, ...next };
    act(() => root.render(h(SketchWorkspace, props as never)));
  };
  render();
  cleanup = () => {
    act(() => root.unmount());
    host.remove();
  };
  const svg = host.querySelector("svg.sketch-plate")!;
  const line = (id: string) => host.querySelector(`[data-segment-id="${id}"]`)!;
  const point = (id: string) => host.querySelector(`[data-sketch-entity="point"][data-point-id="${id}"]`)!;
  return { host, svg, line, point, render, ...calls };
}

const fire = (target: EventTarget, type: string, x: number, y: number, init: PointerEventInit = {}) => act(() => {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: type === "pointerup" ? 0 : 1, pointerType: "mouse", pointerId: 1, isPrimary: true, clientX: x, clientY: y, ...init }));
});
const click = (target: EventTarget, svg: Element, x: number, y: number, init: PointerEventInit = {}) => {
  fire(target, "pointerdown", x, y, init);
  fire(svg, "pointerup", x, y, init);
};

/** A bow from (0,0) to (40,0): its middle lies at (20,-30), its chord's middle at (20,0) in empty air. */
const bow = {
  points: [
    { id: "p1", x: 0, z: 0, mode: "corner", handleOut: { x: 0, z: -40 } },
    { id: "p2", x: 40, z: 0, mode: "corner", handleIn: { x: 40, z: -40 } },
  ],
  segments: [{ id: "s0", startId: "p1", endId: "p2", kind: "bezier" }],
} as unknown as SketchProfile;
const straight = {
  points: [{ id: "p1", x: 0, z: 0, mode: "corner" }, { id: "p2", x: 40, z: 0, mode: "corner" }],
  segments: [{ id: "s0", startId: "p1", endId: "p2", kind: "line" }],
} as unknown as SketchProfile;

describe("a frame drawn with Select or Erase and a curve", () => {
  const frame = (svg: Element, from: [number, number], to: [number, number]) => {
    fire(svg, "pointerdown", ...from);
    fire(svg, "pointermove", ...to);
    fire(svg, "pointerup", ...to);
  };
  it.each(["select", "erase"] as const)("takes the curve by its own middle, not by the middle of the straight way between its ends (%s)", (tool) => {
    const { svg, onSelectMany, onEraseMany } = mount(bow, { tool });
    const taken = () => tool === "erase" ? onEraseMany.mock.calls.at(-1)?.slice(0, 2) : onSelectMany.mock.calls.at(-1)?.slice(0, 2);
    frame(svg, [12, -36], [28, -24]);
    expect(taken()).toEqual([[], ["s0"]]);
    frame(svg, [12, -6], [28, 6]);
    expect(taken()).toEqual([[], []]);
    // By an end, as before.
    frame(svg, [-5, -5], [5, 5]);
    expect(taken()).toEqual([["p1"], ["s0"]]);
  });
  it.each(["select", "erase"] as const)("takes a straight line by its ends and its middle, as before (%s)", (tool) => {
    const { svg, onSelectMany, onEraseMany } = mount(straight, { tool });
    const taken = () => tool === "erase" ? onEraseMany.mock.calls.at(-1)?.slice(0, 2) : onSelectMany.mock.calls.at(-1)?.slice(0, 2);
    frame(svg, [15, -5], [25, 5]);
    expect(taken()).toEqual([[], ["s0"]]);
    frame(svg, [5, -5], [15, 5]);
    expect(taken()).toEqual([[], []]);
    frame(svg, [35, -5], [45, 5]);
    expect(taken()).toEqual([["p2"], ["s0"]]);
  });
});

describe("a click on a line while something is being drawn", () => {
  const drawing = {
    points: [...straight.points, { id: "a", x: 20, z: 30, mode: "corner" }],
    segments: straight.segments,
  } as unknown as SketchProfile;
  it.each(["line", "smooth", "bezier"] as const)("sets the next point there (%s)", (tool) => {
    const { svg, line, onPlanePoint, onSelectSegment } = mount(drawing, { tool, activePointId: "a" });
    click(line("s0"), svg, 10, 0);
    expect(onSelectSegment).not.toHaveBeenCalled();
    expect(onPlanePoint).toHaveBeenCalledTimes(1);
    expect(onPlanePoint.mock.calls[0][0]).toMatchObject({ x: 10, z: 0 });
  });
  it("sets the arc's next point, and the second end of a measurement", () => {
    const arc = mount(drawing, { tool: "arc" });
    click(arc.svg, arc.svg, 5, -20);
    click(arc.line("s0"), arc.svg, 10, 0);
    click(arc.svg, arc.svg, 30, -12);
    expect(arc.onSelectSegment).not.toHaveBeenCalled();
    expect(arc.onAddArc).toHaveBeenCalledWith({ x: 5, z: -20 }, { x: 30, z: -12 }, { x: 10, z: 0 });
    cleanup?.();
    const measure = mount(drawing, { tool: "measure", pendingMeasurementStart: { x: 10, z: 30 } });
    click(measure.line("s0"), measure.svg, 10, 0);
    expect(measure.onSelectSegment).not.toHaveBeenCalled();
    expect(measure.onPlanePoint.mock.calls).toEqual([[{ x: 10, z: 0 }]]);
  });
  it("sets one point when a finger lands beside the line", () => {
    const { svg, onPlanePoint, onSelectSegment } = mount(drawing, { tool: "line", activePointId: "a" });
    // Away from (0,0), where jsdom places the points of the sketch for a finger.
    click(svg, svg, 30, 2, { pointerType: "touch" });
    expect(onSelectSegment).not.toHaveBeenCalled();
    expect(onPlanePoint.mock.calls).toEqual([[{ x: 30, z: 2 }]]);
  });
  it("still selects the line with nothing being drawn, and moves the view with the middle button", () => {
    const { svg, line, render, onPlanePoint, onSelectSegment } = mount(drawing, { tool: "line" });
    click(line("s0"), svg, 10, 0);
    expect(onSelectSegment.mock.calls).toEqual([["s0"]]);
    expect(onPlanePoint).not.toHaveBeenCalled();
    render({ activePointId: "a" });
    fire(line("s0"), "pointerdown", 10, 0, { button: 1, buttons: 4 });
    expect(svg.classList.contains("panning")).toBe(true);
    fire(svg, "pointerup", 10, 0, { button: 1 });
    expect(onPlanePoint).not.toHaveBeenCalled();
  });
});

describe("the three-point arc and a change of the sketch in between", () => {
  const moved = (at: { x: number; z: number }) => ({ ...straight, points: [straight.points[0], { ...straight.points[1], ...at }] }) as SketchProfile;
  it("lets go the ends whose point an Undo moved or took away", () => {
    const { svg, point, render, onAddArc } = mount(straight, { tool: "arc" });
    click(svg, svg, 5, -20);
    click(point("p2"), svg, 40, 0);
    render({ profile: moved({ x: 50, z: 50 }) });
    // The first end still stands: this click is the second end again, not the bend.
    click(svg, svg, 30, -12);
    expect(onAddArc).not.toHaveBeenCalled();
    click(svg, svg, 20, -25);
    expect(onAddArc).toHaveBeenCalledWith({ x: 5, z: -20 }, { x: 20, z: -25 }, { x: 30, z: -12 });
  });
  it("keeps both ends when something else of the sketch changed", () => {
    const { svg, point, render, onAddArc } = mount(straight, { tool: "arc" });
    click(point("p1"), svg, 0, 0);
    click(point("p2"), svg, 40, 0);
    render({ profile: { ...straight, points: straight.points.map((entry) => ({ ...entry })), stroke: { width: 2 } } as unknown as SketchProfile });
    click(svg, svg, 20, -12);
    expect(onAddArc).toHaveBeenCalledWith({ x: 0, z: 0, pointId: "p1" }, { x: 20, z: -12 }, { x: 40, z: 0, pointId: "p2" });
  });
});

describe("one point selected as a selection of several", () => {
  it("gets one bar, not two over each other", () => {
    const { host, render } = mount(straight, { selected: { kind: "multiple", pointIds: ["p1"], segmentIds: [] }, onMirror: vi.fn(), onSetPointsMode: vi.fn(), onCurveThroughPoints: vi.fn(), onToggleOutlineLock: vi.fn() });
    expect(host.querySelectorAll(".sketch-point-actions")).toHaveLength(1);
    const bar = host.querySelector(".sketch-point-actions")!.innerHTML;
    render({ selected: { kind: "point", id: "p1" } });
    expect(host.querySelector(".sketch-point-actions")!.innerHTML).toBe(bar);
    render({ selected: { kind: "multiple", pointIds: ["p1", "p2"], segmentIds: ["s0"] } });
    expect(host.querySelectorAll(".sketch-point-actions")).toHaveLength(1);
  });
});

describe("Escape with the corner window open", () => {
  const corner = { points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 10, z: 0 }, { id: "c", x: 10, z: 10 }], segments: [{ id: "s1", startId: "a", endId: "b" }, { id: "s2", startId: "b", endId: "c" }] } as unknown as SketchProfile;
  const escape = (target: EventTarget) => {
    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { target.dispatchEvent(event); });
    return event;
  };
  it("stays with a field elsewhere that is being typed in, and closes the window from its own field", () => {
    const { host, onCornerDialogChange } = mount(corner, { selected: { kind: "point", id: "b" }, cornerDialog: "fillet" });
    onCornerDialogChange.mockClear();
    const field = document.createElement("input");
    host.appendChild(field);
    const event = escape(field);
    expect(onCornerDialogChange).not.toHaveBeenCalled();
    expect(escapeWasHandled(event)).toBe(true);
    escape(host.querySelector(".sketch-corner-input")!);
    expect(onCornerDialogChange).toHaveBeenCalledWith(null);
  });
});
