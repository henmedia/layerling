// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FavoritesRibbonGroup, TOUCH_HOLD_MS } from "@/components/workplane/FavoritesBar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  vi.useRealTimers();
});

describe("FavoritesBar clears pending touch timers on unmount", () => {
  it("cancels the touch-hold timer when FavoritesRibbonGroup unmounts before TOUCH_HOLD_MS", () => {
    vi.useFakeTimers();
    const clearSpy = vi.spyOn(window, "clearTimeout");
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(createElement(FavoritesRibbonGroup, {
      items: [{ id: "box", label: "Box", node: createElement("button", { type: "button" }, "Box") }],
      foldBox: null,
      sectionProps: {},
    })));

    const slot = host.querySelector<HTMLElement>("[data-favorite-slot]")!;
    expect(slot).toBeTruthy();
    const down = new Event("pointerdown", { bubbles: true }) as PointerEvent;
    Object.defineProperty(down, "pointerType", { value: "touch" });
    Object.defineProperty(down, "pointerId", { value: 1 });
    Object.defineProperty(down, "clientX", { value: 10 });
    Object.defineProperty(down, "clientY", { value: 10 });
    act(() => { slot.dispatchEvent(down); });

    const beforeUnmount = clearSpy.mock.calls.length;
    act(() => root.unmount());
    host.remove();
    expect(clearSpy.mock.calls.length).toBeGreaterThan(beforeUnmount);
    // Advancing past TOUCH_HOLD_MS does not throw or fire late timers.
    act(() => { vi.advanceTimersByTime(TOUCH_HOLD_MS + 100); });
    clearSpy.mockRestore();
  });
});
