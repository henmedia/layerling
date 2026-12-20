// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FontPicker } from "@/components/workplane/FontPicker";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (typeof HTMLElement !== "undefined" && !HTMLElement.prototype.scrollIntoView) {
  HTMLElement.prototype.scrollIntoView = () => {};
}

const OPTIONS = [
  { value: "Sans", label: "Sans" },
  { value: "Serif", label: "Serif" },
  { value: "Mono", label: "Mono" },
];

describe("FontPicker Escape and focus handling (Audit gp12-05)", () => {
  let host: HTMLDivElement | null = null;
  let root: ReturnType<typeof createRoot> | null = null;

  afterEach(() => {
    if (root) act(() => root!.unmount());
    root = null;
    host?.remove();
    host = null;
  });

  function mount(onChange = vi.fn()) {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root!.render(createElement(FontPicker, { label: "Font", value: "Sans", options: OPTIONS, sample: "Hello", onChange }));
    });
    return { button: host.querySelector<HTMLButtonElement>(".font-picker-button")!, onChange };
  }

  it("focuses the combobox when opened via click and handles Escape on document even if focus moved away", () => {
    const { button } = mount();

    // Simulate a browser (e.g. Safari/touch) where clicking a <button> does not focus it first.
    act(() => {
      button.click();
    });
    expect(document.querySelector(".font-picker-list")).not.toBeNull();
    expect(document.activeElement).toBe(button);

    // Even if focus leaves the button (e.g. scrollbar/body), Escape must close the list and mark Escape handled
    // so the editor's window listener does not deselect the text shape.
    button.blur();
    expect(document.activeElement).not.toBe(button);

    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      document.dispatchEvent(esc);
    });
    expect(document.querySelector(".font-picker-list")).toBeNull();
    expect(esc.defaultPrevented).toBe(true);
    expect(escapeWasHandled(esc)).toBe(true);
    expect(document.activeElement).toBe(button);
  });

  it("ignores Escape already marked as handled by an inner control", () => {
    const { button } = mount();
    act(() => {
      button.click();
    });
    button.blur();

    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    markEscapeHandled(esc);
    act(() => {
      document.dispatchEvent(esc);
    });
    expect(document.querySelector(".font-picker-list")).not.toBeNull();
  });
});
