// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VaseDrawingWindow } from "@/components/workplane/VaseDrawingWindow";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { sketchSheetColors } from "@/lib/sketchSheetColors";
import { profileEditor, sectionEditor, twistEditor } from "@/lib/vase/vase-editors.mjs";
import { dropVases } from "@/lib/vaseDraft";
import { normalizeVaseSettings } from "@/lib/vaseSettings";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { CustomSnapGrid, WorkplaneShape } from "@/types/layerling";

/**
 * The vase's drawing window stands beside the sketch and looks like it (Discussion #3091): the view's buttons at the
 * top left, the snap grid field at the bottom right, the sheet's colours, and sliders for the object in a photo.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// jsdom has no ResizeObserver, no pointer capture and no screen matrix: 1 px is 1 mm here, y upwards.
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
(Element.prototype as unknown as { setPointerCapture: () => void }).setPointerCapture = () => {};
(SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => ({ inverse: () => ({}) });
(globalThis as { DOMPoint?: unknown }).DOMPoint = class {
  constructor(public x: number, public y: number) {}
  matrixTransform() { return { x: this.x, y: -this.y }; }
};

function pointer(type: string, target: Element, x: number, y: number) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: -y });
  Object.defineProperty(event, "pointerId", { value: 1 });
  target.dispatchEvent(event);
}

const DRAWN = { height: 100, diameter: 100, profile: "gezeichnet", profilePoints: [[0, 0.6], [0.5, 1], [1, 0.5]] };

function board(editor: typeof profileEditor, settings: Record<string, unknown>, step = 0) {
  let value = normalizeVaseSettings(settings);
  const changes: { patch: Record<string, unknown>; draft: boolean }[] = [];
  const snap = { step };
  const b = editor({
    get: () => value,
    set: (patch: Record<string, unknown>, options?: { draft?: boolean }) => {
      value = { ...value, ...patch };
      changes.push({ patch, draft: Boolean(options?.draft) });
      b.render();
    },
    snap: () => snap.step,
    tr: (key: string) => key,
    locale: "en",
  });
  document.body.append(b.el);
  b.fit();
  const svg = b.el.querySelector<SVGSVGElement>(".vz-board > svg")!;
  const spot = (i: number) => {
    const hit = svg.querySelectorAll(".vz-hit")[i];
    return [Number(hit.getAttribute("cx")), Number(hit.getAttribute("cy"))];
  };
  const drag = (i: number, x: number, y: number) => {
    pointer("pointerdown", svg.querySelectorAll(".vz-hit")[i], ...(spot(i) as [number, number]));
    pointer("pointermove", svg, x, y);
    pointer("pointerup", svg, x, y);
  };
  const row = (label: string) => [...b.el.querySelectorAll<HTMLElement>(".range-property")].find((el) => el.querySelector(".range-property-name")!.textContent === label)!;
  const slider = (label: string) => row(label).querySelector<HTMLInputElement>('input[type="range"]')!;
  const number = (label: string) => row(label).querySelector<HTMLInputElement>('input[type="text"]')!;
  const slide = (label: string, to: number) => {
    slider(label).value = String(to);
    slider(label).dispatchEvent(new Event("input", { bubbles: true }));
  };
  return { b, svg, snap, spot, drag, slider, number, slide, changes, value: () => value };
}

afterEach(() => {
  dropVases(true);
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the vase's sheet looks like the sketch's (Discussion #3091)", () => {
  it("has the view's buttons in the sketch's order, with signs and names, and no snap button among them", () => {
    for (const editor of [profileEditor, sectionEditor, twistEditor]) {
      const buttons = [...board(editor, DRAWN).b.el.querySelectorAll(".vz-zoom button")];
      expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual(["vaseDraw.fit", "vaseDraw.zoomIn", "vaseDraw.zoomOut"]);
      expect(buttons.every((button) => button.querySelector("svg path"))).toBe(true);
    }
  });

  it("draws the revolve axis up the whole board, wherever the view stands", () => {
    const { b, svg } = board(profileEditor, DRAWN);
    b.el.querySelector<HTMLButtonElement>('[aria-label="vaseDraw.zoomOut"]')!.click();
    const [, top, , height] = svg.getAttribute("viewBox")!.split(" ").map(Number);
    const axis = svg.querySelector(".vz-revolve")!;
    expect(Number(axis.getAttribute("y2"))).toBeCloseTo(-top, 6);
    expect(Number(axis.getAttribute("y1"))).toBeCloseTo(-(top + height), 6);
    expect(svg.querySelector(".vz-revolve-label")!.textContent).toBe("sketch.revolveAxis");
    expect(board(sectionEditor, DRAWN).svg.querySelector(".vz-revolve")).toBeNull();
  });

  it("keeps the points of a narrow board clear of the view's buttons, and a wide one centred", () => {
    let width = 340;
    vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(() => width);
    vi.spyOn(Element.prototype, "clientHeight", "get").mockImplementation(() => 500);
    const flat = { ...DRAWN, height: 40, diameter: 200 };
    const left = (svg: SVGSVGElement, x: number) => {
      const [x0, , w] = svg.getAttribute("viewBox")!.split(" ").map(Number);
      return ((x - x0) / w) * width;
    };
    const narrow = board(profileEditor, flat);
    expect(left(narrow.svg, narrow.spot(1)[0])).toBeGreaterThanOrEqual(62);
    expect(left(narrow.svg, 100)).toBeLessThan(width);
    width = 900;
    const wide = board(profileEditor, flat);
    expect(left(wide.svg, 0)).toBeCloseTo(450, 3);
  });

  it("takes the colours picked for the sketch in the settings, and none that were not changed", () => {
    expect(sketchSheetColors(DEFAULT_WORKPLANE_WORKSPACE)).toEqual({});
    expect(sketchSheetColors({ ...DEFAULT_WORKPLANE_WORKSPACE, sketchPlateColor: "#ddeeff", sketchGridColor: "#0088cc", sketchGridMajorColor: "#112233" })).toEqual({
      "--sketch-plate": "#ddeeff",
      "--sketch-grid-minor": "color-mix(in srgb, #0088cc 46%, transparent)",
      "--sketch-grid-major": "#112233",
      "--sketch-grid-axis": "#0088cc",
    });
  });
});

describe("points snap to the step of the snap grid field (Discussion #3091)", () => {
  it("snaps a dragged point to the step, and leaves it free when off", () => {
    const { drag, spot, snap } = board(profileEditor, DRAWN, 5);
    drag(1, -43.7, 61.8);
    expect(spot(1)[0]).toBeCloseTo(-45, 6);
    expect(spot(1)[1]).toBeCloseTo(60, 6);
    snap.step = 0.25;
    drag(1, -43.7, 61.8);
    expect(spot(1)[0]).toBeCloseTo(-43.75, 6);
    expect(spot(1)[1]).toBeCloseTo(61.75, 6);
    snap.step = 0;
    drag(1, -43.7, 61.8);
    expect(spot(1)[0]).toBeCloseTo(-43.7, 6);
    expect(spot(1)[1]).toBeCloseTo(61.8, 6);
  });

  it("snaps the selected point's sliders as well", () => {
    const { drag, spot, slide } = board(profileEditor, DRAWN, 5);
    drag(1, -45, 60);
    slide("vaseDraw.height", 72.4);
    expect(spot(1)[1]).toBeCloseTo(70, 6);
  });

  it("snaps the twist's angle to whole degrees and its height to the step", () => {
    const { drag, value } = board(twistEditor, { ...DRAWN, twistMode: "kurve", twistPoints: [[0, 0], [0.5, 40], [1, 90]] }, 5);
    drag(1, 21.37, 52.9);
    const point = value().twistPoints![1] as number[];
    expect(point[0]).toBeCloseTo(0.55, 6);
    expect(point[1]).not.toBe(40);
    expect(point[1]).toBeCloseTo(Math.round(point[1]), 6);
  });
});

describe("the photo's object has sliders for its size (Discussion #3091)", () => {
  beforeEach(() => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:photo");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.stubGlobal("Image", class {
      naturalWidth = 200;
      naturalHeight = 300;
      onload: (() => void) | null = null;
      set src(_value: string) { queueMicrotask(() => this.onload?.()); }
    });
    // A dark body, 80 x 200 pixels, before a light wall.
    const data = new Uint8ClampedArray(200 * 300 * 4).fill(235);
    for (let y = 60; y < 260; y += 1) for (let x = 60; x < 140; x += 1) data.set([30, 60, 80, 255], (y * 200 + x) * 4);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage() {}, getImageData: () => ({ data }) } as unknown as null);
  });

  async function pickPhoto(el: HTMLElement) {
    const input = el.querySelector<HTMLInputElement>('input[type="file"][accept="image/*"]')!;
    Object.defineProperty(input, "files", { value: [new File(["photo"], "vase.png", { type: "image/png" })], configurable: true });
    input.dispatchEvent(new Event("change"));
    await Promise.resolve();
  }

  it("shows the vase's measures, within the vase's limits, with room to grow", () => {
    const { slider, number } = board(profileEditor, DRAWN);
    expect([slider("vaseDraw.objectHeight").min, slider("vaseDraw.objectHeight").max, slider("vaseDraw.objectHeight").value]).toEqual(["20", "150", "100"]);
    expect([slider("vaseDraw.objectWidth").min, slider("vaseDraw.objectWidth").value]).toEqual(["10", "100"]);
    expect(number("vaseDraw.objectHeight").value).toBe("100");
    expect(slider("vaseDraw.objectHeight").getAttribute("aria-label")).toBe("vaseDraw.objectHeight");
    const largest = board(profileEditor, { ...DRAWN, height: 400, diameter: 300 });
    expect([largest.slider("vaseDraw.objectHeight").max, largest.slider("vaseDraw.objectWidth").max]).toEqual(["400", "300"]);
  });

  it("only keeps the measure for later while there is no photo", () => {
    const { slide, slider, number, changes } = board(profileEditor, DRAWN);
    slide("vaseDraw.objectHeight", 120);
    slider("vaseDraw.objectHeight").dispatchEvent(new Event("change"));
    expect(number("vaseDraw.objectHeight").value).toBe("120");
    expect(changes).toEqual([]);
  });

  it("takes photo and vase along roughly while it is dragged, and once finely when it is let go", async () => {
    const { b, slide, slider, changes, value } = board(profileEditor, DRAWN);
    await pickPhoto(b.el);
    expect(b.el.querySelector("image")).not.toBeNull();
    const tall = () => Number(b.el.querySelector("image")!.getAttribute("height"));
    const before = tall();
    changes.length = 0;
    slide("vaseDraw.objectHeight", 120);
    slide("vaseDraw.objectHeight", 125);
    expect(changes.map((change) => change.draft)).toEqual([true, true]);
    expect(value().height).toBe(125);
    expect(value().diameter).toBe(100);
    expect(tall()).toBeCloseTo(before * 1.25, 1);
    slider("vaseDraw.objectHeight").dispatchEvent(new Event("pointerup"));
    slider("vaseDraw.objectHeight").dispatchEvent(new Event("change"));
    expect(changes.filter((change) => !change.draft)).toHaveLength(1);
    expect(value().height).toBe(125);
    b.dispose();
  });
});

describe("the window's snap grid field (Discussion #3091)", () => {
  let root: Root | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    root = null;
  });

  it("stands beside Done, starts off, and its open menu takes Escape before the window does", () => {
    const shape = makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "vase")!, { x: 0, z: 0 }) as WorkplaneShape;
    const onClose = vi.fn();
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const workspace = { ...DEFAULT_WORKPLANE_WORKSPACE, sketchPlateColor: "#ddeeff", customSnapGrids: [{ size: 3, name: "Rib" }] as CustomSnapGrid[] };
    act(() => root!.render(createElement(VaseDrawingWindow, { shape, workspace, disabled: false, onUpdate: () => {}, onClose })));
    const panel = document.querySelector<HTMLElement>(".vase-drawing-window")!;
    const field = panel.querySelector<HTMLButtonElement>(".edge-modifier-footer .snap-select")!;
    const escape = () => act(() => { field.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    expect(field.textContent).toBe("Off");
    expect(panel.querySelector<HTMLElement>(".vase-drawing")!.style.getPropertyValue("--sketch-plate")).toBe("#ddeeff");

    act(() => field.click());
    expect(document.querySelector(".snap-menu")).not.toBeNull();
    escape();
    expect(document.querySelector(".snap-menu")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    // A press beside the menu closes it, one in it does not.
    const press = (target: Element) => act(() => { target.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true })); });
    for (const outside of [".edge-modifier-header", ".vz-board > svg"]) {
      act(() => field.click());
      press(document.querySelector(".snap-menu button")!);
      expect(document.querySelector(".snap-menu")).not.toBeNull();
      press(panel.querySelector(outside)!);
      expect(document.querySelector(".snap-menu")).toBeNull();
    }

    act(() => field.click());
    act(() => [...document.querySelectorAll<HTMLButtonElement>(".snap-menu button")].find((button) => /^5\.0 mm$/.test(button.textContent!))!.click());
    expect(field.textContent).toBe("5.0 mm");
    expect(document.activeElement).toBe(panel);
    escape();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
