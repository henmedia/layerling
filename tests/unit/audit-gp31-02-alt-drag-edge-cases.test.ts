// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace } from "@/components/SketchWorkspace";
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

const twoRectsProfile: SketchProfile = {
  points: [
    { id: "p1", x: 0, z: 0 },
    { id: "p2", x: 20, z: 0 },
    { id: "p3", x: 20, z: 20 },
    { id: "p4", x: 0, z: 20 },
    // Target point at (30.4, 0) for mid-drag Alt snap test (off 1 mm grid)
    { id: "t1", x: 30.4, z: 0 },
  ],
  segments: [
    { id: "s1", startId: "p1", endId: "p2", kind: "line" },
    { id: "s2", startId: "p2", endId: "p3", kind: "line" },
    { id: "s3", startId: "p3", endId: "p4", kind: "line" },
    { id: "s4", startId: "p4", endId: "p1", kind: "line" },
  ],
};

const rectSelected = {
  kind: "multiple" as const,
  pointIds: ["p1", "p2", "p3", "p4"],
  segmentIds: ["s1", "s2", "s3", "s4"],
  imageIds: [],
};

describe("Audit gp31-02: Alt-drag edge cases (touch near corner, Alt-click double-click arm, mid-drag Alt snap)", () => {
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  function mount() {
    const onDropCopy = vi.fn();
    const onPointPress = vi.fn();
    const onSetPointMode = vi.fn();
    const onInsertPoint = vi.fn();
    const onTransformPoints = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const props = {
      profile: twoRectsProfile,
      referenceShapes: [],
      tool: "select" as const,
      activePointId: null,
      selected: rectSelected,
      measurement: null,
      pendingMeasurementStart: null,
      initialSnap: 1 as const,
      onPlanePoint: vi.fn(),
      onAddPrimitive: vi.fn(),
      onPointPress,
      onSelectSegment: vi.fn(),
      onSelectMany: vi.fn(),
      onToggleSelect: vi.fn(),
      onSelectImage: vi.fn(),
      onUpdateImage: vi.fn(),
      onDeleteImage: vi.fn(),
      onDeletePoint: vi.fn(),
      onDeleteSegment: vi.fn(),
      onMovePoint: vi.fn(),
      onTransformPoints,
      onDropCopy,
      onMoveHandle: vi.fn(),
      onInsertPoint,
      onSetPointMode,
      onClearMeasurement: vi.fn(),
      onMeasureTool: vi.fn(),
    };
    act(() => root.render(h(SketchWorkspace, props as never)));
    // Give point elements deterministic bounding boxes for touch retargeting in jsdom.
    host.querySelectorAll<SVGElement>('[data-sketch-entity="point"]').forEach((el) => {
      const id = el.getAttribute("data-point-id");
      const pt = twoRectsProfile.points.find((entry) => entry.id === id);
      if (pt) {
        el.getBoundingClientRect = () => ({ x: pt.x - 5, y: pt.z - 5, left: pt.x - 5, top: pt.z - 5, right: pt.x + 5, bottom: pt.z + 5, width: 10, height: 10, toJSON() { return this; } });
      }
    });
    cleanup = () => {
      act(() => root.unmount());
      host.remove();
    };
    return { host, onDropCopy, onPointPress, onSetPointMode, onInsertPoint, onTransformPoints };
  }

  const fire = (el: EventTarget, type: string, init: PointerEventInit) => act(() => {
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerType: "mouse", pointerId: 1, ...init }));
  });

  it("lets a touch Alt-drag on selection-box near a corner copy the selection instead of retargeting to the corner point", () => {
    const { host, onDropCopy, onPointPress, onSetPointMode } = mount();
    const svg = host.querySelector("svg.sketch-plate")!;
    const box = host.querySelector('[data-sketch-entity="selection-box"]')!;

    // Touch 6px from corner p1(0, 0) inside selection-box (well within 20px point touch reach) with Alt held.
    fire(box, "pointerdown", { pointerType: "touch", pointerId: 7, clientX: 6, clientY: 6, altKey: true });
    fire(svg, "pointermove", { pointerType: "touch", pointerId: 7, clientX: 56, clientY: 6, altKey: true });
    expect(host.querySelectorAll(".sketch-segments path")).toHaveLength(8);
    fire(svg, "pointerup", { pointerType: "touch", pointerId: 7, clientX: 56, clientY: 6, buttons: 0, altKey: true });

    expect(onPointPress).not.toHaveBeenCalled();
    expect(onSetPointMode).not.toHaveBeenCalled();
    expect(onDropCopy).toHaveBeenCalledTimes(1);
  });

  it("does not arm double-click point insertion on an Alt-click of a multi-selected segment", () => {
    const { host, onInsertPoint } = mount();
    const svg = host.querySelector("svg.sketch-plate")!;
    const seg = host.querySelector('[data-segment-id="s1"]')!;

    // Alt-click on selected segment without dragging, then plain click on same spot immediately after.
    fire(seg, "pointerdown", { clientX: 10, clientY: 0, altKey: true });
    fire(svg, "pointerup", { clientX: 10, clientY: 0, buttons: 0, altKey: true });
    fire(seg, "pointerdown", { clientX: 10, clientY: 0, altKey: false });
    fire(svg, "pointerup", { clientX: 10, clientY: 0, buttons: 0, altKey: false });
    expect(onInsertPoint).not.toHaveBeenCalled();

    // Two plain clicks without Alt still insert a point as before.
    fire(seg, "pointerdown", { clientX: 10, clientY: 0, altKey: false });
    fire(svg, "pointerup", { clientX: 10, clientY: 0, buttons: 0, altKey: false });
    expect(onInsertPoint).toHaveBeenCalledTimes(1);
  });

  it("clears selection move snap immediately when Alt is pressed mid-drag without moving the pointer", () => {
    const { host, onTransformPoints } = mount();
    const svg = host.querySelector("svg.sketch-plate")!;
    const box = host.querySelector('[data-sketch-entity="selection-box"]')!;

    // Drag selection so p2(20, 0) moves to ~30.4 (snapping to t1 at 30.4, 0, off the 1mm grid).
    fire(box, "pointerdown", { clientX: 10, clientY: 10, altKey: false });
    fire(svg, "pointermove", { clientX: 20, clientY: 10, altKey: false });
    // Snap ring should appear for t1(30.4, 0).
    expect(host.querySelector(".sketch-reference-snap")).not.toBeNull();

    // Press Alt while pointer stays stationary -> snap ring disappears and move falls back to integer grid (dx=10).
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Alt", code: "AltLeft", altKey: true, bubbles: true }));
    });
    expect(host.querySelector(".sketch-reference-snap")).toBeNull();

    fire(svg, "pointerup", { clientX: 20, clientY: 10, buttons: 0, altKey: true });
    expect(onTransformPoints).toHaveBeenCalledTimes(1);
    const movedP2 = onTransformPoints.mock.calls[0][0].find((p: { id: string }) => p.id === "p2");
    expect(movedP2.x).toBe(30);
  });
});
