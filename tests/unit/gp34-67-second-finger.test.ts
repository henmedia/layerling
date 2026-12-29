// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SketchNotes } from "@/components/SketchNotes";
import { SketchScrollbars } from "@/components/SketchScrollbars";
import { CameraBarHandle } from "@/components/workplane/CameraBarHandle";
import { FavoritesRibbonGroup, TOUCH_HOLD_MS } from "@/components/workplane/FavoritesBar";
import { ObjectListPanel } from "@/components/workplane/ObjectListPanel";
import { RangeProperty } from "@/components/workplane/ShapeInspector";
import { ShellWallsPlan } from "@/components/workplane/ShellWallsPlan";
import { ViewScrollbars } from "@/components/workplane/ViewScrollbars";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { forgetFavoriteToolsCache, readFavoriteTools, setFavoriteTool, setFavoritesFloating } from "@/lib/favoriteTools";
import { capturePointer, dragHeldByAnotherPointer } from "@/lib/pointerCapture";
import { useMovablePanel } from "@/lib/useMovablePanel";
import { installRangeTouch, rangeThumbX } from "@/lib/rangeTouch";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { SketchNote, WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/*
 * A second finger that comes down on something already being dragged: the first drag goes on as if it were not there,
 * and ends with its own finger. A drag whose pointer is gone without an end keeps nothing shut.
 */
let host: HTMLDivElement;
let root: Root;
let held: Map<number, Element>;

beforeEach(() => {
  held = new Map();
  Element.prototype.setPointerCapture = function (id: number) { held.set(id, this); };
  Element.prototype.hasPointerCapture = function (id: number) { return held.get(id) === this; };
  Element.prototype.releasePointerCapture = function (id: number) { if (held.get(id) === this) held.delete(id); };
  host = document.createElement("div");
  host.className = "layerling-editor";
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  window.localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  for (const name of ["setPointerCapture", "hasPointerCapture", "releasePointerCapture"] as const) delete (Element.prototype as Partial<Element>)[name];
});

const show = (element: ReactElement) => act(() => root.render(element));
function pointer(target: EventTarget, type: string, pointerId: number, clientX = 0, clientY = 0, more: MouseEventInit = {}) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX, clientY, ...more });
  Object.defineProperty(event, "pointerId", { value: pointerId });
  act(() => { target.dispatchEvent(event); });
  // The browser lets go of the capture once the pointer is up.
  if (type === "pointerup" || type === "pointercancel") held.delete(pointerId);
}

describe("whether another pointer holds a drag", () => {
  it("asks the element the drag holds, so a drag that lost its pointer blocks nothing", () => {
    const grip = document.createElement("div");
    expect(dragHeldByAnotherPointer(null, 2)).toBe(false);
    capturePointer(grip, 1);
    expect(dragHeldByAnotherPointer({ pointerId: 1, heldBy: grip }, 2)).toBe(true);
    expect(dragHeldByAnotherPointer({ pointerId: 1, heldBy: grip }, 1)).toBe(false);
    held.delete(1);
    expect(dragHeldByAnotherPointer({ pointerId: 1, heldBy: grip }, 2)).toBe(false);
    // Never captured (a favourite only touched): nobody holds it.
    expect(dragHeldByAnotherPointer({ pointerId: 7, heldBy: null }, 2)).toBe(false);
  });

  it("does not take the same pointer dragging something else now (a mouse is always the same one) for it", () => {
    const lost = document.createElement("div");
    const other = document.createElement("div");
    capturePointer(lost, 1);
    capturePointer(other, 1);
    expect(dragHeldByAnotherPointer({ pointerId: 1, heldBy: lost }, 2)).toBe(false);
    expect(dragHeldByAnotherPointer({ pointerId: 1, heldBy: other }, 2)).toBe(true);
  });
});

