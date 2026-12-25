// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { TransformOverlay } from "@/components/workplane/TransformOverlay";
import type { TransformOverlayState } from "@/components/workplane/transformOverlayTypes";

const noop = () => {};
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const wheel = { x: 400, y: 300, radius: 94 };
const plane = { a: 1, b: 0, c: 0, d: 1, x: 400, y: 300 };
const box = {
  id: "shape-1", width: 800, height: 600, guides: [],
  handles: [
    { key: "near-left", className: "corner", kind: "scale", x: 100, y: 400, title: "Resize" },
    { key: "lift-shape", className: "height-lift", kind: "lift", x: 200, y: 100, title: "Lift" },
  ],
  rotateHandles: [{ key: "rotate-bottom", className: "screen-bottom axis-z", x: 300, y: 500, arc: "", heads: "", room: 116 }],
  slideHandles: [], dimensions: {}, alwaysVisibleDimensionKeys: [], pinnedDimensionKeys: [], boreMark: null,
  rotationWheel: wheel, rotationWheels: { x: wheel, y: wheel, z: wheel },
  rotationPlaneCenters: { x: { x: 400, y: 300 }, y: { x: 400, y: 300 }, z: { x: 400, y: 300 } },
  rotationPlanes: { x: plane, y: plane, z: plane }, pivotMarker: null,
} as unknown as TransformOverlayState;

function mouse(type: string, buttons: number) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, buttons, clientX: 100, clientY: 100 });
  Object.defineProperty(event, "pointerId", { value: 1 });
  Object.defineProperty(event, "pointerType", { value: "mouse" });
  return event;
}

describe("a handle's drag taken back with the button still down (gp35-07)", () => {
  it.each([
    ["rotate-bottom", "Escape"], ["lift-shape", "Escape"], ["near-left", "Escape"], ["rotate-bottom", "blur"],
  ] as const)("%s, %s: letting go opens no number field, the next click does", (key, trigger) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const opened = vi.fn();
    const spare = new Proxy({}, { get: () => noop }) as Record<string, () => void>;
    try {
      act(() => root.render(createElement(TransformOverlay, {
        box, measureKey: null, editingDimension: null, editingCorner: null, editingRotation: null, rotationReadout: null,
        showRotationWheel: false, hideSelectionChrome: false, hideDimensionMarks: false, rotationWheelAxis: "y", pinnedRotationWheelView: null,
        onBeginCameraDrag: spare.a, onCameraWheel: spare.a, onMoveTransform: spare.a, onFinishTransform: spare.a, onHoverMeasure: spare.a,
        onPinMeasure: spare.a, onBeginDimensionEdit: spare.a, onEditingCornerChange: spare.a, onCommitCornerEdit: spare.a, onCancelCornerEdit: spare.a,
        onEditingDimensionChange: spare.a, onCommitDimensionEdit: spare.a, onTabDimensionEdit: spare.a, onCancelDimensionEdit: spare.a,
        onEditingRotationChange: spare.a, onCommitRotationEdit: spare.a, onCancelRotationEdit: spare.a,
        onBeginTransform: (_kind, _key, event) => event.preventDefault(),
        onBeginLiftEdit: opened, onBeginCornerEdit: opened, onBeginRotationEdit: opened,
      })));
      const handle = host.querySelector(`[data-handle-key="${key}"]`)!;
      const send = (event: Event, target: EventTarget = handle) => act(() => { target.dispatchEvent(event); });
      send(mouse("pointerdown", 1));
      send(trigger === "Escape" ? new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }) : new Event("blur"), window);
      send(mouse("pointerup", 0));
      send(mouse("click", 0));
      expect(opened).not.toHaveBeenCalled();
      // Enter on the focused handle opens it as ever, and so does a plain click.
      send(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      send(mouse("click", 0));
      expect(opened).toHaveBeenCalledTimes(1);
      send(mouse("pointerdown", 1));
      send(mouse("pointerup", 0));
      send(mouse("click", 0));
      expect(opened).toHaveBeenCalledTimes(2);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});
