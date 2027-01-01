// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ToolInsertPanel, type ToolInsertSelection } from "@/components/workplane/ToolInsertPanel";
import { loadTextFonts } from "@/lib/textFonts";
import { boxOfRings, normalizeToolInsertSettings, TOOL_INSERT_DEFAULTS, type PocketOutline, type ToolInsertRecord, type ToolInsertSettings } from "@/lib/toolInsert";
import {
  deleteToolInsertPreset,
  MAX_TOOL_INSERT_PRESETS,
  readToolInsertPaper,
  readToolInsertPresets,
  readToolInsertSettings,
  saveToolInsertPreset,
  toolInsertBasics,
  writeToolInsertPaper,
  writeToolInsertSettings,
} from "@/lib/toolInsertMemory";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/* What the tool insert window keeps for the next insert, and the shapes of the design as its tools (Discussion #3249). */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const settingsOf = (patch: Partial<ToolInsertSettings>) => normalizeToolInsertSettings({ ...TOOL_INSERT_DEFAULTS, ...patch });
beforeEach(() => window.localStorage.clear());

describe("the settings kept for the next insert", () => {
  it("are the defaults at first, then those of the last insert without what belongs to its picture", () => {
    expect(readToolInsertSettings()).toEqual(TOOL_INSERT_DEFAULTS);
    writeToolInsertSettings(settingsOf({ base: "gridfinity", halfGrid: true, magnets: true, pocketDepth: 17.5, sensitivity: 12, grips: [{ id: "grip-1", x: 1, y: 2 }], labels: [{ id: "label-1", x: 1, y: 2, text: "Pliers" }], labelSize: 7 }));
    expect(readToolInsertSettings()).toEqual({ ...TOOL_INSERT_DEFAULTS, base: "gridfinity", halfGrid: true, magnets: true, pocketDepth: 17.5, labelSize: 7 });
  });

  it("are the defaults where storage is damaged or blocked, and never outside their limits", () => {
    window.localStorage.setItem("layerling.toolInsert.settings", "{broken");
    expect(readToolInsertSettings()).toEqual(TOOL_INSERT_DEFAULTS);
    window.localStorage.setItem("layerling.toolInsert.settings", JSON.stringify({ pocketDepth: 5000, floor: "thick" }));
    expect(readToolInsertSettings()).toMatchObject({ pocketDepth: 120, floor: 2 });
    window.localStorage.setItem("layerling.toolInsert.presets", JSON.stringify({ name: "no list" }));
    expect(readToolInsertPresets()).toEqual([]);
    const blocked = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    expect(saveToolInsertPreset("Drawer", TOOL_INSERT_DEFAULTS)).toBeNull();
    expect(() => writeToolInsertSettings(TOOL_INSERT_DEFAULTS)).not.toThrow();
    blocked.mockRestore();
  });

  it("can be saved under names, replaced under the same one and deleted", () => {
    expect(saveToolInsertPreset("   ", TOOL_INSERT_DEFAULTS)).toBeNull();
    saveToolInsertPreset(" Top   drawer ", settingsOf({ rim: 6 }));
    saveToolInsertPreset("Bench", settingsOf({ rim: 3 }));
    expect(saveToolInsertPreset("Top drawer", settingsOf({ rim: 9 }))).toEqual([
      { name: "Bench", settings: toolInsertBasics(settingsOf({ rim: 3 })) },
      { name: "Top drawer", settings: toolInsertBasics(settingsOf({ rim: 9 })) },
    ]);
    expect(deleteToolInsertPreset("Bench").map((preset) => preset.name)).toEqual(["Top drawer"]);
  });

  it("keep how wide and deep the grip recesses are and their shape, with the last insert and under a name", () => {
    const hand = { gripDiameter: 26, gripDepth: 7.5, gripShape: "round" as const };
    const set = settingsOf({ ...hand, grips: [{ id: "grip-1", x: 1, y: 2 }] });
    writeToolInsertSettings(set);
    expect(readToolInsertSettings()).toEqual({ ...TOOL_INSERT_DEFAULTS, ...hand });
    expect(saveToolInsertPreset("My hand", set)![0].settings).toEqual(toolInsertBasics(settingsOf(hand)));
    // A set saved before the recesses had a depth of their own keeps them as deep as the pockets.
    window.localStorage.setItem("layerling.toolInsert.presets", JSON.stringify([{ name: "Old", settings: { gripDiameter: 30 } }]));
    expect(readToolInsertPresets()[0].settings).toMatchObject({ gripDiameter: 30, gripDepth: 0 });
  });

  it("take no more names than there is room for, but the ones there can still be replaced", () => {
    for (let index = 0; index < MAX_TOOL_INSERT_PRESETS; index += 1) expect(saveToolInsertPreset(`Set ${index}`, TOOL_INSERT_DEFAULTS)).not.toBeNull();
    expect(saveToolInsertPreset("One more", TOOL_INSERT_DEFAULTS)).toBeNull();
    expect(saveToolInsertPreset("Set 7", settingsOf({ rim: 8 }))).toHaveLength(MAX_TOOL_INSERT_PRESETS);
  });
});

