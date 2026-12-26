// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { EXPORT_PICTURE_DEADLINE_MS } from "@/lib/backupDownload";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-22 (suche-S2 Finding 6): save_project through the MCP bridge must cap its thumbnail capture with
 * EXPORT_PICTURE_DEADLINE_MS so a hidden tab or minimized window (where canvas.toBlob never fires) still saves
 * the .lyl without a thumbnail instead of hanging until the 180 s MCP timeout.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: () => null,
}));

type Answer = { ok: boolean; error?: string; data?: { fileName?: string; bytes?: number; objects?: number; base64?: string } };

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
  vi.useRealTimers();
  delete window.layerlingCaptureCanvasAsync;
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
  const box = canonicalizeShape({ id: "box-1", kind: "box", name: "Box", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#cc8844" } as WorkplaneShape);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-save", projectName: "HiddenTab", projectRevision: 1, initialShapes: [box],
    initialHistory: [editorHistoryEntry([box], [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  let count = 0;
  const dispatch = (action: string, params: object = {}) => {
    const id = `c${count += 1}`;
    const answered = new Promise<Answer>((resolve) => answers.set(id, resolve));
    queue.push({ id, action, params });
    wake();
    return answered;
  };
  return { dispatch };
}

describe("Audit gp35-22: MCP save_project does not hang when thumbnail capture stalls", () => {
  it("falls back to saving without a thumbnail after EXPORT_PICTURE_DEADLINE_MS", async () => {
    const editor = await openEditor();
    // Simulate a hidden browser tab / minimized window where canvas.toBlob never fires.
    window.layerlingCaptureCanvasAsync = () => new Promise<string>(() => {});
    const pending = editor.dispatch("save_project", {});
    const outcome = await Promise.race([
      pending.then((answer) => ({ timedOut: false as const, answer })),
      new Promise<{ timedOut: true }>((resolve) => setTimeout(() => resolve({ timedOut: true }), EXPORT_PICTURE_DEADLINE_MS + 1500)),
    ]);
    expect(outcome.timedOut).toBe(false);
    if (!outcome.timedOut) {
      expect(outcome.answer.ok).toBe(true);
      expect(outcome.answer.data?.fileName).toBe("HiddenTab.lyl");
      expect(outcome.answer.data?.objects).toBe(1);
      expect(outcome.answer.data?.bytes).toBeGreaterThan(0);
    }
  });
});
