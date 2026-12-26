// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-63: MCP shape/placement/perforate handlers must reject wrong-type and out-of-range
 * arguments naming the argument instead of silently falling back to defaults or clamping.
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
  const box1 = canonicalizeShape({ id: "box-1", kind: "box", name: "Box1", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#cc8844" } as WorkplaneShape);
  const box2 = canonicalizeShape({ id: "box-2", kind: "box", name: "Box2", x: 40, z: 0, elevation: 0, width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#4488cc" } as WorkplaneShape);
  const initial = [box1, box2];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-type", projectName: "TypeVal", projectRevision: 1, initialShapes: initial,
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

describe("Audit gp35-63: MCP type and enum validation for create/placement/perforate/insert tools", () => {
  it("rejects wrong-type and out-of-range arguments with errors naming the argument and leaves the scene unchanged", async () => {
    const editor = await openEditor();
    const before = await editor.sceneKey();

    const cases: Array<[string, Record<string, unknown>, RegExp]> = [
      ["create_shape", { kind: 12345 }, /kind/],
      ["mate_faces", { id: "box-1", face: "bottom", targetId: "box-2", targetFace: "top", mode: "bogus" }, /mode/],
      ["mate_faces", { id: "box-1", face: "bottom", targetId: "box-2", targetFace: "top", mode: 123 }, /mode/],
      ["mate_faces", { id: "box-1", face: "bottom", targetId: "box-2", targetFace: "top", gap: "wide" }, /gap/],
      ["mate_faces", { id: "box-1", face: "bottom", targetId: "box-2", targetFace: "top", center: "yes" }, /center/],
      ["scale_objects", { ids: ["box-1"], percent: 100, realSizeAxis: "bogus" }, /realSizeAxis/],
      ["scale_objects", { ids: ["box-1"], percent: 100, realSizeAxis: 123 }, /realSizeAxis/],
      ["align_objects", { ids: ["box-1", "box-2"], axis: "x", target: "min", anchorId: 123 }, /anchorId/],
      ["align_objects", { ids: ["box-1", "box-2"], axis: "x", target: "min", middleOnSide: "yes" }, /middleOnSide/],
      ["align_objects", { ids: ["box-1", "box-2"], axis: "x", target: "min", gap: -1 }, /gap/],
      ["align_objects", { ids: ["box-1", "box-2"], axis: "x", target: "min", gap: "wide" }, /gap/],
      ["lay_flat", { ids: ["box-1"], face: "bottom", normal: "bad" }, /normal/],
      ["lay_flat", { ids: ["box-1"], face: "bottom", referenceId: 123 }, /referenceId/],
      ["place_on_face", { ids: ["box-1"], targetId: "box-2", targetFace: "top", point: "bad" }, /point/],
      ["place_on_face", { ids: ["box-1"], targetId: "box-2", targetFace: "top", normal: "bad" }, /normal/],
      ["thread_insert", { targetId: "box-1", targetFace: "top", point: "bad", dryRun: true }, /point/],
      ["thread_insert", { targetId: "box-1", targetFace: "top", normal: "bad", dryRun: true }, /normal/],
      ["thread_insert", { targetId: "box-1", targetFace: "top", size: "M3", diameter: "bad", dryRun: true }, /diameter/],
      ["thread_insert", { targetId: "box-1", targetFace: "top", size: "M3", diameter: 0.05, dryRun: true }, /diameter/],
      ["thread_insert", { targetId: "box-1", targetFace: "top", size: "M3", length: 0.05, dryRun: true }, /length/],
      ["thread_insert", { targetId: "box-1", targetFace: "top", size: "M3", dryRun: "yes" }, /dryRun/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", point: "bad" }, /point/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", normal: "bad" }, /normal/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", size: 0.4 }, /size/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", size: 201 }, /size/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", height: 0.4 }, /height/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", holeAngle: 181 }, /holeAngle/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", holeTilt: 61 }, /holeTilt/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", spacing: 0.4 }, /spacing/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", spacing: 401 }, /spacing/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", border: 21 }, /border/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", depth: 0.05 }, /depth/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", topLayer: 0.1 }, /topLayer/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", start: -1 }, /start/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", rackUnits: 7 }, /rackUnits/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", rackUnits: 1.5 }, /rackUnits/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", count: 0 }, /count/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", count: 1.5 }, /count/],
      ["perforate_face", { targetId: "box-1", targetFace: "top", centerHoleSize: "bad" }, /centerHoleSize/],
    ];

    for (const [action, params, pattern] of cases) {
      const res = await editor.run(action, params);
      expect(res.ok, `${action} ${JSON.stringify(params)}`).toBe(false);
      expect(res.error, `${action} ${JSON.stringify(params)}`).toMatch(pattern);
      expect(await editor.sceneKey()).toBe(before);
    }
  });

  it("takes null as left out, as 1.214.0 did", async () => {
    const editor = await openEditor();
    const cases: Array<[string, Record<string, unknown>]> = [
      ["create_shape", { kind: null }],
      ["mate_faces", { id: "box-1", face: "bottom", targetId: "box-2", targetFace: "top", mode: null, gap: null, center: null }],
      ["align_objects", { ids: ["box-1", "box-2"], axis: "x", target: "min", anchorId: null, middleOnSide: null, gap: null }],
      ["lay_flat", { ids: ["box-1"], face: "bottom", normal: null, referenceId: null }],
      ["place_on_face", { ids: ["box-1"], targetId: "box-2", targetFace: "top", point: null, normal: null }],
      ["thread_insert", { targetId: "box-1", targetFace: "top", size: "M3", point: null, normal: null, diameter: null, length: null, dryRun: true }],
      ["magnet_pocket", { targetId: "box-1", targetFace: "top", point: null, normal: null, dryRun: true }],
    ];
    for (const [action, params] of cases) {
      const res = await editor.run(action, params);
      expect(res.error, action).toBeUndefined();
      expect(res.ok, action).toBe(true);
    }
  });
});
