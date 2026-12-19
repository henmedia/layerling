// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SurfacePatternPicker } from "@/components/workplane/SurfacePatternPicker";
import { setLanguage } from "@/lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function mockCoarsePointer(coarse: boolean) {
  const original = window.matchMedia;
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches: query === "(pointer: coarse)" ? coarse : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  return () => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: original,
    });
  };
}

describe("Audit gp15-20: SurfacePatternPicker keyboard navigation on coarse pointers", () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;
  let restoreMatchMedia: (() => void) | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
    restoreMatchMedia?.();
    root = null;
    host = null;
    restoreMatchMedia = null;
    vi.restoreAllMocks();
  });

  function mountPicker() {
    setLanguage("en");
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root!.render(createElement(SurfacePatternPicker, { value: "bricks", onChange: vi.fn() }));
    });
    return host.querySelector<HTMLButtonElement>(".pattern-picker-trigger")!;
  }

  it("focuses the search field when opened via ArrowDown on a coarse pointer, and second ArrowDown enters the grid", () => {
    restoreMatchMedia = mockCoarsePointer(true);
    const trigger = mountPicker();
    trigger.focus();

    act(() => {
      trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const search = host!.querySelector<HTMLInputElement>(".pattern-picker-search input")!;
    expect(search).not.toBeNull();
    expect(document.activeElement).toBe(search);

    act(() => {
      search.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    });
    const firstOption = host!.querySelector<HTMLButtonElement>('[role="option"]')!;
    expect(document.activeElement).toBe(firstOption);
  });

  it("focuses the search field when opened via Enter or Space on a coarse pointer", () => {
    restoreMatchMedia = mockCoarsePointer(true);
    const trigger = mountPicker();
    trigger.focus();

    act(() => {
      trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      trigger.click();
    });
    const search = host!.querySelector<HTMLInputElement>(".pattern-picker-search input")!;
    expect(document.activeElement).toBe(search);

    // Close via Escape, then reopen via touch tap: search must NOT be auto-focused.
    act(() => {
      search.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    const PointerCtor = window.PointerEvent ?? window.MouseEvent;
    act(() => {
      trigger.dispatchEvent(new PointerCtor("pointerdown", { bubbles: true, pointerType: "touch" }));
      trigger.click();
    });
    const reopenedSearch = host!.querySelector<HTMLInputElement>(".pattern-picker-search input")!;
    expect(document.activeElement).not.toBe(reopenedSearch);
  });

  it("moves focus from the trigger into the open grid on ArrowDown when opened by a touch tap", () => {
    restoreMatchMedia = mockCoarsePointer(true);
    const trigger = mountPicker();
    trigger.focus();

    const PointerCtor = window.PointerEvent ?? window.MouseEvent;
    act(() => {
      trigger.dispatchEvent(new PointerCtor("pointerdown", { bubbles: true, pointerType: "touch" }));
      trigger.click();
    });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(trigger);

    act(() => {
      trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    });
    const firstOption = host!.querySelector<HTMLButtonElement>('[role="option"]')!;
    expect(document.activeElement).toBe(firstOption);
  });
});
