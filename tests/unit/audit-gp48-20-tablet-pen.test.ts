// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useStepHold } from "@/lib/useStepHold";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  document.body.innerHTML = "";
});

function mount(element: ReturnType<typeof createElement>) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(element));
  return host;
}

function ptr(type: string, init: Record<string, unknown> = {}) {
  const EventCtor = typeof PointerEvent !== "undefined" ? PointerEvent : MouseEvent;
  const event = new EventCtor(type, { bubbles: true, cancelable: true, button: 0, ...init });
  if (typeof (event as { pointerId?: number }).pointerId !== "number") {
    Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 1 });
  }
  if (typeof (event as { pointerType?: string }).pointerType !== "string") {
    Object.defineProperty(event, "pointerType", { value: init.pointerType ?? "touch" });
  }
  if ("buttons" in init && (event as { buttons?: number }).buttons !== init.buttons) {
    Object.defineProperty(event, "buttons", { value: init.buttons });
  }
  return event;
}

describe("Audit gp48-20: tablet and pen interactions", () => {
  it("stops a touch step-button hold when a second finger lands or the viewport rotates", () => {
    vi.useFakeTimers();
    const valuesA: number[] = [];
    const valuesB: number[] = [];
    const holdStates: boolean[] = [];

    function TwoSteppers() {
      const [a, setA] = useState(10);
      const [b, setB] = useState(20);
      const holdA = useStepHold({
        enabled: true,
        value: a,
        onHoldChange: (active) => holdStates.push(active),
        readStart: () => ({ ok: true, value: a, canDecrease: true, canIncrease: true }),
        perform: (dir, _mods, from) => {
          const next = from + dir;
          valuesA.push(next);
          setA(next);
          return { nextDisplay: next, nextModel: next, atLimit: false };
        },
      });
      const holdB = useStepHold({
        enabled: true,
        value: b,
        readStart: () => ({ ok: true, value: b, canDecrease: true, canIncrease: true }),
        perform: (dir, _mods, from) => {
          const next = from + dir;
          valuesB.push(next);
          setB(next);
          return { nextDisplay: next, nextModel: next, atLimit: false };
        },
      });
      return createElement("div", null,
        createElement("button", { type: "button", className: "btn-a", ...holdA.buttonHandlers(1) }, "+A"),
        createElement("button", { type: "button", className: "btn-b", ...holdB.buttonHandlers(1) }, "+B"),
      );
    }

    const c = mount(createElement(TwoSteppers));
    const btnA = c.querySelector<HTMLButtonElement>(".btn-a")!;
    const btnB = c.querySelector<HTMLButtonElement>(".btn-b")!;

    // 1. Second finger landing anywhere stops finger 1's repeat hold cleanly.
    act(() => { btnA.dispatchEvent(ptr("pointerdown", { pointerId: 1, pointerType: "touch" })); });
    act(() => { vi.advanceTimersByTime(520); });
    const countBeforeSecondFinger = valuesA.length;
    expect(countBeforeSecondFinger).toBeGreaterThanOrEqual(2);

    act(() => { window.dispatchEvent(ptr("pointerdown", { pointerId: 2, pointerType: "touch" })); });
    act(() => { vi.advanceTimersByTime(600); });
    expect(valuesA.length).toBe(countBeforeSecondFinger);
    expect(holdStates.at(-1)).toBe(false);
    act(() => { window.dispatchEvent(ptr("pointerup", { pointerId: 1, pointerType: "touch" })); });

    // 2. Second finger landing directly on another step button stops hold A without starting hold B.
    act(() => { btnA.dispatchEvent(ptr("pointerdown", { pointerId: 3, pointerType: "touch" })); });
    act(() => { vi.advanceTimersByTime(520); });
    const countBeforeB = valuesA.length;
    act(() => { btnB.dispatchEvent(ptr("pointerdown", { pointerId: 4, pointerType: "touch" })); });
    act(() => { vi.advanceTimersByTime(600); });
    expect(valuesA.length).toBe(countBeforeB);
    expect(valuesB).toEqual([]);
    act(() => { window.dispatchEvent(ptr("pointerup", { pointerId: 3, pointerType: "touch" })); });

    // 3. Viewport resize / orientationchange stops an active hold cleanly.
    act(() => { btnA.dispatchEvent(ptr("pointerdown", { pointerId: 5, pointerType: "touch" })); });
    act(() => { vi.advanceTimersByTime(520); });
    const countBeforeRotate = valuesA.length;
    act(() => { window.dispatchEvent(new Event("resize")); });
    act(() => { vi.advanceTimersByTime(600); });
    expect(valuesA.length).toBe(countBeforeRotate);
    expect(holdStates.at(-1)).toBe(false);
    act(() => { window.dispatchEvent(ptr("pointerup", { pointerId: 5, pointerType: "touch" })); });

    act(() => { btnA.dispatchEvent(ptr("pointerdown", { pointerId: 6, pointerType: "touch" })); });
    act(() => { vi.advanceTimersByTime(520); });
    const countBeforeOrient = valuesA.length;
    act(() => { window.dispatchEvent(new Event("orientationchange")); });
    act(() => { vi.advanceTimersByTime(600); });
    expect(valuesA.length).toBe(countBeforeOrient);
    expect(holdStates.at(-1)).toBe(false);
  });
});