describe("a value in the properties panel", () => {
  const mount = () => {
    const interactions: boolean[] = [];
    const values: number[] = [];
    show(createElement(RangeProperty, { id: "width", label: "Width", value: 20, min: 1, max: 200, workspace: DEFAULT_WORKPLANE_WORKSPACE, onChange: (value: number) => values.push(value), onInteractionActiveChange: (active: boolean) => interactions.push(active) }));
    return { interactions, values, name: host.querySelector<HTMLElement>(".range-property-name")!, slider: host.querySelector<HTMLInputElement>("input[type=range]")! };
  };

  it("dragged by its name goes on under the first finger and lets the editor's keys go at its end", () => {
    const { interactions, values, name } = mount();
    pointer(name, "pointerdown", 1, 100);
    pointer(name, "pointermove", 1, 120);
    pointer(name, "pointerdown", 2, 110);
    pointer(name, "pointerup", 2, 110);
    const before = values.length;
    pointer(name, "pointermove", 1, 140);
    expect(values.length).toBe(before + 1);
    pointer(name, "pointerup", 1, 140);
    expect(interactions).toEqual([true, false]);
  });

  it("dragged again after the first pointer was lost starts anew and holds nothing afterwards", () => {
    const { interactions, name } = mount();
    pointer(name, "pointerdown", 1, 100);
    pointer(name, "pointermove", 1, 120);
    held.delete(1);
    pointer(name, "pointerdown", 2, 100);
    pointer(name, "pointerup", 2, 100);
    expect(interactions.at(-1)).toBe(false);
    pointer(name, "pointerdown", 2, 100);
    pointer(name, "pointermove", 2, 120);
    pointer(name, "pointerup", 2, 120);
    expect(interactions.slice(-2)).toEqual([true, false]);
  });

  it("held by its slider stays held while another finger is lifted elsewhere", () => {
    const { interactions, slider } = mount();
    pointer(slider, "pointerdown", 1);
    pointer(window, "pointerup", 2);
    pointer(window, "pointercancel", 3);
    pointer(slider, "pointerup", 4);
    expect(interactions).toEqual([true]);
    pointer(window, "pointerup", 1);
    expect(interactions).toEqual([true, false]);
  });

  it("held by its slider is let go when the window loses the focus: the end of the drag never comes then", () => {
    const { interactions, slider } = mount();
    pointer(slider, "pointerdown", 1);
    expect(interactions).toEqual([true]);
    act(() => { window.dispatchEvent(new Event("blur")); });
    expect(interactions).toEqual([true, false]);
    pointer(window, "pointerdown", 2);
    pointer(window, "pointerup", 2);
    expect(interactions).toEqual([true, false]);
    // Nothing of it is left to end the next drag early.
    pointer(slider, "pointerdown", 3);
    pointer(window, "pointerup", 1);
    expect(interactions).toEqual([true, false, true]);
    pointer(window, "pointerup", 3);
    expect(interactions).toEqual([true, false, true, false]);
  });

  /*
   * What a finger really meets: the stylesheet takes the sliders from it, and lib/rangeTouch.ts hands the slider made-up
   * events, which capture nothing. Its listener only takes trusted events, so it is called with them directly.
   */
  describe("with a finger on the slider's knob", () => {
    const fingers = () => {
      const down = vi.spyOn(window, "addEventListener");
      installRangeTouch();
      const own = down.mock.calls.find(([type]) => type === "pointerdown")?.[1] as ((event: unknown) => void) | undefined;
      if (own) listener = own;
      down.mockRestore();
      const { interactions, slider } = mount();
      slider.style.pointerEvents = "none";
      vi.spyOn(slider, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, width: 217, height: 16, right: 217, bottom: 16, x: 0, y: 0, toJSON: () => ({}) } as DOMRect);
      const knob = () => rangeThumbX({ left: 0, width: 217, min: Number(slider.min), max: Number(slider.max), value: Number(slider.value) });
      const press = (pointerId: number, isPrimary = false, pointerType = "touch") => {
        const event = { isTrusted: true, type: "pointerdown", target: slider, clientX: knob(), clientY: 8, pointerId, pointerType, isPrimary, button: 0, buttons: 1, preventDefault: vi.fn(), stopPropagation: vi.fn() };
        act(() => listener(event));
        return event;
      };
      const presses: number[] = [];
      slider.addEventListener("pointerdown", (event) => presses.push((event as PointerEvent).pointerId));
      return { interactions, slider, press, presses };
    };
    let listener: (event: unknown) => void = () => { throw new Error("not installed"); };
    const lift = (pointerId: number) => pointer(window, "pointerup", pointerId);

    it("a second one on the same knob changes nothing, and the first one's end is the drag's end", () => {
      const { interactions, press, presses } = fingers();
      press(1, true);
      const second = press(2);
      expect(second.stopPropagation).toHaveBeenCalled();
      expect(presses).toEqual([1]);
      lift(2);
      expect(interactions).toEqual([true]);
      lift(1);
      expect(interactions).toEqual([true, false]);
      press(3, true);
      lift(3);
      expect(presses).toEqual([1, 3]);
      expect(interactions).toEqual([true, false, true, false]);
    });

    it("one whose end never came holds the slider no longer than to the window's loss of focus or the next first finger", () => {
      const { interactions, slider, press, presses } = fingers();
      const ends: string[] = [];
      slider.addEventListener("pointercancel", () => ends.push("cancel"));
      press(1, true);
      act(() => { window.dispatchEvent(new Event("blur")); });
      expect(ends).toEqual(["cancel"]);
      expect(interactions).toEqual([true, false]);
      press(2, true);
      // A finger is only the first one when no other is down: the one before it is gone.
      press(3, true);
      expect(presses).toEqual([1, 2, 3]);
      lift(3);
      expect(interactions.at(-1)).toBe(false);
      // Nothing of the lost ones keeps the page from scrolling.
      const scroll = new Event("touchmove", { bubbles: true, cancelable: true });
      window.dispatchEvent(scroll);
      expect(scroll.defaultPrevented).toBe(false);
    });

    it("a pen whose end never came is gone when the pen comes down again, under a number of its own", () => {
      const { interactions, press, presses } = fingers();
      press(10, true, "pen");
      // A finger beside the pen leaves its drag alone.
      press(20, true);
      expect(presses).toEqual([10]);
      press(11, true, "pen");
      expect(presses).toEqual([10, 11]);
      lift(11);
      expect(interactions).toEqual([true, false, true, false]);
    });

    it.each(["disabled", "taken away"])("one %s while it is dragged moves no further and is let go", (how) => {
      const { interactions, slider, press } = fingers();
      const values: string[] = [];
      press(1, true);
      const parent = slider.parentElement!;
      const next = slider.nextSibling;
      const before = slider.value;
      if (how === "disabled") slider.disabled = true;
      else slider.remove();
      slider.addEventListener("input", () => values.push(slider.value));
      const move = new MouseEvent("pointermove", { bubbles: true, cancelable: true, clientX: 200 });
      Object.defineProperty(move, "pointerId", { value: 1 });
      act(() => { window.dispatchEvent(move); });
      expect(values).toEqual([]);
      expect(slider.value).toBe(before);
      const scroll = new Event("touchmove", { bubbles: true, cancelable: true });
      window.dispatchEvent(scroll);
      expect(scroll.defaultPrevented).toBe(false);
      if (how === "disabled") expect(interactions).toEqual([true, false]);
      else parent.insertBefore(slider, next);
      slider.disabled = false;
    });
  });

  it("held by its slider stays held when a second finger taps a slider the browser itself drives", () => {
    const { interactions, slider } = mount();
    // Only the very first finger on a page the mouse was used on: the slider is still the browser's, which captures the
    // finger for it by itself. Every later one goes through lib/rangeTouch.ts, above.
    held.set(1, slider);
    pointer(slider, "pointerdown", 1);
    held.set(2, slider);
    pointer(slider, "pointerdown", 2);
    pointer(slider, "pointerup", 2);
    expect(interactions).toEqual([true]);
    pointer(slider, "pointerup", 1);
    expect(interactions).toEqual([true, false]);
    // Lost without an end, the slider is anybody's again.
    held.set(3, slider);
    pointer(slider, "pointerdown", 3);
    held.delete(3);
    pointer(slider, "pointerdown", 4);
    pointer(slider, "pointerup", 4);
    expect(interactions.at(-1)).toBe(false);
  });
});

