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

const rectProfile: SketchProfile = {
  points: [
    { id: "p1", x: 0, z: 0 },
    { id: "p2", x: 20, z: 0 },
    { id: "p3", x: 20, z: 20 },
    { id: "p4", x: 0, z: 20 },
  ],
  segments: [
    { id: "s1", startId: "p1", endId: "p2", kind: "line" },
    { id: "s2", startId: "p2", endId: "p3", kind: "line" },
    { id: "s3", startId: "p3", endId: "p4", kind: "line" },
    { id: "s4", startId: "p4", endId: "p1", kind: "line" },
  ],
};

const allSelected = {
  kind: "multiple" as const,
  pointIds: ["p1", "p2", "p3", "p4"],
  segmentIds: ["s1", "s2", "s3", "s4"],
  imageIds: [],
};

describe("Audit gp31-02: sketch drags guarded against mid-drag undo and profile mutation", () => {
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  function mount(profile = rectProfile) {
    const onDropCopy = vi.fn();
    const onTransformPoints = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const makeProps = (p: SketchProfile, selected: typeof allSelected | null = allSelected) => ({
      profile: p,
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
      onTransformPoints,
      onDropCopy,
      onMoveHandle: vi.fn(),
      onInsertPoint: vi.fn(),
      onSetPointMode: vi.fn(),
      onClearMeasurement: vi.fn(),
      onMeasureTool: vi.fn(),
    });
    act(() => root.render(h(SketchWorkspace, makeProps(profile) as never)));
    cleanup = () => {
      act(() => root.unmount());
      host.remove();
    };
    return {
      host,
      onDropCopy,
      onTransformPoints,
      rerender: (nextProfile: SketchProfile, nextSelected: typeof allSelected | null = null) =>
        act(() => root.render(h(SketchWorkspace, makeProps(nextProfile, nextSelected) as never))),
    };
  }

  const firePointer = (el: EventTarget, type: string, init: PointerEventInit) => act(() => {
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerType: "mouse", pointerId: 1, ...init }));
  });

  it("blocks mutating editor keys (Ctrl+Z, Delete) while an Alt-drag copy is in progress, but lets Ctrl+Z through after drop", () => {
    const { host, onDropCopy } = mount();
    const svg = host.querySelector("svg.sketch-plate")!;
    const box = host.querySelector('[data-sketch-entity="selection-box"]')!;

    const editorSawKey = vi.fn();
    window.addEventListener("keydown", editorSawKey);
    try {
      firePointer(box, "pointerdown", { clientX: 10, clientY: 10, altKey: true });
      firePointer(svg, "pointermove", { clientX: 60, clientY: 10, altKey: true });
      expect(host.querySelectorAll(".sketch-segments path")).toHaveLength(8);

      const undo = new KeyboardEvent("keydown", { key: "z", code: "KeyZ", ctrlKey: true, bubbles: true, cancelable: true });
      const del = new KeyboardEvent("keydown", { key: "Delete", code: "Delete", bubbles: true, cancelable: true });
      act(() => {
        window.dispatchEvent(undo);
        window.dispatchEvent(del);
      });
      expect(undo.defaultPrevented).toBe(true);
      expect(del.defaultPrevented).toBe(true);
      expect(editorSawKey).not.toHaveBeenCalled();

      // Releasing the pointer still commits the copy cleanly.
      firePointer(svg, "pointerup", { clientX: 60, clientY: 10, buttons: 0 });
      expect(onDropCopy).toHaveBeenCalledTimes(1);

      // Once the drag is over, Ctrl+Z reaches the editor as usual.
      const undoAfter = new KeyboardEvent("keydown", { key: "z", code: "KeyZ", ctrlKey: true, bubbles: true, cancelable: true });
      act(() => { window.dispatchEvent(undoAfter); });
      expect(editorSawKey).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener("keydown", editorSawKey);
    }
  });

  it("cancels an active Alt-drag copy if profile changes externally so pointerup never pastes a ghost copy", () => {
    const { host, onDropCopy, rerender } = mount();
    const svg = host.querySelector("svg.sketch-plate")!;
    const box = host.querySelector('[data-sketch-entity="selection-box"]')!;

    firePointer(box, "pointerdown", { clientX: 10, clientY: 10, altKey: true });
    firePointer(svg, "pointermove", { clientX: 60, clientY: 10, altKey: true });
    expect(host.querySelectorAll(".sketch-segments path")).toHaveLength(8);

    // Simulate external profile replacement (e.g. Undo button or async import) mid-drag.
    rerender({ points: [], segments: [] }, null);
    expect(host.querySelectorAll(".sketch-segments path")).toHaveLength(0);

    firePointer(svg, "pointerup", { clientX: 60, clientY: 10, buttons: 0 });
    expect(onDropCopy).not.toHaveBeenCalled();
  });
});
