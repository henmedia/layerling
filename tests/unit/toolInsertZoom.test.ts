// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ToolInsertPanel } from "@/components/workplane/ToolInsertPanel";
import { loadTextFonts } from "@/lib/textFonts";
import { picturePixels } from "@/lib/pictureIcon";
import { boxOfRings, normalizeToolInsertSettings, type PocketOutline, type ToolInsertRecord, type ToolInsertSettings } from "@/lib/toolInsert";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/*
 * Zooming in the Tool insert window's picture (Discussion #3084). The picture is 600 pixels wide here, whatever part of it
 * is shown, so a spot on the screen lies elsewhere in the picture once it is zoomed.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/lib/pictureIcon", async (original) => ({ ...(await original<object>()), picturePixels: vi.fn() }));

const SIDE = 600;
/** A photo of a white sheet on a dark table, with a dark tool on it. */
function photo() {
  const width = 320;
  const height = 240;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const paper = x >= 30 && x < 290 && y >= 28 && y < 212;
    const tool = x >= 120 && x < 190 && y >= 90 && y < 130;
    data.set([...(paper && !tool ? [244, 244, 240] : [48, 44, 40]), 255], (y * width + x) * 4);
  }
  return { width, height, data };
}
const cleanups: Array<() => void> = [];
type Matrix = { a: number; b: number; e: number; f: number; inverse: () => Matrix };
beforeAll(async () => {
  await loadTextFonts();
  (globalThis as unknown as { DOMPoint: unknown }).DOMPoint = class {
    constructor(public x = 0, public y = 0) {}
    matrixTransform({ a, e, f }: Matrix) { return { x: this.x * a + e, y: this.y * a + f }; }
  };
  (SVGSVGElement.prototype as unknown as { getScreenCTM: unknown }).getScreenCTM = function (this: SVGSVGElement) {
    const [left, top, width] = this.getAttribute("viewBox")!.split(" ").map(Number);
    const a = SIDE / width;
    return { a, b: 0, e: -left * a, f: -top * a, inverse: () => ({ a: 1 / a, b: 0, e: left, f: top }) };
  };
});
afterEach(() => { while (cleanups.length) cleanups.pop()!(); });

const rect = (x: number, y: number, width: number, height: number) => ({ nodes: [[x, y], [x + width, y], [x + width, y + height], [x, y + height]].map(([px, py]) => ({ x: px, y: py, corner: true })) });
const recordOf = (settings: Partial<ToolInsertSettings> = {}): ToolInsertRecord => {
  const rings = [rect(20, 20, 60, 40), rect(120, 20, 40, 40)];
  return { settings: normalizeToolInsertSettings(settings), pockets: { rings, box: boxOfRings(rings) } };
};

function mount(settings: Partial<ToolInsertSettings> = {}) {
  const create = vi.fn<(outline: PocketOutline, settings: ToolInsertSettings) => Promise<string>>(async () => "insert-1");
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(createElement(ToolInsertPanel, { workspace: DEFAULT_WORKPLANE_WORKSPACE, projectId: "zoom", editing: { id: "insert-x", record: recordOf(settings) }, onClose: () => {}, onCreate: create })));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return { host, create };
}
const find = <T extends Element = HTMLElement>(id: string) => document.querySelector<T & HTMLElement>(`[data-testid="${id}"]`)!;
const click = (id: string) => act(() => { find(id).click(); });
const picture = () => find<SVGSVGElement>("tool-insert-pockets");
const viewBox = () => picture().getAttribute("viewBox")!.split(" ").map(Number);
/** Where a spot of the picture is on the screen now. */
const at = (x: number, y: number): [number, number] => {
  const [left, top, width] = viewBox();
  return [((x - left) * SIDE) / width, ((y - top) * SIDE) / width];
};
const grips = () => document.querySelectorAll('[data-testid="tool-insert-grip"]');

type Init = { id?: number; pointerType?: string; isPrimary?: boolean; button?: number; ctrlKey?: boolean };
function pointer(type: string, [x, y]: [number, number], init: Init = {}, target: Element = document.querySelector(".tool-insert-ground")!) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: init.button ?? 0, ctrlKey: init.ctrlKey, clientX: x, clientY: y });
  Object.defineProperty(event, "pointerId", { value: init.id ?? 1 });
  Object.defineProperty(event, "pointerType", { value: init.pointerType ?? "mouse" });
  Object.defineProperty(event, "isPrimary", { value: init.isPrimary ?? true });
  act(() => { target.dispatchEvent(event); });
}
const finger = (type: string, id: number, spot: [number, number], target?: Element) => pointer(type, spot, { id, pointerType: "touch", isPrimary: id === 1 }, target);
function wheel(deltaY: number, [x, y]: [number, number], init: WheelEventInit = {}) {
  const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY, clientX: x, clientY: y, ...init });
  act(() => { picture().dispatchEvent(event); });
  return event.defaultPrevented;
}
async function madeRings(create: ReturnType<typeof mount>["create"]) {
  await act(async () => { find("tool-insert-ok").click(); await Promise.resolve(); });
  return create.mock.calls[create.mock.calls.length - 1][0].rings.map((ring) => ring.nodes.map(({ x, y }) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]));
}

