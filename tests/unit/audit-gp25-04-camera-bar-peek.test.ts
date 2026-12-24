// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CameraBarHandle, useCameraBarPeek } from "@/components/workplane/CameraBarHandle";
import type { useMovablePanel } from "@/lib/useMovablePanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  vi.useRealTimers();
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

function makePointerEvent(
  type: "pointerenter" | "pointerleave" | "pointerdown",
  init: { pointerType?: string; buttons?: number; button?: number; clientX?: number; clientY?: number } = {},
) {
  // React synthesizes onPointerEnter/onPointerLeave from bubbling pointerover/pointerout on the root container.
  const domType = type === "pointerenter" ? "pointerover" : type === "pointerleave" ? "pointerout" : type;
  const EventCtor = typeof PointerEvent !== "undefined" ? PointerEvent : MouseEvent;
  const event = new EventCtor(domType, { bubbles: true, cancelable: true, ...init });
  if (init.pointerType !== undefined && (event as PointerEvent).pointerType !== init.pointerType) {
    Object.defineProperty(event, "pointerType", { value: init.pointerType, configurable: true });
  }
  return event;
}

type HarnessProps = {
  enabled?: boolean;
  keepOpen: boolean;
  onFoldSpy?: () => void;
};

function PeekHarness({ enabled = true, keepOpen, onFoldSpy }: HarnessProps) {
  const [collapsed, setCollapsed] = useState(true);
  const peek = useCameraBarPeek({
    enabled,
    collapsed,
    onOpen: () => setCollapsed(false),
    onFold: () => {
      onFoldSpy?.();
      setCollapsed(true);
    },
    keepOpen: () => keepOpen,
  });
  return createElement(
    "div",
    {
      "data-testid": "camera-bar",
      "data-collapsed": String(collapsed),
      "data-peeking": String(peek.peeking),
      ...peek.barProps,
    },
    createElement(CameraBarHandle, {
      move: dummyMove,
      collapsed: collapsed || peek.peeking,
      showName: collapsed,
      onToggle: () => peek.toggle(() => setCollapsed((folded) => !folded)),
      name: "View bar",
      showLabel: "Show view bar",
      hideLabel: "Hide view bar",
    }),
  );
}

