// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { referenceImageShape } from "@/lib/referenceImage";
import { mcpToolInsertLabels } from "@/lib/toolInsertLabels";
import type { PocketRing } from "@/lib/toolInsert";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp39-05: MCP validation and null = left out for reference_image (paint/trace),
 * paint_object, view_mode (presentation background), and create_tool_insert (labels).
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

const refImg = (id = "img-1", more: object = {}) => ({
  ...referenceImageShape({ dataUrl: "data:image/png;base64,AAAA", mimeType: "image/png", pixelWidth: 100, pixelHeight: 100 }, "Plan", id),
  ...more,
}) as WorkplaneShape;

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
    projectId: "p-gp39-05-pvi", projectName: "PviMcp", projectRevision: 1, initialShapes: initial,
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

describe("audit gp39-05: mcpToolInsertLabels and null = left out", () => {
  const sampleRing: PocketRing = {
    nodes: [
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 20, y: 10 },
      { x: 0, y: 10 },
    ],
  };

  it("treats null on optional label fields as omitted and rejects array entries or empty pockets cleanly", () => {
    const labels = mcpToolInsertLabels([{ pocket: 1, text: "10 mm", turned: null, x: null, z: null }], [sampleRing], [0]);
    expect(labels).toHaveLength(1);
    expect(labels[0]).toMatchObject({ text: "10 mm" });
    expect(labels[0].turned).toBeUndefined();
    expect(labels[0].offset).toBeUndefined();
    expect(() => mcpToolInsertLabels([[]], [sampleRing], [0])).toThrow(/labels must be/);
    expect(() => mcpToolInsertLabels([{ pocket: 1, text: "10 mm" }], [], [])).not.toThrow(/1 to 0/);
  });

  it("drops null top-level fields in mcpShapeParams for reference_image, paint_object, view_mode, create_tool_insert", () => {
    expect(mcpShapeParams("view_mode", { mode: null, background: null, turntable: null, save: null })).toEqual({});
    expect(mcpShapeParams("reference_image", { id: "img-1", paint: null, trace: null, x: null })).toEqual({ id: "img-1" });
    expect(mcpShapeParams("paint_object", { id: "a", clear: null, strokes: null })).toEqual({ id: "a" });
    expect(mcpShapeParams("create_tool_insert", { svg: "<svg/>", labels: null, grips: null, labelSize: null })).toEqual({ svg: "<svg/>" });
  });
});

