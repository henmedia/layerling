// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INSPECTOR_PANEL } from "@/components/workplane/ShapeInspector";
import { useMovablePanel, type MovablePanelOptions } from "@/lib/useMovablePanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/*
 * The properties moved on a phone held sideways, then opened upright: the remembered spot was measured with the width
 * of the docked panel (beside the unfolded view bar), the floating one is wider and stood out at the right, by 70 px at
 * 390 x 844 and 121 px at 360 x 600 (gp33-42, third review).
 */
let area = { width: 390, height: 700 };
let docked = 250;
let floating = 320;
/** The editor put away behind the start page: `display: none` on the stage. */
let hidden = false;
/** What the content needs; the panel is as high as that, or as its max-height lets it. */
const CONTENT = 600;
const observers: Array<{ callback: ResizeObserverCallback; targets: Element[] }> = [];

const isStage = (el: HTMLElement) => el.dataset.role === "stage";
const widthOf = (el: HTMLElement) => (isStage(el) ? area.width : el.style.left ? floating : docked);
const heightOf = (el: HTMLElement) => (isStage(el) ? area.height : Math.min(CONTENT, el.style.maxHeight ? Number.parseFloat(el.style.maxHeight) : area.height));
const leftOf = (el: HTMLElement) => (isStage(el) ? 0 : el.style.left ? Number.parseFloat(el.style.left) : area.width - docked);
const topOf = (el: HTMLElement) => (isStage(el) || !el.style.top ? 0 : Number.parseFloat(el.style.top));

beforeEach(() => {
  area = { width: 390, height: 700 };
  docked = 250;
  floating = 320;
  hidden = false;
  observers.length = 0;
  const give = (name: string, value: (el: HTMLElement) => unknown) => vi.spyOn(HTMLElement.prototype, name as "offsetWidth", "get").mockImplementation(function (this: HTMLElement) { return value(this) as number; });
  give("offsetParent", (el) => (hidden || isStage(el) ? null : el.parentElement));
  give("offsetLeft", leftOf);
  give("offsetTop", topOf);
  give("offsetWidth", widthOf);
  give("clientWidth", widthOf);
  give("clientHeight", heightOf);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const [left, top, width, height] = [leftOf(this), topOf(this), widthOf(this), heightOf(this)];
    return { left, top, right: left + width, bottom: top + height, x: left, y: top, width, height, toJSON: () => ({}) } as DOMRect;
  });
  vi.stubGlobal("ResizeObserver", class {
    private own: (typeof observers)[number];
    constructor(callback: ResizeObserverCallback) { this.own = { callback, targets: [] }; observers.push(this.own); }
    observe(target: Element) { this.own.targets.push(target); }
    unobserve() {}
    disconnect() { this.own.targets = []; }
  });
});

let root: Root | null = null;
let stage: HTMLElement;
afterEach(() => {
  act(() => root?.unmount());
  stage.remove();
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** The lefts the panel was given, one per drawing of the page. */
function open(remembered: { left: number; top: number } | null, options: MovablePanelOptions = INSPECTOR_PANEL) {
  if (remembered) window.localStorage.setItem("test.panel", JSON.stringify(remembered));
  stage = document.body.appendChild(document.createElement("div"));
  stage.dataset.role = "stage";
  const Panel = () => {
    const move = useMovablePanel<HTMLDivElement>("test.panel", options);
    return createElement("div", { ref: move.panelRef, style: move.style }, createElement("header", move.handleProps));
  };
  root = createRoot(stage);
  act(() => root!.render(createElement(Panel)));
  const panel = stage.firstElementChild as HTMLElement;
  const send = (type: string, x: number, y: number) => act(() => void panel.firstElementChild!.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 }), { pointerId: 1 })));
  const grown = () => act(() => observers.forEach(({ callback, targets }) => { if (targets.includes(panel)) callback([], {} as ResizeObserver); }));
  return { panel, send, grown };
}
const right = (panel: HTMLElement) => leftOf(panel) + widthOf(panel);

