// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement | null = null;
afterEach(() => {
  host?.remove();
  host = null;
});

function open() {
  host = document.createElement("div");
  host.className = "workplane-stage";
  document.body.appendChild(host);
  act(() => {
    createRoot(host!).render(createElement(MovableToolPanel, { className: "light-letters-panel", ariaLabel: "Light letters" }, () => [
      createElement("textarea", { key: "t", defaultValue: "OH" }),
      createElement("input", { key: "n", type: "text", defaultValue: "My drawer" }),
      createElement("select", { key: "s" }, createElement("option", null, "M3")),
      createElement("input", { key: "r", type: "range" }),
      createElement("button", { key: "b", type: "button" }, "OK"),
      createElement("input", { key: "own", type: "text", className: "own", onKeyDown: (event: React.KeyboardEvent) => { event.preventDefault(); markEscapeHandled(event.nativeEvent); } }),
    ]));
  });
}

/** Presses Escape in the field and says whether it kept the focus and whether the editor sees a key already used. */
function escapeIn(css: string, init: KeyboardEventInit = {}) {
  const field = host!.querySelector(css) as HTMLElement;
  field.focus();
  const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, ...init });
  act(() => { field.dispatchEvent(event); });
  return { left: document.activeElement !== field, handled: escapeWasHandled(event) };
}

describe("Escape in a field of a tool window", () => {
  it("leaves a text field, a text box and a list, as it leaves a number field, so the next Escape closes the window", () => {
    open();
    for (const css of ["textarea", "input[type=text]", "select"]) expect(escapeIn(css), css).toEqual({ left: true, handled: true });
    expect(host!.querySelector("textarea")!.value).toBe("OH");
  });

  it("leaves the key alone on a slider or a button, where it closes the window, while letters are composed, and where the field has used it", () => {
    open();
    expect(escapeIn("input[type=range]")).toEqual({ left: false, handled: false });
    expect(escapeIn("button")).toEqual({ left: false, handled: false });
    expect(escapeIn("textarea", { isComposing: true })).toEqual({ left: false, handled: false });
    expect(escapeIn(".own")).toEqual({ left: false, handled: true });
  });
});
