// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import { ToolInsertPanel } from "@/components/workplane/ToolInsertPanel";
import { loadTextFonts } from "@/lib/textFonts";
import { boxOfRings, normalizeToolInsertSettings, TOOL_INSERT_DEFAULTS, type PocketOutline, type ToolInsertSettings } from "@/lib/toolInsert";
import { MAX_TOOL_INSERT_INLAY_GAP, mcpToolInsertInlay, MIN_TOOL_INSERT_INLAY_GAP, normalizeToolInsertInlay, TOOL_INSERT_INLAY_DEFAULTS, type ToolInsertInlay } from "@/lib/toolInsertInlay";
import { MAX_TOOL_INSERT_TEST_THICKNESS, MIN_TOOL_INSERT_TEST_THICKNESS } from "@/lib/toolInsertTest";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/* The coloured inlays of a tool insert and its large window with the picture beside the settings (Discussion #2427). */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const rect = (x: number, y: number, width: number, depth: number) => ({ nodes: [[x, y], [x + width, y], [x + width, y + depth], [x, y + depth]].map(([px, py]) => ({ x: px, y: py, corner: true })) });
/** Three pockets, the one at the right first, so their numbers are not their places in the outline. */
const rings = [rect(100, 20, 20, 60), rect(20, 20, 20, 60), rect(60, 20, 20, 60)];
const outline: PocketOutline = { rings, box: boxOfRings(rings) };
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="40mm" height="20mm" viewBox="0 0 40 20"><path d="M2 2 H38 V18 H2 Z"/></svg>`;
beforeAll(async () => { await loadTextFonts(); });

describe("the inlays' settings", () => {
  const order = [1, 2, 0];

  it("are kept within their limits", () => {
    expect(normalizeToolInsertInlay(null)).toEqual(TOOL_INSERT_INLAY_DEFAULTS);
    expect(normalizeToolInsertInlay({ thickness: 99, gap: -1, pockets: [1, 1, -1, 0.5] })).toEqual({ thickness: MAX_TOOL_INSERT_TEST_THICKNESS, gap: MIN_TOOL_INSERT_INLAY_GAP, pockets: [1], plate: false });
    expect(normalizeToolInsertInlay({ thickness: 0, gap: 9 })).toMatchObject({ thickness: MIN_TOOL_INSERT_TEST_THICKNESS, gap: MAX_TOOL_INSERT_INLAY_GAP });
    expect(normalizeToolInsertInlay({ thickness: Number.NaN, gap: Number.NaN })).toEqual(TOOL_INSERT_INLAY_DEFAULTS);
  });

  it("come from the MCP tool up to their limits, the pockets by their numbers", () => {
    expect(mcpToolInsertInlay(true, order)).toEqual(TOOL_INSERT_INLAY_DEFAULTS);
    expect(mcpToolInsertInlay({ thickness: null, pockets: null }, order)).toEqual(TOOL_INSERT_INLAY_DEFAULTS);
    expect(mcpToolInsertInlay({ thickness: 0.4, gap: 0, pockets: [1, 3], plate: true }, order)).toEqual({ thickness: 0.4, gap: 0, pockets: [1, 0], plate: true });
    expect(mcpToolInsertInlay({ thickness: 5, gap: 2 }, order)).toMatchObject({ thickness: 5, gap: 2 });
    for (const [input, message] of [[false, /true or an object/], [[], /true or an object/], [{ thickness: 0.3 }, /0\.4 to 5/], [{ gap: 2.1 }, /0 to 2/], [{ gap: "1" }, /gap/], [{ pockets: [] }, /pocket numbers/], [{ pockets: [4] }, /1 to 3/], [{ plate: 1 }, /plate/]] as const) {
      expect(() => mcpToolInsertInlay(input, order), JSON.stringify(input)).toThrow(message);
    }
  });

  it("are described in the MCP tool with the same limits", () => {
    type Schema = { minimum?: number; maximum?: number; properties?: Record<string, Schema>; anyOf?: Schema[] };
    const tool = (tools as unknown as { name: string; description: string; inputSchema: Schema }[]).find((entry) => entry.name === "layerling_create_tool_insert")!;
    const { properties } = tool.inputSchema.properties!.inlays.anyOf![1];
    expect(properties!.thickness).toMatchObject({ minimum: MIN_TOOL_INSERT_TEST_THICKNESS, maximum: MAX_TOOL_INSERT_TEST_THICKNESS });
    expect(properties!.gap).toMatchObject({ minimum: MIN_TOOL_INSERT_INLAY_GAP, maximum: MAX_TOOL_INSERT_INLAY_GAP });
    expect(Object.keys(properties!).sort()).toEqual(Object.keys(TOOL_INSERT_INLAY_DEFAULTS).sort());
    expect(tool.description).toMatch(/`inlays`/);
  });
});

describe("the window", () => {
  const cleanups: Array<() => void> = [];
  beforeEach(() => {
    window.localStorage.clear();
    (SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => null;
  });
  afterEach(() => {
    while (cleanups.length) cleanups.pop()!();
    vi.useRealTimers();
  });
  async function mount({ edit = true, answer = null as string | null } = {}) {
    const host = document.body.appendChild(document.createElement("div"));
    const root = createRoot(host);
    const inlays = vi.fn<(pockets: PocketOutline, settings: ToolInsertSettings, inlay: ToolInsertInlay) => Promise<string | null>>(async () => answer);
    const close = vi.fn();
    await act(async () => root.render(createElement(ToolInsertPanel, {
      workspace: DEFAULT_WORKPLANE_WORKSPACE, projectId: "test", onClose: close, onCreate: async () => "insert-1", onInlays: inlays,
      editing: edit ? { id: "a", record: { settings: normalizeToolInsertSettings(TOOL_INSERT_DEFAULTS), pockets: outline } } : null,
    })));
    cleanups.push(() => { act(() => root.unmount()); host.remove(); });
    const find = <T extends Element = HTMLElement>(id: string) => host.querySelector<T>(`[data-testid="tool-insert-${id}"]`);
    const click = (id: string) => act(async () => { find(id)!.click(); await Promise.resolve(); });
    const open = () => act(async () => { const details = find<HTMLDetailsElement>("inlay")!; details.open = true; details.dispatchEvent(new Event("toggle")); });
    return { host, find, click, open, inlays, close };
  }
  async function chooseDrawing(host: HTMLElement, text: () => Promise<string> = async () => SVG) {
    const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", { value: [Object.defineProperty(new File([SVG], "tools.svg", { type: "image/svg+xml" }), "text", { value: text })], configurable: true });
    await act(async () => { input.dispatchEvent(new Event("change", { bubbles: true })); await Promise.resolve(); await Promise.resolve(); });
    await act(async () => { vi.advanceTimersByTime(150); });
  }

  it("makes inlays for all pockets at first, and for those chosen by their numbers, which the picture shows", async () => {
    const { find, click, open, inlays } = await mount();
    await open();
    await click("inlay-ok");
    expect(inlays).toHaveBeenLastCalledWith(outline, normalizeToolInsertSettings(TOOL_INSERT_DEFAULTS), TOOL_INSERT_INLAY_DEFAULTS);
    await click("inlay-pocket-1");
    await click("inlay-pocket-3");
    expect(find("pocket-tested")).not.toBeNull();
    await click("inlay-plate");
    await click("inlay-ok");
    expect(inlays.mock.calls[1][2]).toEqual({ ...TOOL_INSERT_INLAY_DEFAULTS, pockets: [0, 1], plate: true });
    await click("inlay-pocket-1");
    await click("inlay-pocket-3");
    expect(find("pocket-tested")).toBeNull();
  });

  it("is large with the settings beside the picture once a file is chosen, and small again with its button or Escape", async () => {
    vi.useFakeTimers();
    const { host, find, click, close } = await mount({ edit: false });
    expect(find("large")).toBeNull();
    await chooseDrawing(host);
    const large = find("large")!;
    for (const id of ["pockets", "ok", "drawing-width", "zoom-in", "click-grip", "size"]) {
      expect(large.contains(find(id)), id).toBe(true);
      expect(host.querySelectorAll(`[data-testid="tool-insert-${id}"]`), id).toHaveLength(1);
    }
    expect(find("enlarge")).toBeNull();
    await click("shrink");
    expect(find("large")).toBeNull();
    expect(find("pockets")).not.toBeNull();
    expect(document.activeElement).toBe(find("enlarge"));
    await click("enlarge");
    act(() => { document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    expect(find("large")).toBeNull();
    expect(close).not.toHaveBeenCalled();
  });

  it("moves focus to the enlarge button after shrinking a reopened large window opened from an outside button", async () => {
    vi.useFakeTimers();
    const created: Array<{ outline: PocketOutline; settings: ToolInsertSettings }> = [];
    const firstHost = document.body.appendChild(document.createElement("div"));
    const firstRoot = createRoot(firstHost);
    await act(async () => firstRoot.render(createElement(ToolInsertPanel, {
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      projectId: "reopen-focus",
      onClose: () => {},
      onCreate: async (pockets, settings) => {
        created.push({ outline: pockets, settings });
        return "insert-reopen";
      },
    })));
    await chooseDrawing(firstHost);
    await act(async () => { firstHost.querySelector<HTMLButtonElement>('[data-testid="tool-insert-ok"]')!.click(); await Promise.resolve(); });
    act(() => firstRoot.unmount());
    firstHost.remove();
    expect(created).toHaveLength(1);

    // An external button (like Edit in ShapeInspector) holds focus when the panel reopens enlarged.
    const opener = document.body.appendChild(document.createElement("button"));
    opener.textContent = "Edit";
    opener.focus();
    expect(document.activeElement).toBe(opener);

    const reopenHost = document.body.appendChild(document.createElement("div"));
    const reopenRoot = createRoot(reopenHost);
    cleanups.push(() => { act(() => reopenRoot.unmount()); reopenHost.remove(); opener.remove(); });
    await act(async () => reopenRoot.render(createElement(ToolInsertPanel, {
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      projectId: "reopen-focus",
      onClose: () => {},
      onCreate: async () => "insert-reopen",
      editing: { id: "insert-reopen", record: { settings: created[0].settings, pockets: created[0].outline } },
    })));
    expect(reopenHost.querySelector('[data-testid="tool-insert-large"]')).not.toBeNull();

    // Shrinking via button must focus the small panel's enlarge button, not drop back to the external opener.
    await act(async () => { reopenHost.querySelector<HTMLButtonElement>('[data-testid="tool-insert-shrink"]')!.click(); await Promise.resolve(); });
    expect(reopenHost.querySelector('[data-testid="tool-insert-large"]')).toBeNull();
    expect(document.activeElement).toBe(reopenHost.querySelector('[data-testid="tool-insert-enlarge"]'));

    // Re-enlarging from outside focus and shrinking via Escape must also keep focus on enlarge.
    opener.focus();
    await act(async () => { reopenHost.querySelector<HTMLButtonElement>('[data-testid="tool-insert-enlarge"]')!.click(); await Promise.resolve(); });
    expect(reopenHost.querySelector('[data-testid="tool-insert-large"]')).not.toBeNull();
    act(() => { document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    expect(reopenHost.querySelector('[data-testid="tool-insert-large"]')).toBeNull();
    expect(document.activeElement).toBe(reopenHost.querySelector('[data-testid="tool-insert-enlarge"]'));
  });

  it("leaves a field on Escape before it gets small", async () => {
    vi.useFakeTimers();
    const { host, find } = await mount({ edit: false });
    await chooseDrawing(host);
    const field = find<HTMLInputElement>("drawing-width")!;
    field.focus();
    act(() => { field.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    expect(document.activeElement).not.toBe(field);
    expect(find("large")).not.toBeNull();
  });

  it("stays small where the file cannot be read, and says so above the picture where it is large", async () => {
    vi.useFakeTimers();
    const { host, find } = await mount({ edit: false });
    await chooseDrawing(host, async () => "<svg/>");
    expect(find("large")).toBeNull();
    expect(host.querySelector('[role="alert"]')).not.toBeNull();
    await chooseDrawing(host);
    await chooseDrawing(host, async () => "<svg/>");
    expect(find("large")!.querySelector('.tool-insert-large-bar [role="alert"]')).not.toBeNull();
    expect(host.querySelectorAll('[role="alert"]')).toHaveLength(1);
  });

  it("gets small when pieces were put on the plate, so they are seen, and stays large with the reason when they were not", async () => {
    vi.useFakeTimers();
    const made = await mount({ edit: false });
    await chooseDrawing(made.host);
    await made.open();
    await made.click("inlay-ok");
    expect(made.inlays).toHaveBeenCalledTimes(1);
    expect(made.find("large")).toBeNull();
    const failed = await mount({ edit: false, answer: "Too narrow" });
    await chooseDrawing(failed.host);
    await failed.open();
    await failed.click("inlay-ok");
    expect(failed.find("large")!.querySelector('[role="alert"]')!.textContent).toBe("Too narrow");
  });
});
