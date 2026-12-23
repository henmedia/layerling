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
let buttonLeft = 10;
let content = 500;
/** Not shown (`display: none`): the whole editor behind the overview, or only the panel. */
let hidden: "editor" | "panel" | null = null;
const isHidden = (el: HTMLElement) => hidden === "editor" || (hidden === "panel" && isPanel(el));
const observers: Array<{ callback: ResizeObserverCallback; targets: Element[] }> = [];

const isStage = (el: HTMLElement) => el.classList.contains("workplane-stage");
const isPanel = (el: HTMLElement) => el.matches(".section-tool-popover, .history-view-bar");
const isFixed = (el: HTMLElement) => el.classList.contains("history-view-bar");
const heightOf = (el: HTMLElement) => (isHidden(el) ? 0 : isStage(el) ? viewHeight : isPanel(el) ? Math.min(content, el.style.maxHeight ? Number.parseFloat(el.style.maxHeight) : Infinity) : 40);
/** The top on the screen. */
function topOf(el: HTMLElement): number {
  if (isStage(el)) return RIBBON;
  if (!isPanel(el)) return RIBBON + buttonBottom - 40;
  if (el.style.top) return (isFixed(el) ? 0 : topOf(el.parentElement!)) + Number.parseFloat(el.style.top);
  return RIBBON + buttonBottom - heightOf(el);
}
const leftOf = (el: HTMLElement): number => (isStage(el) ? 0 : !isPanel(el) ? buttonLeft : el.style.left ? (isFixed(el) ? 0 : buttonLeft) + Number.parseFloat(el.style.left) : buttonLeft + 54);
const parentOf = (el: HTMLElement) => (isHidden(el) || isStage(el) || isFixed(el) ? null : el.parentElement);

let root: Root;
let stage: HTMLElement;
beforeEach(() => {
  viewHeight = 640;
  buttonBottom = 600;
  buttonLeft = 10;
  content = 500;
  hidden = null;
  observers.length = 0;
  const give = (name: string, value: (el: HTMLElement) => unknown) => vi.spyOn(HTMLElement.prototype, name as "offsetWidth", "get").mockImplementation(function (this: HTMLElement) { return value(this) as number; });
  give("offsetParent", parentOf);
  give("offsetTop", (el) => topOf(el) - (parentOf(el) ? topOf(parentOf(el)!) : 0));
  give("offsetLeft", (el) => leftOf(el) - (parentOf(el) ? leftOf(parentOf(el)!) : 0));
  give("offsetWidth", (el) => (isHidden(el) ? 0 : isStage(el) ? 1280 : isPanel(el) ? 285 : 44));
  give("clientWidth", (el) => (isHidden(el) ? 0 : isStage(el) ? 1280 : 285));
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
const point = (type: string, x: number, y: number) => void panel().querySelector(".movable")!.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 }), { pointerId: 1 }));
const send = (type: string, x: number, y: number) => act(() => point(type, x, y));

const section = (more?: ReactNode) => createElement("div", { className: "section-control-group" },
  createElement(MovableSectionPanel, null, (handleProps: object) => createElement("div", { className: "section-popover-header movable", ...handleProps }, more)));
/** The section view with `height` of content; called again, it shows more or less. */
function show(height: number) {
  content = height;
  act(() => root.render(section(String(height))));
}
const stored = () => window.localStorage.getItem("layerling.editor.sectionPanelPosition");

