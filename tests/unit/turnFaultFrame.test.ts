// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { TransformOverlay } from "@/components/workplane/TransformOverlay";
import { linkedFieldsShown } from "@/lib/linkedInspectorFields";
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

describe("a turn that fails as it begins, the kernel broken on the middle to turn about", () => {
  it("leaves no field framed, also when the button is let go beside the handle", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const spare = new Proxy({}, { get: () => noop }) as Record<string, () => void>;
    const fault = new WebAssembly.RuntimeError("memory access out of bounds");
    const told: unknown[] = [];
    const onError = (event: ErrorEvent) => { told.push(event.error); event.preventDefault(); };
    window.addEventListener("error", onError);
    try {
      act(() => root.render(createElement(TransformOverlay, {
        box, measureKey: null, editingDimension: null, editingCorner: null, editingRotation: null, rotationReadout: null,
        showRotationWheel: false, hideSelectionChrome: false, hideDimensionMarks: false, rotationWheelAxis: "y", pinnedRotationWheelView: null,
        onBeginCameraDrag: spare.a, onCameraWheel: spare.a, onMoveTransform: spare.a, onFinishTransform: spare.a, onHoverMeasure: spare.a,
        onPinMeasure: spare.a, onBeginDimensionEdit: spare.a, onEditingCornerChange: spare.a, onCommitCornerEdit: spare.a, onCancelCornerEdit: spare.a,
        onEditingDimensionChange: spare.a, onCommitDimensionEdit: spare.a, onTabDimensionEdit: spare.a, onCancelDimensionEdit: spare.a,
        onEditingRotationChange: spare.a, onCommitRotationEdit: spare.a, onCancelRotationEdit: spare.a,
        onBeginTransform: () => { throw fault; },
        onBeginLiftEdit: noop, onBeginCornerEdit: noop, onBeginRotationEdit: noop,
      })));
      const handle = host.querySelector('[data-handle-key="rotate-bottom"]')!;
      act(() => { handle.dispatchEvent(mouse("pointerdown", 1)); });
      act(() => { window.dispatchEvent(mouse("pointerup", 0)); });
      expect(told).toEqual([fault]);
      expect(linkedFieldsShown()).toEqual([]);
    } finally {
      window.removeEventListener("error", onError);
      act(() => root.unmount());
      host.remove();
    }
  });
});
