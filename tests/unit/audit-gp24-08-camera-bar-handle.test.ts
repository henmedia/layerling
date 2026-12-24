// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CameraBarHandle } from "@/components/workplane/CameraBarHandle";
import type { useMovablePanel } from "@/lib/useMovablePanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  vi.restoreAllMocks();
});

function mount(element: ReturnType<typeof createElement>) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => root!.render(element));
  return container;
}

const dummyMove = {
  handleProps: {},
  placeAgain: () => {},
} as unknown as ReturnType<typeof useMovablePanel>;

function makePointerEvent(type: string, init: { button?: number; clientX?: number; clientY?: number }) {
  const EventCtor = typeof PointerEvent !== "undefined" ? PointerEvent : MouseEvent;
  return new EventCtor(type, { bubbles: true, cancelable: true, ...init });
}

describe("Audit gp24-08: CameraBarHandle click slop and keyboard activation", () => {
  it("does not swallow keyboard toggle after a right-click or cancelled drag on the handle", () => {
    const onToggle = vi.fn();
    const view = mount(createElement(CameraBarHandle, {
      move: dummyMove,
      collapsed: false,
      onToggle,
      name: "View bar",
      showLabel: "Show view bar",
      hideLabel: "Hide view bar",
    }));
    const handle = view.querySelector<HTMLElement>(".camera-controls-handle")!;
    const button = view.querySelector<HTMLButtonElement>("button.camera-controls-toggle")!;

    // Right-click (button 2) never fires click; subsequent keyboard Enter/Space dispatches click with detail=0, clientX=0, clientY=0.
    act(() => {
      handle.dispatchEvent(makePointerEvent("pointerdown", { button: 2, clientX: 240, clientY: 320 }));
      button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 0, clientX: 0, clientY: 0 }));
    });
    expect(onToggle).toHaveBeenCalledTimes(1);

    // Primary press that ends outside or is cancelled without click; next keyboard toggle must still fire.
    act(() => {
      handle.dispatchEvent(makePointerEvent("pointerdown", { button: 0, clientX: 240, clientY: 320 }));
      handle.dispatchEvent(makePointerEvent("pointercancel", { button: 0, clientX: 290, clientY: 320 }));
      button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 0, clientX: 0, clientY: 0 }));
    });
    expect(onToggle).toHaveBeenCalledTimes(2);

    // Primary drag whose release does not fire click on the handle at all; next keyboard toggle must still fire.
    act(() => {
      handle.dispatchEvent(makePointerEvent("pointerdown", { button: 0, clientX: 240, clientY: 320 }));
      button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 0, clientX: 0, clientY: 0 }));
    });
    expect(onToggle).toHaveBeenCalledTimes(3);
  });

  it("still suppresses toggle when a primary pointer drag moves beyond CLICK_SLOP and fires click", () => {
    const onToggle = vi.fn();
    const view = mount(createElement(CameraBarHandle, {
      move: dummyMove,
      collapsed: false,
      onToggle,
      name: "View bar",
      showLabel: "Show view bar",
      hideLabel: "Hide view bar",
    }));
    const handle = view.querySelector<HTMLElement>(".camera-controls-handle")!;

    // Dragged 30 px: must NOT toggle.
    act(() => {
      handle.dispatchEvent(makePointerEvent("pointerdown", { button: 0, clientX: 100, clientY: 100 }));
      handle.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX: 130, clientY: 100 }));
    });
    expect(onToggle).toHaveBeenCalledTimes(0);

    // Small click within 4 px slop: MUST toggle.
    act(() => {
      handle.dispatchEvent(makePointerEvent("pointerdown", { button: 0, clientX: 100, clientY: 100 }));
      handle.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX: 102, clientY: 101 }));
    });
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
