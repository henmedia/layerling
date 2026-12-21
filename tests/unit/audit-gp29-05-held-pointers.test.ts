// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TransformOverlay, captureLostMidDrag, useHeldPointers } from "@/components/workplane/TransformOverlay";
import type { TransformOverlayState } from "@/components/workplane/transformOverlayTypes";
import { LENS_HOLD_AFTER_POINTER_MS, lensMayGlide } from "@/components/workplane/viewCentre";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function pointerEvent(
  type: string,
  init: { pointerId?: number; pointerType?: string; button?: number; buttons?: number; isPrimary?: boolean; clientX?: number; clientY?: number } = {},
) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: init.button ?? 0,
    buttons: init.buttons ?? 0,
    clientX: init.clientX ?? 100,
    clientY: init.clientY ?? 100,
  });
  Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 1 });
  Object.defineProperty(event, "pointerType", { value: init.pointerType ?? "mouse" });
  Object.defineProperty(event, "isPrimary", { value: init.isPrimary ?? true });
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

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  vi.restoreAllMocks();
});

function mountHeld() {
  const held = { current: new Set<number>() };
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(createElement(function Probe() {
      useHeldPointers(held);
      return null;
    }));
  });
  return held;
}

describe("Audit gp29-05: useHeldPointers cleanup and pen/touch recovery", () => {
  it("clears internal namedButton tracking on pointerup, pointercancel, and blur (no unbounded leak)", () => {
    const held = mountHeld();
    const touchedSets = new Set<Set<number>>();
    const originalAdd = Set.prototype.add;
    vi.spyOn(Set.prototype, "add").mockImplementation(function (this: Set<unknown>, value: unknown) {
      if (typeof value === "number" && value >= 1000 && value < 1100) {
        touchedSets.add(this as Set<number>);
      }
      return originalAdd.call(this, value);
    });

    // 50 touch contacts with distinct pointerIds that complete normally.
    for (let id = 1000; id < 1050; id += 1) {
      act(() => {
        window.dispatchEvent(pointerEvent("pointerdown", { pointerId: id, pointerType: "touch", buttons: 1, isPrimary: true }));
        window.dispatchEvent(pointerEvent("pointerup", { pointerId: id, pointerType: "touch", buttons: 0, isPrimary: true }));
      });
    }
    expect(held.current.size).toBe(0);
    // Every Set touched (held.current, heldPointerIds, namedButton, touchPointers) must be empty after release.
    expect(touchedSets.size).toBeGreaterThanOrEqual(3);
    for (const set of touchedSets) {
      expect(set.size).toBe(0);
    }

    // Also cleared on blur even when pointerup never arrives.
    for (let id = 1050; id < 1060; id += 1) {
      act(() => {
        window.dispatchEvent(pointerEvent("pointerdown", { pointerId: id, pointerType: "pen", buttons: 1, isPrimary: true }));
      });
    }
    act(() => {
      window.dispatchEvent(new Event("blur"));
    });
    for (const set of touchedSets) {
      expect(set.size).toBe(0);
    }
  });

  it("releases a pen hovering with buttons === 0 after its pointerup was lost, while keeping buttonless drags alive", () => {
    const held = mountHeld();
    act(() => {
      window.dispatchEvent(pointerEvent("pointerdown", { pointerId: 5, pointerType: "pen", buttons: 1 }));
    });
    expect(held.current.has(5)).toBe(true);
    // Pen lifts outside the window (no pointerup) and hovers back in with buttons === 0.
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", { pointerId: 5, pointerType: "pen", buttons: 0 }));
    });
    expect(held.current.size).toBe(0);
    expect(captureLostMidDrag({ type: "lostpointercapture", buttons: 0, pointerId: 5, pointerType: "pen" })).toBe(false);
    expect(lensMayGlide(held.current.size, 0, LENS_HOLD_AFTER_POINTER_MS)).toBe(true);

    // Buttonless Mac trackpad / stylus drag still stays held across buttons === 0 moves (#2838).
    act(() => {
      window.dispatchEvent(pointerEvent("pointerdown", { pointerId: 6, pointerType: "mouse", buttons: 0 }));
      window.dispatchEvent(pointerEvent("pointermove", { pointerId: 6, pointerType: "mouse", buttons: 0 }));
    });
    expect(held.current.has(6)).toBe(true);
    act(() => {
      window.dispatchEvent(pointerEvent("pointerup", { pointerId: 6, pointerType: "mouse", buttons: 0 }));
    });
    expect(held.current.size).toBe(0);
  });

  it("drops stale touch pointers on a new primary touch without dropping active multi-touch or mouse pointers", () => {
    const held = mountHeld();
    // Active mouse pointer + primary touch + second finger.
    act(() => {
      window.dispatchEvent(pointerEvent("pointerdown", { pointerId: 1, pointerType: "mouse", buttons: 1 }));
      window.dispatchEvent(pointerEvent("pointerdown", { pointerId: 10, pointerType: "touch", buttons: 1, isPrimary: true }));
      window.dispatchEvent(pointerEvent("pointerdown", { pointerId: 11, pointerType: "touch", buttons: 1, isPrimary: false }));
    });
    expect([...held.current].sort((a, b) => a - b)).toEqual([1, 10, 11]);

    // Both touches lose pointerup (OS gesture); a new primary touch begins.
    act(() => {
      window.dispatchEvent(pointerEvent("pointerdown", { pointerId: 12, pointerType: "touch", buttons: 1, isPrimary: true }));
    });
    // Stale touches 10 and 11 are dropped; mouse 1 and new touch 12 stay held.
    expect([...held.current].sort((a, b) => a - b)).toEqual([1, 12]);

    act(() => {
      window.dispatchEvent(pointerEvent("pointerup", { pointerId: 12, pointerType: "touch", buttons: 0, isPrimary: true }));
      window.dispatchEvent(pointerEvent("pointerup", { pointerId: 1, pointerType: "mouse", buttons: 0 }));
    });
    expect(held.current.size).toBe(0);
    expect(lensMayGlide(held.current.size, 0, LENS_HOLD_AFTER_POINTER_MS)).toBe(true);
  });

  it("lets a new primary touch drag a TransformOverlay handle after an earlier touch lost its pointerup", () => {
    const held = { current: new Set<number>() };
    const began: number[] = [];
    const noop = () => {};
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root!.render(createElement(function Probe() {
        useHeldPointers(held);
        return createElement(TransformOverlay, {
          box: makeBox(),
          measureKey: null,
          editingDimension: null,
          editingCorner: null,
          editingRotation: null,
          rotationReadout: null,
          showRotationWheel: false,
          showSlideArrows: false,
          hideSelectionChrome: false,
          hideDimensionMarks: true,
          rotationWheelAxis: "y",
          pinnedRotationWheelView: null,
          onBeginCameraDrag: noop,
          onCameraWheel: noop,
          onBeginPivotDrag: noop,
          onBeginTransform: (_kind: unknown, _key: unknown, event: { preventDefault: () => void; pointerId: number }) => {
            event.preventDefault();
            began.push(event.pointerId);
          },
          onMoveTransform: noop,
          onFinishTransform: noop,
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
        } as never);
      }));
    });

    const handle = host.querySelector("button.transform-handle") as HTMLButtonElement;
    expect(handle).not.toBeNull();

    // Touch 20 starts dragging a handle; a second finger 21 (not primary) must still be rejected.
    act(() => {
      handle.dispatchEvent(pointerEvent("pointerdown", { pointerId: 20, pointerType: "touch", buttons: 1, isPrimary: true }));
      handle.dispatchEvent(pointerEvent("pointerdown", { pointerId: 21, pointerType: "touch", buttons: 1, isPrimary: false }));
    });
    expect(began).toEqual([20]);

    // Touch 20 loses pointerup (OS gesture); a fresh primary touch 22 must be able to drag the handle.
    act(() => {
      handle.dispatchEvent(pointerEvent("pointerdown", { pointerId: 22, pointerType: "touch", buttons: 1, isPrimary: true }));
    });
    expect(began).toEqual([20, 22]);
  });
});
