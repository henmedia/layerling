// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PenHoverTips } from "@/components/PenHoverTips";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { SplitPanel } from "@/components/workplane/SplitPanel";
import { ensureFocusedFieldVisible, installKeyboardViewportGuard, visualKeyboardInset } from "@/lib/keyboardViewport";
import { installRangeTouch, rangeThumbX } from "@/lib/rangeTouch";
import { settingHintProps } from "@/lib/settingHelpCard";
import { SPLIT_CONNECTOR_DEFAULTS } from "@/lib/splitConnectors";
import { useStepHold } from "@/lib/useStepHold";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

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

/** The device is turned: the window has another width. The keyboard alone changes only the height. */
function turnDevice() {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: window.innerWidth === 820 ? 1180 : 820 });
  window.dispatchEvent(new Event("resize"));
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
    const countBeforeKeyboard = valuesA.length;
    act(() => { window.dispatchEvent(new Event("resize")); });
    act(() => { vi.advanceTimersByTime(600); });
    expect(valuesA.length).toBeGreaterThan(countBeforeKeyboard); // the keyboard closing changes the height alone
    const countBeforeRotate = valuesA.length;
    act(() => { turnDevice(); });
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

  it("releases an active rangeTouch slider knob hold on resize and orientationchange so rotation does not jump the value", () => {
    const spy = vi.spyOn(window, "addEventListener");
    installRangeTouch();
    const onPointerDown = spy.mock.calls.find(([type]) => type === "pointerdown")?.[1] as ((event: unknown) => void) | undefined;
    spy.mockRestore();
    expect(onPointerDown).toBeTypeOf("function");

    const wrap = document.createElement("div");
    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = "100";
    slider.step = "1";
    slider.value = "40";
    slider.style.pointerEvents = "none";
    wrap.appendChild(slider);
    document.body.appendChild(wrap);

    vi.spyOn(slider, "getBoundingClientRect").mockReturnValue({
      left: 100, top: 200, width: 217, height: 16, right: 317, bottom: 216, x: 100, y: 200, toJSON: () => ({}),
    } as DOMRect);

    const cancels: number[] = [];
    slider.addEventListener("pointercancel", (ev) => cancels.push((ev as PointerEvent).pointerId));

    // Hold knob on touch
    const knobX = rangeThumbX({ left: 100, width: 217, min: 0, max: 100, value: 40 });
    onPointerDown!({
      isTrusted: true, type: "pointerdown", target: wrap, clientX: knobX, clientY: 208,
      pointerId: 11, pointerType: "touch", isPrimary: true, button: 0, buttons: 1,
      preventDefault: vi.fn(), stopPropagation: vi.fn(),
    });

    // Rotate (resize) -> must cancel hold; subsequent pointermove at stale coords must not jump value
    window.dispatchEvent(new Event("resize"));
    expect(cancels).toEqual([]); // the on-screen keyboard closed: the height alone changed
    turnDevice();
    expect(cancels).toEqual([11]);
    window.dispatchEvent(ptr("pointermove", { pointerId: 11, pointerType: "touch", clientX: knobX + 80, clientY: 208 }));
    expect(slider.value).toBe("40");

    // Hold again and rotate via orientationchange
    onPointerDown!({
      isTrusted: true, type: "pointerdown", target: wrap, clientX: knobX, clientY: 208,
      pointerId: 12, pointerType: "touch", isPrimary: true, button: 0, buttons: 1,
      preventDefault: vi.fn(), stopPropagation: vi.fn(),
    });
    window.dispatchEvent(new Event("orientationchange"));
    expect(cancels).toEqual([11, 12]);
    window.dispatchEvent(ptr("pointermove", { pointerId: 12, pointerType: "touch", clientX: knobX + 80, clientY: 208 }));
    expect(slider.value).toBe("40");
  });

  it("places WorkspaceSettingsModal help cards beside the modal and updates/hides open help cards on viewport rotation", () => {
    vi.useFakeTimers();
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1440 });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 900 });
    try {
      const c = mount(createElement("div", null,
        createElement(PenHoverTips, { cards: true }),
        createElement("div", { className: "workspace-modal-card" },
          createElement("label", { className: "workspace-select" },
            createElement("span", { className: "setting-name", ...settingHintProps("Theme", "Choose light or dark colours.") }, "Theme"),
            createElement("select", null, createElement("option", { value: "light" }, "Light")),
          ),
        ),
      ));
      const modal = c.querySelector<HTMLElement>(".workspace-modal-card")!;
      const name = c.querySelector<HTMLElement>(".setting-name")!;
      const select = c.querySelector<HTMLSelectElement>("select")!;

      vi.spyOn(modal, "getBoundingClientRect").mockReturnValue({
        left: 340, top: 150, right: 1100, bottom: 800, width: 760, height: 650, x: 340, y: 150, toJSON: () => ({}),
      } as DOMRect);
      vi.spyOn(name, "getBoundingClientRect").mockReturnValue({
        left: 380, top: 260, right: 460, bottom: 280, width: 80, height: 20, x: 380, y: 260, toJSON: () => ({}),
      } as DOMRect);

      // 1. Pen hover places the card beside the modal (right side: 1100 + 8 + 160 = 1268), not overlapping it!
      act(() => {
        name.dispatchEvent(ptr("pointermove", { pointerType: "pen", buttons: 0, clientX: 400, clientY: 270 }));
        vi.advanceTimersByTime(1050);
      });
      const card = document.getElementById("pen-hover-tip")!;
      expect(card).not.toBeNull();
      const leftPx = Number.parseFloat(card.style.left);
      // Card width is 320px centered on `left`: its left edge (left - 160) must clear modal right (1100).
      expect(leftPx - 160).toBeGreaterThanOrEqual(1100);

      // 2. Rotating/resizing the viewport hides a hovered help card so it does not linger at stale coordinates.
      act(() => { window.dispatchEvent(new Event("resize")); });
      expect(document.getElementById("pen-hover-tip")).toBeNull();

      // 3. Keyboard-focused help card repositions cleanly on viewport rotation instead of staying off-screen.
      act(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
        select.focus();
      });
      const kbCard = document.getElementById("pen-hover-tip")!;
      expect(kbCard).not.toBeNull();
      expect(Number.parseFloat(kbCard.style.left) - 160).toBeGreaterThanOrEqual(1100);

      Object.defineProperty(window, "innerWidth", { configurable: true, value: 820 });
      Object.defineProperty(window, "innerHeight", { configurable: true, value: 1180 });
      vi.spyOn(modal, "getBoundingClientRect").mockReturnValue({
        left: 30, top: 130, right: 790, bottom: 1150, width: 760, height: 1020, x: 30, y: 130, toJSON: () => ({}),
      } as DOMRect);
      vi.spyOn(name, "getBoundingClientRect").mockReturnValue({
        left: 60, top: 240, right: 140, bottom: 260, width: 80, height: 20, x: 60, y: 240, toJSON: () => ({}),
      } as DOMRect);
      act(() => { window.dispatchEvent(new Event("resize")); });
      const rotatedCard = document.getElementById("pen-hover-tip")!;
      expect(rotatedCard).not.toBeNull();
      const rotatedLeft = Number.parseFloat(rotatedCard.style.left);
      expect(rotatedLeft + 160).toBeLessThanOrEqual(820);
      expect(rotatedLeft - 160).toBeGreaterThanOrEqual(0);
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: origWidth });
      Object.defineProperty(window, "innerHeight", { configurable: true, value: origHeight });
    }
  });

  it("scrolls a focused input back into view when the visual viewport shrinks by 45% for an on-screen keyboard", () => {
    const origHeight = window.innerHeight;
    const origVV = window.visualViewport;
    try {
      const panel = document.createElement("aside");
      panel.className = "edge-modifier-panel";
      panel.style.overflowY = "auto";
      const input = document.createElement("input");
      input.type = "text";
      panel.appendChild(input);
      document.body.appendChild(panel);

      Object.defineProperty(panel, "scrollHeight", { configurable: true, value: 1200 });
      Object.defineProperty(panel, "clientHeight", { configurable: true, value: 300 });
      panel.scrollTop = 0;

      // Case 1: resizes-content (innerHeight drops from 820 to 451, panel ends at 437, focused input sits at 742..776)
      Object.defineProperty(window, "innerHeight", { configurable: true, value: 451 });
      Object.defineProperty(window, "visualViewport", { configurable: true, value: undefined });
      vi.spyOn(panel, "getBoundingClientRect").mockReturnValue({
        left: 826, top: 133, right: 1166, bottom: 437, width: 340, height: 304, x: 826, y: 133, toJSON: () => ({}),
      } as DOMRect);
      vi.spyOn(input, "getBoundingClientRect").mockReturnValue({
        left: 900, top: 742, right: 980, bottom: 776, width: 80, height: 34, x: 900, y: 742, toJSON: () => ({}),
      } as DOMRect);

      input.focus();
      expect(ensureFocusedFieldVisible()).toBe(true);
      expect(panel.scrollTop).toBeGreaterThan(400);

      // Case 2: already visible input does not get scrolled
      panel.scrollTop = 500;
      vi.spyOn(input, "getBoundingClientRect").mockReturnValue({
        left: 900, top: 260, right: 980, bottom: 294, width: 80, height: 34, x: 900, y: 260, toJSON: () => ({}),
      } as DOMRect);
      expect(ensureFocusedFieldVisible()).toBe(false);
      expect(panel.scrollTop).toBe(500);

      // Case 3: resizes-visual (iOS Safari: innerHeight stays 844 while visualViewport.height drops 45% to 464)
      Object.defineProperty(window, "innerHeight", { configurable: true, value: 844 });
      Object.defineProperty(window, "visualViewport", {
        configurable: true,
        value: { height: 464, offsetTop: 0, scale: 1, addEventListener: vi.fn(), removeEventListener: vi.fn() },
      });
      vi.spyOn(panel, "getBoundingClientRect").mockReturnValue({
        left: 36, top: 140, right: 376, bottom: 830, width: 340, height: 690, x: 36, y: 140, toJSON: () => ({}),
      } as DOMRect);
      vi.spyOn(input, "getBoundingClientRect").mockReturnValue({
        left: 100, top: 700, right: 180, bottom: 734, width: 80, height: 34, x: 100, y: 700, toJSON: () => ({}),
      } as DOMRect);

      expect(visualKeyboardInset(window)).toBe(380);
      panel.scrollTop = 0;
      expect(ensureFocusedFieldVisible()).toBe(true);
      expect(panel.style.paddingBottom).toBe("366px"); // the panel ends at 830, the keyboard begins at 464
      expect(panel.scrollTop).toBeGreaterThan(350);

      // Blurring clears the keyboard inset attribute
      input.blur();
      expect(ensureFocusedFieldVisible()).toBe(false);
      expect(panel.style.paddingBottom).toBe("");

      // A button held while the field is left keeps the room until the finger is up: the panel must not slide under it.
      vi.useFakeTimers();
      installKeyboardViewportGuard();
      input.focus();
      ensureFocusedFieldVisible();
      window.dispatchEvent(ptr("pointerdown", { pointerId: 21, pointerType: "touch" }));
      input.blur();
      vi.advanceTimersByTime(50);
      expect(panel.style.paddingBottom).toBe("366px");
      window.dispatchEvent(ptr("pointerup", { pointerId: 21, pointerType: "touch" }));
      vi.advanceTimersByTime(50);
      expect(panel.style.paddingBottom).toBe("");

      // A panel as tall as its content gets none: it would grow over the workplane.
      Object.defineProperty(panel, "scrollHeight", { configurable: true, value: 300 });
      input.focus();
      ensureFocusedFieldVisible();
      expect(panel.style.paddingBottom).toBe("");
    } finally {
      Object.defineProperty(window, "innerHeight", { configurable: true, value: origHeight });
      Object.defineProperty(window, "visualViewport", { configurable: true, value: origVV });
      vi.useRealTimers();
    }
  });

  it("uses inputMode='text' for signed SplitPanel fields and inch EdgeModifierSlider fields so iOS/iPadOS keyboards show minus and slash", () => {
    const c = mount(createElement(SplitPanel, {
      axis: "z",
      rotation: [0, 0],
      position: 0,
      facePosition: 0,
      min: -20,
      max: 20,
      targetCount: 1,
      workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, showFieldStepButtons: true },
      busy: false,
      error: null,
      picking: false,
      connectors: SPLIT_CONNECTOR_DEFAULTS,
      connectorPreview: { kind: "none" },
      onPickToggle: vi.fn(),
      onAxisChange: vi.fn(),
      onAlignToWorkplane: vi.fn(),
      onRotationChange: vi.fn(),
      onPositionChange: vi.fn(),
      onConnectorsChange: vi.fn(),
      onApply: vi.fn(),
      onCancel: vi.fn(),
    }));
    const posInput = c.querySelector<HTMLInputElement>('.split-position-control .split-position-value input[type="text"]')!;
    const faceInput = c.querySelector<HTMLInputElement>('.split-position-face input[type="text"]')!;
    const rotInputs = Array.from(c.querySelectorAll<HTMLInputElement>('.split-rotation-control input[type="text"]'));
    expect(posInput.inputMode).toBe("text");
    expect(faceInput.inputMode).toBe("text");
    expect(rotInputs.length).toBeGreaterThanOrEqual(2);
    for (const rot of rotInputs) expect(rot.inputMode).toBe("text");

    act(() => root?.unmount());
    host?.remove();
    root = null;
    host = null;

    const c2 = mount(createElement(EdgeModifierSlider, {
      label: "Depth",
      value: 5,
      min: 0.5,
      max: 20,
      step: 0.1,
      length: true,
      workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "fraction" },
      onChange: vi.fn(),
    }));
    expect(c2.querySelector<HTMLInputElement>('input[type="text"]')!.inputMode).toBe("text");
  });
});
