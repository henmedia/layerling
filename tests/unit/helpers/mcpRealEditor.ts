import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/** What the bridge answers a command with. */
export type McpAnswer = { ok: boolean; error?: string; data?: Record<string, unknown> & { object?: Record<string, unknown> & { id: string }; note?: string } };

/** What jsdom leaves out and the editor asks for. Call it before the editor is loaded. */
export function prepareBrowser() {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
}

/** The real editor with `shapes`; `run` sends a command of an assistant over its own bridge and waits for the answer. The test replaces the viewport. */
export async function openMcpEditor(shapes: WorkplaneShape[]) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const queue: object[] = [];
  const answers = new Map<string, (answer: McpAnswer) => void>();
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
  const initialShapes = shapes.map(canonicalizeShape);
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root: Root = createRoot(container);
  await act(async () => root.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes,
    initialHistory: [editorHistoryEntry(initialShapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  let count = 0;
  return {
    run: async (action: string, params: object) => {
      let answer!: McpAnswer;
      await act(async () => {
        const id = `c${count += 1}`;
        const answered = new Promise<McpAnswer>((resolve) => answers.set(id, resolve));
        queue.push({ id, action, params });
        wake();
        answer = await answered;
      });
      return answer;
    },
    close: async () => {
      await act(async () => root.unmount());
      container.remove();
      vi.unstubAllGlobals();
    },
  };
}
