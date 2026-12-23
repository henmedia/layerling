// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DetailLevelControl } from "@/components/workplane/DetailLevelControl";
import { HistoryViewOverlay } from "@/components/workplane/HistoryViewOverlay";
import { STEP_LIST_STORAGE_KEY } from "@/components/workplane/historyViewNames";
import { MovableSectionPanel } from "@/components/workplane/MovableSectionPanel";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { PANEL_MOVED_EVENT } from "@/lib/useMovablePanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/*
 * The section view, the detail level and the history bar hang by their lower edge and grow upwards. At 1280 x 800 in
 * German, choosing "View" in the section view added two switches, and its title with the X went behind the ribbon.
 * jsdom lays nothing out: the ribbon is 110 px high, the view below it `viewHeight`; the panel's button ends at
 * `buttonBottom` in the view, and the panel is as high as its content or its max-height lets it.
 */
const RIBBON = 110;
let viewHeight = 640;
let buttonBottom = 600;
let content = 500;
const observers: Array<{ callback: ResizeObserverCallback; targets: Element[] }> = [];

const isStage = (el: HTMLElement) => el.classList.contains("workplane-stage");
const isPanel = (el: HTMLElement) => el.matches(".section-tool-popover, .history-view-bar");
const isFixed = (el: HTMLElement) => el.classList.contains("history-view-bar");
const heightOf = (el: HTMLElement) => (isStage(el) ? viewHeight : isPanel(el) ? Math.min(content, el.style.maxHeight ? Number.parseFloat(el.style.maxHeight) : Infinity) : 40);
/** The top on the screen. */
function topOf(el: HTMLElement): number {
  if (isStage(el)) return RIBBON;
  if (!isPanel(el)) return RIBBON + buttonBottom - 40;
  if (el.style.top) return (isFixed(el) ? 0 : topOf(el.parentElement!)) + Number.parseFloat(el.style.top);
  return RIBBON + buttonBottom - heightOf(el);
}
const leftOf = (el: HTMLElement): number => (isStage(el) ? 0 : !isPanel(el) ? 10 : el.style.left ? (isFixed(el) ? 0 : 10) + Number.parseFloat(el.style.left) : 64);
const parentOf = (el: HTMLElement) => (isStage(el) || isFixed(el) ? null : el.parentElement);

let root: Root;
let stage: HTMLElement;
beforeEach(() => {
  viewHeight = 640;
  buttonBottom = 600;
  content = 500;
  observers.length = 0;
  const give = (name: string, value: (el: HTMLElement) => unknown) => vi.spyOn(HTMLElement.prototype, name as "offsetWidth", "get").mockImplementation(function (this: HTMLElement) { return value(this) as number; });
  give("offsetParent", parentOf);
  give("offsetTop", (el) => topOf(el) - (parentOf(el) ? topOf(parentOf(el)!) : 0));
  give("offsetLeft", (el) => leftOf(el) - (parentOf(el) ? leftOf(parentOf(el)!) : 0));
  give("offsetWidth", (el) => (isStage(el) ? 1280 : isPanel(el) ? 285 : 44));
  give("clientWidth", (el) => (isStage(el) ? 1280 : 285));
  give("clientHeight", heightOf);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const [left, top, width, height] = [leftOf(this), topOf(this), this.offsetWidth, heightOf(this)];
    return { left, top, right: left + width, bottom: top + height, x: left, y: top, width, height, toJSON: () => ({}) } as DOMRect;
  });
  (HTMLElement.prototype as unknown as { hasPointerCapture: () => boolean }).hasPointerCapture = () => false;
  Element.prototype.scrollIntoView = () => {};
  vi.stubGlobal("ResizeObserver", class {
    private own: (typeof observers)[number];
    constructor(callback: ResizeObserverCallback) { this.own = { callback, targets: [] }; observers.push(this.own); }
    observe(target: Element) { this.own.targets.push(target); }
    unobserve() {}
    disconnect() { this.own.targets = []; }
  });
  document.head.innerHTML = "<style>.history-view-bar { position: fixed; }</style>";
  stage = document.body.appendChild(document.createElement("div"));
  stage.className = "workplane-stage";
  root = createRoot(stage);
});
afterEach(() => {
  act(() => root.unmount());
  stage.remove();
  document.head.innerHTML = "";
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const panel = () => stage.querySelector<HTMLElement>(".section-tool-popover, .history-view-bar")!;
/** The panel's upper and lower edge in the view. */
const place = () => ({ top: topOf(panel()) - RIBBON, bottom: topOf(panel()) - RIBBON + heightOf(panel()) });
const resized = (element: Element) => act(() => observers.forEach(({ callback, targets }) => { if (targets.includes(element)) callback([], {} as ResizeObserver); }));
const send = (type: string, x: number, y: number) => act(() => void panel().querySelector(".movable")!.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 }), { pointerId: 1 })));

const section = (more?: ReactNode) => createElement("div", { className: "section-control-group" },
  createElement(MovableSectionPanel, null, (handleProps: object) => createElement("div", { className: "section-popover-header movable", ...handleProps }, more)));
/** The section view with `height` of content; called again, it shows more or less. */
function show(height: number) {
  content = height;
  act(() => root.render(section(String(height))));
}
const stored = () => window.localStorage.getItem("layerling.editor.sectionPanelPosition");