describe("Audit gp33-54: the properties moved sideways stay in the view upright", () => {
  it.each([
    ["390 x 844", 390, 250, 320],
    ["360 x 600", 360, 199, 320],
    ["320 px wide", 320, 210, 296],
  ])("opens whole at %s with the spot from the wide view", (_, width, dockedWidth, floatingWidth) => {
    area = { width, height: 700 };
    docked = dockedWidth;
    floating = floatingWidth;
    const { panel } = open({ left: 444, top: 60 });
    expect(panel.style.left).not.toBe("");
    expect(right(panel)).toBeLessThanOrEqual(width);
    expect(leftOf(panel)).toBe(width - floatingWidth);
    expect(topOf(panel)).toBe(60);
    // The spot itself is kept: held sideways again, the panel stands where it was put.
    expect(JSON.parse(window.localStorage.getItem("test.panel")!)).toEqual({ left: 444, top: 60 });
    area = { width: 844, height: 330 };
    act(() => void window.dispatchEvent(new Event("resize")));
    expect(leftOf(panel)).toBe(444);
  });

  it("leaves a spot that fits, and a docked panel, where they are", () => {
    area = { width: 1280, height: 700 };
    docked = 320;
    const { panel, grown } = open({ left: 500, top: 90 });
    expect([leftOf(panel), topOf(panel)]).toEqual([500, 90]);
    grown();
    expect([leftOf(panel), topOf(panel)]).toEqual([500, 90]);
  });

  it("does not dock or move a panel that was never moved", () => {
    const { panel, grown } = open(null);
    grown();
    expect(panel.style.left).toBe("");
  });

  it("comes back inside when larger controls make it wider", () => {
    area = { width: 1280, height: 700 };
    const { panel, grown } = open({ left: 950, top: 40 });
    expect(right(panel)).toBe(1270);
    floating = 400;
    grown();
    expect(right(panel)).toBe(1280);
  });

  it("follows the pointer while it is dragged down from a remembered spot, though that shortens it", () => {
    area = { width: 1280, height: 700 };
    const { panel, send, grown } = open({ left: 500, top: 60 });
    send("pointerdown", 510, 70);
    send("pointermove", 510, 370);
    expect(topOf(panel)).toBe(360);
    expect(heightOf(panel)).toBeLessThan(CONTENT);
    grown();
    expect(topOf(panel)).toBe(360);
    send("pointerup", 510, 370);
    grown();
    expect([leftOf(panel), topOf(panel)]).toEqual([500, 360]);
    expect(JSON.parse(window.localStorage.getItem("test.panel")!)).toEqual({ left: 500, top: 360 });
  });

  it("stands where it was after a look at the overview, and is dragged on from there", () => {
    area = { width: 1280, height: 700 };
    const { panel, send, grown } = open({ left: 500, top: 60 });
    hidden = true;
    grown();
    act(() => void window.dispatchEvent(new Event("resize")));
    hidden = false;
    grown();
    expect([leftOf(panel), topOf(panel)]).toEqual([500, 60]);
    send("pointerdown", 510, 70);
    send("pointermove", 530, 80);
    expect([leftOf(panel), topOf(panel)]).toEqual([520, 70]);
  });

  it("is dragged from its dock without a jump to a spot remembered, and stays inside with one move alone", () => {
    area = { width: 1280, height: 700 };
    // Opened while the editor was out of sight, the remembered spot could not be used: the panel is docked.
    hidden = true;
    const { panel, send } = open({ left: 500, top: 60 });
    hidden = false;
    expect(panel.style.left).toBe("");
    send("pointerdown", 1100, 10);
    send("pointermove", 1090, 90);
    expect([leftOf(panel), topOf(panel)]).toEqual([1280 - floating, 80]);
    send("pointerup", 1090, 90);
    expect(right(panel)).toBe(1280);
    expect(JSON.parse(window.localStorage.getItem("test.panel")!)).toEqual({ left: 1280 - floating, top: 80 });
  });
});