describe("the dividers of Hollow drawn from above", () => {
  it("one wall is dragged at a time", () => {
    const outline = [{ x: 0, z: 0 }, { x: 60, z: 0 }, { x: 60, z: 40 }, { x: 0, z: 40 }];
    const active: boolean[] = [];
    const moved: number[] = [];
    const picked: unknown[] = [];
    show(createElement(ShellWallsPlan, {
      room: { width: 60, depth: 40, outline, compartments: [] }, walls: [{ dir: "z", at: 20, from: 0, to: 40 }, { dir: "z", at: 40, from: 0, to: 40 }], thickness: 2, pick: null, label: "plan",
      wallLabel: () => "wall", compartmentLabel: () => "", onPick: (pick: unknown) => picked.push(pick), onWallChange: (index: number) => moved.push(index), onWallRemove: () => undefined, onDragActiveChange: (on: boolean) => active.push(on),
    } as unknown as Parameters<typeof ShellWallsPlan>[0]));
    const [first, second] = Array.from(host.querySelectorAll('[data-testid="shell-walls-wall"]'));
    const plan = host.querySelector('[data-testid="shell-walls-plan"]')!;
    pointer(first, "pointerdown", 1, 20, 20);
    pointer(second, "pointerdown", 2, 40, 20);
    expect(picked).toEqual([{ type: "wall", index: 0 }]);
    pointer(plan, "pointermove", 1, 25, 20);
    pointer(plan, "pointerup", 2, 40, 20);
    pointer(plan, "pointerup", 1, 25, 20);
    expect(moved).toEqual([0]);
    expect(active).toEqual([true, false]);
  });
});

