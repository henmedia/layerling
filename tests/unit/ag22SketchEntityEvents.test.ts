// @vitest-environment jsdom
import { createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace, type SketchTool } from "@/components/SketchWorkspace";
import type { SketchSelection } from "@/lib/sketchSelection";
import type { SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.PointerEvent ??= class extends MouseEvent {
    pointerId: number;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
    }
  };
  // jsdom draws nothing: the screen and the sketch share one scale here.
  const matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse() { return matrix; } };
  const proto = SVGElement.prototype as unknown as Record<string, unknown>;
  proto.getScreenCTM ??= () => matrix;
  proto.createSVGPoint ??= () => ({ x: 0, y: 0, matrixTransform(this: { x: number; y: number }) { return { x: this.x, y: this.y }; } });
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
});

const profile = {
  points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 10, z: 0 }, { id: "c", x: 10, z: 10 }],
  segments: [{ id: "s1", startId: "a", endId: "b" }, { id: "s2", startId: "b", endId: "c" }],
} as unknown as SketchProfile;

let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
});

function mount(tool: SketchTool, selected: SketchSelection) {
  const calls = {
    onPointPress: vi.fn(), onSelectSegment: vi.fn(), onToggleSelect: vi.fn(), onDeletePoint: vi.fn(), onDeleteSegment: vi.fn(),
  };
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const props = {
    profile, referenceShapes: [], tool, activePointId: null, selected, measurement: null, pendingMeasurementStart: null,
    onAddPrimitive: vi.fn(), onSelectMany: vi.fn(), onSelectImage: vi.fn(), onDeleteImage: vi.fn(), onMovePoint: vi.fn(),
    onInsertPoint: vi.fn(), onSetPointMode: vi.fn(), onClearMeasurement: vi.fn(), onMeasureTool: vi.fn(),
    ...calls,
  };
  act(() => root.render(h(SketchWorkspace, props as never)));
  cleanup = () => {
    act(() => root.unmount());
    host.remove();
  };
  const rerender = (next: Partial<typeof props>) => act(() => root.render(h(SketchWorkspace, { ...props, ...next } as never)));
  return { host, calls, rerender };
}

const press = (element: Element, init: PointerEventInit = {}) => act(() => {
  element.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0, clientX: 5, clientY: 5, ...init }));
});

describe("lines and points of the sketch drawn as their own parts (Antigravity, round 22)", () => {
  it("a press on a line or a point reaches the sketch with the tool it has now", () => {
    const { host, calls, rerender } = mount("select", null);
    const segment = host.querySelector('[data-segment-id="s2"]')!;
    const points = host.querySelectorAll('.sketch-points [data-sketch-entity="point"]');
    expect(points).toHaveLength(3);
    press(segment, { shiftKey: true });
    expect(calls.onToggleSelect).toHaveBeenCalledWith({ kind: "segment", id: "s2" });
    press(points[1], { shiftKey: true });
    expect(calls.onToggleSelect).toHaveBeenLastCalledWith({ kind: "point", id: "b" });
    // A new tool, the same lines and points: they are not drawn again, the press still does what the tool says.
    rerender({ tool: "erase" });
    expect(host.querySelector('[data-segment-id="s2"]')).toBe(segment);
    press(segment);
    expect(calls.onDeleteSegment).toHaveBeenCalledWith("s2");
    press(host.querySelectorAll('.sketch-points [data-sketch-entity="point"]')[2]);
    expect(calls.onDeletePoint).toHaveBeenCalledWith("c");
  });

  it("marks what is selected, among many", () => {
    const { host, rerender } = mount("select", { kind: "multiple", pointIds: ["a", "c"], segmentIds: ["s2"], imageIds: [] } as unknown as SketchSelection);
    const selectedPoints = () => [...host.querySelectorAll('.sketch-points [data-sketch-entity="point"].selected')].length;
    expect(selectedPoints()).toBe(2);
    expect(host.querySelector('[data-segment-id="s2"]')!.getAttribute("class")).toContain("selected");
    expect(host.querySelector('[data-segment-id="s1"]')!.getAttribute("class") ?? "").not.toContain("selected");
    rerender({ selected: { kind: "point", id: "b" } as SketchSelection });
    expect(selectedPoints()).toBe(1);
    expect(host.querySelector('[data-segment-id="s2"]')!.getAttribute("class") ?? "").not.toContain("selected");
  });
});
