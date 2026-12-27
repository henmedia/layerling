// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ToolInsertPanel } from "@/components/workplane/ToolInsertPanel";
import { loadTextFonts } from "@/lib/textFonts";
import { normalizeToolInsertSettings, pocketContains, type PocketOutline, type ToolInsertRecord, type ToolInsertSettings } from "@/lib/toolInsert";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/* The tool insert window's label fields (Discussion #3084): one for every pocket, numbered as in the picture. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
beforeAll(async () => { await loadTextFonts(); });
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.useRealTimers();
});

const onCreate = () => vi.fn<(outline: PocketOutline, settings: ToolInsertSettings) => Promise<string>>(async () => "insert-1");

function mount(create: ReturnType<typeof onCreate>, record?: ToolInsertRecord) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(createElement(ToolInsertPanel, { workspace: DEFAULT_WORKPLANE_WORKSPACE, projectId: "labels", editing: record ? { id: "insert-x", record } : null, onClose: () => {}, onCreate: create })));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

const find = <T extends Element = HTMLElement>(host: HTMLElement, id: string) => host.querySelector<T & HTMLElement>(`[data-testid="${id}"]`);

/** A drawing with a wide tool at the left and one at the right. */
async function choose(host: HTMLElement, second = 80) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60" width="120mm" height="60mm"><rect x="10" y="10" width="50" height="20"/><rect x="${second}" y="10" width="20" height="40"/></svg>`;
  const file = new File([svg], "tools.svg", { type: "image/svg+xml" });
  Object.defineProperty(file, "text", { value: async () => svg });
  const input = find<HTMLInputElement>(host, "tool-insert-file")!;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await Promise.resolve();
    await Promise.resolve();
  });
  await act(async () => { vi.advanceTimersByTime(150); });
}

async function type(host: HTMLElement, id: string, value: string) {
  const input = find<HTMLInputElement>(host, id)!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    vi.advanceTimersByTime(150);
  });
}

async function make(host: HTMLElement) {
  await act(async () => {
    find<HTMLButtonElement>(host, "tool-insert-ok")!.click();
    await Promise.resolve();
  });
}

describe("the tool insert window's labels", () => {
  it("offers a field for every pocket and hands over what was typed, turned or not", async () => {
    const create = onCreate();
    const host = mount(create);
    expect(find(host, "tool-insert-labels")).toBeNull();
    await choose(host);
    expect(find(host, "tool-insert-label-text-2")).not.toBeNull();
    expect(find(host, "tool-insert-label-text-3")).toBeNull();
    expect(host.querySelectorAll(".tool-insert-number")).toHaveLength(2);
    expect(find<HTMLButtonElement>(host, "tool-insert-label-turn-2")!.disabled).toBe(true);
    await type(host, "tool-insert-label-text-1", "Pliers");
    await type(host, "tool-insert-label-text-2", "Saw");
    await act(async () => { find(host, "tool-insert-label-turn-2")!.click(); });
    expect(host.querySelectorAll('[data-testid="tool-insert-label"]')).toHaveLength(2);
    expect(find(host, "tool-insert-labels-clash")).toBeNull();
    await make(host);
    const [outline, settings] = create.mock.calls[0];
    expect(settings.labels.map((label) => [label.text, label.turned === true])).toEqual([["Pliers", false], ["Saw", true]]);
    settings.labels.forEach((label) => expect(outline.rings.filter((ring) => pocketContains(ring, label))).toHaveLength(1));
  });

  it("keeps a label with its pocket when the drawing gets another width, and drops it when emptied", async () => {
    const create = onCreate();
    const host = mount(create);
    await choose(host);
    await type(host, "tool-insert-label-text-2", "Saw");
    await type(host, "tool-insert-drawing-width", "300");
    expect(find<HTMLInputElement>(host, "tool-insert-label-text-1")!.value).toBe("");
    expect(find<HTMLInputElement>(host, "tool-insert-label-text-2")!.value).toBe("Saw");
    await type(host, "tool-insert-label-text-2", "");
    await make(host);
    expect(create.mock.calls[0][1].labels).toEqual([]);
  });

  it("starts anew with another picture, but keeps an opened insert's labels when its photo is chosen again", async () => {
    const host = mount(onCreate());
    await choose(host);
    await type(host, "tool-insert-label-text-1", "Pliers");
    await choose(host, 85);
    expect(find<HTMLInputElement>(host, "tool-insert-label-text-1")!.value).toBe("");

    const square = (x: number, y: number, side: number) => ({ nodes: [[x, y], [x + side, y], [x + side, y + side], [x, y + side]].map(([px, py]) => ({ x: px, y: py, corner: true })) });
    const record: ToolInsertRecord = {
      settings: normalizeToolInsertSettings({ labels: [{ id: "label-1", x: 35, y: 20, text: "Pliers" }] }),
      pockets: { rings: [square(25, 10, 20)], box: { minX: 25, minY: 10, maxX: 45, maxY: 30 } },
    };
    const again = mount(onCreate(), record);
    expect(find(again, "tool-insert-kept-pockets")).not.toBeNull();
    expect(find<HTMLInputElement>(again, "tool-insert-label-text-1")!.value).toBe("Pliers");
    await choose(again);
    expect(find<HTMLInputElement>(again, "tool-insert-label-text-1")!.value).toBe("Pliers");
  });
});