describe("audit gp39-05: view_mode, reference_image, paint_object, create_tool_insert through the real editor", () => {
  it("handles view_mode null fields, presentation background validation, and idempotency", async () => {
    const editor = await openEditor([box("solid-1")]);
    expect(await editor.run("view_mode", { mode: null, background: null, turntable: null, save: null })).toMatchObject({ ok: true, data: { mode: "off", turntable: false } });
    expect(await editor.run("view_mode", { mode: "presentation", background: "#8a949c" })).toMatchObject({ ok: true, data: { mode: "presentation", background: "#8a949c" } });
    expect(await editor.run("view_mode", { background: "#8A949C" })).toMatchObject({ ok: true, data: { mode: "presentation", background: "#8a949c" } });
    expect(await editor.run("view_mode", { background: "editor" })).toMatchObject({ ok: true, data: { mode: "presentation", background: "editor" } });
    expect(await editor.run("view_mode", { text: "Cup\nFor: Client", textBox: "none", textCorner: "topRight" })).toMatchObject({ ok: true, data: { text: { shown: true, text: "Cup\nFor: Client", color: "#333333", box: "none", corner: "topRight" } } });
    for (const bad of [{ text: 5 }, { text: "x".repeat(601) }, { textColor: "red" }, { textBox: "" }, { textCorner: "middle" }, { mode: "preview", text: "x" }]) expect(await editor.run("view_mode", bad)).toMatchObject({ ok: false });
    expect(await editor.run("view_mode", { text: "" })).toMatchObject({ ok: true, data: { mode: "presentation", text: { shown: false } } });
    expect(await editor.run("view_mode", { explode: 60, explodeDirection: "all" })).toMatchObject({ ok: true, data: { mode: "presentation", explode: 60, explodeDirection: "all" } });
    expect(await editor.run("view_mode", { explodeDirection: "x" })).toMatchObject({ ok: true, data: { explode: 60, explodeDirection: "x" } });
    for (const bad of [{ explode: -1 }, { explode: 201 }, { explode: "50" }, { explodeDirection: "up" }, { mode: "preview", explode: 50 }]) expect(await editor.run("view_mode", bad)).toMatchObject({ ok: false });
    expect(await editor.run("view_mode", { mode: "off" })).toMatchObject({ ok: true });
    expect(await editor.run("view_mode", { mode: "presentation" })).toMatchObject({ ok: true, data: { explode: 0, explodeDirection: "z" } });
    for (const bad of [{ background: "red" }, { background: "" }, { background: 123 }, { mode: "preview", background: "#8a949c" }]) {
      const res = await editor.run("view_mode", bad);
      expect(res.ok, JSON.stringify(bad)).toBe(false);
      expect(res.error, JSON.stringify(bad)).toMatch(/background/);
    }
    expect(await editor.run("view_mode", { mode: "off" })).toMatchObject({ ok: true, data: { mode: "off" } });
  });

  it("handles reference_image null fields, trace: false, and rejects bad paint/trace/name/locked inputs", async () => {
    const editor = await openEditor([box("solid-1"), refImg("img-1")]);
    const before = await editor.sceneKey();

    expect(await editor.run("reference_image", { id: "img-1", x: null, z: null, rotation: null, opacity: null, calibrate: null, locked: null, name: null, trace: null, paint: null })).toMatchObject({ ok: true });
    expect(await editor.run("reference_image", { id: "img-1", trace: false })).toMatchObject({ ok: true });
    expect(await editor.sceneKey()).toBe(before);

    const badCases: Array<[Record<string, unknown>, RegExp]> = [
      [{ id: "img-1", paint: [] }, /paint/],
      [{ id: "img-1", trace: [] }, /trace/],
      [{ id: "img-1", locked: "yes" }, /locked/],
      [{ id: "img-1", name: 123 }, /name/],
      [{ id: "img-1", paint: { colors: 0 } }, /colors/],
      [{ id: "img-1", paint: { colors: 17 } }, /colors/],
      [{ id: "img-1", paint: { colors: 2.5 } }, /colors/],
      [{ id: "img-1", paint: { colors: "4" } }, /colors/],
      [{ id: "img-1", paint: { background: "yes" } }, /background/],
      [{ id: "img-1", paint: { ids: [] } }, /ids/],
      [{ id: "img-1", paint: { ids: ["missing"] } }, /No object/],
    ];
    for (const [params, pattern] of badCases) {
      const res = await editor.run("reference_image", params);
      expect(res.ok, JSON.stringify(params)).toBe(false);
      expect(res.error, JSON.stringify(params)).toMatch(pattern);
      expect(await editor.sceneKey()).toBe(before);
    }

    // null inside paint subfields must not be refused by validation.
    const paintNull = await editor.run("reference_image", { id: "img-1", paint: { colors: null, background: null, ids: null } });
    expect(paintNull.error ?? "").not.toMatch(/paint\.(colors|background|ids)/);
  });

  it("refuses out-of-range/wrong-type paint_object strokes and counter-roles while taking null as omitted", async () => {
    const editor = await openEditor([
      box("solid-1"),
      box("hidden-1", { hidden: true }),
      box("locked-1", { locked: true }),
      box("hole-1", { hole: true }),
      box("ruler-1", { kind: "ruler" }),
    ]);
    const before = await editor.sceneKey();

    expect(await editor.run("paint_object", { id: "solid-1", clear: null, strokes: null })).toMatchObject({ ok: true, data: { strokes: 0 } });
    expect(await editor.sceneKey()).toBe(before);

    const badCases: Array<[Record<string, unknown>, RegExp]> = [
      [{ id: "solid-1", clear: "yes" }, /clear/],
      [{ id: "solid-1", strokes: [[]] }, /strokes\[0\]/],
      [{ id: "solid-1", strokes: [{ mode: "circle", point: [0, 20, 0], color: "#ff0000", diameter: "10" }] }, /diameter/],
      [{ id: "solid-1", strokes: [{ mode: "circle", point: [0, 20, 0], color: "#ff0000", diameter: 0.1 }] }, /diameter/],
      [{ id: "solid-1", strokes: [{ mode: "circle", point: [0, 20, 0], color: "#ff0000", diameter: 1001 }] }, /diameter/],
      [{ id: "solid-1", strokes: [{ mode: "fill", point: [0, 20, 0], color: "#ff0000", angle: 0 }] }, /angle/],
      [{ id: "solid-1", strokes: [{ mode: "fill", point: [0, 20, 0], color: "#ff0000", angle: 91 }] }, /angle/],
      [{ id: "solid-1", strokes: [{ mode: "height", point: [0, 10, 0], color: "#ff0000", band: 0.1 }] }, /band/],
      [{ id: "solid-1", strokes: [{ mode: "gaps", area: 0.05 }] }, /area/],
      [{ id: "solid-1", strokes: [{ mode: "gaps", area: 501 }] }, /area/],
      [{ id: "solid-1", strokes: [{ mode: "circle", point: [0, 20, 0], color: "#ff0000", ball: "yes" }] }, /ball/],
      [{ id: "solid-1", strokes: [{ mode: "circle", point: [0, 20, 0], erase: "yes" }] }, /erase/],
      [{ id: "solid-1", strokes: [{ mode: "circle", point: [0, 20, 0], normal: "bad", color: "#ff0000" }] }, /normal/],
      [{ id: "solid-1", strokes: [{ mode: "lasso", view: "top", outline: [[0, 0], [10, 0], [10, 10], "bad"], color: "#ff0000" }] }, /outline/],
      [{ id: "solid-1", strokes: [{ mode: "brush", path: [[0, 20, 0]], normals: "bad", color: "#ff0000" }] }, /normals/],
      [{ id: "hidden-1", strokes: [] }, /Show the object/],
      [{ id: "locked-1", strokes: [] }, /Unlock/],
      [{ id: "hole-1", strokes: [] }, /Only a single solid body/],
      [{ id: "ruler-1", strokes: [] }, /Only a single solid body/],
    ];
    for (const [params, pattern] of badCases) {
      const res = await editor.run("paint_object", params);
      expect(res.ok, JSON.stringify(params)).toBe(false);
      expect(res.error, JSON.stringify(params)).toMatch(pattern);
      expect(await editor.sceneKey()).toBe(before);
    }
  });

  it("validates create_tool_insert wrong-type name/fileName/svg/base64 and treats null as omitted", async () => {
    const editor = await openEditor([box("solid-1")]);
    const before = await editor.sceneKey();

    for (const [params, pattern] of [
      [{ svg: "<svg/>", name: 123 }, /name/],
      [{ svg: "<svg/>", fileName: 123 }, /fileName/],
      [{ svg: "<svg/>", base64: 123 }, /base64/],
      [{ base64: "AAAA", svg: 123 }, /svg/],
    ] as const) {
      const res = await editor.run("create_tool_insert", params);
      expect(res.ok, JSON.stringify(params)).toBe(false);
      expect(res.error, JSON.stringify(params)).toMatch(pattern);
      expect(await editor.sceneKey()).toBe(before);
    }

    // null on optional fields must not fail range/enum validation (fails only because "<svg/>" has no closed outline).
    const withNull = await editor.run("create_tool_insert", {
      svg: "<svg/>", labelSize: null, labelDepth: null, labels: null, grips: null, base: null, gripShape: null, magnets: null, paper: null, corners: null,
    });
    expect(withNull.ok).toBe(false);
    expect(withNull.error ?? "").not.toMatch(/must be|go together/);
  });
});
