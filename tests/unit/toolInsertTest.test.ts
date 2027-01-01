// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import { ToolInsertPanel } from "@/components/workplane/ToolInsertPanel";
import { loadTextFonts } from "@/lib/textFonts";
import { boxOfRings, normalizeToolInsertSettings, TOOL_INSERT_DEFAULTS, type PocketOutline, type ToolInsertSettings } from "@/lib/toolInsert";
import { toolInsertLayout } from "@/lib/toolInsertLabels";
import { MAX_TOOL_INSERT_TEST_THICKNESS, mcpToolInsertTest, MIN_TOOL_INSERT_TEST_THICKNESS, normalizeToolInsertTest, TOOL_INSERT_TEST_DEFAULTS, TOOL_INSERT_TEST_PARTS, toolInsertTestPlan, type ToolInsertTest } from "@/lib/toolInsertTest";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/* The thin test print of a tool insert (Discussion #2427): what is in it, its settings in the window and in the MCP tool. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const rect = (x: number, y: number, width: number, depth: number) => ({ nodes: [[x, y], [x + width, y], [x + width, y + depth], [x, y + depth]].map(([px, py]) => ({ x: px, y: py, corner: true })) });
/** Three pockets; they are not in the order they are numbered in: the one at the right comes first. */
const rings = [rect(100, 20, 20, 60), rect(20, 20, 20, 60), rect(60, 20, 20, 60)];
const outline: PocketOutline = { rings, box: boxOfRings(rings) };
const settingsOf = (patch: Partial<ToolInsertSettings> = {}) => normalizeToolInsertSettings({ ...TOOL_INSERT_DEFAULTS, ...patch });
beforeAll(async () => { await loadTextFonts(); });

describe("toolInsertTestPlan", () => {
  it("cuts all pockets into a plate exactly as large as the insert", () => {
    const { plan } = toolInsertLayout(outline, settingsOf());
    for (const pockets of [[], [0, 1, 2], [7]]) {
      const { plate, frame } = toolInsertTestPlan(outline, settingsOf(), { pockets });
      expect(plate).toMatchObject({ width: plan.width, depth: plan.depth, centre: plan.centre, radius: 2 });
      expect(plate!.rings).toEqual(rings);
      expect(frame).toBeNull();
    }
  });

  it("makes a plate for some pockets only as large as they, their recesses and the rim need", () => {
    const grips = [{ id: "a", x: 40, y: 50 }, { id: "b", x: 120, y: 50 }];
    const set = settingsOf({ grips, gripDiameter: 20 });
    const { plate } = toolInsertTestPlan(outline, set, { pockets: [1] });
    expect(plate!.rings).toEqual([rings[1]]);
    expect(plate!.grips.map((grip) => grip.id)).toEqual(["a"]);
    // From the pocket's left side less the rim of 4 mm to the recess's right side, 50, and the rim.
    expect(plate).toMatchObject({ width: 54 - 16, depth: 68, centre: { x: 35, y: 50 }, radius: 1 });
    const without = toolInsertTestPlan(outline, set, { pockets: [1], grips: false }).plate!;
    expect(without.grips).toEqual([]);
    expect(without.width).toBe(28);
  });

  it("never reaches past the insert, where a recess stands over its edge", () => {
    const set = settingsOf({ grips: [{ id: "b", x: 120, y: 50 }], gripDiameter: 50 });
    const { plan } = toolInsertLayout(outline, set);
    const { plate } = toolInsertTestPlan(outline, set, { pockets: [0] });
    expect(plate!.centre.x + plate!.width / 2).toBeCloseTo(plan.centre.x + plan.width / 2, 6);
  });

  it("takes the labels of the chosen pockets only when asked, and keeps the insert's size without them", () => {
    const set = settingsOf({ labels: [{ id: "l1", x: 30, y: 50, text: "Pliers" }, { id: "l2", x: 110, y: 50, text: "Saw" }] });
    const { plan, labels } = toolInsertLayout(outline, set);
    expect(labels).toHaveLength(2);
    expect(toolInsertTestPlan(outline, set, {}).plate).toMatchObject({ depth: plan.depth, labels: [] });
    expect(toolInsertTestPlan(outline, set, { labels: true, pockets: [1] }).plate!.labels.map((place) => place.label.id)).toEqual(["l1"]);
  });

  it("frames the insert's outside edge, for a typed size and a Gridfinity bin too, and a small one still has an inside", () => {
    expect(toolInsertTestPlan(outline, settingsOf({ fixedSize: true, width: 200, depth: 120, cornerRadius: 6 }), { part: "edge" })).toMatchObject({ plate: null, frame: { width: 200, depth: 120, radius: 6, rail: 4 } });
    expect(toolInsertTestPlan(outline, settingsOf({ base: "gridfinity" }), { part: "both" })).toMatchObject({ plate: { width: 125.5, depth: 83.5, radius: 3.75 }, frame: { width: 125.5, depth: 83.5, radius: 3.75 } });
    const small = [rect(0, 0, 2, 2)];
    expect(toolInsertTestPlan({ rings: small, box: boxOfRings(small) }, settingsOf(), { part: "edge" }).frame).toMatchObject({ width: 10, depth: 10, rail: 2.5 });
  });

  it("keeps its settings within their limits", () => {
    expect(normalizeToolInsertTest(null)).toEqual(TOOL_INSERT_TEST_DEFAULTS);
    expect(normalizeToolInsertTest({ thickness: 0 }).thickness).toBe(MIN_TOOL_INSERT_TEST_THICKNESS);
    expect(normalizeToolInsertTest({ thickness: 99, pockets: [1, 1, -1, 0.5] })).toMatchObject({ thickness: MAX_TOOL_INSERT_TEST_THICKNESS, pockets: [1] });
    expect(normalizeToolInsertTest({ thickness: Number.NaN, part: "lid" as never })).toMatchObject({ thickness: 1, part: "pockets" });
  });
});