const css = (file: string) => readFileSync(path.resolve(__dirname, "../../apps/web/src/app", file), "utf8");
function rule(text: string, selector: string) {
  const start = text.indexOf(`\n${selector} {`);
  expect(start, selector).toBeGreaterThan(-1);
  return text.slice(start, text.indexOf("}", start));
}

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
    // And on again: it fills the view as before.
    viewHeight = 640;
    resized(stage);
    expect(place()).toEqual({ top: 8, bottom: 640 - 32 });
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

  it("stays where it was dragged after it was lowered, also when the whole drag comes in one frame", () => {
    show(500);
    show(615);
    act(() => {
      point("pointerdown", 100, 130);
      point("pointermove", 100, 180);
      point("pointerup", 100, 180);
    });
    expect(place().top).toBe(58);
    viewHeight = 600;
    resized(stage);
    expect(place().top).toBe(58);
    expect(JSON.parse(stored()!)).toEqual({ left: 64, top: 58 });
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

describe("Audit gp33-57: the view bar takes a second column after the view got lower (Antigravity, round 2)", () => {
  const drag = () => {
    send("pointerdown", 100, 200);
    send("pointermove", 400, 350);
    send("pointerup", 400, 350);
  };
  it.each<[string, () => void]>([["lowered by itself", () => show(615)], ["put somewhere by hand", drag]])("leaves the section view, %s, where it is", (_name, move) => {
    const inBar = () => createElement("div", { className: "camera-controls" }, section());
    act(() => root.render(inBar()));
    if (move === drag) drag();
    else {
      content = 615;
      act(() => root.render(inBar()));
      resized(panel());
    }
    const before = { ...place(), left: leftOf(panel()) };
    // A frame after the view's own change only the bar changes its size, and takes the button along.
    buttonBottom = 320;
    buttonLeft = 54;
    resized(stage.querySelector(".camera-controls")!);
    expect({ ...place(), left: leftOf(panel()) }).toEqual(before);
    buttonBottom = 600;
    buttonLeft = 10;
    resized(stage.querySelector(".camera-controls")!);
    expect({ ...place(), left: leftOf(panel()) }).toEqual(before);
  });
});

describe("Audit gp33-57: a drag that ends because the window is no longer shown (Antigravity, round 2)", () => {
  it.each(["editor", "panel"] as const)("remembers where the window stood last, not a spot in nothing (%s)", (what) => {
    show(500);
    // Near the right edge: without its width the window would be let out there.
    send("pointerdown", 100, 200);
    send("pointermove", 1300, 350);
    const stood = { left: leftOf(panel()), top: place().top };
    expect(stood).toEqual({ left: 1280 - 285, top: 250 });
    hidden = what;
    send("lostpointercapture", 0, 0);
    expect(JSON.parse(stored()!)).toEqual(stood);
    hidden = null;
    resized(stage);
    expect({ left: leftOf(panel()), top: place().top }).toEqual(stood);
  });
});

describe("Audit gp33-57: a window dragged low, and the view gets lower while the browser window does not", () => {
  const windows: Array<[string, () => void]> = [
    ["the section view", () => show(500)],
    ["the detail level", () => {
      act(() => root.render(createElement(DetailLevelControl, { view: "editor", sources: {} })));
      act(() => stage.querySelector("button")!.click());
    }],
    ["the history bar", () => act(() => root.render(historyBar()))],
  ];
  it.each(windows)("keeps the title of %s in the view, and puts it back when there is room again", (_name, open) => {
    open();
    const down = 560 - place().top;
    send("pointerdown", 100, 200);
    send("pointermove", 100, 200 + down);
    send("pointerup", 100, 200 + down);
    expect(place().top).toBe(560);
    viewHeight = 420;
    resized(stage);
    expect(place().top).toBeLessThanOrEqual(420 - 40);
    expect(place().top).toBeGreaterThan(300);
    viewHeight = 640;
    resized(stage);
    expect(place().top).toBe(560);
    // The overview is shown and left again: the view has no height meanwhile.
    viewHeight = 0;
    resized(stage);
    viewHeight = 640;
    resized(stage);
    expect(place().top).toBe(560);
  });
});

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
    expect(rule(css("globals.css"), ".section-tool-popover")).toMatch(/overflow-y: auto;/);
    expect(rule(css("globals.css"), ".section-popover-header.movable")).toMatch(/position: sticky;/);
    expect(rule(css("historyView.css"), ".history-view-bar.floating")).toMatch(/overflow-y: auto;/);
    expect(rule(css("historyView.css"), ".history-view-bar.floating .history-view-head")).toMatch(/position: sticky;/);
  });

  it("lays the history bar's title over just the bar's own padding, on a phone too", () => {
    const text = css("historyView.css");
    const phone = text.slice(text.indexOf("@media (max-width: 640px)"));
    const head = rule(text, ".history-view-bar.floating .history-view-head");
    const sizes = [rule(text, ".history-view-bar"), rule(text, ".history-view-bar") + rule(phone, "  .history-view-bar")].map((bar) => {
      const last = (name: string) => [...bar.matchAll(new RegExp(`[ ;]${name}: ([^;]+);`, "g"))].at(-1)?.[1] ?? "";
      const filled = (value: string) => value.replace(/var\((--[\w-]+)\)/g, (_all, name: string) => last(name)).replace(/calc\(-1 \* (\d+)px\)/g, "-$1px");
      const own = (name: string) => filled(head.match(new RegExp(`[ ;]${name}: ([^;]+);`))![1]);
      return { bar: filled(last("padding")), top: own("top"), margin: own("margin"), padding: own("padding") };
    });
    expect(sizes[0]).toEqual({ bar: "12px 16px 14px", top: "-12px", margin: "-12px -16px 0", padding: "12px 16px 0" });
    expect(sizes[1]).toEqual({ bar: "10px 12px 14px", top: "-10px", margin: "-10px -12px 0", padding: "10px 12px 0" });
    expect(rule(phone, "  .history-view-bar")).toMatch(/padding-bottom: 12px;/);
  });

  it("ends the note of an unsaved design inside a low window, with its title at the upper edge", () => {
    const text = css("globals.css");
    const note = rule(text, ".unsaved-design-banner");
    const bottom = Number(note.match(/bottom: calc\((\d+)px \+ var\(--plate-bar-room, 0px\)\);/)![1]);
    const kept = [...note.matchAll(/max-height: calc\(100d?vh - (\d+)px - var\(--plate-bar-room, 0px\)\);/g)].map((match) => Number(match[1]));
    expect(kept).toEqual([bottom + 8, bottom + 8]);
    expect(note).toMatch(/overflow-y: auto;/);
    expect(rule(text, ".unsaved-design-banner .unsaved-design-header")).toMatch(/position: sticky;\s+top: -10px;/);
  });

  it("scrolls the window for a shared design's description where the page is lower than it", () => {
    const window = rule(css("globals.css"), ".dashboard-description-dialog");
    expect(window).toMatch(/max-height: calc\(100dvh - 32px\);/);
    expect(window).toMatch(/overflow-y: auto;/);
  });
});
