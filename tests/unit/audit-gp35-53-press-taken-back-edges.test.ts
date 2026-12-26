// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TransformOverlay } from "@/components/workplane/TransformOverlay";
import type { TransformOverlayState } from "@/components/workplane/transformOverlayTypes";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = () => {};
const spare = new Proxy({}, { get: () => noop }) as Record<string, () => void>;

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

function pointer(type: string, opts: { button?: number; buttons?: number; pointerId?: number; pointerType?: string; isPrimary?: boolean } = {}) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: opts.button ?? 0,
    buttons: opts.buttons ?? 0,
    clientX: 100,
    clientY: 100,
  });
  Object.defineProperty(event, "pointerId", { value: opts.pointerId ?? 1 });
  Object.defineProperty(event, "pointerType", { value: opts.pointerType ?? "mouse" });
  if (opts.isPrimary !== undefined) Object.defineProperty(event, "isPrimary", { value: opts.isPrimary });
  return event;
}

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mountOverlay() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const opened = vi.fn();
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
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return { host, opened };
}

describe("Audit gp35-53: pressTakenBackRef edge cases in TransformOverlay", () => {
  it.each(["rotate-bottom", "lift-shape", "near-left"] as const)(
    "%s: secondary button or second finger after Escape does not re-enable click on primary release",
    (key) => {
      for (const secondary of [
        { button: 2, buttons: 3, pointerId: 1, isPrimary: true },
        { button: 1, buttons: 5, pointerId: 1, isPrimary: true },
        { button: 0, buttons: 1, pointerId: 2, pointerType: "touch", isPrimary: false },
      ]) {
        const { host, opened } = mountOverlay();
        const handle = host.querySelector<HTMLButtonElement>(`[data-handle-key="${key}"]`)!;
        const send = (event: Event, target: EventTarget = handle) => act(() => { target.dispatchEvent(event); });
        send(pointer("pointerdown", { button: 0, buttons: 1, pointerId: 1, isPrimary: true }));
        send(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }), window);
        send(pointer("pointerdown", secondary), window);
        send(pointer("pointerup", { button: 0, buttons: 0, pointerId: 1, isPrimary: true }));
        send(pointer("click", { button: 0, buttons: 0 }));
        expect(opened).not.toHaveBeenCalled();
      }
    },
  );

  it.each(["rotate-bottom", "lift-shape", "near-left"] as const)(
    "%s: mid-drag lostpointercapture (buttons: 0 on touch) suppresses trailing click",
    (key) => {
      const { host, opened } = mountOverlay();
      const handle = host.querySelector<HTMLButtonElement>(`[data-handle-key="${key}"]`)!;
      const send = (event: Event, target: EventTarget = handle) => act(() => { target.dispatchEvent(event); });
      send(pointer("pointerdown", { button: 0, buttons: 0, pointerId: 1, pointerType: "touch", isPrimary: true }));
      send(pointer("lostpointercapture", { button: 0, buttons: 0, pointerId: 1, pointerType: "touch", isPrimary: true }));
      send(pointer("click", { button: 0, buttons: 0 }));
      expect(opened).not.toHaveBeenCalled();
    },
  );

  it.each(["rotate-bottom", "lift-shape", "near-left"] as const)(
    "%s: suppressed click consumes pressTakenBackRef so a subsequent programmatic .click() still opens",
    (key) => {
      const { host, opened } = mountOverlay();
      const handle = host.querySelector<HTMLButtonElement>(`[data-handle-key="${key}"]`)!;
      const send = (event: Event, target: EventTarget = handle) => act(() => { target.dispatchEvent(event); });
      send(pointer("pointerdown", { button: 0, buttons: 1, pointerId: 1, isPrimary: true }));
      send(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }), window);
      send(pointer("pointerup", { button: 0, buttons: 0, pointerId: 1, isPrimary: true }));
      send(pointer("click", { button: 0, buttons: 0 }));
      expect(opened).not.toHaveBeenCalled();
      // Assistive/programmatic .click() without pointerdown/Enter/Space must now succeed.
      act(() => handle.click());
      expect(opened).toHaveBeenCalledTimes(1);
    },
  );

  it.each(["rotate-bottom", "lift-shape", "near-left"] as const)(
    "%s: normal click (pointerdown -> pointerup -> lostpointercapture -> click) still opens",
    (key) => {
      const { host, opened } = mountOverlay();
      const handle = host.querySelector<HTMLButtonElement>(`[data-handle-key="${key}"]`)!;
      const send = (event: Event, target: EventTarget = handle) => act(() => { target.dispatchEvent(event); });
      send(pointer("pointerdown", { button: 0, buttons: 1, pointerId: 1, isPrimary: true }));
      send(pointer("pointerup", { button: 0, buttons: 0, pointerId: 1, isPrimary: true }));
      send(pointer("lostpointercapture", { button: 0, buttons: 0, pointerId: 1, isPrimary: true }));
      send(pointer("click", { button: 0, buttons: 0 }));
      expect(opened).toHaveBeenCalledTimes(1);
    },
  );
});
