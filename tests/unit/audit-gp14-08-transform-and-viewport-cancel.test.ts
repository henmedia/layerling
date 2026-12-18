// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { TransformOverlay } from "@/components/workplane/TransformOverlay";
import type { TransformOverlayState } from "@/components/workplane/transformOverlayTypes";

const noop = () => {};
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function mousePointer(type: string, init: { button?: number; buttons?: number; pointerId?: number; clientX?: number; clientY?: number } = {}) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: init.button ?? 0,
    buttons: init.buttons ?? 1,
    clientX: init.clientX ?? 100,
    clientY: init.clientY ?? 100,
  });
  Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 1 });
  Object.defineProperty(event, "pointerType", { value: "mouse" });
  return event;
}

function makeBox(): TransformOverlayState {
  const wheel = { x: 400, y: 300, radius: 94 };
  const plane = { a: 1, b: 0, c: 0, d: 1, x: 400, y: 300 };
  return {
    id: "shape-1",
    width: 800,
    height: 600,
    guides: [],
    handles: [{ key: "near-left", className: "corner", kind: "scale", x: 100, y: 400, title: "Resize" }],
    rotateHandles: [],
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

describe("TransformOverlay clears dragPointerRef cleanly", () => {
  it.each(["pagehide", "Escape", "lost-capture-then-button-up-move"] as const)(
    "releases dragPointerRef on %s so a subsequent pointer can drag a handle",
    (trigger) => {
      const host = document.createElement("div");
      document.body.appendChild(host);
      const root = createRoot(host);
      const began: number[] = [];
      const onBeginTransform = vi.fn((_kind, _key, event: { preventDefault: () => void; pointerId: number }) => {
        event.preventDefault();
        began.push(event.pointerId);
      });

      try {
        act(() => {
          root.render(createElement(TransformOverlay, {
            box: makeBox(),
            measureKey: null,
            editingDimension: null,
            editingCorner: null,
            editingRotation: null,
            rotationReadout: null,
            showRotationWheel: false,
            hideSelectionChrome: false,
            hideDimensionMarks: false,
            rotationWheelAxis: "y",
            pinnedRotationWheelView: null,
            onBeginCameraDrag: noop,
            onCameraWheel: noop,
            onBeginTransform,
            onMoveTransform: noop,
            onFinishTransform: noop,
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

        const handle = host.querySelector(".transform-handle")!;
        act(() => { handle.dispatchEvent(mousePointer("pointerdown", { pointerId: 1, buttons: 1 })); });
        expect(began).toEqual([1]);

        if (trigger === "pagehide") {
          act(() => { window.dispatchEvent(new Event("pagehide")); });
        } else if (trigger === "Escape") {
          act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
        } else {
          // Capture lost while button still down (#2825), then button released outside window and plain move returns.
          act(() => { handle.dispatchEvent(mousePointer("lostpointercapture", { pointerId: 1, buttons: 1 })); });
          act(() => { window.dispatchEvent(mousePointer("pointermove", { pointerId: 1, buttons: 0 })); });
        }

        // Another pointer must now be allowed to start a new handle drag.
        act(() => { handle.dispatchEvent(mousePointer("pointerdown", { pointerId: 2, buttons: 1 })); });
        expect(began).toEqual([1, 2]);
      } finally {
        act(() => root.unmount());
        host.remove();
      }
    },
  );

  it("keeps dragPointerRef held and applies moves when pointerdown and pointermove report buttons 0 (Mac trackpad, #2838)", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const began: number[] = [];
    const onBeginTransform = vi.fn((_kind, _key, event: { preventDefault: () => void; pointerId: number }) => {
      event.preventDefault();
      began.push(event.pointerId);
    });
    const onMoveTransform = vi.fn();
    const onFinishTransform = vi.fn();

    try {
      act(() => {
        root.render(createElement(TransformOverlay, {
          box: makeBox(),
          measureKey: null,
          editingDimension: null,
          editingCorner: null,
          editingRotation: null,
          rotationReadout: null,
          showRotationWheel: false,
          hideSelectionChrome: false,
          hideDimensionMarks: false,
          rotationWheelAxis: "y",
          pinnedRotationWheelView: null,
          onBeginCameraDrag: noop,
          onCameraWheel: noop,
          onBeginTransform,
          onMoveTransform,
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

      const handle = host.querySelector(".transform-handle")!;
      act(() => { handle.dispatchEvent(mousePointer("pointerdown", { pointerId: 1, buttons: 0 })); });
      expect(began).toEqual([1]);

      // Buttons-0 move must NOT clear dragPointerRef; moves continue and foreign pointers stay blocked.
      act(() => { window.dispatchEvent(mousePointer("pointermove", { pointerId: 1, buttons: 0, clientX: 120, clientY: 100 })); });
      act(() => { handle.dispatchEvent(mousePointer("pointermove", { pointerId: 1, buttons: 0, clientX: 140, clientY: 100 })); });
      expect(onMoveTransform).toHaveBeenCalled();

      act(() => { handle.dispatchEvent(mousePointer("pointerdown", { pointerId: 2, buttons: 0 })); });
      expect(began).toEqual([1]);

      // pointerup finishes the drag and releases dragPointerRef for subsequent pointers.
      act(() => { handle.dispatchEvent(mousePointer("pointerup", { pointerId: 1, buttons: 0, clientX: 140, clientY: 100 })); });
      expect(onFinishTransform).toHaveBeenCalled();
      act(() => { handle.dispatchEvent(mousePointer("pointerdown", { pointerId: 2, buttons: 0 })); });
      expect(began).toEqual([1, 2]);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});

describe("WorkplaneViewport cancels pivot, mold, and split drags on Escape and pagehide", () => {
  const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");

  it("includes pivot, mold, and split drags in Escape guards and clearTouches", () => {
    const cancelBlock = source.slice(source.indexOf("const cancelActiveDrag = useCallback"), source.indexOf("const cancelActiveDragRef = useRef"));
    expect(cancelBlock).toContain("pivotDragCleanupRef.current");

    const clearBlock = source.slice(source.indexOf("const clearTouches = () =>"), source.indexOf("const onVisibility = () =>"));
    expect(clearBlock).toContain("pivotDragCleanupRef.current?.()");

    const escapeBlock = source.slice(source.indexOf("viewEscapeRef.current = () =>"), source.indexOf("} else if (shortcutView)"));
    expect(escapeBlock).toContain("pivotDragCleanupRef.current");
    expect(escapeBlock).toContain("moldDragRef.current");
    expect(escapeBlock).toContain("splitDragRef.current");
  });

  it("guards pivot drag with dragButtonBit / dragButtonReleased so buttons-0 trackpad drags continue (#2838)", () => {
    const pivotBlock = source.slice(source.indexOf("const beginPivotDrag = useCallback"), source.indexOf("pivotDragCleanupRef.current = cancel;"));
    expect(pivotBlock).toContain("dragButtonBit(");
    expect(pivotBlock).toContain("dragButtonReleased(");
    expect(pivotBlock).not.toContain("moveEvent.buttons === 0");
  });
});
