// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-22: in History view, LayerlingEditor passes historyViewState.placementWorkplane to WorkplaneViewport
 * and saves view.placementWorkplane in save_project, so get_scene (layerling_read_scene) must report the viewed
 * state's workplane rather than the live placementWorkplaneRef.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: () => null,
}));

type Answer = {
  ok: boolean;
  error?: string;
  data?: {
    workplane?: { onBase: boolean; hidden: boolean; origin: { x: number; y: number; z: number }; normal: { x: number; y: number; z: number } };
  };
};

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

async function openEditorWithHistoryWorkplane() {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane, placementWorkplaneFromSurface } = await import("@/lib/placementWorkplane");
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
  const box = canonicalizeShape({ id: "box-1", kind: "box", name: "Box", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#cc8844" } as WorkplaneShape);
  const tilted = placementWorkplaneFromSurface({ x: 10, y: 20, z: 5 }, { x: 0, y: 0.70710678, z: 0.70710678 }, { x: 1, y: 0, z: 0 }, false, true);
  const base = horizontalPlacementWorkplane();
  const history = [
    editorHistoryEntry([box], [], [], tilted),
    editorHistoryEntry([box], [], [], base),
  ];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-hist", projectName: "HistWp", projectRevision: 1, initialShapes: [box],
    initialHistory: history, initialHistoryIndex: 1, initialPlacementWorkplane: base,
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
  return { run, tilted };
}

describe("Audit gp35-22: get_scene reports the viewed history state's workplane", () => {
  it("returns the viewed state's tilted workplane while History view is open, and live base workplane once closed", async () => {
    const editor = await openEditorWithHistoryWorkplane();

    const live = await editor.run("get_scene", {});
    expect(live.ok).toBe(true);
    expect(live.data?.workplane?.onBase).toBe(true);

    expect((await editor.run("set_history_view", { open: true, index: 0 })).ok).toBe(true);
    const viewed = await editor.run("get_scene", {});
    expect(viewed.ok).toBe(true);
    expect(viewed.data?.workplane?.onBase).toBe(false);
    expect(viewed.data?.workplane?.origin.y).toBeCloseTo(20, 4);
    expect(viewed.data?.workplane?.normal.z).toBeCloseTo(editor.tilted.normal.z, 4);

    expect((await editor.run("set_history_view", { open: false })).ok).toBe(true);
    const afterClose = await editor.run("get_scene", {});
    expect(afterClose.ok).toBe(true);
    expect(afterClose.data?.workplane?.onBase).toBe(true);
  });
});
