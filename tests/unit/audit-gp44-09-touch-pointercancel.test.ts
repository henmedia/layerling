// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace } from "@/components/SketchWorkspace";
import { finishMoldOrSplitDragPointer, finishPaintDragPointer } from "@/components/WorkplaneViewport";
import { TransformOverlay } from "@/components/workplane/TransformOverlay";
import type { TransformOverlayState } from "@/components/workplane/transformOverlayTypes";
import { linkedFieldsShown, setLinkedFields } from "@/lib/linkedInspectorFields";
import type { SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = () => {};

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
  const polylineProto = (globalThis.SVGPolylineElement ?? SVGElement).prototype as unknown as Record<string, unknown>;
  if (!("points" in polylineProto)) {
    Object.defineProperty(polylineProto, "points", {
      configurable: true,
      get() { return { appendItem() {} }; },
    });
  }
  window.matchMedia ??= ((query: string) => ({
    matches: false, media: query,
    addEventListener() {}, removeEventListener() {},
    addListener() {}, removeListener() {},
    onchange: null, dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});

function pointerEvent(type: string, init: PointerEventInit = {}) {
  return new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    button: 0,
    buttons: 1,
    pointerId: 1,
    pointerType: "touch",
    isPrimary: true,
    ...init,
  });
}

function makeOverlayBox(): TransformOverlayState {
  const wheel = { x: 400, y: 300, radius: 94 };
  const plane = { a: 1, b: 0, c: 0, d: 1, x: 400, y: 300 };
  return {
    id: "shape-1",
    width: 800,
    height: 600,
    guides: [],
    handles: [],
    rotateHandles: [{ key: "rotate-right", className: "axis-y", x: 500, y: 300, room: 40, arc: "M0 0", heads: "M0 0" }],
    slideHandles: [],
    dimensions: {},
    alwaysVisibleDimensionKeys: [],
    pinnedDimensionKeys: [],
    boreMark: null,
    rotationWheel: wheel,
    rotationWheels: { x: wheel, y: wheel, z: wheel },
    rotationPlaneCenters: { x: { x: 400, y: 300 }, y: { x: 400, y: 300 }, z: { x: 400, y: 300 } },
    rotationPlanes: { x: plane, y: plane, z: plane },
    pivotMarker: null,
  };
}

describe("audit gp44-09: SketchWorkspace recovers freehand and drags after a lost touch pointerup", () => {
  const profile = {
    points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 10, z: 0 }],
    segments: [{ id: "s1", startId: "a", endId: "b" }],
  } as unknown as SketchProfile;

  let cleanup: (() => void) | null = null;
  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  it("allows a new primary touch to start a freehand stroke after an earlier finger's pointerup was lost", () => {
    const onFreehandStroke = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const props = {
      profile,
      referenceShapes: [],
      tool: "freehand",
      activePointId: null,
      selected: null,
      measurement: null,
      pendingMeasurementStart: null,
      onAddPrimitive: vi.fn(),
      onSelectMany: vi.fn(),
      onSelectImage: vi.fn(),
      onDeleteImage: vi.fn(),
      onMovePoint: vi.fn(),
      onInsertPoint: vi.fn(),
      onSetPointMode: vi.fn(),
      onClearMeasurement: vi.fn(),
      onMeasureTool: vi.fn(),
      onPointPress: vi.fn(),
      onSelectSegment: vi.fn(),
      onToggleSelect: vi.fn(),
      onDeletePoint: vi.fn(),
      onDeleteSegment: vi.fn(),
      onFreehandStroke,
    };
    act(() => root.render(h(SketchWorkspace, props as never)));
    cleanup = () => {
      act(() => root.unmount());
      host.remove();
    };

    const svg = host.querySelector("svg.sketch-plate")!;
    // First touch starts a freehand stroke, then its pointerup is lost (never arrives).
    act(() => { svg.dispatchEvent(pointerEvent("pointerdown", { pointerId: 1, clientX: 5, clientY: 5, isPrimary: true })); });
    act(() => { svg.dispatchEvent(pointerEvent("pointermove", { pointerId: 1, clientX: 25, clientY: 5, isPrimary: true })); });

    // A new primary touch arrives (useHeldPointers drops dead pointer 1). It must start and complete a fresh stroke.
    act(() => { svg.dispatchEvent(pointerEvent("pointerdown", { pointerId: 2, clientX: 10, clientY: 20, isPrimary: true })); });
    act(() => { svg.dispatchEvent(pointerEvent("pointermove", { pointerId: 2, clientX: 40, clientY: 20, isPrimary: true })); });
    act(() => { svg.dispatchEvent(pointerEvent("pointerup", { pointerId: 2, clientX: 40, clientY: 20, buttons: 0, isPrimary: true })); });

    expect(onFreehandStroke).toHaveBeenCalledTimes(1);
    const samples = onFreehandStroke.mock.calls[0][0] as Array<{ x: number; z: number }>;
    expect(samples.length).toBeGreaterThanOrEqual(2);
  });
});

