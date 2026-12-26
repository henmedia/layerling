// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace } from "@/components/SketchWorkspace";
import * as sketchConstruction from "@/lib/sketchConstruction";
import * as sketchSnapPoints from "@/lib/sketchSnapPoints";
import type { SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.PointerEvent ??= class extends MouseEvent {
    pointerId: number;
    pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? "mouse";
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
  Object.defineProperty(proto, "points", { value: { appendItem() {} }, configurable: true });
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
});

const squareProfile: SketchProfile = {
  points: [
    { id: "p1", x: 0, z: 0 },
    { id: "p2", x: 20, z: 0 },
    { id: "p3", x: 20, z: 20 },
    { id: "p4", x: 0, z: 20 },
    { id: "e1", x: 5, z: 10 },
    { id: "e2", x: 5, z: 16 },
  ],
  segments: [
    { id: "s1", startId: "p1", endId: "p2", kind: "line" },
    { id: "s2", startId: "p2", endId: "p3", kind: "line" },
    { id: "s3", startId: "p3", endId: "p4", kind: "line" },
    { id: "s4", startId: "p4", endId: "p1", kind: "line" },
    { id: "s5", startId: "e1", endId: "e2", kind: "line" },
  ],
};

const rectSelected = {
  kind: "multiple" as const,
  pointIds: ["p1", "p2", "p3", "p4"],
  segmentIds: ["s1", "s2", "s3", "s4"],
  imageIds: [],
};

describe("Audit gp35-48: SketchWorkspace freezes snap memos during drags and hides stale snap rings", () => {
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
    vi.restoreAllMocks();
  });

  function mount(selected: unknown = rectSelected) {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const props = {
      profile: squareProfile,
      referenceShapes: [],
      tool: "select" as const,
      activePointId: null,
      selected,
      measurement: null,
      pendingMeasurementStart: null,
      initialSnap: 1 as const,
      onPlanePoint: vi.fn(),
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
      onDropCopy: vi.fn(),
      onMoveHandle: vi.fn(),
      onInsertPoint: vi.fn(),
      onSetPointMode: vi.fn(),
      onClearMeasurement: vi.fn(),
      onMeasureTool: vi.fn(),
    };
    act(() => root.render(h(SketchWorkspace, props as never)));
    cleanup = () => {
      act(() => root.unmount());
      host.remove();
    };
    return { host };
  }

  const fire = (el: EventTarget, type: string, init: PointerEventInit) => act(() => {
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerType: "mouse", pointerId: 1, ...init }));
  });

  it("does not recompute sketchSnapPoints during move-point drags and still shows the snap ring on live midpoints", () => {
    const snapSpy = vi.spyOn(sketchSnapPoints, "sketchSnapPoints");
    const { host } = mount(null);
    const svg = host.querySelector("svg.sketch-plate")!;
    const p2 = host.querySelector('[data-point-id="p2"]')!;
    const callsBeforeDrag = snapSpy.mock.calls.length;

    fire(p2, "pointerdown", { clientX: 20, clientY: 0 });
    // movingPointSnap initializes once on pointerdown; ownSnapPoints must stay frozen across every pointermove.
    const callsAfterStart = snapSpy.mock.calls.length;
    fire(svg, "pointermove", { clientX: 15, clientY: 5 });
    fire(svg, "pointermove", { clientX: 10, clientY: 8 });
    // Snap p2 onto the open end e1 at (5, 10)
    fire(svg, "pointermove", { clientX: 5, clientY: 10 });

    // ownSnapPoints stays frozen on profile during move-point drags (fails without 26469f020b).
    expect(snapSpy.mock.calls.length).toBe(callsAfterStart);
    expect(snapSpy.mock.calls.filter((args) => args.length === 1).length).toBe(callsBeforeDrag);
    const ring = host.querySelector<SVGCircleElement>(".sketch-reference-snap");
    expect(ring).not.toBeNull();
    expect(Number(ring!.getAttribute("cx"))).toBe(5);
    expect(Number(ring!.getAttribute("cy"))).toBe(10);

    fire(svg, "pointerup", { clientX: 5, clientY: 10, buttons: 0 });
  });

  it("freezes snap memos and does not draw a stale snap ring while resizing a selection", () => {
    const snapSpy = vi.spyOn(sketchSnapPoints, "sketchSnapPoints");
    const crossingSpy = vi.spyOn(sketchConstruction, "constructionCrossings");
    const { host } = mount(rectSelected);
    const svg = host.querySelector("svg.sketch-plate")!;
    const handle = host.querySelector('[data-sketch-entity="selection-handle"]')!;
    expect(handle).not.toBeNull();
    const snapCallsBefore = snapSpy.mock.calls.length;
    const crossingCallsBefore = crossingSpy.mock.calls.length;

    // Start resizing and drag pointer right onto the old midpoint (10, 0) of s1.
    fire(handle, "pointerdown", { clientX: 20, clientY: 0 });
    fire(svg, "pointermove", { clientX: 15, clientY: 0 });
    fire(svg, "pointermove", { clientX: 10, clientY: 0 });

    expect(snapSpy.mock.calls.length).toBe(snapCallsBefore);
    expect(crossingSpy.mock.calls.length).toBe(crossingCallsBefore);
    // Must NOT draw a stale snap ring at the pre-drag midpoint (10, 0) during resize.
    expect(host.querySelector(".sketch-reference-snap")).toBeNull();

    fire(svg, "pointerup", { clientX: 10, clientY: 0, buttons: 0 });
  });
});
