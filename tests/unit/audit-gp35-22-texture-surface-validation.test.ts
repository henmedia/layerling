// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-22: texture_surface must reject invalid textVertical on the primary layer and invalid enums, numbers,
 * booleans, patternColor, imageOwn, and textFont on secondary layers[] entries without mutating the design.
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
  const box = canonicalizeShape({ id: "box-1", kind: "box", name: "Box", x: 0, z: 0, elevation: 0, width: 30, depth: 30, height: 30, size: 30, rotation: 0, color: "#cc8844" } as WorkplaneShape);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-tex", projectName: "TexVal", projectRevision: 1, initialShapes: [box],
    initialHistory: [editorHistoryEntry([box], [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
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
  return { run };
}

describe("Audit gp35-22: texture_surface validates textVertical and secondary layers", () => {
  it("rejects non-boolean textVertical and invalid fields inside layers[]", async () => {
    const editor = await openEditor();

    const badTextVertical = await editor.run("texture_surface", { id: "box-1", pattern: "text", textContent: "Hi", textVertical: "yes" });
    expect(badTextVertical.ok).toBe(false);
    expect(badTextVertical.error).toMatch(/textVertical/);

    const badLayerProfile = await editor.run("texture_surface", {
      id: "box-1",
      pattern: "grooves",
      faces: ["front"],
      layers: [{ pattern: "grooves", faces: ["back"], profile: "bogus" }],
    });
    expect(badLayerProfile.ok).toBe(false);
    expect(badLayerProfile.error).toMatch(/layers\[0\]\.profile/);

    const badLayerNumber = await editor.run("texture_surface", {
      id: "box-1",
      pattern: "grooves",
      faces: ["front"],
      layers: [{ pattern: "grooves", faces: ["back"], depth: "deep" }],
    });
    expect(badLayerNumber.ok).toBe(false);
    expect(badLayerNumber.error).toMatch(/layers\[0\]\.depth/);

    const badLayerBool = await editor.run("texture_surface", {
      id: "box-1",
      pattern: "grooves",
      faces: ["front"],
      layers: [{ pattern: "grooves", faces: ["back"], keepEdges: "no" }],
    });
    expect(badLayerBool.ok).toBe(false);
    expect(badLayerBool.error).toMatch(/layers\[0\]\.keepEdges/);

    const badLayerOwnImage = await editor.run("texture_surface", {
      id: "box-1",
      pattern: "grooves",
      faces: ["front"],
      layers: [{ pattern: "image", faces: ["back"], image: "own" }],
    });
    expect(badLayerOwnImage.ok).toBe(false);
    expect(badLayerOwnImage.error).toMatch(/layers\[0\]\.imageOwn|image own/i);

    const badLayerFont = await editor.run("texture_surface", {
      id: "box-1",
      pattern: "grooves",
      faces: ["front"],
      layers: [{ pattern: "text", faces: ["back"], textContent: "A", textFont: "NoSuchFont999" }],
    });
    expect(badLayerFont.ok).toBe(false);
    expect(badLayerFont.error).toMatch(/layers\[0\]\.textFont/);

    // Nothing was mutated and history still has 1 state.
    const hist = await editor.run("set_history_view", {});
    expect(hist.data?.states).toBe(1);
  });
});