describe("a panel dragged by its title", () => {
  it("goes where the first finger takes it, and that place is kept", () => {
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(40);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(40);
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(700);
    function Panel() {
      const move = useMovablePanel<HTMLDivElement>("gp34-67.panel", { area: (panel) => panel.closest<HTMLElement>(".layerling-editor") });
      return createElement("div", { ref: move.panelRef, style: move.style }, createElement("header", move.handleProps));
    }
    show(createElement(Panel));
    const title = host.querySelector("header")!;
    pointer(title, "pointerdown", 1, 10, 10);
    pointer(title, "pointermove", 1, 210, 110);
    pointer(title, "pointerdown", 2, 215, 110);
    pointer(title, "pointerup", 2, 215, 110);
    pointer(title, "pointermove", 1, 310, 160);
    pointer(title, "pointerup", 1, 310, 160);
    expect(held.size).toBe(0);
    expect(JSON.parse(window.localStorage.getItem("gp34-67.panel")!)).toMatchObject({ left: 300, top: 150 });
  });
});

describe("the handle of a bar", () => {
  it("dragged by one finger does not fold the bar because a second one came down where it ends", () => {
    const toggled = vi.fn();
    function Bar() {
      const move = useMovablePanel<HTMLDivElement>("gp34-67.bar", { area: (panel) => panel.closest<HTMLElement>(".layerling-editor"), handleIgnores: "input" });
      return createElement("div", { ref: move.panelRef, style: move.style }, createElement(CameraBarHandle, { move, collapsed: false, onToggle: toggled, name: "Bar", showLabel: "show", hideLabel: "hide" }));
    }
    show(createElement(Bar));
    const handle = host.querySelector(".camera-controls-handle")!;
    pointer(handle, "pointerdown", 1, 10, 10);
    pointer(handle, "pointermove", 1, 100, 10);
    pointer(handle, "pointerdown", 2, 101, 10);
    pointer(handle, "pointerup", 2, 101, 10);
    pointer(handle, "pointerup", 1, 100, 10);
    act(() => { handle.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1, clientX: 100, clientY: 10 })); });
    expect(toggled).not.toHaveBeenCalled();
    pointer(handle, "pointerdown", 1, 100, 10);
    pointer(handle, "pointerup", 1, 100, 10);
    act(() => { handle.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1, clientX: 100, clientY: 10 })); });
    expect(toggled).toHaveBeenCalledTimes(1);
  });
});