describe("Audit gp33-57: the section view's title stays in the view", () => {
  it("stays at its button while it fits", () => {
    show(500);
    show(590);
    expect(panel().style.top).toBe("");
    expect(place()).toEqual({ top: 10, bottom: 600 });
  });

  it("is lowered when it grows past the view's upper edge, and does not remember that spot", () => {
    show(500);
    show(615);
    expect(place().top).toBe(8);
    expect(place().bottom).toBeLessThanOrEqual(viewHeight);
    expect(stored()).toBeNull();
    // It shows less again: it stays where it is instead of jumping back.
    show(450);
    expect(place()).toEqual({ top: 8, bottom: 458 });
  });

  it("ends inside a view it is higher than, also when the view gets lower afterwards", () => {
    show(500);
    show(900);
    expect(place()).toEqual({ top: 8, bottom: viewHeight - 32 });
    // The focus mode ends: the view gets lower, the window keeps its size.
    viewHeight = 420;
    buttonBottom = 380;
    resized(stage);
    expect(place()).toEqual({ top: 8, bottom: 420 - 32 });
  });

  it("is lowered when its button moves up: the bar in two columns, and the bar moved by hand", () => {
    show(500);
    buttonBottom = 300;
    resized(panel().parentElement!);
    expect(place().top).toBe(8);

    act(() => root.render(null));
    buttonBottom = 600;
    show(500);
    expect(place().top).toBe(100);
    buttonBottom = 300;
    act(() => void window.dispatchEvent(new CustomEvent(PANEL_MOVED_EVENT, { detail: stage })));
    expect(place().top).toBe(8);
  });

  it("stays where it was dragged, whatever it shows", () => {
    show(500);
    send("pointerdown", 100, 200);
    send("pointermove", 400, 350);
    send("pointerup", 400, 350);
    expect(place().top).toBe(250);
    expect(JSON.parse(stored()!)).toEqual({ left: 364, top: 250 });
    show(615);
    viewHeight = 600;
    resized(stage);
    expect(place().top).toBe(250);
    expect(JSON.parse(stored()!)).toEqual({ left: 364, top: 250 });
  });

  it("opens where it was put, also when it would not fit at its button", () => {
    window.localStorage.setItem("layerling.editor.sectionPanelPosition", JSON.stringify({ left: 364, top: 250 }));
    show(615);
    expect(place().top).toBe(250);
    expect(leftOf(panel())).toBe(364);
    viewHeight = 600;
    resized(stage);
    expect(place().top).toBe(250);
  });

  it("stays where it was dragged after it was lowered", () => {
    show(500);
    show(615);
    send("pointerdown", 100, 130);
    send("pointermove", 100, 180);
    send("pointerup", 100, 180);
    expect(place().top).toBe(58);
    viewHeight = 600;
    resized(stage);
    expect(place().top).toBe(58);
  });
});

function historyBar() {
  const entries = [editorHistoryEntry([], [], []), editorHistoryEntry([], [], [])];
  const nothing = () => {};
  return createElement(HistoryViewOverlay, {
    index: 1, count: 2, liveIndex: 1, objectCount: 0, lastStep: null, nextStep: null, describeStep: () => ({ kind: "start" }) as never,
    creating: false, canCreateProject: true, pickedCount: 0, pickedIds: [], objectTouch: () => null, onBringBack: nothing, openGroups: [],
    canOpenGroup: false, onOpenGroup: nothing, onBackOut: nothing, onIndexChange: nothing, onGoToState: nothing, onExport: nothing,
    onCreateProject: nothing, onDeleteHistory: nothing, entries, onDeleteSteps: nothing, onClose: nothing,
  });
}

describe("Audit gp33-57: the other panels that grow upwards", () => {
  it("lowers the detail level when its bar moves up", () => {
    act(() => root.render(createElement(DetailLevelControl, { view: "editor", sources: {} })));
    act(() => stage.querySelector("button")!.click());
    expect(place()).toEqual({ top: 100, bottom: 600 });
    buttonBottom = 200;
    act(() => void window.dispatchEvent(new CustomEvent(PANEL_MOVED_EVENT, { detail: stage })));
    expect(place().top).toBe(8);
  });

  it("lowers the history bar when its list opens in a low window", () => {
    viewHeight = 330;
    buttonBottom = 314;
    content = 230;
    act(() => root.render(historyBar()));
    expect(place()).toEqual({ top: 84, bottom: 314 });
    content = 390;
    act(() => stage.querySelector<HTMLElement>("[data-testid=history-view-list-toggle]")!.click());
    expect(place()).toEqual({ top: 8, bottom: 330 - 32 });
  });

  it("opens the history bar where it was put, with its list open in a low window", () => {
    viewHeight = 330;
    buttonBottom = 314;
    content = 390;
    window.localStorage.setItem("layerling.editor.historyViewPosition", JSON.stringify({ left: 200, top: 60 }));
    window.localStorage.setItem(STEP_LIST_STORAGE_KEY, "true");
    act(() => root.render(historyBar()));
    expect(place().top).toBe(60);
    expect(leftOf(panel())).toBe(200);
  });

  it("keeps their title bars at the upper edge while the rest scrolls", () => {
    const css = (file: string) => readFileSync(path.resolve(__dirname, "../../apps/web/src/app", file), "utf8");
    const rule = (text: string, selector: string) => {
      const start = text.indexOf(`\n${selector} {`);
      expect(start, selector).toBeGreaterThan(-1);
      return text.slice(start, text.indexOf("}", start));
    };
    expect(rule(css("globals.css"), ".section-tool-popover")).toMatch(/overflow-y: auto;/);
    expect(rule(css("globals.css"), ".section-popover-header.movable")).toMatch(/position: sticky;/);
    expect(rule(css("historyView.css"), ".history-view-bar.floating")).toMatch(/overflow-y: auto;/);
    expect(rule(css("historyView.css"), ".history-view-bar.floating .history-view-head")).toMatch(/position: sticky;/);
  });
});
