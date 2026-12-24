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
const heightOf = (el: HTMLElement) => (isStage(el) ? 800 : isBar(el) ? (el.dataset.open ? 520 : 60) : 20);
const widthOf = (el: HTMLElement) => (isStage(el) ? 1000 : 100);
const px = (value: string) => (value ? Number.parseFloat(value) : 0);
const spot = (el: HTMLElement): { left: number; top: number } => (isBar(el) ? { left: px(el.style.left), top: px(el.style.top) } : { left: 0, top: 0 });

let root: Root;
let stage: HTMLElement;
beforeEach(() => {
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
  vi.restoreAllMocks();
});

/** `peek`: opened by the mouse over the arrow, which the handle is shown as folded for. */
function Bar({ open, peek = false }: { open: boolean; peek?: boolean }) {
  const move = useMovablePanel<HTMLDivElement>("test.bar", CAMERA_BAR_PANEL);
  return createElement("div", { ref: move.panelRef, className: "bar", style: move.style, "data-open": open || undefined },
    createElement(CameraBarHandle, { move, collapsed: !open || peek, onToggle: () => {}, name: "View bar", showLabel: "Show", hideLabel: "Hide" }));
}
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
});
