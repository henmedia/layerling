// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FontPicker } from "@/components/workplane/FontPicker";
import { SurfacePatternPicker } from "@/components/workplane/SurfacePatternPicker";
import { escapeWasHandled } from "@/lib/escapeHandled";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function pressEscape(target: HTMLElement) {
  const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
  act(() => {
    target.dispatchEvent(event);
  });
  return escapeWasHandled(event);
}

describe("audit 08a: FontPicker and SurfacePatternPicker mark Escape as handled", () => {
  it("FontPicker marks Escape so document/window listeners do not act on it", () => {
    const origScrollIntoView = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = vi.fn();
    try {
      host = document.createElement("div");
      document.body.appendChild(host);
      root = createRoot(host);

      act(() => {
        root!.render(
          createElement(FontPicker, {
            label: "Font",
            value: "Sans",
            options: [
              { value: "Sans", label: "Sans" },
              { value: "Serif", label: "Serif" },
            ],
            sample: "Hello",
            onChange: vi.fn(),
          }),
        );
      });

      const button = host.querySelector<HTMLButtonElement>('button[role="combobox"]')!;
      act(() => button.click());
      expect(button.getAttribute("aria-expanded")).toBe("true");

      expect(pressEscape(button)).toBe(true);
      expect(button.getAttribute("aria-expanded")).toBe("false");
    } finally {
      Element.prototype.scrollIntoView = origScrollIntoView;
    }
  });

  it("SurfacePatternPicker marks Escape on option tiles and search input", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root!.render(
        createElement(SurfacePatternPicker, {
          value: "knurl",
          onChange: vi.fn(),
        }),
      );
    });

    const trigger = host.querySelector<HTMLButtonElement>(".pattern-picker-trigger")!;
    act(() => trigger.click());
    expect(trigger.getAttribute("aria-expanded")).toBe("true");

    const tile = host.querySelector<HTMLButtonElement>('[role="option"]')!;
    act(() => tile.focus());
    expect(pressEscape(tile)).toBe(true);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    // Re-open and test Escape inside the search input as well.
    act(() => trigger.click());
    const search = host.querySelector<HTMLInputElement>('input[type="search"]')!;
    act(() => search.focus());
    expect(pressEscape(search)).toBe(true);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });
});