describe("the sheet of paper kept for the next insert", () => {
  it("is A4 at first, then the one chosen last, with the sides of a sheet of its own size", () => {
    expect(readToolInsertPaper()).toEqual({ format: "a4", width: 210, height: 297 });
    writeToolInsertPaper("letter", 210, 297);
    expect(readToolInsertPaper().format).toBe("letter");
    writeToolInsertPaper("custom", 20, 1000);
    writeToolInsertPaper("custom", 5, Number.NaN);
    expect(readToolInsertPaper()).toEqual({ format: "custom", width: 20, height: 1000 });
    window.localStorage.setItem("layerling.toolInsert.paper", JSON.stringify({ format: "napkin", width: "wide" }));
    expect(readToolInsertPaper()).toEqual({ format: "a4", width: 210, height: 297 });
  });
});

describe("the window", () => {
  const cleanups: Array<() => void> = [];
  beforeAll(async () => { await loadTextFonts(); });
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => {
    while (cleanups.length) cleanups.pop()!();
    vi.useRealTimers();
  });
  const rings = [{ nodes: [[20, 20], [80, 20], [80, 60], [20, 60]].map(([x, y]) => ({ x, y, corner: true })) }];
  const record = (settings: Partial<ToolInsertSettings>): ToolInsertRecord => ({ settings: settingsOf(settings), pockets: { rings, box: boxOfRings(rings) } });
  const onCreate = () => vi.fn<(outline: PocketOutline, settings: ToolInsertSettings) => Promise<string | void>>(async () => "insert-1");
  function mount(create: ReturnType<typeof onCreate>, more: { editing?: { id: string; record: ToolInsertRecord }; selection?: ToolInsertSelection } = {}) {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(createElement(ToolInsertPanel, { workspace: DEFAULT_WORKPLANE_WORKSPACE, projectId: "memory", onClose: () => {}, onCreate: create, ...more })));
    cleanups.push(() => {
      act(() => root.unmount());
      host.remove();
    });
    return host;
  }
  const find = <T extends Element = HTMLElement>(host: HTMLElement, id: string) => host.querySelector<T & HTMLElement>(`[data-testid="${id}"]`);
  const set = (element: HTMLInputElement | HTMLSelectElement, value: string) => act(() => {
    const prototype = element instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(element, value);
    element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
  const click = async (host: HTMLElement, id: string) => act(async () => { find(host, id)!.click(); await Promise.resolve(); });

  it("starts with the paper chosen last", () => {
    set(find<HTMLSelectElement>(mount(onCreate()), "tool-insert-paper")!, "letter");
    expect(find<HTMLSelectElement>(mount(onCreate()), "tool-insert-paper")!.value).toBe("letter");
  });

  it("keeps the settings of an insert that was made, not of one that was not", async () => {
    const refused = vi.fn(async () => undefined);
    await click(mount(refused as unknown as ReturnType<typeof onCreate>, { editing: { id: "a", record: record({ rim: 7 }) } }), "tool-insert-ok");
    expect(refused).toHaveBeenCalled();
    expect(readToolInsertSettings().rim).toBe(4);
    await click(mount(onCreate(), { editing: { id: "a", record: record({ rim: 7 }) } }), "tool-insert-ok");
    expect(readToolInsertSettings().rim).toBe(7);
  });

  it("saves settings under a name, shows which are set, takes them back and deletes them", async () => {
    const create = onCreate();
    const host = mount(create, { editing: { id: "a", record: record({ base: "gridfinity", pocketDepth: 15, clearance: 1.2 }) } });
    const list = find<HTMLSelectElement>(host, "tool-insert-preset")!;
    expect(list.value).toBe("");
    expect(find<HTMLButtonElement>(host, "tool-insert-preset-delete")!.disabled).toBe(true);
    set(find<HTMLInputElement>(host, "tool-insert-preset-name")!, "Drawer");
    await click(host, "tool-insert-preset-save");
    expect(list.value).toBe("own:Drawer");
    await click(host, "tool-insert-half-grid");
    expect(list.value).toBe("");
    set(list, "standard");
    expect(list.value).toBe("standard");
    await click(host, "tool-insert-ok");
    // The pockets are kept without their picture, so the room they were found with stays.
    expect(create.mock.calls[0][1]).toEqual(settingsOf({ clearance: 1.2 }));
    set(list, "own:Drawer");
    await click(host, "tool-insert-ok");
    expect(create.mock.calls[1][1]).toEqual(settingsOf({ base: "gridfinity", pocketDepth: 15, clearance: 1.2 }));
    await click(host, "tool-insert-preset-delete");
    expect(readToolInsertPresets()).toEqual([]);
    expect(list.value).toBe("");
  });

  it("sets how deep the grip recesses go, and says so where the floor holds them (Discussion #3249)", async () => {
    const create = onCreate();
    const host = mount(create, { editing: { id: "a", record: record({ pocketDepth: 10, floor: 2 }) } });
    const field = host.querySelector<HTMLInputElement>('input[type="range"][aria-label="Grip recess depth"]')!;
    expect(field.value).toBe("0");
    set(field, "6");
    expect(find(host, "tool-insert-grip-depth-held")).toBeNull();
    await click(host, "tool-insert-ok");
    expect(create.mock.calls[0][1].gripDepth).toBe(6);
    set(field, "20");
    expect(find(host, "tool-insert-grip-depth-held")!.textContent).toMatch(/11\.4/);
    // Between 0 and the least depth there is nothing: typed in the field, it becomes the least.
    const typed = host.querySelector<HTMLInputElement>('input[type="text"][aria-label="Grip recess depth"]') ?? field.closest(".edge-modifier-field")!.querySelector<HTMLInputElement>('input:not([type="range"])')!;
    act(() => typed.focus());
    set(typed, "0.2");
    act(() => typed.blur());
    await click(host, "tool-insert-ok");
    expect(create.mock.calls[1][1].gripDepth).toBe(0.5);
    expect(field.value).toBe("0.5");
    // Picking the standard settings takes the depth back to the pockets'.
    set(find<HTMLSelectElement>(host, "tool-insert-preset")!, "standard");
    expect(field.value).toBe("0");
  });

  it("says the size of a bin on the half-size grid in whole cells and a half", async () => {
    const host = mount(onCreate(), { editing: { id: "a", record: record({ base: "gridfinity" }) } });
    // 60 x 40 mm of pockets with a rim of 4 mm.
    expect(find(host, "tool-insert-size")!.textContent).toMatch(/2 × 2 cells/);
    await click(host, "tool-insert-half-grid");
    expect(find(host, "tool-insert-size")!.textContent).toMatch(/2 × 1\.5 cells/);
    expect(find(host, "tool-insert-size")!.textContent).toMatch(/83\.5 × 62\.5/);
  });

  it("takes the shapes selected in the design as the tools, in their own size, however small", async () => {
    const create = onCreate();
    expect(find<HTMLButtonElement>(mount(create), "tool-insert-selection")!.disabled).toBe(true);
    // A hex key, 3 mm wide, standing far from the plate's middle.
    const outlines = vi.fn(async () => [[[100, -50], [103, -50], [103, 30], [100, 30]] as Array<readonly [number, number]>]);
    const host = mount(create, { selection: { name: "Hex key", outlines } });
    expect(find(host, "tool-insert-selection")!.textContent).toMatch(/Hex key/);
    await click(host, "tool-insert-selection");
    act(() => { vi.advanceTimersByTime(500); });
    expect(find(host, "tool-insert-paper")).toBeNull();
    await click(host, "tool-insert-ok");
    const { box } = create.mock.calls[0][0];
    // With 0.5 mm of room all round.
    expect(box!.maxX - box!.minX).toBeCloseTo(4, 0);
    expect(box!.maxY - box!.minY).toBeCloseTo(81, 0);
  });

  it("says why a selection gives no outline", async () => {
    const host = mount(onCreate(), { selection: { name: "Nothing", outlines: async () => [] } });
    await click(host, "tool-insert-selection");
    expect(host.querySelector('[role="alert"]')!.textContent).toMatch(/no closed outline/);
  });
});