describe("the MCP tool's testPrint", () => {
  const order = [1, 2, 0];
  it("takes true, its settings up to their limits, and the pockets by their numbers", () => {
    expect(mcpToolInsertTest(true, order)).toEqual(TOOL_INSERT_TEST_DEFAULTS);
    expect(mcpToolInsertTest({}, order)).toEqual(TOOL_INSERT_TEST_DEFAULTS);
    expect(mcpToolInsertTest({ part: "both", thickness: 0.4, pockets: [1, 3], grips: false, labels: true }, order)).toEqual({ part: "both", thickness: 0.4, pockets: [1, 0], grips: false, labels: true });
    expect(mcpToolInsertTest({ thickness: 5, part: null, pockets: null, grips: null }, order)).toEqual({ ...TOOL_INSERT_TEST_DEFAULTS, thickness: 5 });
  });

  it("refuses what it cannot make", () => {
    for (const [input, message] of [[false, /true or an object/], [[], /true or an object/], ["edge", /true or an object/], [{ part: "lid" }, /part/], [{ thickness: 0.3 }, /0\.4 to 5/], [{ thickness: 5.1 }, /0\.4 to 5/], [{ thickness: "1" }, /thickness/], [{ pockets: [] }, /pocket numbers/], [{ pockets: [0] }, /1 to 3/], [{ pockets: [4] }, /1 to 3/], [{ grips: 1 }, /grips/], [{ labels: "yes" }, /labels/]] as const) {
      expect(() => mcpToolInsertTest(input, order), JSON.stringify(input)).toThrow(message);
    }
  });

  it("is described with the same limits", () => {
    type Schema = { enum?: unknown[]; minimum?: number; maximum?: number; properties?: Record<string, Schema>; anyOf?: Schema[] };
    const tool = (tools as unknown as { name: string; description: string; inputSchema: Schema }[]).find((entry) => entry.name === "layerling_create_tool_insert")!;
    const { properties } = tool.inputSchema.properties!.testPrint.anyOf![1];
    expect(properties!.thickness).toMatchObject({ minimum: MIN_TOOL_INSERT_TEST_THICKNESS, maximum: MAX_TOOL_INSERT_TEST_THICKNESS });
    expect(properties!.part.enum).toEqual(TOOL_INSERT_TEST_PARTS);
    expect(Object.keys(properties!).sort()).toEqual(Object.keys(TOOL_INSERT_TEST_DEFAULTS).sort());
    expect(tool.description).toMatch(/`testPrint`/);
  });
});