async function choosePhoto() {
  vi.mocked(picturePixels).mockResolvedValueOnce(photo());
  const input = find<HTMLInputElement>("tool-insert-file");
  Object.defineProperty(input, "files", { value: [new File(["photo"], "tools.png", { type: "image/png" })], configurable: true });
  await act(async () => { input.dispatchEvent(new Event("change", { bubbles: true })); await Promise.resolve(); await Promise.resolve(); });
  act(() => { [...document.querySelectorAll<HTMLElement>('[role="radio"]')].find((button) => button.textContent === "Photo")!.click(); });
}

describe("zooming in the picture of the tools", () => {
  it("zooms with the wheel at the pointer, and lets the wheel scroll the window where there is nothing to zoom out of", () => {
    mount();
    const before = viewBox();
    expect(wheel(100, [300, 100])).toBe(false);
    expect(viewBox()).toEqual(before);
    const spot = at(80, 20);
    for (let step = 0; step < 8; step += 1) expect(wheel(-100, spot)).toBe(true);
    expect(viewBox()[2]).toBeLessThan(before[2] * 0.6);
    expect(at(80, 20)[0]).toBeCloseTo(spot[0], 6);
    expect(at(80, 20)[1]).toBeCloseTo(spot[1], 6);
    for (let step = 0; step < 8; step += 1) expect(wheel(100, spot)).toBe(true);
    expect(viewBox()).toEqual(before);
    // A trackpad's pinch comes with Ctrl: it would zoom the whole page.
    expect(wheel(100, spot, { ctrlKey: true })).toBe(true);
  });

  it("keeps the window from scrolling after what moves in the picture", () => {
    const css = readFileSync(resolve(process.cwd(), "apps/web/src/app/globals.css"), "utf8");
    expect(/\.tool-insert-panel \.tool-insert-preview \{[^}]*\}/.exec(css)![0]).toContain("overflow-anchor: none");
  });

  it("zooms with the buttons, also in the large picture, which shows the same part", () => {
    mount();
    const before = viewBox();
    expect(find<HTMLButtonElement>("tool-insert-zoom-out").disabled).toBe(true);
    click("tool-insert-zoom-in");
    click("tool-insert-zoom-in");
    const zoomed = viewBox();
    expect(zoomed[2]).toBeCloseTo(before[2] / 2.25);
    click("tool-insert-enlarge");
    expect(document.querySelectorAll('[data-testid="tool-insert-zoom-in"]')).toHaveLength(1);
    expect(viewBox()).toEqual(zoomed);
    wheel(-100, [300, 100]);
    expect(viewBox()[2]).toBeLessThan(zoomed[2]);
    click("tool-insert-shrink");
    click("tool-insert-zoom-whole");
    expect(viewBox()).toEqual(before);
    for (let step = 0; step < 9; step += 1) click("tool-insert-zoom-in");
    expect(find<HTMLButtonElement>("tool-insert-zoom-in").disabled).toBe(true);
  });

  it("takes points that lie close together one by one once zoomed in, with points as large on the screen as before", async () => {
    const { create } = mount();
    click("tool-insert-click-outline");
    const pixels = () => (Number(/a([\d.]+) /.exec(find("tool-insert-outline-points").getAttribute("d")!)![1]) * SIDE) / viewBox()[2];
    const drawn = pixels();
    const corner = at(80, 20);
    for (let step = 0; step < 14; step += 1) wheel(-100, corner);
    expect(pixels()).toBeCloseTo(drawn, 0);
    pointer("pointerdown", at(80, 20));
    pointer("pointermove", at(80.5, 20.5));
    pointer("pointermove", at(81, 21));
    pointer("pointerup", at(81, 21));
    expect((await madeRings(create))[0][1]).toEqual([81, 21]);
  });

  it("moves the picture with the right and the middle button and with Ctrl, and sets no recess with them", () => {
    mount();
    const still = viewBox();
    pointer("pointerdown", [300, 100], { button: 2 });
    pointer("pointermove", [250, 100], { button: 2 });
    pointer("pointerup", [250, 100], { button: 2 });
    expect(viewBox()).toEqual(still);
    click("tool-insert-zoom-in");
    click("tool-insert-zoom-in");
    for (const init of [{ button: 2 }, { button: 1 }, { button: 0, ctrlKey: true }]) {
      const before = viewBox();
      pointer("pointerdown", [300, 100], init);
      pointer("pointermove", [290, 95], init);
      pointer("pointermove", [280, 90], init);
      expect(picture().classList.contains("panning")).toBe(true);
      pointer("pointerup", [280, 90], init);
      expect(picture().classList.contains("panning")).toBe(false);
      expect(viewBox()[0]).toBeCloseTo(before[0] + (20 * before[2]) / SIDE);
      expect(viewBox()[1]).toBeCloseTo(before[1] + (10 * before[2]) / SIDE);
      pointer("pointermove", [200, 50]);
      expect(viewBox()[0]).toBeCloseTo(before[0] + (20 * before[2]) / SIDE);
    }
    expect(grips()).toHaveLength(0);
    const menu = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    act(() => { picture().dispatchEvent(menu); });
    expect(menu.defaultPrevented).toBe(true);
  });

  it("opens no browser menu where the right button is let go beside the picture, and only then", () => {
    mount();
    const menuBeside = () => {
      const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 });
      document.body.dispatchEvent(event);
      return !event.defaultPrevented;
    };
    click("tool-insert-zoom-in");
    pointer("pointerdown", [300, 100], { button: 2 });
    pointer("pointermove", [900, 100], { button: 2 });
    pointer("pointerup", [900, 100], { button: 2 });
    expect(menuBeside()).toBe(false);
    expect(menuBeside()).toBe(true);
    // Without a menu, as on a Mac where it came with the press, the next press ends the wait.
    pointer("pointerdown", [300, 100], { button: 2 });
    pointer("pointerup", [300, 100], { button: 2 });
    pointer("pointerdown", [10, 10], {}, document.body);
    expect(menuBeside()).toBe(true);
  });

  it("moves the picture where a press takes hold of nothing, while outlines are changed or pockets taken out", async () => {
    const { create } = mount();
    click("tool-insert-zoom-in");
    for (const mode of ["outline", "pocket"]) {
      click(`tool-insert-click-${mode}`);
      const before = viewBox();
      const from = at(100, 40);
      pointer("pointerdown", from);
      pointer("pointermove", [from[0] - 15, from[1]]);
      pointer("pointerup", [from[0] - 15, from[1]]);
      expect(viewBox()[0]).toBeCloseTo(before[0] + (15 * before[2]) / SIDE);
    }
    expect((await madeRings(create))).toHaveLength(2);
  });
});

