// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { helpKeyAction } from "@/components/InteractiveHelp";
import { keepAltArrowInWindows, keepAltFromBrowser } from "@/lib/editorKeyTargets";

/*
 * Audit gp34-62: Alt+arrow turns the view by one degree (#2996) and moves a selection finely. Where the editor had
 * nothing to do with it - a sketch with nothing selected, a sketch's presentation, the interactive help - the key went
 * on to the browser, and Alt+Left there means "back a page": the editor was gone in the middle of the work.
 */
function press(key: string, init: KeyboardEventInit = {}, target: HTMLElement = document.body) {
  const event = new KeyboardEvent("keydown", { key, altKey: true, bubbles: true, cancelable: true, ...init });
  // As the editor listens: on the window, once before anything in the page gets the key and once after.
  window.addEventListener("keydown", keepAltArrowInWindows, true);
  window.addEventListener("keydown", keepAltFromBrowser);
  target.dispatchEvent(event);
  window.removeEventListener("keydown", keepAltArrowInWindows, true);
  window.removeEventListener("keydown", keepAltFromBrowser);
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

  it("is kept in an open window of the editor, which stops its keys before the page gets them", () => {
    document.body.innerHTML = '<div class="editor-stage active"><div aria-modal="true"><button></button><input type="range"><input class="text"></div></div>';
    document.querySelector('[aria-modal="true"]')!.addEventListener("keydown", (event) => event.stopPropagation());
    expect(press("ArrowLeft", {}, document.querySelector("button")!)).toBe(true);
    expect(press("x", {}, document.querySelector("button")!)).toBe(false);
    expect(press("ArrowRight", {}, document.querySelector<HTMLElement>('input[type="range"]')!)).toBe(true);
    // Beside the window, after a click on the dimmed page.
    expect(press("ArrowLeft")).toBe(true);
    expect(press("ArrowLeft", {}, document.querySelector<HTMLElement>("input.text")!)).toBe(false);
  });

  for (const part of ['<aside data-help-window><button></button></aside>', '<div class="pattern-picker"><button></button></div>', '<button class="font-picker-button"></button>', '<div class="font-picker-list"><button></button></div>', '<button class="outliner-drag-handle"></button>', '<section class="vase-drawing-window"><button></button></section>', '<section class="whats-new-window"><button></button></section>']) {
    it(`is kept where a part of the editor stops its keys without being a dialog: ${part}`, () => {
      document.body.innerHTML = `<div class="editor-stage active">${part}</div>`;
      document.querySelector(".editor-stage")!.firstElementChild!.addEventListener("keydown", (event) => event.stopPropagation());
      expect(press("ArrowLeft", {}, document.querySelector("button")!)).toBe(true);
      expect(press("x", {}, document.querySelector("button")!)).toBe(false);
      document.querySelector(".editor-stage")!.classList.remove("active");
      expect(press("ArrowLeft", {}, document.querySelector("button")!)).toBe(false);
    });
  }

  it("stays the browser's in a window of the start page, with one of the editor's left open behind it", () => {
    document.body.innerHTML = '<div class="editor-stage"><div aria-modal="true"></div></div><div aria-modal="true" id="start"><button></button></div>';
    expect(press("ArrowLeft", {}, document.querySelector<HTMLElement>("#start button")!)).toBe(false);
    expect(press("ArrowLeft")).toBe(false);
  });

  it("goes on to the editor untouched where no window is open: its own Alt+arrow asks whether the key was taken", () => {
    let taken: boolean | null = null;
    document.body.addEventListener("keydown", (event) => { taken = event.defaultPrevented; }, { once: true });
    expect(press("ArrowLeft")).toBe(true);
    expect(taken).toBe(false);
  });

  it("is kept in the interactive help with a slider or a tick in focus", () => {
    for (const type of ["range", "checkbox"]) {
      const control = document.createElement("input");
      control.type = type;
      expect(helpKeyAction({ key: "ArrowLeft", code: "ArrowLeft", ctrlKey: false, metaKey: false, altKey: true, shiftKey: false, target: control }), type).toEqual({ action: "hold", quiet: true });
      // As in the editor, a combo it answers itself does not reach the browser either (Ctrl+D, a bookmark).
      expect(helpKeyAction({ key: "d", code: "KeyD", ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, target: control }).quiet, type).toBe(true);
    }
  });

  it("waits quietly in the interactive help", () => {
    for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) {
      expect(helpKeyAction({ key, code: key, ctrlKey: false, metaKey: false, altKey: true, shiftKey: false, target: document.body }), key).toEqual({ action: "hold", quiet: true });
    }
    const field = document.createElement("input");
    expect(helpKeyAction({ key: "ArrowLeft", code: "ArrowLeft", ctrlKey: false, metaKey: false, altKey: true, shiftKey: false, target: field }).quiet).toBe(false);
  });
});
