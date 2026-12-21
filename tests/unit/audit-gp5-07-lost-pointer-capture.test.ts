// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { TransformOverlay, captureLostMidDrag, useHeldPointers } from "@/components/workplane/TransformOverlay";
import type { TransformOverlayState } from "@/components/workplane/transformOverlayTypes";

const noop = () => {};
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function pointerEvent(type: string, init: { button?: number; buttons?: number; pointerId?: number; clientX?: number; clientY?: number } = {}) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: init.button ?? 0,
    buttons: init.buttons ?? 0,
    clientX: init.clientX ?? 100,
    clientY: init.clientY ?? 100,
  });
  Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 1 });
  Object.defineProperty(event, "pointerType", { value: "touch" });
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
    handles: [
      { key: "near-left", className: "corner", kind: "scale", x: 100, y: 400, title: "Resize" },
    ],
    rotateHandles: [
      { key: "rotate-y", className: "axis-y", x: 200, y: 300, room: 40, arc: "M 0 0", heads: "M 0 0" },
    ],
    slideHandles: [
      { key: "slide-x", className: "axis-x", x: 250, y: 300, angle: 0, title: "Move X" },
    ],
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

describe("lostpointercapture cleanup on TransformOverlay and WorkplaneViewport (Audit gp5-07)", () => {
  it.each([
    ["scale handle", ".transform-handle"],
    ["rotate handle", ".rotate-handle"],
    ["slide handle", ".slide-handle"],
    ["rotation wheel", ".rotation-protractor-plane"],
  ])("finishes drag and clears dragPointerRef on lostpointercapture for %s", (_label, selector) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const began: number[] = [];
    const finished: Array<{ type: string; pointerId: number }> = [];

    const onBeginTransform = vi.fn((_kind, _key, event: { preventDefault: () => void; pointerId: number }) => {
      event.preventDefault();
      began.push(event.pointerId);
    });
    const onFinishTransform = vi.fn((event: { type: string; pointerId: number }) => {
      finished.push({ type: event.type, pointerId: event.pointerId });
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
          showRotationWheel: true,
          showSlideArrows: true,
          hideSelectionChrome: false,
          hideDimensionMarks: true,
          rotationWheelAxis: "y",
          pinnedRotationWheelView: null,
          onBeginCameraDrag: noop,
          onCameraWheel: noop,
          onBeginPivotDrag: noop,
          onBeginTransform,
          onMoveTransform: noop,
          onFinishTransform,
          onHoverMeasure: noop,
          onPinMeasure: noop,
          onBeginDimensionEdit: noop,
          onTogglePin: noop,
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
        } as never));
      });

      const target = host.querySelector(selector);
      expect(target).not.toBeNull();

      // Start drag with pointer 1, then lose pointer capture without pointerup/pointercancel.
      act(() => {
        target!.dispatchEvent(pointerEvent("pointerdown", { button: 0, pointerId: 1 }));
      });
      expect(began).toEqual([1]);

      act(() => {
        target!.dispatchEvent(pointerEvent("lostpointercapture", { button: 0, pointerId: 1 }));
      });
      expect(finished).toEqual([{ type: "lostpointercapture", pointerId: 1 }]);

      // A subsequent drag with pointer 2 must not be blocked by a stale dragPointerRef.
      act(() => {
        target!.dispatchEvent(pointerEvent("pointerdown", { button: 0, pointerId: 2 }));
      });
      expect(began).toEqual([1, 2]);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it("WorkplaneViewport cancels active drags on lostpointercapture in finishTransform, finishDrag, and three-workplane-host", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    expect(source).toContain('if (event.type === "pointercancel" || event.type === "lostpointercapture")');
    expect(source).toContain('const cancelled = event.type === "pointercancel" || event.type === "lostpointercapture";');
    expect(source).toContain("onLostPointerCapture={pickOnly ? pickOnlyPointer.onPointerCancel : finishDrag}");
  });
  it("a capture lost while the button is still down does not end the drag (#2825)", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const finished: string[] = [];
    try {
      act(() => {
        root.render(createElement(TransformOverlay, {
          box: makeBox(), measureKey: null, editingDimension: null, editingCorner: null, editingRotation: null, rotationReadout: null,
          showRotationWheel: true, showSlideArrows: true, hideSelectionChrome: false, hideDimensionMarks: true, rotationWheelAxis: "y", pinnedRotationWheelView: null,
          onBeginCameraDrag: noop, onCameraWheel: noop, onBeginPivotDrag: noop,
          onBeginTransform: (_kind: unknown, _key: unknown, event: { preventDefault: () => void }) => event.preventDefault(),
          onMoveTransform: noop,
          onFinishTransform: (event: { type: string }) => finished.push(event.type),
          onHoverMeasure: noop, onPinMeasure: noop, onBeginDimensionEdit: noop, onTogglePin: noop, onBeginLiftEdit: noop, onBeginCornerEdit: noop,
          onEditingCornerChange: noop, onCommitCornerEdit: noop, onCancelCornerEdit: noop, onEditingDimensionChange: noop, onCommitDimensionEdit: noop,
          onTabDimensionEdit: noop, onCancelDimensionEdit: noop, onBeginRotationEdit: noop, onEditingRotationChange: noop, onCommitRotationEdit: noop, onCancelRotationEdit: noop,
        } as never));
      });
      const target = host.querySelector(".transform-handle");
      expect(target).not.toBeNull();
      act(() => { target!.dispatchEvent(pointerEvent("pointerdown", { button: 0, buttons: 1, pointerId: 1 })); });
      // Chrome drew the handle anew while the button was held: the view is told (it takes the pointer over), nothing is let go.
      act(() => { target!.dispatchEvent(pointerEvent("lostpointercapture", { button: 0, buttons: 1, pointerId: 1 })); });
      expect(finished).toEqual(["lostpointercapture"]);
      finished.length = 0;
      // Only a right button still held: the primary one that held the drag is up, so the drag ends (taken back).
      act(() => { target!.dispatchEvent(pointerEvent("lostpointercapture", { button: 0, buttons: 2, pointerId: 1 })); });
      expect(finished).toEqual(["lostpointercapture"]);
      finished.length = 0;
      act(() => { target!.dispatchEvent(pointerEvent("pointerdown", { button: 0, buttons: 1, pointerId: 1 })); });
      // The button let go: the drag ends as before.
      act(() => { target!.dispatchEvent(pointerEvent("pointerup", { button: 0, buttons: 0, pointerId: 1 })); });
      expect(finished).toEqual(["pointerup"]);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it("WorkplaneViewport leaves a capture lost with the button held alone (#2825)", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    expect(source.match(/if \(captureLostMidDrag\(event\)\) return;/g)?.length).toBe(1);
    expect(source).toContain("hostRef.current?.setPointerCapture(event.pointerId)");
    expect(source).toContain("if (captureLostMidDrag(lostEvent)) return;");
    expect(source).toContain("if (transformOverlayRef.current) {");
  });
});

