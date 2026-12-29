// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace } from "@/components/SketchWorkspace";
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
  const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
  const finishStart = source.indexOf("const finishDrag = useCallback(");
  const finishEnd = source.indexOf("finishDragRef.current = finishDrag;", finishStart);
  const finishBlock = source.slice(finishStart, finishEnd);

  it("removes touch pointers from touchPointersRef before early returns for paintBrush and paintLasso", () => {
    const brushStart = finishBlock.indexOf("const brush = paintBrushRef.current;");
    const lassoStart = finishBlock.indexOf("const lasso = paintLassoRef.current;");
    const rightStart = finishBlock.indexOf("const rightPress = rightPressRef.current;");
    const brushBlock = finishBlock.slice(brushStart, lassoStart);
    const lassoBlock = finishBlock.slice(lassoStart, rightStart);

    expect(brushBlock).toContain("touchPointersRef.current.delete(event.pointerId)");
    expect(lassoBlock).toContain("touchPointersRef.current.delete(event.pointerId)");
  });

  it("reverts moldDrag and splitDrag on pointercancel / lostpointercapture instead of committing", () => {
    const moldStart = finishBlock.indexOf("const moldDrag = moldDragRef.current;");
    const splitStart = finishBlock.indexOf("const splitDrag = splitDragRef.current;");
    const transformStart = finishBlock.indexOf("const transform = transformRef.current;");
    const moldBlock = finishBlock.slice(moldStart, splitStart);
    const splitBlock = finishBlock.slice(splitStart, transformStart);

    expect(moldBlock).toContain("if (cancelled)");
    expect(splitBlock).toContain("if (cancelled)");
  });
});