describe("the handle of a bar let go without a click", () => {
  it("folds the bar for a finger while the mouse drags something else", () => {
    const toggled = vi.fn();
    function Bar() {
      const move = useMovablePanel<HTMLDivElement>("gp34-67.bar2", { area: (panel) => panel.closest<HTMLElement>(".layerling-editor"), handleIgnores: "input" });
      return createElement("div", { ref: move.panelRef, style: move.style }, createElement(CameraBarHandle, { move, collapsed: false, onToggle: toggled, name: "Bar", showLabel: "show", hideLabel: "hide" }));
    }
    show(createElement(Bar));
    const handle = host.querySelector(".camera-controls-handle")!;
    pointer(handle, "pointerdown", 1, 10, 10);
    pointer(handle, "pointermove", 1, 100, 10);
    pointer(handle, "pointerup", 1, 100, 10);
    capturePointer(document.createElement("div"), 1);
    pointer(handle, "pointerdown", 2, 100, 10);
    pointer(handle, "pointerup", 2, 100, 10);
    act(() => { handle.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1, clientX: 100, clientY: 10 })); });
    expect(toggled).toHaveBeenCalledTimes(1);
  });
});

describe("the scrollbars", () => {
  const box = () => vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0, toJSON: () => ({}) } as DOMRect);
  const tracks = () => Array.from(host.querySelectorAll<HTMLElement>(".view-scrollbar-track"));
  const sketch = (onSlide: (dx: number, dz: number) => void) => show(createElement(SketchScrollbars, { pan: { x: 0, z: 0 }, board: { width: 200, depth: 200 }, shown: { width: 100, depth: 100 }, viewPx: { width: 800, height: 600 }, onSlide }));
  const view = () => {
    const camera = new THREE.PerspectiveCamera(38, 4 / 3, 0.1, 6000);
    camera.position.set(0, 100, 100);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const canvas = document.createElement("canvas");
    Object.defineProperty(canvas, "clientWidth", { value: 800 });
    Object.defineProperty(canvas, "clientHeight", { value: 600 });
    const state = { renderer: { domElement: canvas }, camera, controls: { target: new THREE.Vector3(), update: () => undefined }, pivotLimits: { halfWidth: 200, halfDepth: 200, minY: -50, maxY: 100 }, contentBounds: { minX: -200, maxX: 200, minY: 0, maxY: 100, minZ: -200, maxZ: 200 }, cameraTurn: null, needsRender: false } as unknown as ThreeState;
    show(createElement(ViewScrollbars, { threeRef: { current: state } }));
  };

  it.each([["the sketch", () => sketch(() => undefined)], ["the 3D view", view]] as const)("%s: a second finger on the other bar takes nothing over", (_name, mount) => {
    box();
    mount();
    const [across, down] = tracks();
    pointer(across, "pointerdown", 1, 50, 50);
    expect(across.classList.contains("dragging")).toBe(true);
    pointer(down, "pointerdown", 2, 50, 50);
    expect(down.classList.contains("dragging")).toBe(false);
    pointer(down, "pointerup", 2, 50, 50);
    pointer(across, "pointerup", 1, 50, 50);
    expect(tracks().filter((track) => track.classList.contains("dragging"))).toEqual([]);
  });

  it.each([["the sketch", () => sketch(() => undefined)], ["the 3D view", view]] as const)("%s: a drag that lost its pointer does not stay lit when the other bar is taken", (_name, mount) => {
    box();
    mount();
    const [across, down] = tracks();
    pointer(across, "pointerdown", 1, 50, 50);
    held.delete(1);
    pointer(down, "pointerdown", 2, 50, 50);
    expect([across, down].map((track) => track.classList.contains("dragging"))).toEqual([false, true]);
  });

  it("the sketch: an arrow held while the window loses the focus stops sliding", () => {
    vi.useFakeTimers();
    let slides = 0;
    sketch(() => { slides += 1; });
    pointer(host.querySelector(".view-scrollbar-arrow")!, "pointerdown", 1);
    vi.advanceTimersByTime(450);
    expect(slides).toBeGreaterThan(1);
    window.dispatchEvent(new Event("blur"));
    const before = slides;
    vi.advanceTimersByTime(300);
    expect(slides).toBe(before);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("a note in the sketch", () => {
  it("dragged by one finger is put down where that finger lets go", () => {
    const moved: unknown[] = [];
    const note = (id: string, x: number) => ({ id, x, z: 10, text: id, collapsed: true }) as unknown as SketchNote;
    show(createElement(SketchNotes, {
      notes: [note("a", 10), note("b", 30)], numbers: new Map([["a", 1], ["b", 2]]), editingId: null, workspace: DEFAULT_WORKPLANE_WORKSPACE, viewWidth: 800,
      toScreen: (point: { x: number; z: number }) => ({ x: point.x, y: point.z }), toSketch: (event: { clientX: number; clientY: number }) => ({ x: event.clientX, z: event.clientY }),
      onChange: (id: string, patch: unknown) => moved.push([id, patch]), onRemove: () => undefined, onEditingIdChange: () => undefined,
    } as unknown as Parameters<typeof SketchNotes>[0]));
    const [a, b] = Array.from(host.querySelectorAll(".note-pin"));
    pointer(a, "pointerdown", 1, 10, 10);
    pointer(a, "pointermove", 1, 60, 60);
    pointer(b, "pointerdown", 2, 30, 10);
    pointer(b, "pointerup", 2, 30, 10);
    pointer(a, "pointermove", 1, 80, 70);
    pointer(a, "pointerup", 1, 80, 70);
    expect(moved).toEqual([["a", { x: 80, z: 70 }]]);
  });
});

describe("a row of the object list", () => {
  it("is dropped by the finger that dragged it", () => {
    const moved: unknown[][] = [];
    const shape = (id: string): WorkplaneShape => ({ id, name: id, kind: "box", color: "#ff0000", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0 });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const row = this.closest("li[data-shape-id]");
      const top = row ? Array.from(row.parentElement!.children).indexOf(row) * 20 : 0;
      return { top, bottom: top + 20, height: 20, left: 0, right: 200, width: 200, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
    show(createElement(ObjectListPanel, { shapes: ["s0", "s1", "s2", "s3"].map(shape), selectedIds: [], onSelectShape: () => undefined, onToggleLock: () => undefined, onToggleHidden: () => undefined, onMoveShape: (...args: unknown[]) => { moved.push(args); }, onClose: () => undefined }));
    const [first, second] = Array.from(host.querySelectorAll(".outliner-drag-handle"));
    pointer(first, "pointerdown", 1, 0, 5);
    pointer(first, "pointermove", 1, 0, 65);
    pointer(second, "pointerdown", 2, 0, 25);
    pointer(second, "pointerup", 2, 0, 25);
    expect(moved).toEqual([]);
    pointer(first, "pointerup", 1, 0, 65);
    expect(moved).toEqual([["s0", "s3"]]);
  });
});

describe("the favourites in the ribbon", () => {
  const mount = (ids = ["one", "two"]) => {
    const stage = document.createElement("div");
    stage.className = "workplane-stage";
    host.before(stage);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ left: 0, top: 100, width: 800, height: 600, right: 800, bottom: 700, x: 0, y: 100, toJSON: () => ({}) } as DOMRect);
    show(createElement(FavoritesRibbonGroup, { items: ids.map((id) => ({ id, label: id, node: createElement("button", null, id) })), foldBox: null, sectionProps: {} }));
    return stage;
  };

  it("come off it where the first finger lets go, whatever a second one does on the same title", () => {
    forgetFavoriteToolsCache();
    setFavoritesFloating(false);
    const stage = mount();
    const title = host.querySelector(".favorites-section-grip")!;
    pointer(title, "pointerdown", 1, 20, 20);
    pointer(title, "pointerdown", 2, 30, 20);
    pointer(title, "pointerup", 2, 30, 20);
    pointer(title, "pointerup", 1, 300, 300);
    expect(readFavoriteTools().floating).toBe(true);
    setFavoritesFloating(false);
    stage.remove();
  });

  it("one moved by the first finger is put down where that finger lets go, whatever a second one touches", () => {
    vi.useFakeTimers();
    forgetFavoriteToolsCache();
    for (const id of readFavoriteTools().ids) setFavoriteTool(id, false);
    for (const id of ["one", "two", "three"]) setFavoriteTool(id, true);
    expect(readFavoriteTools().ids).toEqual(["one", "two", "three"]);
    const stage = mount(["one", "two", "three"]);
    const [one, two, three] = Array.from(host.querySelectorAll<HTMLElement>(".favorite-slot"));
    const touch = (target: Element, type: string, pointerId: number, clientX: number) => {
      const event = new MouseEvent(type, { bubbles: true, button: 0, clientX });
      Object.defineProperty(event, "pointerId", { value: pointerId });
      Object.defineProperty(event, "pointerType", { value: "touch" });
      act(() => { target.dispatchEvent(event); });
    };
    document.elementFromPoint = () => three;
    try {
      touch(one, "pointerdown", 1, 10);
      act(() => { vi.advanceTimersByTime(TOUCH_HOLD_MS + 1); });
      touch(one, "pointermove", 1, 700);
      touch(two, "pointerdown", 2, 40);
      touch(two, "pointercancel", 2, 40);
      touch(one, "pointerup", 1, 700);
    } finally {
      delete (document as Partial<Document>).elementFromPoint;
    }
    expect(readFavoriteTools().ids).toEqual(["two", "three", "one"]);
    stage.remove();
  });

  it("held by one finger and then another, none is left lifted when both are gone", () => {
    vi.useFakeTimers();
    const stage = mount();
    const [one, two] = Array.from(host.querySelectorAll<HTMLElement>(".favorite-slot"));
    const touch = (target: Element, type: string, pointerId: number) => {
      const event = new MouseEvent(type, { bubbles: true, button: 0 });
      Object.defineProperty(event, "pointerId", { value: pointerId });
      Object.defineProperty(event, "pointerType", { value: "touch" });
      act(() => { target.dispatchEvent(event); });
    };
    touch(one, "pointerdown", 1);
    touch(two, "pointerdown", 2);
    touch(two, "pointerup", 2);
    touch(one, "pointerup", 1);
    act(() => { vi.advanceTimersByTime(TOUCH_HOLD_MS * 2); });
    expect(host.querySelectorAll(".lifted")).toHaveLength(0);
    stage.remove();
  });
});

/*
 * The places jsdom cannot lay out: every drag that notes its pointer asks first whether another one holds it.
 */
describe("every place that begins a drag", () => {
  it.each([
    ["components/WorkplaneViewport.tsx", ["rulerDuplicateDragRef", "noteDragRef", "cornerRulerDragRef", "cornerRulerArmDragRef", "tapePointDragRef", "pivotDragPointerRef"]],
    ["components/workplane/ViewportOverlays.tsx", ["pointCardDrag"]],
    ["components/workplane/ShapeMenuPanel.tsx", ["dragRef"]],
    ["components/workplane/FavoritesBar.tsx", ["resizeRef"]],
  ])("%s", (file, refs) => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src", file), "utf8");
    for (const ref of refs) {
      const begins = [...source.matchAll(new RegExp(`${ref}\\.current = \\{`, "g"))].map((match) => match.index!);
      expect(begins.length, ref).toBeGreaterThan(0);
      for (const begin of begins) expect(source.slice(Math.max(0, begin - 2200), begin), ref).toContain(`dragHeldByAnotherPointer(${ref}.current, event.pointerId)`);
    }
  });
});