describe("the picture's own presses and the zoom", () => {
  it("does nothing with Ctrl and the left button while the whole picture is shown", () => {
    mount({ grips: [{ id: "grip-1", x: 50, y: 40 }] });
    const press = (spot: [number, number], target?: Element) => {
      pointer("pointerdown", spot, { ctrlKey: true }, target);
      pointer("pointerup", spot, { ctrlKey: true }, target);
    };
    press(at(100, 40));
    press(at(50, 40), grips()[0]);
    expect(grips()).toHaveLength(1);
    click("tool-insert-click-pocket");
    press(at(30, 30));
    expect(document.querySelector('[data-testid="tool-insert-pocket-dropped"]')).toBeNull();
  });

  it("draws no recess where the pointer was before the wheel zoomed", () => {
    mount();
    pointer("pointermove", at(100, 40));
    expect(find("tool-insert-grip-ghost")).not.toBeNull();
    wheel(-100, at(100, 40));
    expect(find("tool-insert-grip-ghost")).toBeNull();
  });
});

describe("the photo with the sheet's corners", () => {
  const sheet = () => find<SVGSVGElement>("tool-insert-sheet");
  const box = () => sheet().getAttribute("viewBox")!.split(" ").map(Number);
  const corners = () => [...document.querySelectorAll(".tool-insert-corner")];
  const spotOf = (corner: Element): [number, number] => {
    const [left, top, width] = box();
    return [((Number(corner.getAttribute("cx")) - left) * SIDE) / width, ((Number(corner.getAttribute("cy")) - top) * SIDE) / width];
  };
  const by = ([x, y]: [number, number], dx: number, dy: number): [number, number] => [x + dx, y + dy];

  it("is zoomed and moved like the pockets, with corners as large on the screen as before", async () => {
    mount();
    await choosePhoto();
    const whole = box();
    const radius = () => (Number(corners()[0].getAttribute("r")) * SIDE) / box()[2];
    const before = radius();
    click("tool-insert-zoom-in");
    click("tool-insert-zoom-in");
    expect(radius()).toBeCloseTo(before);
    const zoomed = box();
    pointer("pointerdown", [300, 200], {}, sheet());
    pointer("pointermove", [280, 200], {}, sheet());
    pointer("pointerup", [280, 200], {}, sheet());
    expect(box()[0]).toBeCloseTo(zoomed[0] + (20 * zoomed[2]) / SIDE);
    // A corner dragged goes with the pointer, and the picture stays.
    const still = box();
    const from = spotOf(corners()[0]);
    const cx = Number(corners()[0].getAttribute("cx"));
    pointer("pointerdown", from, {}, corners()[0]);
    pointer("pointermove", by(from, 30, 0), {}, corners()[0]);
    pointer("pointerup", by(from, 30, 0), {}, corners()[0]);
    expect(box()).toEqual(still);
    expect(Number(corners()[0].getAttribute("cx"))).toBeCloseTo(cx + (30 * still[2]) / SIDE);
    click("tool-insert-zoom-whole");
    expect(box()).toEqual(whole);
  });

  it("lets go of a corner being dragged when the large picture is closed", async () => {
    mount();
    await choosePhoto();
    click("tool-insert-enlarge");
    const corner = () => document.querySelector<SVGCircleElement>(".tool-insert-corner")!;
    const place = () => [corner().getAttribute("cx"), corner().getAttribute("cy")];
    pointer("pointerdown", [100, 100], {}, corner());
    click("tool-insert-shrink");
    const before = place();
    pointer("pointermove", [300, 200], {}, find("tool-insert-sheet"));
    expect(place()).toEqual(before);
  });

  it("keeps a corner being dragged when a second finger comes and goes, and makes a pinch of two resting ones", async () => {
    mount();
    await choosePhoto();
    const whole = box();
    const corner = corners()[0];
    const from = spotOf(corner);
    const cx = Number(corner.getAttribute("cx"));
    finger("pointerdown", 1, from, corner);
    finger("pointermove", 1, by(from, 20, 0), corner);
    finger("pointerdown", 2, [400, 200], sheet());
    finger("pointermove", 2, [450, 200], sheet());
    finger("pointerup", 2, [450, 200], sheet());
    finger("pointermove", 1, by(from, 40, 0), corner);
    finger("pointerup", 1, by(from, 40, 0), corner);
    expect(box()).toEqual(whole);
    const moved = Number(corner.getAttribute("cx"));
    expect(moved).toBeCloseTo(cx + (40 * whole[2]) / SIDE);

    const pressed = spotOf(corner);
    finger("pointerdown", 1, pressed, corner);
    finger("pointerdown", 2, by(pressed, 100, 0), sheet());
    finger("pointermove", 2, by(pressed, 200, 0), sheet());
    finger("pointerup", 1, pressed, corner);
    finger("pointerup", 2, by(pressed, 200, 0), sheet());
    expect(box()[2]).toBeCloseTo(whole[2] / 2);
    expect(Number(corner.getAttribute("cx"))).toBeCloseTo(moved);
  });
});

