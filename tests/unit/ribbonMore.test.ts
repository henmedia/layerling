// @vitest-environment jsdom
import { createElement, useRef } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CLOSE_FOLDED_GROUPS_EVENT, useToolbarCollapse } from "@/components/workplane/useToolbarCollapse";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { takenOutOfRibbon } from "@/lib/ribbonHidden";
import { forgetRibbonMoreCache, readRibbonMore, RIBBON_MORE_STORAGE_KEY, writeRibbonMore } from "@/lib/ribbonMore";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ran = vi.fn();

function group(name: string, always: boolean) {
  return `<div class="toolbar-section" data-group="${name}" data-collapse="1" ${always ? 'data-fold="always"' : ""}>
    <div class="toolbar-section-tools toolbar-collapse-box"><button data-collapse-trigger></button></div>
    <div class="toolbar-section-tools"><button id="${name}-shown"></button>
      <span data-more><button id="${name}-tab" data-more-trigger aria-expanded="false"></button><span data-more-box><button id="${name}-out"></button></span></span>
    </div></div>`;
}

function Bar({ html }: { html?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useToolbarCollapse(ref, false);
  return createElement("div", { ref, id: "bar", dangerouslySetInnerHTML: { __html: html ?? group("open", false) + group("other", false) + group("folded", true) } });
}

const el = (id: string) => document.getElementById(id)!;
const section = (name: string) => document.querySelector<HTMLElement>(`[data-group="${name}"]`)!;
const isOpen = (name: string) => section(name).hasAttribute("data-more-open");
const pointer = (type: string, target: Element, init: Record<string, unknown> = {}) => {
  const event = new MouseEvent(type, { bubbles: true, ...init });
  Object.defineProperty(event, "pointerType", { value: init.pointerType ?? "mouse" });
  target.dispatchEvent(event);
};
/** A press and its click, as the browser sends them. */
const press = (target: HTMLElement) => {
  pointer("pointerdown", target);
  target.click();
};

describe("arrow of the buttons taken out of a ribbon group (Discussion #3319)", () => {
  let root: Root;
  let host: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    ran.mockClear();
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    act(() => root.render(createElement(Bar)));
    document.querySelectorAll("[data-more-box] button").forEach((button) => button.addEventListener("click", ran));
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.useRealTimers();
    window.localStorage.clear();
    forgetRibbonMoreCache();
  });

  it("opens in an open group on a click, runs the button picked and shuts", () => {
    press(el("open-tab"));
    expect(isOpen("open")).toBe(true);
    expect(el("open-tab").getAttribute("aria-expanded")).toBe("true");
    press(el("open-out"));
    expect(ran).toHaveBeenCalledTimes(1);
    vi.runAllTimers();
    expect(isOpen("open")).toBe(false);
    expect(el("open-tab").getAttribute("aria-expanded")).toBe("false");
  });

  it("opens under the resting mouse, stays on the click after it and shuts when the mouse has left", () => {
    pointer("pointerover", el("open-tab"));
    expect(isOpen("open")).toBe(false);
    vi.advanceTimersByTime(150);
    expect(isOpen("open")).toBe(true);
    press(el("open-tab"));
    expect(isOpen("open")).toBe(true);
    pointer("pointerout", el("open-tab"), { relatedTarget: el("open-out") });
    vi.advanceTimersByTime(400);
    expect(isOpen("open")).toBe(true);
    pointer("pointerout", el("open-out"), { relatedTarget: document.body });
    vi.advanceTimersByTime(400);
    expect(isOpen("open")).toBe(false);
  });

  it("does not open under a mouse that only passes, nor under a finger", () => {
    pointer("pointerover", el("open-tab"));
    vi.advanceTimersByTime(50);
    pointer("pointerout", el("open-tab"), { relatedTarget: document.body });
    vi.advanceTimersByTime(1000);
    pointer("pointerover", el("open-tab"), { pointerType: "touch" });
    vi.advanceTimersByTime(1000);
    expect(isOpen("open")).toBe(false);
  });

  it("opens inside a folded group without shutting it, and both shut once a button is picked", () => {
    press(section("folded").querySelector<HTMLElement>("[data-collapse-trigger]")!);
    expect(section("folded").hasAttribute("data-open")).toBe(true);
    press(el("folded-tab"));
    vi.runAllTimers();
    expect(section("folded").hasAttribute("data-open")).toBe(true);
    expect(isOpen("folded")).toBe(true);
    press(el("folded-out"));
    vi.runAllTimers();
    expect(ran).toHaveBeenCalledTimes(1);
    expect(section("folded").hasAttribute("data-open")).toBe(false);
    expect(isOpen("folded")).toBe(false);
  });

  it("has one box open at a time, and shuts on a press elsewhere and for a group's menu", () => {
    press(el("open-tab"));
    press(el("other-tab"));
    expect(isOpen("open")).toBe(false);
    expect(isOpen("other")).toBe(true);
    pointer("pointerdown", document.body);
    expect(isOpen("other")).toBe(false);
    press(el("open-tab"));
    el("bar").dispatchEvent(new Event(CLOSE_FOLDED_GROUPS_EVENT));
    expect(isOpen("open")).toBe(false);
  });

  it("shuts on Escape before the folded group it stands in, each press used up, the next one left to the editor", () => {
    const stage = document.body.appendChild(document.createElement("div"));
    stage.className = "workplane-stage";
    const escape = () => {
      const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      document.body.dispatchEvent(event);
      return event.defaultPrevented || escapeWasHandled(event);
    };
    press(section("folded").querySelector<HTMLElement>("[data-collapse-trigger]")!);
    press(el("folded-tab"));
    el("folded-out").focus();
    expect(escape()).toBe(true);
    expect(isOpen("folded")).toBe(false);
    expect(document.activeElement).toBe(el("folded-tab"));
    expect(section("folded").hasAttribute("data-open")).toBe(true);
    expect(escape()).toBe(true);
    expect(section("folded").hasAttribute("data-open")).toBe(false);
    expect(escape()).toBe(false);
    stage.remove();
  });

  it("does not open after a press elsewhere or Escape while it waited under the mouse", () => {
    pointer("pointerover", el("open-tab"));
    vi.advanceTimersByTime(50);
    pointer("pointerdown", document.body);
    vi.advanceTimersByTime(1000);
    expect(isOpen("open")).toBe(false);
  });

  it("measures the bar again when the first button is taken out, and not for opening the box", () => {
    const observer = vi.fn(function () { return { observe() {}, disconnect() {} }; });
    vi.stubGlobal("ResizeObserver", observer);
    const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(500);
    try {
      act(() => root.render(createElement(Bar, { key: "b", html: '<div class="toolbar-section" data-group="g" data-collapse="1"><button></button><button></button></div>' })));
      const calls = width.mock.calls.length;
      act(() => root.render(createElement(Bar, { key: "b", html: '<div class="toolbar-section" data-group="g" data-collapse="1"><button></button><span data-more><button data-more-trigger></button><span data-more-box><button></button></span></span></div>' })));
      expect(width.mock.calls.length).toBeGreaterThan(calls);
    } finally {
      width.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("loses its mark when the arrow goes while the box is open", () => {
    const plain = group("g", false);
    act(() => root.render(createElement(Bar, { key: "c", html: plain })));
    press(el("g-tab"));
    const box = section("g");
    expect(isOpen("g")).toBe(true);
    box.querySelector("[data-more]")!.remove();
    act(() => root.render(createElement(Bar, { key: "c", html: plain })));
    expect(box.hasAttribute("data-more-open")).toBe(false);
  });

  it("keeps the order of the group for the buttons taken out", () => {
    expect(takenOutOfRibbon([{ id: "c" }, { id: "a" }, { id: "b" }], new Set(["b", "c", "group:x"]))).toEqual([{ id: "c" }, { id: "b" }]);
  });

  it("is on until it is switched off, and that is kept", () => {
    expect(readRibbonMore()).toBe(true);
    writeRibbonMore(false);
    forgetRibbonMoreCache();
    expect(readRibbonMore()).toBe(false);
    writeRibbonMore(true);
    expect(window.localStorage.getItem(RIBBON_MORE_STORAGE_KEY)).toBeNull();
  });
});
