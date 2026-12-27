// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ToolInsertPanel } from "@/components/workplane/ToolInsertPanel";
import { loadTextFonts } from "@/lib/textFonts";
import { boxOfRings, normalizeToolInsertSettings, pocketContains, type PocketOutline, type ToolInsertRecord, type ToolInsertSettings } from "@/lib/toolInsert";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/* The tool insert window's outlines changed by hand in the picture (Discussion #2427): one pixel is one millimetre here. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
beforeAll(async () => {
  await loadTextFonts();
  (globalThis as unknown as { DOMPoint: unknown }).DOMPoint = class {
    constructor(public x = 0, public y = 0) {}
    matrixTransform() { return { x: this.x, y: this.y }; }
  };
  (SVGSVGElement.prototype as unknown as { getScreenCTM: unknown }).getScreenCTM = () => ({ a: 1, b: 0, inverse: () => ({}) });
});
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.useRealTimers();
});

const rect = (x: number, y: number, width: number, height: number) => ({ nodes: [[x, y], [x + width, y], [x + width, y + height], [x, y + height]].map(([px, py]) => ({ x: px, y: py, corner: true })) });
const recordOf = (settings: Partial<ToolInsertSettings> = {}): ToolInsertRecord => {
  const rings = [rect(20, 20, 60, 40), rect(120, 20, 40, 40)];
  return { settings: normalizeToolInsertSettings(settings), pockets: { rings, box: boxOfRings(rings) } };
};
const onCreate = () => vi.fn<(outline: PocketOutline, settings: ToolInsertSettings) => Promise<string>>(async () => "insert-1");

function mount(create: ReturnType<typeof onCreate>, editing: { id: string; record: ToolInsertRecord } | null) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(createElement(ToolInsertPanel, { workspace: DEFAULT_WORKPLANE_WORKSPACE, projectId: "outlines", editing, onClose: () => {}, onCreate: create })));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}
const find = <T extends Element = HTMLElement>(host: HTMLElement, id: string) => host.querySelector<T & HTMLElement>(`[data-testid="${id}"]`);
const click = (host: HTMLElement, id: string) => act(() => { find(host, id)!.click(); });
const ok = (host: HTMLElement) => find<HTMLButtonElement>(host, "tool-insert-ok")!;

function pointer(host: HTMLElement, type: string, x: number, y: number, init: { pointerType?: string; isPrimary?: boolean; button?: number } = {}) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: init.button ?? 0, clientX: x, clientY: y });
  Object.defineProperty(event, "pointerId", { value: 1 });
  Object.defineProperty(event, "pointerType", { value: init.pointerType ?? "mouse" });
  Object.defineProperty(event, "isPrimary", { value: init.isPrimary ?? true });
  act(() => { host.querySelector(".tool-insert-ground")!.dispatchEvent(event); });
}
function drag(host: HTMLElement, from: [number, number], to: [number, number], end = "pointerup") {
  pointer(host, "pointerdown", ...from);
  pointer(host, "pointermove", (from[0] + to[0]) / 2, (from[1] + to[1]) / 2);
  pointer(host, "pointermove", ...to);
  pointer(host, end, ...to);
}
async function made(host: HTMLElement, create: ReturnType<typeof onCreate>) {
  await act(async () => { ok(host).click(); await Promise.resolve(); });
  const [outline, settings] = create.mock.calls[create.mock.calls.length - 1];
  return { rings: outline.rings.map((ring) => ring.nodes.map(({ x, y }) => [x, y])), outline, settings };
}

const LEFT = [[20, 20], [80, 20], [80, 60], [20, 60]];
const RIGHT = [[120, 20], [160, 20], [160, 60], [120, 60]];

describe("changing a pocket's outline in the picture", () => {
  it("moves a point, sets one on the line and takes one out, and takes each step back", async () => {
    const create = onCreate();
    const host = mount(create, { id: "insert-x", record: recordOf() });
    expect(find(host, "tool-insert-outline-points")).toBeNull();
    click(host, "tool-insert-click-outline");
    expect(find(host, "tool-insert-outline-points")).not.toBeNull();
    expect(find(host, "tool-insert-outline-undo")).toBeNull();

    // Taken 2 mm beside the point: it moves by as much as the pointer, not onto it.
    drag(host, [82, 20], [92, 25]);
    expect((await made(host, create)).rings).toEqual([[[20, 20], [90, 25], [80, 60], [20, 60]], RIGHT]);
    // The line pressed and dragged on at once.
    drag(host, [50, 60], [50, 65]);
    expect((await made(host, create)).rings[0]).toEqual([[20, 20], [90, 25], [80, 60], [50, 65], [20, 60]]);
    // The point clicked is taken out.
    pointer(host, "pointerdown", 20, 60);
    pointer(host, "pointerup", 20, 60);
    expect((await made(host, create)).rings[0]).toEqual([[20, 20], [90, 25], [80, 60], [50, 65]]);

    click(host, "tool-insert-outline-undo");
    expect((await made(host, create)).rings[0]).toHaveLength(5);
    click(host, "tool-insert-outline-undo");
    click(host, "tool-insert-outline-undo");
    expect((await made(host, create)).rings).toEqual([LEFT, RIGHT]);
    expect(find(host, "tool-insert-outline-undo")).toBeNull();
  });

  it("ends a point where it is let go, also without a move in between, and takes that back in one step", async () => {
    const create = onCreate();
    const host = mount(create, { id: "insert-x", record: recordOf() });
    click(host, "tool-insert-click-outline");
    pointer(host, "pointerdown", 80, 20);
    pointer(host, "pointerup", 90, 25);
    expect((await made(host, create)).rings).toEqual([[[20, 20], [90, 25], [80, 60], [20, 60]], RIGHT]);
    // A new point on the line too.
    pointer(host, "pointerdown", 50, 60);
    pointer(host, "pointerup", 50, 65);
    expect((await made(host, create)).rings[0]).toEqual([[20, 20], [90, 25], [80, 60], [50, 65], [20, 60]]);
    // Let go further on than the last move came.
    pointer(host, "pointerdown", 160, 20);
    pointer(host, "pointermove", 162, 28);
    pointer(host, "pointerup", 164, 30);
    expect((await made(host, create)).rings[1]).toEqual([[120, 20], [164, 30], [160, 60], [120, 60]]);

    click(host, "tool-insert-outline-undo");
    click(host, "tool-insert-outline-undo");
    click(host, "tool-insert-outline-undo");
    expect((await made(host, create)).rings).toEqual([LEFT, RIGHT]);
    expect(find(host, "tool-insert-outline-undo")).toBeNull();
  });

  it("brings all outlines back as found, and that can be taken back too", async () => {
    const create = onCreate();
    const host = mount(create, { id: "insert-x", record: recordOf() });
    click(host, "tool-insert-click-outline");
    drag(host, [80, 20], [90, 20]);
    drag(host, [160, 20], [165, 20]);
    click(host, "tool-insert-outline-reset");
    expect((await made(host, create)).rings).toEqual([LEFT, RIGHT]);
    expect(find<HTMLButtonElement>(host, "tool-insert-outline-reset")!.disabled).toBe(true);
    click(host, "tool-insert-outline-undo");
    expect((await made(host, create)).rings.map((ring) => ring[1])).toEqual([[90, 20], [165, 20]]);
  });

  it("moves a point no further than the picture shows, so it can be taken again", async () => {
    const create = onCreate();
    const host = mount(create, { id: "insert-x", record: recordOf() });
    click(host, "tool-insert-click-outline");
    drag(host, [80, 60], [80, 900]);
    // The tray's edge 4 mm beside the pockets, and 2 mm round it.
    expect((await made(host, create)).rings[0][2]).toEqual([80, 66]);
  });

  it("leaves the outlines alone in the other modes, beside them, for another button and when the drag is cancelled", async () => {
    const create = onCreate();
    const host = mount(create, { id: "insert-x", record: recordOf() });
    drag(host, [80, 20], [90, 20]);
    expect(host.querySelectorAll('[data-testid="tool-insert-grip"]')).toHaveLength(1);
    click(host, "tool-insert-click-outline");
    drag(host, [100, 40], [90, 20]);
    expect(host.querySelectorAll('[data-testid="tool-insert-grip"]')).toHaveLength(1);
    pointer(host, "pointerdown", 80, 20, { button: 2 });
    pointer(host, "pointerdown", 80, 20, { isPrimary: false });
    drag(host, [80, 20], [95, 30], "pointercancel");
    drag(host, [50, 20], [50, 30], "pointercancel");
    // The pointer lost on a point it only pressed: nothing is taken out.
    pointer(host, "pointerdown", 80, 20);
    pointer(host, "lostpointercapture", 80, 20);
    expect((await made(host, create)).rings).toEqual([LEFT, RIGHT]);
    expect(find(host, "tool-insert-outline-undo")).toBeNull();
  });

  it("shows an outline that crosses another pocket and makes no insert until it is put right", async () => {
    const host = mount(onCreate(), { id: "insert-x", record: recordOf() });
    click(host, "tool-insert-click-outline");
    drag(host, [80, 20], [130, 40]);
    expect(find(host, "tool-insert-pocket-clash")).not.toBeNull();
    expect(ok(host).disabled).toBe(true);
    drag(host, [130, 40], [100, 40]);
    expect(find(host, "tool-insert-pocket-clash")).toBeNull();
    expect(ok(host).disabled).toBe(false);
  });

  it("keeps a label with its pocket when its spot is cut away", async () => {
    const create = onCreate();
    const host = mount(create, { id: "insert-x", record: recordOf({ labels: [{ id: "label-1", x: 25, y: 25, text: "Pliers" }] }) });
    click(host, "tool-insert-click-outline");
    drag(host, [20, 20], [60, 50]);
    const { outline, settings } = await made(host, create);
    expect(settings.labels).toHaveLength(1);
    expect(pocketContains(outline.rings[0], settings.labels[0])).toBe(true);
    click(host, "tool-insert-outline-undo");
    expect(find<HTMLInputElement>(host, "tool-insert-label-text-1")!.value).toBe("Pliers");
  });
});

describe("corrected outlines and the picture", () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60" width="120mm" height="60mm"><rect x="0" y="0" width="60" height="30"/><rect x="100" y="0" width="20" height="60"/></svg>';
  async function choose(host: HTMLElement) {
    const file = new File([svg], "tools.svg", { type: "image/svg+xml" });
    Object.defineProperty(file, "text", { value: async () => svg });
    const input = find<HTMLInputElement>(host, "tool-insert-file")!;
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    await act(async () => { input.dispatchEvent(new Event("change", { bubbles: true })); await Promise.resolve(); await Promise.resolve(); });
    await act(async () => { vi.advanceTimersByTime(150); });
  }
  async function width(host: HTMLElement, value: string) {
    const input = find<HTMLInputElement>(host, "tool-insert-drawing-width")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => { vi.advanceTimersByTime(150); });
  }
  const boxes = async (host: HTMLElement, create: ReturnType<typeof onCreate>) => (await made(host, create)).outline.rings.map((ring) => boxOfRings([ring])!);

  it("goes along with another width, is at hand when the insert is opened again, and starts anew with another picture", async () => {
    const create = onCreate();
    const host = mount(create, null);
    await choose(host);
    click(host, "tool-insert-click-outline");
    const [before] = await boxes(host, create);
    // The left pocket's line pulled down in its middle.
    drag(host, [30, before.maxY], [30, before.maxY + 12]);
    const [pulled] = await boxes(host, create);
    expect(pulled.maxY).toBeGreaterThan(before.maxY + 8);
    await width(host, "240");
    const [larger] = await boxes(host, create);
    expect(larger.maxY / pulled.maxY).toBeCloseTo(2, 1);
    // The steps before were at the other scale.
    expect(find<HTMLButtonElement>(host, "tool-insert-outline-undo")!.disabled).toBe(true);

    const { outline, settings } = await made(host, create);
    const again = mount(create, { id: "insert-1", record: { settings, pockets: outline } });
    await act(async () => { vi.advanceTimersByTime(150); });
    expect(find(again, "tool-insert-kept-pockets")).toBeNull();
    expect((await boxes(again, create))[0].maxY).toBeCloseTo(larger.maxY, 2);
    click(again, "tool-insert-click-outline");
    click(again, "tool-insert-outline-reset");
    expect((await boxes(again, create))[0].maxY).toBeLessThan(larger.maxY - 10);

    await choose(host);
    expect((await boxes(host, create))[0].maxY).toBeCloseTo(before.maxY, 2);
  });
});
