// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { mcpSketchFillProfile } from "@/lib/editorMcpSummary";
import { DEFAULT_NARROWER_WIDTH } from "@/lib/textFillChoice";
import { loadTextFonts } from "@/lib/textFonts";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";
// @ts-expect-error - plain JS MCP schema
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

/*
 * Audit gp39-05: MCP stroke/silhouette validation on text and sketch bodies (including
 * Wider/Narrower, null handling, Narrower default width parity with the panel, and tool hints).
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
beforeAll(async () => {
  await loadTextFonts();
  await import("@/components/LayerlingEditor");
}, 240000);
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

const rectProfile: SketchProfile = {
  points: [
    { id: "p1", x: -10, z: -10 },
    { id: "p2", x: 10, z: -10 },
    { id: "p3", x: 10, z: 10 },
    { id: "p4", x: -10, z: 10 },
  ],
  segments: [
    { id: "s1", startId: "p1", endId: "p2", kind: "line" },
    { id: "s2", startId: "p2", endId: "p3", kind: "line" },
    { id: "s3", startId: "p3", endId: "p4", kind: "line" },
    { id: "s4", startId: "p4", endId: "p1", kind: "line" },
  ],
};

async function openEditor() {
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
  const text = canonicalizeShape({
    id: "text-1", kind: "text", name: "Text", text: "Hi", font: "Sans",
    x: 0, z: 0, elevation: 0, width: 20, depth: 10, height: 4, size: 20, rotation: 0, color: "#44cc88",
  } as WorkplaneShape);
  const sketch = canonicalizeShape({
    id: "sketch-1", kind: "sketch", name: "Sketch",
    x: 40, z: 0, elevation: 0, width: 20, depth: 20, height: 5, size: 20, rotation: 0, color: "#cc8844",
    sketchProfile: rectProfile,
  } as WorkplaneShape);
  const initial = [text, sketch];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-gp39-05-stroke", projectName: "StrokeMcp", projectRevision: 1, initialShapes: initial,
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

describe("audit gp39-05: stroke validation and Narrower parity", () => {
  it("refuses malformed stroke objects and wrong-type subfields in mcpSketchFillProfile", () => {
    for (const bad of [
      { stroke: "bad" },
      { stroke: 123 },
      { stroke: true },
      { stroke: [] },
      { stroke: { width: "2" } },
      { stroke: { width: true } },
      { stroke: { width: 0.01 } },
      { stroke: { width: 501 } },
      { stroke: { width: 1, align: "bogus" } },
      { stroke: { width: 1, join: "bogus" } },
      { stroke: { width: 1, cap: "bogus" } },
      { stroke: { width: 1, edge: -1 } },
      { stroke: { width: 1, edge: "0.4" } },
      { silhouette: "true" },
    ]) {
      expect(() => mcpSketchFillProfile(rectProfile, bad), JSON.stringify(bad)).toThrow(/stroke|silhouette/);
    }
    // null on optional stroke subfields counts as omitted / clears edge.
    const withEdge: SketchProfile = { ...rectProfile, stroke: { width: 2, align: "outside", join: "round", cap: "flat", edge: 0.4 } };
    expect(mcpSketchFillProfile(withEdge, { stroke: { align: null, join: null, cap: null, edge: null } })?.stroke).toEqual({
      width: 2, align: "outside", join: "round", cap: "flat",
    });
  });

  it("describes shrink (Narrower) in create_shape and update_object stroke descriptions", () => {
    for (const name of ["layerling_create_shape", "layerling_update_object"]) {
      const tool = (tools as Array<{ name: string; inputSchema: { properties: Record<string, { description?: string }> } }>).find((entry) => entry.name === name)!;
      expect(tool.inputSchema.properties.stroke.description, name).toContain("shrink");
    }
  });

  it("refuses malformed strokes on create_shape and update_object, matches panel Narrower default, and stays idempotent", async () => {
    const editor = await openEditor();
    const before = await editor.sceneKey();

    const badCalls: Array<[string, Record<string, unknown>, RegExp]> = [
      ["create_shape", { kind: "text", text: "Hi", stroke: "bad" }, /stroke/],
      ["create_shape", { kind: "text", text: "Hi", stroke: 123 }, /stroke/],
      ["create_shape", { kind: "text", text: "Hi", stroke: [] }, /stroke/],
      ["create_shape", { kind: "text", text: "Hi", stroke: { width: 1, align: "bogus" } }, /align/],
      ["create_shape", { kind: "text", text: "Hi", stroke: { width: "1" } }, /width/],
      ["create_shape", { kind: "text", text: "Hi", stroke: { width: 0.01 } }, /width/],
      ["create_shape", { kind: "text", text: "Hi", silhouette: "yes" }, /silhouette/],
      ["update_object", { id: "text-1", stroke: "bad" }, /stroke/],
      ["update_object", { id: "text-1", stroke: [] }, /stroke/],
      ["update_object", { id: "text-1", stroke: { align: "bogus" } }, /align/],
      ["update_object", { id: "text-1", stroke: { width: 600 } }, /width/],
      ["update_object", { id: "text-1", silhouette: "yes" }, /silhouette/],
      ["update_object", { id: "sketch-1", stroke: "bad" }, /stroke/],
      ["update_object", { id: "sketch-1", stroke: { align: "bogus" } }, /align/],
    ];
    for (const [action, params, pattern] of badCalls) {
      const res = await editor.run(action, params);
      expect(res.ok, `${action} ${JSON.stringify(params)}`).toBe(false);
      expect(res.error, `${action} ${JSON.stringify(params)}`).toMatch(pattern);
      expect(await editor.sceneKey()).toBe(before);
    }

    // Choosing Narrower (align: "shrink") on a plain text without width starts at 0.2 mm as in the panel.
    const narrower = await editor.run("update_object", { id: "text-1", stroke: { align: "shrink" } });
    expect(narrower.ok, narrower.error).toBe(true);
    expect((narrower.data?.object as { textStroke?: { width: number; align: string } }).textStroke).toMatchObject({
      align: "shrink",
      width: DEFAULT_NARROWER_WIDTH,
    });

    // Sending the exact same stroke again changes nothing.
    const afterNarrower = await editor.sceneKey();
    const again = await editor.run("update_object", { id: "text-1", stroke: { align: "shrink", width: DEFAULT_NARROWER_WIDTH } });
    expect(again.ok, again.error).toBe(true);
    expect(await editor.sceneKey()).toBe(afterNarrower);

    // Wider (align: "grow") works and null clears it back to filled.
    const wider = await editor.run("update_object", { id: "text-1", stroke: { align: "grow", width: 1.5, join: "round" } });
    expect(wider.ok, wider.error).toBe(true);
    expect((wider.data?.object as { textStroke?: { width: number; align: string; join: string } }).textStroke).toMatchObject({
      align: "grow",
      width: 1.5,
      join: "round",
    });
    const cleared = await editor.run("update_object", { id: "text-1", stroke: null });
    expect(cleared.ok, cleared.error).toBe(true);
    expect((cleared.data?.object as { textStroke?: unknown }).textStroke ?? null).toBeNull();
  });
});
