// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAMERA_BAR_PANEL } from "@/components/workplane/CameraBarHandle";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { useMovablePanel, type MovablePanelOptions } from "@/lib/useMovablePanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/*
 * The ribbon unfolds or grows, or the focus mode ends: the view gets lower while the browser window keeps its size, and a
 * window standing low in the view lay below its edge, its title bar out of reach.
 * jsdom lays nothing out: the view is 1000 wide and `viewHeight` high; a panel stands where its style puts it, counted
 * from the element it hangs in, and is as high as its content or its max-height lets it.
 */
let viewHeight = 700;
let content = 300;
const observers: Array<{ callback: ResizeObserverCallback; targets: Element[] }> = [];
const px = (value: string, fallback: number) => (value ? Number.parseFloat(value) : fallback);
const isStage = (el: HTMLElement) => el.classList.contains("workplane-stage");
const isBar = (el: HTMLElement) => el.classList.contains("bar");
const heightOf = (el: HTMLElement) => (isStage(el) ? viewHeight : isBar(el) ? 200 : Math.min(content, px(el.style.maxHeight, Infinity)));
const widthOf = (el: HTMLElement) => (isStage(el) ? 1000 : isBar(el) ? 44 : 285);
const corner = (el: HTMLElement): { left: number; top: number } => {
  if (isStage(el)) return { left: 0, top: 0 };
  const parent = corner(el.parentElement!);
  return { left: parent.left + px(el.style.left, 0), top: parent.top + px(el.style.top, 0) };
};

let root: Root;
let stage: HTMLElement;
beforeEach(() => {
  viewHeight = 700;
  content = 300;
  observers.length = 0;
  const give = (name: string, value: (el: HTMLElement) => unknown) => vi.spyOn(HTMLElement.prototype, name as "offsetWidth", "get").mockImplementation(function (this: HTMLElement) { return value(this) as number; });
  give("offsetParent", (el) => (isStage(el) ? null : el.parentElement));
  give("offsetTop", (el) => px(el.style.top, 0));
  give("offsetLeft", (el) => px(el.style.left, 0));
  give("offsetWidth", widthOf);
  give("offsetHeight", heightOf);
  give("clientWidth", widthOf);
  give("clientHeight", heightOf);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const { left, top } = corner(this);
    const [width, height] = [widthOf(this), heightOf(this)];
    return { left, top, right: left + width, bottom: top + height, x: left, y: top, width, height, toJSON: () => ({}) } as DOMRect;
  });
  vi.stubGlobal("ResizeObserver", class {
    private own: (typeof observers)[number];
    constructor(callback: ResizeObserverCallback) { this.own = { callback, targets: [] }; observers.push(this.own); }
    observe(target: Element) { this.own.targets.push(target); }
    unobserve() {}
    disconnect() { this.own.targets = []; }
  });
  stage = document.body.appendChild(document.createElement("div"));
  stage.className = "workplane-stage";
  root = createRoot(stage);
});
afterEach(() => {
  act(() => root.unmount());
  stage.remove();
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const viewGets = (height: number) => act(() => {
  viewHeight = height;
  observers.forEach(({ callback, targets }) => { if (targets.includes(stage)) callback([], {} as ResizeObserver); });
});
const top = (selector: string) => corner(stage.querySelector<HTMLElement>(selector)!).top;

function Panel({ name, options, children }: { name: string; options?: MovablePanelOptions; children?: ReactNode }) {
  const move = useMovablePanel<HTMLDivElement>(`test.${name}`, options);
  return createElement("div", { ref: move.panelRef, className: name, style: move.style }, children);
}
const remember = (key: string, left: number, topAt: number) => window.localStorage.setItem(key, JSON.stringify({ left, top: topAt }));

describe("Package 85: a window low in the view, and the view gets lower without the browser window", () => {
  it("a tool's panel keeps its title and buttons in the view, and goes back down once there is room", () => {
    remember("layerling.editor.toolPanelPosition", 500, 560);
    act(() => root.render(createElement(MovableToolPanel, { className: "tool", ariaLabel: "Tool", children: () => null })));
    const before = top(".tool");
    expect(before).toBeGreaterThan(500);
    viewGets(480);
    expect(top(".tool")).toBeLessThan(480 - 100);
    // The tool shows less for a moment: that alone never moves it.
    const low = top(".tool");
    content = 200;
    viewGets(480);
    expect(top(".tool")).toBe(low);
    content = 300;
    viewGets(700);
    expect(top(".tool")).toBe(before);
  });

  it("a window that names no area keeps its title in the one it stands in", () => {
    remember("test.window", 100, 650);
    act(() => root.render(createElement(Panel, { name: "window" })));
    expect(top(".window")).toBe(650);
    viewGets(400);
    expect(top(".window")).toBeLessThan(400);
  });

  it("the view bar comes back whole, and the tape measure's buttons hanging in it stay where they were put", () => {
    remember("test.bar", 20, 480);
    remember("test.tape", 300, 50);
    const show = (tape: ReactNode) => act(() => root.render(createElement(Panel, { name: "bar", options: CAMERA_BAR_PANEL }, tape)));
    show(null);
    show(createElement(Panel, { name: "tape", options: { area: (panel) => panel.closest<HTMLElement>(".workplane-stage") } }));
    expect([top(".bar"), top(".tape")]).toEqual([480, 50]);
    viewGets(420);
    expect(top(".bar")).toBe(420 - 200);
    expect(top(".tape")).toBe(50);
  });

  it("the buttons of the tape measure and the protractor watch the bar they hang in, which changes with the view", () => {
    const source = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const at = source.indexOf("const TAPE_PANEL: MovablePanelOptions = {");
    expect(source.slice(at, source.indexOf("};", at))).toContain("watchSize: true,");
    // With it, the bar standing elsewhere all of a sudden (two columns in a lower view) does not take them along.
    remember("test.tape", 300, 50);
    const options: MovablePanelOptions = { area: (panel) => panel.closest<HTMLElement>(".workplane-stage"), watchSize: true };
    act(() => root.render(createElement("div", { className: "bar", style: { top: 400 } }, createElement(Panel, { name: "tape", options }))));
    expect(top(".tape")).toBe(50);
    const bar = stage.querySelector<HTMLElement>(".bar")!;
    act(() => {
      bar.style.top = "250px";
      observers.forEach(({ callback, targets }) => { if (targets.includes(bar)) callback([], {} as ResizeObserver); });
    });
    expect(top(".tape")).toBe(50);
  });

  it("stays where it was put while its area does not show", () => {
    remember("test.window", 100, 650);
    act(() => root.render(createElement(Panel, { name: "window" })));
    vi.spyOn(HTMLElement.prototype, "offsetParent", "get").mockReturnValue(null);
    viewGets(0);
    act(() => window.dispatchEvent(new Event("resize")));
    expect(top(".window")).toBe(650);
  });
});