describe("Audit gp25-04: useCameraBarPeek deferred fold after keepOpen clears", () => {
  it("folds the bar and clears peeking once keepOpen turns false while the pointer is outside", () => {
    vi.useFakeTimers();
    const onFoldSpy = vi.fn();
    const view = mount(createElement(PeekHarness, { keepOpen: false, onFoldSpy }));
    const bar = () => view.querySelector<HTMLElement>('[data-testid="camera-bar"]')!;
    const button = () => view.querySelector<HTMLButtonElement>("button.camera-controls-toggle")!;

    // Hover opens the folded bar in peeking state.
    act(() => {
      bar().dispatchEvent(makePointerEvent("pointerenter", { pointerType: "mouse", buttons: 0 }));
    });
    expect(bar().dataset.collapsed).toBe("false");
    expect(bar().dataset.peeking).toBe("true");
    expect(button().getAttribute("aria-label")).toBe("Show view bar");

    // A tool (e.g. section view) opens, keeping the bar open; pointer leaves the bar.
    mount(createElement(PeekHarness, { keepOpen: true, onFoldSpy }));
    act(() => {
      bar().dispatchEvent(makePointerEvent("pointerleave", { pointerType: "mouse" }));
    });

    // At 400 ms the tool is still open, so the bar stays open.
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(bar().dataset.collapsed).toBe("false");
    expect(bar().dataset.peeking).toBe("true");
    expect(onFoldSpy).toHaveBeenCalledTimes(0);

    // The tool closes while the pointer is still outside: the bar must fold and clear peeking.
    mount(createElement(PeekHarness, { keepOpen: false, onFoldSpy }));
    expect(bar().dataset.collapsed).toBe("true");
    expect(bar().dataset.peeking).toBe("false");
    expect(onFoldSpy).toHaveBeenCalledTimes(1);

    // Opening by click and folding again must take a single click each.
    act(() => {
      button().dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX: 10, clientY: 10 }));
    });
    expect(bar().dataset.collapsed).toBe("false");
    expect(button().getAttribute("aria-label")).toBe("Hide view bar");
    act(() => {
      button().dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX: 10, clientY: 10 }));
    });
    expect(bar().dataset.collapsed).toBe("true");
  });

  it("stays open when the pointer re-enters before keepOpen turns false", () => {
    vi.useFakeTimers();
    const onFoldSpy = vi.fn();
    const view = mount(createElement(PeekHarness, { keepOpen: false, onFoldSpy }));
    const bar = () => view.querySelector<HTMLElement>('[data-testid="camera-bar"]')!;

    act(() => {
      bar().dispatchEvent(makePointerEvent("pointerenter", { pointerType: "mouse", buttons: 0 }));
    });
    mount(createElement(PeekHarness, { keepOpen: true, onFoldSpy }));
    act(() => {
      bar().dispatchEvent(makePointerEvent("pointerleave", { pointerType: "mouse" }));
      vi.advanceTimersByTime(400);
    });
    expect(bar().dataset.collapsed).toBe("false");

    // Pointer returns to the bar before the tool closes.
    act(() => {
      bar().dispatchEvent(makePointerEvent("pointerenter", { pointerType: "mouse", buttons: 0 }));
    });
    mount(createElement(PeekHarness, { keepOpen: false, onFoldSpy }));
    expect(bar().dataset.collapsed).toBe("false");
    expect(bar().dataset.peeking).toBe("true");
    expect(onFoldSpy).toHaveBeenCalledTimes(0);

    // Leaving now folds after the normal 400 ms delay.
    act(() => {
      bar().dispatchEvent(makePointerEvent("pointerleave", { pointerType: "mouse" }));
      vi.advanceTimersByTime(399);
    });
    expect(bar().dataset.collapsed).toBe("false");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(bar().dataset.collapsed).toBe("true");
    expect(onFoldSpy).toHaveBeenCalledTimes(1);
  });

  it("keeps drag-while-peeking working as before when pointer stays on the bar and folds when released outside", () => {
    vi.useFakeTimers();
    const onFoldSpy = vi.fn();
    const view = mount(createElement(PeekHarness, { keepOpen: false, onFoldSpy }));
    const bar = () => view.querySelector<HTMLElement>('[data-testid="camera-bar"]')!;
    const handle = () => view.querySelector<HTMLElement>(".camera-controls-handle")!;

    // Hover opens the bar; drag begins with pointer on the handle (no pointerleave).
    act(() => {
      bar().dispatchEvent(makePointerEvent("pointerenter", { pointerType: "mouse", buttons: 0 }));
      handle().dispatchEvent(makePointerEvent("pointerdown", { pointerType: "mouse", button: 0, clientX: 100, clientY: 100 }));
    });
    mount(createElement(PeekHarness, { keepOpen: true, onFoldSpy }));

    // Drag finishes (> CLICK_SLOP) with pointer still over the bar.
    mount(createElement(PeekHarness, { keepOpen: false, onFoldSpy }));
    act(() => {
      handle().dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX: 140, clientY: 100 }));
    });
    expect(bar().dataset.collapsed).toBe("false");
    expect(bar().dataset.peeking).toBe("true");
    expect(onFoldSpy).toHaveBeenCalledTimes(0);

    // Leaving after the drag folds after 400 ms as before.
    act(() => {
      bar().dispatchEvent(makePointerEvent("pointerleave", { pointerType: "mouse" }));
      vi.advanceTimersByTime(400);
    });
    expect(bar().dataset.collapsed).toBe("true");
    expect(onFoldSpy).toHaveBeenCalledTimes(1);

    // If pointer left during a long drag (> 400 ms), it stays open while dragging and folds on release.
    act(() => {
      bar().dispatchEvent(makePointerEvent("pointerenter", { pointerType: "mouse", buttons: 0 }));
    });
    mount(createElement(PeekHarness, { keepOpen: true, onFoldSpy }));
    act(() => {
      bar().dispatchEvent(makePointerEvent("pointerleave", { pointerType: "mouse" }));
      vi.advanceTimersByTime(400);
    });
    expect(bar().dataset.collapsed).toBe("false");
    mount(createElement(PeekHarness, { keepOpen: false, onFoldSpy }));
    expect(bar().dataset.collapsed).toBe("true");
    expect(bar().dataset.peeking).toBe("false");
    expect(onFoldSpy).toHaveBeenCalledTimes(2);
  });

  it("preserves normal hover fold, early keepOpen close within 400 ms, arrow pin, and disabling hover-open", () => {
    vi.useFakeTimers();
    const onFoldSpy = vi.fn();
    const view = mount(createElement(PeekHarness, { keepOpen: false, onFoldSpy }));
    const bar = () => view.querySelector<HTMLElement>('[data-testid="camera-bar"]')!;
    const button = () => view.querySelector<HTMLButtonElement>("button.camera-controls-toggle")!;

    // keepOpen turns false BEFORE the 400 ms leave delay expires: waits the full 400 ms.
    act(() => {
      bar().dispatchEvent(makePointerEvent("pointerenter", { pointerType: "mouse", buttons: 0 }));
    });
    mount(createElement(PeekHarness, { keepOpen: true, onFoldSpy }));
    act(() => {
      bar().dispatchEvent(makePointerEvent("pointerleave", { pointerType: "mouse" }));
      vi.advanceTimersByTime(100);
    });
    mount(createElement(PeekHarness, { keepOpen: false, onFoldSpy }));
    expect(bar().dataset.collapsed).toBe("false");
    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(bar().dataset.collapsed).toBe("false");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(bar().dataset.collapsed).toBe("true");
    expect(onFoldSpy).toHaveBeenCalledTimes(1);

    // Keyboard toggle while pending fold is armed pins the bar open even after keepOpen turns false.
    act(() => {
      bar().dispatchEvent(makePointerEvent("pointerenter", { pointerType: "mouse", buttons: 0 }));
    });
    mount(createElement(PeekHarness, { keepOpen: true, onFoldSpy }));
    act(() => {
      bar().dispatchEvent(makePointerEvent("pointerleave", { pointerType: "mouse" }));
      vi.advanceTimersByTime(400);
    });
    act(() => {
      button().dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 0, clientX: 0, clientY: 0 }));
    });
    expect(bar().dataset.peeking).toBe("false");
    expect(bar().dataset.collapsed).toBe("false");
    mount(createElement(PeekHarness, { keepOpen: false, onFoldSpy }));
    expect(bar().dataset.collapsed).toBe("false");
    expect(onFoldSpy).toHaveBeenCalledTimes(1);

    // Fold manually, peek again, arm pending fold, then disable hover-open: clears peeking without folding.
    act(() => {
      button().dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 0, clientX: 0, clientY: 0 }));
    });
    expect(bar().dataset.collapsed).toBe("true");
    act(() => {
      bar().dispatchEvent(makePointerEvent("pointerenter", { pointerType: "mouse", buttons: 0 }));
    });
    mount(createElement(PeekHarness, { enabled: true, keepOpen: true, onFoldSpy }));
    act(() => {
      bar().dispatchEvent(makePointerEvent("pointerleave", { pointerType: "mouse" }));
      vi.advanceTimersByTime(400);
    });
    mount(createElement(PeekHarness, { enabled: false, keepOpen: false, onFoldSpy }));
    expect(bar().dataset.collapsed).toBe("false");
    expect(bar().dataset.peeking).toBe("false");
    expect(onFoldSpy).toHaveBeenCalledTimes(1);
  });
});