describe("a capture lost with no button reported while the pointer is still down (Discussion #2838)", () => {
  it("is a drag that goes on, until the pointerup has come", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const held = { current: new Set<number>() };
    try {
      act(() => { root.render(createElement(function Probe() { useHeldPointers(held); return null; })); });
      // Without a pointer down, no button: the end of a drag whose pointerup never came.
      expect(captureLostMidDrag({ type: "lostpointercapture", buttons: 0, pointerId: 7 })).toBe(false);
      // A Mac trackpad (tap and drag) reports no button here while the finger is down.
      act(() => { window.dispatchEvent(pointerEvent("pointerdown", { buttons: 0, pointerId: 7 })); });
      expect(captureLostMidDrag({ type: "lostpointercapture", buttons: 0, pointerId: 7, pointerType: "mouse" })).toBe(true);
      // A finger reports its button while down: no button there is the end of a touch whose release never came.
      expect(captureLostMidDrag({ type: "lostpointercapture", buttons: 0, pointerId: 7, pointerType: "touch" })).toBe(false);
      // Another pointer's capture is not this one's.
      expect(captureLostMidDrag({ type: "lostpointercapture", buttons: 0, pointerId: 8 })).toBe(false);
      // Only a lost capture counts, never a pointercancel.
      expect(captureLostMidDrag({ type: "pointercancel", buttons: 0, pointerId: 7 })).toBe(false);
      act(() => { window.dispatchEvent(pointerEvent("pointerup", { buttons: 0, pointerId: 7 })); });
      expect(captureLostMidDrag({ type: "lostpointercapture", buttons: 0, pointerId: 7 })).toBe(false);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it("lets every pointer go when the last view that keeps them is gone", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => { root.render(createElement(function Probe() { useHeldPointers({ current: new Set<number>() }); return null; })); });
    act(() => { window.dispatchEvent(pointerEvent("pointerdown", { buttons: 0, pointerId: 9 })); });
    expect(captureLostMidDrag({ type: "lostpointercapture", buttons: 0, pointerId: 9, pointerType: "mouse" })).toBe(true);
    act(() => root.unmount());
    host.remove();
    expect(captureLostMidDrag({ type: "lostpointercapture", buttons: 0, pointerId: 9, pointerType: "mouse" })).toBe(false);
  });
});
