// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let atEditor: string[] = [];
let clicked: string[] = [];
const onWindowKey = (event: KeyboardEvent) => { atEditor.push(event.key); };

function Choices({ name, options, off = [] }: { name: string; options: string[]; off?: string[] }) {
  const [value, setValue] = useState(options[0]);
  return createElement("div", { role: "radiogroup", "data-name": name }, options.map((option) => createElement("button", {
    key: option, type: "button", role: "radio", id: option, "aria-checked": value === option, disabled: off.includes(option),
    onClick: () => { clicked.push(option); setValue(option); },
  }, option)));
}

function open(off: string[] = []) {
  act(() => {
    root.render(createElement("div", null,
      createElement(MovableToolPanel, { className: "jigsaw-panel", ariaLabel: "Jigsaw" }, () => [
        createElement(Choices, { key: "a", name: "a", options: ["a1", "a2", "a3"], off }),
        createElement(Choices, { key: "b", name: "b", options: ["b1", "b2"] }),
        createElement("button", { key: "ok", id: "ok", type: "button" }, "OK"),
        createElement("input", { key: "native", id: "native", type: "radio" }),
      ]),
      createElement(Choices, { name: "outside", options: ["o1", "o2"] })));
  });
}

/** Presses the key on what has the focus; says what has it then. */
function press(key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  act(() => { document.activeElement!.dispatchEvent(event); });
  return document.activeElement!.id;
}
const focus = (id: string) => act(() => document.getElementById(id)!.focus());
const chosen = (name: string) => host.querySelector(`[data-name=${name}] [aria-checked=true]`)!.id;

beforeEach(() => {
  host = document.createElement("div");
  host.className = "workplane-stage";
  document.body.appendChild(host);
  root = createRoot(host);
  atEditor = [];
  clicked = [];
  window.addEventListener("keydown", onWindowKey);
});
afterEach(() => {
  window.removeEventListener("keydown", onWindowKey);
  act(() => root.unmount());
  host.remove();
});

describe("arrow keys on a choice in a tool window", () => {
  it("change the choice, go round at the ends and never reach the editor, where they move the body", () => {
    open();
    focus("a1");
    expect([press("ArrowRight"), press("ArrowDown"), press("ArrowDown"), press("ArrowLeft"), press("ArrowUp")]).toEqual(["a2", "a3", "a1", "a3", "a2"]);
    expect(chosen("a")).toBe("a2");
    expect(chosen("b")).toBe("b1");
    expect(atEditor).toEqual([]);
  });

  it("skip what is switched off, and with nothing else to choose the body still stays", () => {
    open(["a2"]);
    focus("a1");
    expect(press("ArrowRight")).toBe("a3");
    open(["a2", "a1"]);
    clicked = [];
    expect(press("ArrowRight")).toBe("a3");
    expect(clicked).toEqual([]);
    expect(atEditor).toEqual([]);
  });

  it("go the other way to the left and right where the page reads from right to left", () => {
    host.style.direction = "rtl";
    open();
    focus("a1");
    expect([press("ArrowLeft"), press("ArrowRight"), press("ArrowDown")]).toEqual(["a2", "a1", "a2"]);
  });

  it("leave every other key to the editor as before, and arrows with Ctrl, Cmd or Alt", () => {
    open();
    focus("a1");
    for (const key of ["Delete", "Backspace", "Escape", " ", "Home", "t"]) press(key);
    press("ArrowUp", { ctrlKey: true });
    press("ArrowUp", { metaKey: true });
    press("ArrowUp", { altKey: true });
    press("z", { ctrlKey: true });
    expect(atEditor).toEqual(["Delete", "Backspace", "Escape", " ", "Home", "t", "ArrowUp", "ArrowUp", "ArrowUp", "z"]);
    expect(clicked).toEqual([]);
  });

  it("with Shift, which nudges further, change the choice as well", () => {
    open();
    focus("a1");
    expect(press("ArrowRight", { shiftKey: true })).toBe("a2");
    expect(atEditor).toEqual([]);
  });

  it("are left alone on other buttons, on the browser's own option buttons and outside tool windows", () => {
    open();
    for (const id of ["ok", "native", "o1"]) {
      focus(id);
      expect(press("ArrowRight")).toBe(id);
    }
    expect(atEditor).toHaveLength(3);
    expect(clicked).toEqual([]);
  });

  it("leaves the arrows to a tool that uses them itself, as Split does for its plane", () => {
    act(() => root.render(createElement(MovableToolPanel, { className: "split-panel", ariaLabel: "Split", arrowKeysTaken: true }, () => createElement(Choices, { name: "a", options: ["a1", "a2"] }))));
    focus("a1");
    expect(press("ArrowRight")).toBe("a1");
    expect(chosen("a")).toBe("a1");
    expect(atEditor).toEqual(["ArrowRight"]);
  });
});
