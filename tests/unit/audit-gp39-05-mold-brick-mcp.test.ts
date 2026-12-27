// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import type { WorkplaneShape } from "@/types/layerling";
// @ts-expect-error - plain JS MCP schema
import { lookupSettingSchema, shapeSettingSchema, tools } from "../../scripts/layerling-mcp-tools.mjs";
// @ts-expect-error - plain JS MCP helper
import { flattenShapeSettings } from "../../scripts/layerling-mcp-shape-settings.mjs";

/*
 * Audit gp39-05: MCP validation for slip cast mold (make_mold), brick settings
 * (figure, movingFigure, free size, brickPlayUnder null schema, wrong JS types in
 * flattenShapeSettings), plus seeded random invalid-input checks across new MCP tools.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: () => null,
}));

type Answer = { ok: boolean; error?: string; data?: Record<string, unknown> };

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 240000);
beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});

const box = (id: string, more: object = {}) => ({
  id, kind: "box", name: id, x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#cc8844", ...more,
}) as unknown as WorkplaneShape;

async function openEditor(bodies: WorkplaneShape[]) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const queue: object[] = [];
  const answers = new Map<string, (answer: Answer) => void>();
  let wake = () => {};
  vi.stubGlobal("fetch", async (_url: string, init?: { body?: string; signal?: AbortSignal }) => {
    const asked = init?.body ? JSON.parse(init.body) : {};
    while (asked.type === "poll" && !queue.length) {
      await new Promise<void>((resolve, reject) => {
        wake = resolve;
        init?.signal?.addEventListener("abort", () => reject(new DOMException("closed", "AbortError")));
      });
    }
    if (asked.type === "result") answers.get(asked.result.commandId)?.(asked.result);
    return { ok: true, json: async () => (asked.type === "poll" ? { command: queue.shift() } : { ok: true }) };
  });
  const initial = bodies.map(canonicalizeShape);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-gp39-05-mb", projectName: "MoldBrick", projectRevision: 1, initialShapes: initial,
    initialHistory: [editorHistoryEntry(initial, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  let count = 0;
  const run = async (action: string, params: object = {}) => {
    let answer!: Answer;
    await act(async () => {
      const id = `c${count += 1}`;
      const answered = new Promise<Answer>((resolve) => answers.set(id, resolve));
      queue.push({ id, action, params });
      wake();
      answer = await answered;
    });
    return answer;
  };
  const sceneKey = async () => JSON.stringify((await run("get_scene")).data?.shapes);
  return { run, sceneKey };
}

describe("audit gp39-05: brick schema, flattenShapeSettings types, and make_mold null handling", () => {
  const updateProps = (tools as Array<{ name: string; inputSchema: { properties: Record<string, unknown> } }>).find((t) => t.name === "layerling_update_object")!.inputSchema.properties;
  const flatten = (args: Record<string, unknown>, kind?: string) =>
    flattenShapeSettings(args, { schema: lookupSettingSchema, toolProperties: updateProps, kind });

  it("allows null in brickPlayUnder schema and keeps brickType hint accurate for free scale", () => {
    const schema = shapeSettingSchema as Record<string, { anyOf?: { type: string }[]; description?: string }>;
    expect(schema.brickPlayUnder.anyOf?.map((branch) => branch.type)).toEqual(["number", "null"]);
    expect(schema.brickType.description).toContain("free");
  });

  it("refuses non-string wrong JS types in flattenShapeSettings while still parsing numeric/boolean strings and null", () => {
    expect(flatten({ settings: { brickPlayUnder: "0.1" } }, "brick")).toEqual({ brickPlayUnder: 0.1 });
    expect(flatten({ settings: { brickPlayUnder: null } }, "brick")).toEqual({ brickPlayUnder: null });
    for (const bad of [
      { settings: { brickPitch: true } },
      { settings: { brickPitch: Number.NaN } },
      { settings: { brickPitch: Number.POSITIVE_INFINITY } },
      { settings: { brickPitch: {} } },
      { settings: { brickPlayUnder: true } },
      { settings: { brickPlayUnder: [] } },
      { settings: { brickHollow: 123 } },
      { settings: { brickHollow: {} } },
    ]) {
      expect(() => flatten(bad, "brick"), JSON.stringify(bad)).toThrow(/Nothing was changed/);
    }
  });

  it("drops null top-level fields in mcpShapeParams for make_mold", () => {
    expect(mcpShapeParams("make_mold", { ids: ["a"], kind: "slip", slipAuto: null, slipTurn: null, slipSides: null, parting: null }))
      .toEqual({ ids: ["a"], kind: "slip" });
  });
});

describe("audit gp39-05: make_mold slip validation and brick MCP roundtrip in the real editor", () => {
  it("refuses invalid make_mold kind and slip seam/piece/range inputs without mutating the scene", async () => {
    const editor = await openEditor([box("solid-1")]);
    const before = await editor.sceneKey();

    const cases: Array<[Record<string, unknown>, RegExp]> = [
      [{ ids: ["solid-1"], kind: "bogus" }, /kind/],
      [{ ids: ["solid-1"], kind: "slip", slipSides: 0 }, /slipSides/],
      [{ ids: ["solid-1"], kind: "slip", slipSides: 7 }, /slipSides/],
      [{ ids: ["solid-1"], kind: "slip", slipSides: 2.5 }, /slipSides/],
      [{ ids: ["solid-1"], kind: "slip", slipSides: "3" }, /slipSides/],
      [{ ids: ["solid-1"], kind: "slip", slipTurn: -0.1 }, /slipTurn/],
      [{ ids: ["solid-1"], kind: "slip", slipTurn: 360 }, /slipTurn/],
      [{ ids: ["solid-1"], kind: "slip", slipTurn: "90" }, /slipTurn/],
      [{ ids: ["solid-1"], kind: "slip", slipTurn: Number.NaN }, /slipTurn/],
      [{ ids: ["solid-1"], kind: "slip", slipBaseSeam: -1 }, /slipBaseSeam/],
      [{ ids: ["solid-1"], kind: "slip", slipBaseSeam: 201 }, /slipBaseSeam/],
      [{ ids: ["solid-1"], kind: "slip", slipBase: "true" }, /slipBase/],
      [{ ids: ["solid-1"], kind: "slip", slipAuto: "yes" }, /slipAuto/],
      [{ ids: ["solid-1"], kind: "slip", plasterExpansion: 3 }, /plasterExpansion/],
      [{ ids: ["solid-1"], kind: "slip", spare: 90 }, /spare/],
      [{ ids: ["solid-1"], kind: "slip", slipPlay: 0.01 }, /slipPlay/],
      [{ ids: ["solid-1"], kind: "slip", slipMake: "bogus" }, /slipMake/],
      [{ ids: ["solid-1"], kind: "slip", slipClips: "bogus" }, /slipClips/],
      [{ ids: ["solid-1"], kind: "slip", slipFitTest: "yes" }, /slipFitTest/],
      [{ ids: ["solid-1"], kind: "slip", slipStraps: 1 }, /slipStraps/],
      [{ ids: ["solid-1"], kind: "slip", slipSpout: "no" }, /slipSpout/],
      [{ ids: ["solid-1"], kind: "slip", slipThickBase: "yes" }, /slipThickBase/],
    ];
    for (const [params, pattern] of cases) {
      const res = await editor.run("make_mold", params);
      expect(res.ok, JSON.stringify(params)).toBe(false);
      expect(res.error, JSON.stringify(params)).toMatch(pattern);
      expect(await editor.sceneKey()).toBe(before);
    }
  });

  it("handles brick figure, movingFigure, free scale, brickPlayUnder null reset, idempotency, and seeded invalid fuzzing", async () => {
    const editor = await openEditor([box("solid-1"), box("solid-2", { x: 40 })]);

    // Create brick figure with free scale via brickPitch alone, and brickPlayUnder.
    const fig = await editor.run("create_shape", {
      kind: "brick", brickType: "figure", brickPlates: 10, brickPitch: 16, brickPlay: 0.1, brickPlayUnder: 0.2,
    });
    expect(fig.ok, fig.error).toBe(true);
    const figObj = fig.data?.object as { id: string; settings?: Record<string, unknown> };
    expect(figObj.settings).toMatchObject({ brickType: "figure", brickPlates: 10, brickScale: "free", brickPitch: 16, brickPlay: 0.1, brickPlayUnder: 0.2 });

    // Re-sending the exact same settings changes nothing.
    const figBefore = await editor.sceneKey();
    const figAgain = await editor.run("update_object", {
      id: figObj.id, brickType: "figure", brickPlates: 10, brickScale: "free", brickPitch: 16, brickPlay: 0.1, brickPlayUnder: 0.2,
    });
    expect(figAgain.ok, figAgain.error).toBe(true);
    expect(await editor.sceneKey()).toBe(figBefore);

    // Clearing brickPlayUnder with null makes it follow brickPlay again.
    const resetUnder = await editor.run("update_object", { id: figObj.id, brickPlayUnder: null });
    expect(resetUnder.ok, resetUnder.error).toBe(true);
    expect((resetUnder.data?.object as { settings?: Record<string, unknown> }).settings?.brickPlayUnder).toBeUndefined();

    // Switching to movingFigure with width winning over brickPitch at free scale.
    const moving = await editor.run("create_shape", {
      kind: "brick", brickType: "movingFigure", brickPlates: 10, brickScale: "free", brickPitch: 12, width: 60,
    });
    expect(moving.ok, moving.error).toBe(true);
    expect((moving.data?.object as { dimensions: { width: number } }).dimensions.width).toBeCloseTo(60, 1);

    // Seeded pseudo-random invalid-input sequence across new MCP commands: every call must fail cleanly and leave scene unchanged.
    const stable = await editor.sceneKey();
    let state = 390512345;
    const nextInt = (max: number) => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state % max;
    };
    const badValues: unknown[] = [Number.NaN, Number.POSITIVE_INFINITY, "not-a-number", [], {}, -999, 9999999];
    const fuzzPool: Array<() => [string, Record<string, unknown>]> = [
      () => ["add_moulding", { id: "solid-1", edgeIds: "top", width: badValues[nextInt(badValues.length)] }],
      () => ["add_moulding", { id: "solid-1", edgeIds: "top", sharpAngle: badValues[nextInt(badValues.length)] }],
      () => ["add_moulding", { id: "solid-1", edgeIds: [0, badValues[nextInt(5)]] }],
      () => ["cut_out", { hostId: "solid-1", partId: "solid-2", partIds: ["solid-2"] }],
      () => ["cut_out", { hostId: "solid-1", partIds: ["solid-1"] }],
      () => ["cut_out", { hostId: "solid-1", partIds: ["solid-2", "solid-2"] }],
      () => ["cut_out", { hostId: "solid-1", partId: "solid-2", clearance: badValues[nextInt(badValues.length)] }],
      () => ["view_mode", { mode: "presentation", background: badValues[nextInt(badValues.length)] }],
      () => ["make_mold", { ids: ["solid-1"], kind: "slip", slipTurn: badValues[nextInt(badValues.length)] }],
      () => ["make_mold", { ids: ["solid-1"], kind: "slip", slipSides: badValues[nextInt(badValues.length)] }],
      () => ["paint_object", { id: "solid-1", strokes: [{ mode: "circle", point: [0, 20, 0], color: "#ff0000", diameter: badValues[nextInt(badValues.length)] }] }],
      () => ["create_shape", { kind: "text", text: "Hi", stroke: { width: badValues[nextInt(badValues.length)] } }],
    ];
    for (let step = 0; step < 36; step += 1) {
      const [action, params] = fuzzPool[nextInt(fuzzPool.length)]();
      const res = await editor.run(action, params);
      expect(res.ok, `step ${step}: ${action} ${JSON.stringify(params)}`).toBe(false);
      expect(res.error && res.error.length > 0, `step ${step}: error message`).toBe(true);
    }
    expect(await editor.sceneKey()).toBe(stable);
  });
});
