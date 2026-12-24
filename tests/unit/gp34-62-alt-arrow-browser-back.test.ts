// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { helpKeyAction } from "@/components/InteractiveHelp";
import { keepAltFromBrowser } from "@/lib/editorKeyTargets";

/*
 * Audit gp34-62: Alt+arrow turns the view by one degree (#2996) and moves a selection finely. Where the editor had
 * nothing to do with it - a sketch with nothing selected, a sketch's presentation, the interactive help - the key went
 * on to the browser, and Alt+Left there means "back a page": the editor was gone in the middle of the work.
 */
function press(key: string, init: KeyboardEventInit = {}, target: HTMLElement = document.body) {
  const event = new KeyboardEvent("keydown", { key, altKey: true, bubbles: true, cancelable: true, ...init });
  target.addEventListener("keydown", (seen) => keepAltFromBrowser(seen as KeyboardEvent), { once: true });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("Alt with an arrow key never leaves the page", () => {
  it("is kept from the browser in the editor, whatever is open or selected there", () => {
    expect(press("ArrowLeft")).toBe(true);
    expect(press("ArrowRight")).toBe(true);
    expect(press("Alt")).toBe(true);
  });

  it("leaves the other keys alone: arrows without Alt, letters with Alt, Alt+Ctrl", () => {
    expect(press("ArrowLeft", { altKey: false })).toBe(false);
    expect(press("x")).toBe(false);
    expect(press("ArrowUp")).toBe(false);
    expect(press("ArrowLeft", { ctrlKey: true })).toBe(false);
  });

  it("leaves a text field its keys (on a Mac Option+arrow goes a word further)", () => {
    const field = document.body.appendChild(document.createElement("input"));
    expect(press("ArrowLeft", {}, field)).toBe(false);
    const note = document.body.appendChild(document.createElement("textarea"));
    expect(press("ArrowRight", {}, note)).toBe(false);
  });

  it("is kept as well while a slider or a tick has the focus, where it stays after a drag or a click", () => {
    for (const type of ["range", "checkbox"]) {
      const control = document.body.appendChild(document.createElement("input"));
      control.type = type;
      expect(press("ArrowLeft", {}, control), type).toBe(true);
      // Alt alone stays with the control as before.
      expect(press("Alt", {}, control), type).toBe(false);
    }
  });

  it("stays the browser's on the start page", () => {
    document.body.innerHTML = '<div class="editor-stage"></div>';
    expect(press("ArrowLeft")).toBe(false);
    document.body.innerHTML = '<div class="editor-stage active"></div>';
    expect(press("ArrowLeft")).toBe(true);
  });

  it("waits quietly in the interactive help", () => {
    for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) {
      expect(helpKeyAction({ key, code: key, ctrlKey: false, metaKey: false, altKey: true, shiftKey: false, target: document.body }), key).toEqual({ action: "hold", quiet: true });
    }
    const field = document.createElement("input");
    expect(helpKeyAction({ key: "ArrowLeft", code: "ArrowLeft", ctrlKey: false, metaKey: false, altKey: true, shiftKey: false, target: field }).quiet).toBe(false);
  });
});
