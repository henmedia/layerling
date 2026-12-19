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

describe("TransformOverlay keeps its drag lock on an Escape the view does not take (review of gp14-08)", () => {
  function renderOverlay() {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const began: number[] = [];
    const onBeginTransform = vi.fn((_kind, _key, event: { preventDefault: () => void; pointerId: number }) => {
      event.preventDefault();
      began.push(event.pointerId);
    });
    act(() => {
      root.render(createElement(TransformOverlay, {
        box: makeBox(), measureKey: null, editingDimension: null, editingCorner: null, editingRotation: null, rotationReadout: null,
        showRotationWheel: false, hideSelectionChrome: false, hideDimensionMarks: false, rotationWheelAxis: "y", pinnedRotationWheelView: null,
        onBeginCameraDrag: noop, onCameraWheel: noop, onBeginTransform, onMoveTransform: noop, onFinishTransform: noop,
        onHoverMeasure: noop, onPinMeasure: noop, onBeginDimensionEdit: noop, onBeginLiftEdit: noop, onBeginCornerEdit: noop,
        onEditingCornerChange: noop, onCommitCornerEdit: noop, onCancelCornerEdit: noop, onEditingDimensionChange: noop,
        onCommitDimensionEdit: noop, onTabDimensionEdit: noop, onCancelDimensionEdit: noop, onBeginRotationEdit: noop,
        onEditingRotationChange: noop, onCommitRotationEdit: noop, onCancelRotationEdit: noop,
      }));
    });
    return { host, began, dispose: () => { act(() => root.unmount()); host.remove(); } };
  }

  it.each(["a typing field", "an open dialog", "help mode"] as const)("an Escape in %s does not let another pointer take the held handle", (where) => {
    const { host, began, dispose } = renderOverlay();
    const extra: HTMLElement[] = [];
    try {
      const handle = host.querySelector(".transform-handle")!;
      act(() => { handle.dispatchEvent(mousePointer("pointerdown", { pointerId: 1, buttons: 1 })); });
      expect(began).toEqual([1]);
      let target: EventTarget = window;
      if (where === "a typing field") {
        const input = document.createElement("input");
        input.type = "text";
        document.body.appendChild(input);
        extra.push(input);
        target = input;
      } else if (where === "help mode") {
        document.body.classList.add("help-mode");
      } else {
        const dialog = document.createElement("div");
        dialog.setAttribute("aria-modal", "true");
        document.body.appendChild(dialog);
        extra.push(dialog);
      }
      act(() => { target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
      act(() => { handle.dispatchEvent(mousePointer("pointerdown", { pointerId: 2, buttons: 1 })); });
      expect(began).toEqual([1]);
    } finally {
      extra.forEach((element) => element.remove());
      document.body.classList.remove("help-mode");
      dispose();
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

  it("puts the split plane and the mold's direction back where they were on Escape, as a handle drag goes back (#440)", () => {
    const cancelBlock = source.slice(source.indexOf("const cancelActiveDrag = useCallback"), source.indexOf("const cancelActiveDragRef = useRef"));
    expect(cancelBlock).toContain("if (moldDrag.moved) onMoldDirectionDragRef.current?.(moldDrag.startDirection)");
    expect(cancelBlock).toContain("onSplitPositionChangeRef.current?.(splitDrag.startPosition)");
    const moldStart = source.slice(source.indexOf("pickMoldHandle(state, event.clientX, event.clientY)) {"), source.indexOf("const moldOpenings = moldPreviewRef.current?.openingPick"));
    expect(moldStart).toMatch(/moldDragRef\.current = \{ pointerId: event\.pointerId, startDirection:/);
  });

  it("ends the view's drags on a button-up move only when their pointerdown reported the button (#1540, Discussion #2838)", () => {
    const guardEnd = source.indexOf("cruiseFreeRef.current = event.altKey;\n      cruiseSinkRef.current = event.shiftKey;\n      carryPointerRef.current");
    expect(guardEnd).toBeGreaterThan(0);
    const guard = source.slice(source.lastIndexOf("const mouseOwns = ", guardEnd), guardEnd);
    expect(guard).toContain("dragButtonReleased(event, dragButtonBitsRef.current.get(event.pointerId)");
    expect(guard).not.toContain("event.buttons === 0");
    for (const ref of ["dragRef", "transformRef", "marqueeRef", "paintLassoRef", "paintBrushRef", "splitDragRef", "moldDragRef"]) {
      const starts = [...source.matchAll(new RegExp(`\\n(.*)\\n\\s*${ref}\\.current = \\{`, "g"))];
      expect(starts.length, ref).toBeGreaterThan(0);
      for (const start of starts) expect(start[1], ref).toContain("dragButtonBitsRef.current.set(event.pointerId, dragButtonBit(event))");
    }
  });
});

