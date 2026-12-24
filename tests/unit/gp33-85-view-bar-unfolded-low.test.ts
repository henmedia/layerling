// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAMERA_BAR_PANEL, CameraBarHandle } from "@/components/workplane/CameraBarHandle";
import { useMovablePanel } from "@/lib/useMovablePanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/*
 * The view bar, folded and dragged to the lower edge of the view, then opened: it reached from 710 to 1230 in a view of
 * 800, most of its buttons out of reach. jsdom lays nothing out: the view is 1000 x 800, the bar 60 high folded and 520
 * open, and it stands where its style puts it.
 */
const isStage = (el: HTMLElement) => el.classList.contains("workplane-stage");
const isBar = (el: HTMLElement) => el.classList.contains("bar");
let hidden = false;
const heightOf = (el: HTMLElement) => (hidden ? 0 : isStage(el) ? 800 : isBar(el) ? (el.dataset.open ? 520 : 60) : 20);
const widthOf = (el: HTMLElement) => (hidden ? 0 : isStage(el) ? 1000 : 100);
const px = (value: string) => (value ? Number.parseFloat(value) : 0);
const spot = (el: HTMLElement): { left: number; top: number } => (isBar(el) ? { left: px(el.style.left), top: px(el.style.top) } : { left: 0, top: 0 });

let root: Root;
let frames: Array<FrameRequestCallback | null> = [];
let stage: HTMLElement;
beforeEach(() => {
  hidden = false;
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", (id: number) => { frames[id - 1] = null; });
  const give = (name: string, value: (el: HTMLElement) => unknown) => vi.spyOn(HTMLElement.prototype, name as "offsetWidth", "get").mockImplementation(function (this: HTMLElement) { return value(this) as number; });
  give("offsetParent", (el) => (isStage(el) ? null : el.parentElement));
  give("offsetTop", (el) => px(el.style.top));
  give("offsetLeft", (el) => px(el.style.left));
  give("offsetWidth", widthOf);
  give("offsetHeight", heightOf);
  give("clientWidth", widthOf);
  give("clientHeight", heightOf);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const { left, top } = spot(this);
    const [width, height] = [widthOf(this), heightOf(this)];
    return { left, top, right: left + width, bottom: top + height, x: left, y: top, width, height, toJSON: () => ({}) } as DOMRect;
  });
  stage = document.body.appendChild(document.createElement("div"));
  stage.className = "workplane-stage";
  root = createRoot(stage);
  window.localStorage.setItem("test.bar", JSON.stringify({ left: 10, top: 740 }));
});
afterEach(() => {
  act(() => root.unmount());
  stage.remove();
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** `peek`: opened by the mouse over the arrow, which the handle is shown as folded for. */
function Bar({ open, peek = false }: { open: boolean; peek?: boolean }) {
  const move = useMovablePanel<HTMLDivElement>("test.bar", CAMERA_BAR_PANEL);
  return createElement("div", { ref: move.panelRef, className: "bar", style: move.style, "data-open": open || undefined },
    createElement(CameraBarHandle, { move, collapsed: !open || peek, onToggle: () => {}, name: "View bar", showLabel: "Show", hideLabel: "Hide" }));
}
const bar = () => stage.querySelector<HTMLElement>(".bar")!;
const nextFrame = () => act(() => { const now = frames.map((run, index) => [run, index] as const); now.forEach(([run, index]) => { frames[index] = null; run?.(0); }); });
const waiting = () => frames.filter(Boolean).length;
const show = (open: boolean, peek = false) => { act(() => root.render(createElement(Bar, { open, peek }))); return spot(stage.querySelector<HTMLElement>(".bar")!).top; };

describe("Package 85: the view bar opened at the lower edge of the view", () => {
  it("comes up until it is whole in the view, and goes back down when it is folded", () => {
    expect(show(false)).toBe(740);
    expect(show(true)).toBe(280);
    expect(show(false)).toBe(740);
    // Where it was put is still what is remembered.
    expect(JSON.parse(window.localStorage.getItem("test.bar")!)).toEqual({ left: 10, top: 740 });
  });

  it("stays under the pointer while it is only open for the mouse over its arrow, and comes up once a click keeps it open", () => {
    show(false);
    expect(show(true, true)).toBe(740);
    expect(show(true)).toBe(280);
  });

  it("leaves a drag begun right after the click alone", () => {
    show(true);
    nextFrame();
    const handle = stage.querySelector(".camera-controls-handle")!;
    const send = (type: string, x: number, y: number) => act(() => { handle.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y })); });
    send("pointerdown", 20, 290);
    send("pointermove", 220, 190);
    expect(spot(bar())).toEqual({ left: 210, top: 180 });
    nextFrame();
    expect(spot(bar())).toEqual({ left: 210, top: 180 });
  });

  it("stays where it is while the editor is hidden behind the overview, and leaves no frame behind", () => {
    show(false);
    hidden = true;
    expect(show(true)).toBe(740);
    hidden = false;
    nextFrame();
    expect(waiting()).toBe(1);
    show(false);
    nextFrame();
    act(() => root.render(null));
    expect(waiting()).toBe(0);
  });
});