describe("audit gp44-09: TransformOverlay rotation protractor clears linked fields on lostpointercapture", () => {
  afterEach(() => {
    setLinkedFields("hover", []);
    setLinkedFields("drag", []);
    setLinkedFields("edit", []);
  });

  it("clears drag linked fields when rotation protractor loses pointer capture with no button held", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onFinishTransform = vi.fn();
    const onBeginTransform = vi.fn((_kind, _key, event: { preventDefault: () => void }) => {
      event.preventDefault();
    });

    try {
      act(() => {
        root.render(h(TransformOverlay, {
          box: makeOverlayBox(),
          measureKey: null,
          editingDimension: null,
          editingCorner: null,
          editingRotation: null,
          rotationReadout: null,
          showRotationWheel: true,
          hideSelectionChrome: false,
          hideDimensionMarks: false,
          rotationWheelAxis: "y",
          pinnedRotationWheelView: null,
          onBeginCameraDrag: noop,
          onCameraWheel: noop,
          onBeginTransform,
          onMoveTransform: noop,
          onFinishTransform,
          onHoverMeasure: noop,
          onPinMeasure: noop,
          onBeginDimensionEdit: noop,
          onBeginLiftEdit: noop,
          onBeginCornerEdit: noop,
          onEditingCornerChange: noop,
          onCommitCornerEdit: noop,
          onCancelCornerEdit: noop,
          onEditingDimensionChange: noop,
          onCommitDimensionEdit: noop,
          onTabDimensionEdit: noop,
          onCancelDimensionEdit: noop,
          onBeginRotationEdit: noop,
          onEditingRotationChange: noop,
          onCommitRotationEdit: noop,
          onCancelRotationEdit: noop,
        }));
      });

      const protractor = host.querySelector(".rotation-protractor-plane")!;
      setLinkedFields("drag", ["rotateY"]);
      expect(linkedFieldsShown()).toEqual(["rotateY"]);

      act(() => { protractor.dispatchEvent(pointerEvent("pointerdown", { pointerId: 1, buttons: 1 })); });
      act(() => { protractor.dispatchEvent(pointerEvent("lostpointercapture", { pointerId: 1, buttons: 0 })); });

      expect(onFinishTransform).toHaveBeenCalledTimes(1);
      expect(linkedFieldsShown()).toEqual([]);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});

describe("audit gp44-09: WorkplaneViewport finishDrag touch cleanup and pointercancel reverts", () => {
  const makeTarget = (capturedId: number) => {
    const captured = new Set([capturedId]);
    return {
      hasPointerCapture: (id: number) => captured.has(id),
      releasePointerCapture: vi.fn((id: number) => { captured.delete(id); }),
    };
  };

  it("removes touch pointers from touchPointersRef and clears cameraTouchRef on paintBrush and paintLasso release/cancel", () => {
    for (const kind of ["brush", "lasso"] as const) {
      for (const cancelled of [false, true]) {
        const touchPointersRef = { current: new Map<number, { x: number; y: number }>([[7, { x: 10, y: 20 }]]) };
        const cameraTouchRef = { current: true };
        const paintBrushRef = {
          current: kind === "brush"
            ? { pointerId: 7, samples: [], marks: [{ x: 10, y: 20, width: 4 }, { x: 30, y: 20, width: 4 }] }
            : null,
        };
        const paintLassoRef = {
          current: kind === "lasso"
            ? { pointerId: 7, points: [[0, 0], [20, 0], [10, 20]] as Array<[number, number]> }
            : null,
        };
        const target = makeTarget(7);
        const enableControls = vi.fn();
        const commitBrush = vi.fn();
        const commitLasso = vi.fn();
        const onInteractionActiveChange = vi.fn();

        const handled = finishPaintDragPointer({
          event: { pointerId: 7, pointerType: "touch", currentTarget: target },
          cancelled,
          paintBrushRef,
          paintLassoRef,
          touchPointersRef,
          cameraTouchRef,
          setPaintBrushMarks: vi.fn(),
          setPaintLassoPoints: vi.fn(),
          enableControls,
          commitBrush,
          commitLasso,
          onInteractionActiveChange,
        });

        expect(handled).toBe(true);
        expect(touchPointersRef.current.has(7)).toBe(false);
        expect(touchPointersRef.current.size).toBe(0);
        expect(cameraTouchRef.current).toBe(false);
        expect(target.releasePointerCapture).toHaveBeenCalledWith(7);
        expect(enableControls).toHaveBeenCalledTimes(1);
        expect(onInteractionActiveChange).toHaveBeenCalledWith(false);
        if (kind === "brush") {
          expect(paintBrushRef.current).toBeNull();
          expect(commitBrush).toHaveBeenCalledTimes(cancelled ? 0 : 1);
        } else {
          expect(paintLassoRef.current).toBeNull();
          expect(commitLasso).toHaveBeenCalledTimes(cancelled ? 0 : 1);
        }
      }
    }
  });

  it("reverts moldDrag and splitDrag via cancelActiveDrag on pointercancel/lostpointercapture and commits only on normal release", () => {
    for (const kind of ["mold", "split"] as const) {
      // Cancelled drag calls cancelActiveDrag (which reverts direction/position) and does not commit.
      const moldDragRef = { current: kind === "mold" ? { pointerId: 3, startDirection: [0, 1, 0] as [number, number, number], moved: true } : null };
      const splitDragRef = { current: kind === "split" ? ({ pointerId: 3, startPosition: 5, lastPosition: 12 } as never) : null };
      const targetCancel = makeTarget(3);
      const cancelActiveDrag = vi.fn();
      const enableControls = vi.fn();
      const finishSplitHover = vi.fn();
      const onInteractionActiveChange = vi.fn();

      // Another finger lifting while pointer 3 is still held must not end or cancel the drag.
      const foreignHandled = finishMoldOrSplitDragPointer({
        event: { pointerId: 9, clientX: 50, clientY: 50, currentTarget: targetCancel },
        cancelled: true,
        moldDragRef,
        splitDragRef,
        isPointerHeld: (id) => id === 3,
        cancelActiveDrag,
        finishSplitHover,
        enableControls,
        onInteractionActiveChange,
      });
      expect(foreignHandled).toBe(true);
      expect(cancelActiveDrag).not.toHaveBeenCalled();

      // Cancelling pointer 3 invokes cancelActiveDrag to revert to startDirection / startPosition.
      const cancelledHandled = finishMoldOrSplitDragPointer({
        event: { pointerId: 3, clientX: 50, clientY: 50, currentTarget: targetCancel },
        cancelled: true,
        moldDragRef,
        splitDragRef,
        isPointerHeld: () => false,
        cancelActiveDrag,
        finishSplitHover,
        enableControls,
        onInteractionActiveChange,
      });
      expect(cancelledHandled).toBe(true);
      expect(targetCancel.releasePointerCapture).toHaveBeenCalledWith(3);
      expect(cancelActiveDrag).toHaveBeenCalledTimes(1);
      expect(enableControls).not.toHaveBeenCalled();

      // Normal pointerup clears the drag, updates hover, re-enables controls, and ends interaction without reverting.
      const targetUp = makeTarget(4);
      const moldUpRef = { current: kind === "mold" ? { pointerId: 4, startDirection: [0, 1, 0] as [number, number, number], moved: true } : null };
      const splitUpRef = { current: kind === "split" ? ({ pointerId: 4, startPosition: 5, lastPosition: 12 } as never) : null };
      const cancelUp = vi.fn();
      const enableUp = vi.fn();
      const hoverUp = vi.fn();
      const activeUp = vi.fn();

      const upHandled = finishMoldOrSplitDragPointer({
        event: { pointerId: 4, clientX: 60, clientY: 70, currentTarget: targetUp },
        cancelled: false,
        moldDragRef: moldUpRef,
        splitDragRef: splitUpRef,
        isPointerHeld: () => false,
        cancelActiveDrag: cancelUp,
        finishSplitHover: hoverUp,
        enableControls: enableUp,
        onInteractionActiveChange: activeUp,
      });
      expect(upHandled).toBe(true);
      expect(cancelUp).not.toHaveBeenCalled();
      expect(moldUpRef.current).toBeNull();
      expect(splitUpRef.current).toBeNull();
      expect(enableUp).toHaveBeenCalledTimes(1);
      expect(activeUp).toHaveBeenCalledWith(false);
      if (kind === "split") expect(hoverUp).toHaveBeenCalledWith(60, 70);
    }
  });
});
