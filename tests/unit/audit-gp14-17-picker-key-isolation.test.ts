// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { SurfacePatternPicker } from "@/components/workplane/SurfacePatternPicker";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  vi.restoreAllMocks();
});

describe("Audit gp14-17: SurfacePatternPicker Escape handling", () => {
  it("ignores IME composing Escape in search input and closes on Escape from trigger button", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const onChange = vi.fn();
    let windowSawUnhandledEscape = false;
    const onWindowKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !escapeWasHandled(event)) windowSawUnhandledEscape = true;
    };
    window.addEventListener("keydown", onWindowKey);

    try {
      act(() => {
        root!.render(createElement(SurfacePatternPicker, {
          value: "stripes",
          onChange,
        }));
      });

      const trigger = host.querySelector<HTMLButtonElement>(".pattern-picker-trigger")!;
      expect(trigger).not.toBeNull();
      act(() => {
        trigger.click();
      });
      expect(trigger.getAttribute("aria-expanded")).toBe("true");

      // IME composing Escape in the search input must not close the picker.
      const search = host.querySelector<HTMLInputElement>("input[type='search']")!;
      expect(search).not.toBeNull();
      act(() => {
        search.focus();
        search.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", isComposing: true, bubbles: true, cancelable: true }));
      });
      expect(trigger.getAttribute("aria-expanded")).toBe("true");

      // Pressing Escape while focus is on the trigger button closes the open picker and marks Escape handled.
      act(() => {
        trigger.focus();
        trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      });
      expect(trigger.getAttribute("aria-expanded")).toBe("false");
      expect(document.activeElement).toBe(trigger);
      expect(windowSawUnhandledEscape).toBe(false);
    } finally {
      window.removeEventListener("keydown", onWindowKey);
    }
  });
});
