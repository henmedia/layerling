// @vitest-environment jsdom
import { act, createElement, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useMovablePanel } from "@/lib/useMovablePanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom lays nothing out. The editor area is 1000 x 700 at the window's corner; the measure bar stands docked at
// 20, 400; the tape measure's buttons hang in the bar and count their left and top from its corner (Discussion #2220).
const DOCKED = { left: 20, top: 400 };
const px = (value: string, fallback: number) => (value ? Number.parseFloat(value) : fallback);
const ownLeft = (el: HTMLElement) => (el.dataset.role === "bar" ? px(el.style.left, DOCKED.left) : px(el.style.left, 0));
const ownTop = (el: HTMLElement) => (el.dataset.role === "bar" ? px(el.style.top, DOCKED.top) : px(el.style.top, 0));

function screenBox(el: HTMLElement): { left: number; top: number } {
  if (el.dataset.role === "stage") return { left: 0, top: 0 };
  const parent = el.parentElement!;
  const corner = screenBox(parent);
  return { left: corner.left + ownLeft(el), top: corner.top + ownTop(el) };
}

let host: HTMLDivElement | null = null;
let moveBar: ((to: { left: number; top: number }) => void) | null = null;

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "offsetParent", "get").mockImplementation(function (this: HTMLElement) {
    return this.dataset.role === "stage" ? null : this.parentElement;
  });
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) { return ownLeft(this); });
  vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) { return ownTop(this); });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
    return this.dataset.role === "stage" ? 1000 : 40;
  });
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
    return this.dataset.role === "stage" ? 1000 : 40;
  });
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
    return this.dataset.role === "stage" ? 700 : 40;
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const { left, top } = screenBox(this);
    const width = this.dataset.role === "stage" ? 1000 : 40;
    const height = this.dataset.role === "stage" ? 700 : 40;
    return { left, top, right: left + width, bottom: top + height, x: left, y: top, width, height, toJSON: () => ({}) } as DOMRect;
  });
});

afterEach(() => {
  host?.remove();
  host = null;
  moveBar = null;
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function Tape() {
  const move = useMovablePanel<HTMLDivElement>("test.tape", { area: (panel) => panel.closest<HTMLElement>("[data-role=stage]") });
  return createElement("div", { ref: move.panelRef, "data-role": "tape", style: move.style });
}

function Bar() {
  const move = useMovablePanel<HTMLDivElement>("test.bar");
  useEffect(() => { moveBar = (to) => move.moveTo(to); });
  return createElement("div", { ref: move.panelRef, "data-role": "bar", style: move.style }, createElement(Tape));
}

function open() {
  // The tape measure's buttons were dragged up into the area, to 300, 50.
  window.localStorage.setItem("test.tape", JSON.stringify({ left: 300, top: 50 }));
  host = document.createElement("div");
  host.dataset.role = "stage";
  document.body.appendChild(host);
  act(() => createRoot(host!).render(createElement(Bar)));
  return host.querySelector<HTMLElement>("[data-role=tape]")!;
}

describe("the tape measure's buttons, moved away from the measure bar", () => {
  it("stand where they were put", () => {
    expect(screenBox(open())).toEqual({ left: 300, top: 50 });
  });

  it("stay there when the measure bar is moved up, instead of going along past the area's top", () => {
    const tape = open();
    act(() => moveBar!({ left: 100, top: 100 }));
    expect(screenBox(host!.querySelector<HTMLElement>("[data-role=bar]")!)).toEqual({ left: 100, top: 100 });
    expect(screenBox(tape)).toEqual({ left: 300, top: 50 });
  });

  it("stay there when the measure bar is moved again", () => {
    const tape = open();
    act(() => moveBar!({ left: 100, top: 100 }));
    act(() => moveBar!({ left: 600, top: 500 }));
    expect(screenBox(tape)).toEqual({ left: 300, top: 50 });
  });
});

let handledSlop = 0;
function Handled() {
  const move = useMovablePanel<HTMLDivElement>("test.handled", { dragSlop: handledSlop });
  useEffect(() => { moveBar = (to) => move.moveTo(to); });
  return createElement("div", { ref: move.panelRef, "data-role": "bar", style: move.style }, createElement("div", { "data-role": "handle", ...move.handleProps }));
}

describe("a click on a panel's handle (Antigravity, 04.12.2026)", () => {
  function fire(target: Element, type: string, x: number, y: number) {
    act(() => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: y });
      Object.defineProperty(event, "pointerId", { value: 1 });
      target.dispatchEvent(event);
    });
  }

  function placedByThePage() {
    (HTMLElement.prototype as unknown as { hasPointerCapture: () => boolean }).hasPointerCapture = () => false;
    host = document.createElement("div");
    host.dataset.role = "stage";
    document.body.appendChild(host);
    act(() => createRoot(host!).render(createElement(Handled)));
    // Pulled in by the page (the favourites bar on a narrow screen), not by the user.
    act(() => moveBar!({ left: 100, top: 100 }));
    return host.querySelector<HTMLElement>("[data-role=handle]")!;
  }

  it("does not keep where the page put the panel as chosen", () => {
    const handle = placedByThePage();
    fire(handle, "pointerdown", 110, 110);
    fire(handle, "pointerup", 110, 110);
    expect(window.localStorage.getItem("test.handled")).toBeNull();
  });

  it("keeps it once the panel is really dragged", () => {
    const handle = placedByThePage();
    fire(handle, "pointerdown", 110, 110);
    fire(handle, "pointermove", 160, 140);
    fire(handle, "pointerup", 160, 140);
    expect(JSON.parse(window.localStorage.getItem("test.handled")!)).toEqual({ left: 150, top: 130 });
  });

  it("takes a press that wanders within the handle's slop as a click, not a move (the view bar's fold button)", () => {
    handledSlop = 4;
    try {
      const handle = placedByThePage();
      const bar = host!.querySelector<HTMLElement>("[data-role=bar]")!;
      const before = bar.getAttribute("style");
      fire(handle, "pointerdown", 110, 110);
      fire(handle, "pointermove", 113, 112);
      fire(handle, "pointerup", 113, 112);
      expect(window.localStorage.getItem("test.handled")).toBeNull();
      expect(bar.getAttribute("style")).toBe(before);
      fire(handle, "pointerdown", 110, 110);
      fire(handle, "pointermove", 116, 110);
      fire(handle, "pointerup", 116, 110);
      expect(JSON.parse(window.localStorage.getItem("test.handled")!)).toEqual({ left: 106, top: 100 });
    } finally {
      handledSlop = 0;
    }
  });
});