describe("the window's test print", () => {
  const cleanups: Array<() => void> = [];
  beforeEach(() => { window.localStorage.clear(); });
  afterEach(() => { while (cleanups.length) cleanups.pop()!(); });
  const onTest = (answer: string | null = null) => vi.fn<(pockets: PocketOutline, settings: ToolInsertSettings, test: ToolInsertTest) => Promise<string | null>>(async () => answer);
  async function mount(test: ReturnType<typeof onTest>, settings: Partial<ToolInsertSettings> = {}) {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const create = vi.fn(async () => "insert-1");
    await act(async () => root.render(createElement(ToolInsertPanel, { workspace: DEFAULT_WORKPLANE_WORKSPACE, projectId: "test", onClose: () => {}, onCreate: create, onTestPrint: test, editing: { id: "a", record: { settings: settingsOf(settings), pockets: outline } } })));
    cleanups.push(() => { act(() => root.unmount()); host.remove(); });
    const find = <T extends HTMLElement>(id: string) => host.querySelector<T>(`[data-testid="tool-insert-${id}"]`);
    const click = (id: string) => act(async () => { find(id)!.click(); await Promise.resolve(); });
    await act(async () => { const details = find<HTMLDetailsElement>("test")!; details.open = true; details.dispatchEvent(new Event("toggle")); });
    return { host, find, click, create };
  }

  it("puts all pockets on the plate at first, 1 mm thick, and leaves the insert alone", async () => {
    const test = onTest();
    const { find, click, create } = await mount(test);
    expect(find("test-plate")!.textContent).toMatch(/108 × 68 mm, 1 mm/);
    expect(find("test-frame")).toBeNull();
    await click("test-ok");
    expect(test).toHaveBeenCalledWith(outline, settingsOf(), TOOL_INSERT_TEST_DEFAULTS);
    expect(create).not.toHaveBeenCalled();
    // The window stays ready for the insert itself.
    expect(find<HTMLButtonElement>("ok")!.disabled).toBe(false);
  });

  it("takes the pockets by the numbers in the picture, shows them there and lets them go again", async () => {
    const test = onTest();
    const { find, click } = await mount(test);
    await click("test-pocket-1");
    await click("test-pocket-3");
    expect(find("test-pocket-1")!.getAttribute("aria-pressed")).toBe("true");
    expect(find("pocket-tested")).not.toBeNull();
    await click("test-both");
    expect(find("test-frame")!.textContent).toMatch(/108 × 68 mm/);
    await click("test-ok");
    // Number 1 is the left pocket, the second of the outline's rings; number 3 the right one.
    expect(test.mock.calls[0][2]).toMatchObject({ part: "both", pockets: [0, 1] });
    await click("test-pocket-1");
    await click("test-pocket-3");
    expect(find("pocket-tested")).toBeNull();
    await click("test-ok");
    expect(test.mock.calls[1][2].pockets).toEqual([]);
  });

  it("offers the recesses and labels where there are any, and only the thickness for the outside edge", async () => {
    const test = onTest();
    const { find, click } = await mount(test, { grips: [{ id: "grip-1", x: 40, y: 50 }], labels: [{ id: "label-1", x: 30, y: 50, text: "Pliers" }] });
    await click("test-grips");
    await click("test-labels");
    await click("test-ok");
    expect(test.mock.calls[0][2]).toMatchObject({ grips: false, labels: true });
    await click("test-edge");
    for (const id of ["test-grips", "test-labels", "test-pocket-1", "test-plate"]) expect(find(id)).toBeNull();
    const plain = await mount(onTest());
    for (const id of ["test-grips", "test-labels"]) expect(plain.find(id)).toBeNull();
  });

  it("says why it could not be made, and makes none while the insert cannot be made", async () => {
    const { host, click } = await mount(onTest("No room"));
    await click("test-ok");
    expect(host.querySelector('[role="alert"]')!.textContent).toBe("No room");
    const small = await mount(onTest(), { fixedSize: true, width: 50, depth: 50 });
    expect(small.find<HTMLButtonElement>("test-ok")!.disabled).toBe(true);
  });
});