describe("two fingers in the picture of the tools", () => {
  it("zoom and move it, and take back what the first finger set", () => {
    mount();
    const before = viewBox();
    finger("pointerdown", 1, [250, 80]);
    expect(grips()).toHaveLength(1);
    // The second finger on the very recess the first one set, which is taken back: the picture holds both fingers.
    const captured: number[] = [];
    (picture() as unknown as { setPointerCapture: (id: number) => void }).setPointerCapture = (id) => { captured.push(id); };
    finger("pointerdown", 2, [350, 80], grips()[0]);
    expect(grips()).toHaveLength(0);
    expect(captured).toEqual([1, 2]);
    const middle = [before[0] + before[2] / 2, before[1] + (80 * before[2]) / SIDE];
    finger("pointermove", 1, [200, 80]);
    finger("pointermove", 2, [400, 80]);
    expect(viewBox()[2]).toBeCloseTo(before[2] / 2);
    expect(at(middle[0], middle[1])[0]).toBeCloseTo(300);
    // Both fingers 30 pixels to the left: the picture goes along.
    finger("pointermove", 1, [170, 80]);
    finger("pointermove", 2, [370, 80]);
    expect(at(middle[0], middle[1])[0]).toBeCloseTo(270);
    const zoomed = viewBox();
    finger("pointerup", 2, [370, 80]);
    finger("pointermove", 1, [100, 20]);
    finger("pointerup", 1, [100, 20]);
    expect(viewBox()).toEqual(zoomed);
    expect(grips()).toHaveLength(0);
    // One finger alone sets a recess again.
    finger("pointerdown", 1, [300, 80]);
    finger("pointerup", 1, [300, 80]);
    expect(grips()).toHaveLength(1);
  });

  it("put back a pocket the first one took out, a recess and a point it pressed", async () => {
    const { create } = mount({ grips: [{ id: "grip-1", x: 50, y: 40 }] });
    const pinch = (spot: [number, number], target?: Element) => {
      finger("pointerdown", 1, spot, target);
      finger("pointerdown", 2, [spot[0] + 100, spot[1]]);
      finger("pointermove", 2, [spot[0] + 120, spot[1]]);
      finger("pointerup", 1, spot, target);
      finger("pointerup", 2, [spot[0] + 120, spot[1]]);
    };
    pinch(at(50, 40), grips()[0]);
    expect(grips()).toHaveLength(1);
    click("tool-insert-click-pocket");
    pinch(at(30, 30));
    expect(document.querySelector('[data-testid="tool-insert-pocket-dropped"]')).toBeNull();
    click("tool-insert-click-outline");
    pinch(at(80, 20));
    pinch(at(50, 20));
    expect(await madeRings(create)).toEqual([[[20, 20], [80, 20], [80, 60], [20, 60]], [[120, 20], [160, 20], [160, 60], [120, 60]]]);
    expect(document.querySelector('[data-testid="tool-insert-outline-undo"]')).toBeNull();
  });

  it("leave a recess alone that the first one is already dragging", () => {
    mount({ grips: [{ id: "grip-1", x: 50, y: 40 }] });
    const before = viewBox();
    finger("pointerdown", 1, at(50, 40), grips()[0]);
    finger("pointermove", 1, at(60, 40), grips()[0]);
    finger("pointerdown", 2, [500, 80]);
    finger("pointermove", 2, [550, 80]);
    finger("pointermove", 1, at(70, 40), grips()[0]);
    finger("pointerup", 2, [550, 80]);
    finger("pointerup", 1, at(70, 40), grips()[0]);
    expect(viewBox()).toEqual(before);
    expect(Number(grips()[0].getAttribute("cx"))).toBeCloseTo(70, 0);
  });

  it("take the capture from what the first one pressed without ending its drag as if it were let go", async () => {
    // As a browser that says at once that a finger's capture has moved from what it pressed to the picture.
    const moveCapture = (svg: Element, pressed: Element) => {
      (svg as unknown as { setPointerCapture: (id: number) => void }).setPointerCapture = (id) => {
        const event = new MouseEvent("lostpointercapture", { bubbles: true });
        Object.defineProperty(event, "pointerId", { value: id });
        Object.defineProperty(event, "isPrimary", { value: id === 1 });
        pressed.dispatchEvent(event);
      };
    };
    const { create } = mount();
    click("tool-insert-click-outline");
    const ground = document.querySelector(".tool-insert-ground")!;
    // On the line between two points, where the press sets a new one.
    const line = at(50, 20);
    finger("pointerdown", 1, line);
    moveCapture(picture(), ground);
    finger("pointerdown", 2, [line[0] + 100, line[1]]);
    finger("pointerup", 1, line);
    finger("pointerup", 2, [line[0] + 100, line[1]]);
    expect(find("tool-insert-outline-undo")).toBeNull();
    expect((await madeRings(create))[0]).toHaveLength(4);

    await choosePhoto();
    const corner = document.querySelector(".tool-insert-corner")!;
    const cx = corner.getAttribute("cx");
    const [left, top, width] = find("tool-insert-sheet").getAttribute("viewBox")!.split(" ").map(Number);
    const spot: [number, number] = [((Number(cx) - left) * SIDE) / width, ((Number(corner.getAttribute("cy")) - top) * SIDE) / width];
    finger("pointerdown", 1, spot, corner);
    finger("pointermove", 1, [spot[0] + 3, spot[1]], corner);
    moveCapture(find("tool-insert-sheet"), corner);
    finger("pointerdown", 2, [spot[0] + 100, spot[1]], find("tool-insert-sheet"));
    finger("pointerup", 1, [spot[0] + 3, spot[1]], corner);
    finger("pointerup", 2, [spot[0] + 100, spot[1]], find("tool-insert-sheet"));
    expect(corner.getAttribute("cx")).toBe(cx);
  });
});
