// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-63 (gegen-claude-22 findings 1 & 2):
 * 1. texture_surface layers[] accepts 1.214.0-compatible inputs (null, empty patternColor, numeric strings,
 *    "true"/"false", and the tool's own returned settings object echoed back) while still refusing misspelled
 *    choices, unknown fonts, and image "own" without imageOwn data; primary layer also accepts null/"true"/"false"
 *    for textVertical.
 * 2. update_object on a hollow shapedCylinder with a non-number shapedWall leaves the existing wall intact
 *    instead of turning it solid (0).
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
    projectId: "p-gp22-follow", projectName: "Gp22Follow", projectRevision: 1, initialShapes: [box],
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

describe("Audit gp35-63: gegen-claude-22 follow-ups", () => {
  it("accepts echoed texture_surface settings, 1.214.0 layer coercions, and primary textVertical null/true/false while refusing invalid values", async () => {
    const editor = await openEditor();

    // First texture the box to obtain the tool's own returned settings payload.
    const first = await editor.run("texture_surface", { id: "box-1", pattern: "grooves", faces: ["front"], detail: "coarse" });
    expect(first.ok).toBe(true);
    const returnedSettings = first.data!.settings as Record<string, unknown>;
    expect(returnedSettings.patternColor).toBe("");
    expect(returnedSettings.imageOwn).toBeNull();

    // Echoing returned settings back as a secondary layer must work.
    const echoed = await editor.run("texture_surface", {
      id: "box-1",
      pattern: "grooves",
      faces: ["front"],
      detail: "coarse",
      layers: [{ ...returnedSettings, faces: ["back"] }],
    });
    expect(echoed.ok, echoed.error).toBe(true);

    // 1.214.0 layer coercions: numeric strings, "true"/"false", null, empty patternColor.
    const coerced = await editor.run("texture_surface", {
      id: "box-1",
      pattern: "grooves",
      faces: ["front"],
      detail: "coarse",
      textVertical: "false",
      layers: [{
        pattern: "grooves",
        faces: ["back"],
        detail: "coarse",
        spacing: "5",
        keepEdges: "false",
        timberGrain: "true",
        patternColor: "",
        imageOwn: null,
        depth: null,
      }],
    });
    expect(coerced.ok, coerced.error).toBe(true);

    // Primary layer textVertical accepts null and "true" too (worked in 1.214.0), while "yes" stays refused.
    const primaryNull = await editor.run("texture_surface", { id: "box-1", pattern: "grooves", faces: ["front"], detail: "coarse", textVertical: null });
    expect(primaryNull.ok, primaryNull.error).toBe(true);
    const primaryBad = await editor.run("texture_surface", { id: "box-1", pattern: "grooves", faces: ["front"], detail: "coarse", textVertical: "yes" });
    expect(primaryBad.ok).toBe(false);
    expect(primaryBad.error).toMatch(/textVertical/);

    // Misspelled choices, unknown fonts, and image "own" without data in layers[] stay refused.
    const badChoice = await editor.run("texture_surface", {
      id: "box-1",
      pattern: "grooves",
      faces: ["front"],
      layers: [{ pattern: "grooves", faces: ["back"], profile: "bogus" }],
    });
    expect(badChoice.ok).toBe(false);
    expect(badChoice.error).toMatch(/layers\[0\]\.profile/);

    const badFont = await editor.run("texture_surface", {
      id: "box-1",
      pattern: "grooves",
      faces: ["front"],
      layers: [{ pattern: "text", faces: ["back"], textContent: "Hi", textFont: "NoSuchFont999" }],
    });
    expect(badFont.ok).toBe(false);
    expect(badFont.error).toMatch(/layers\[0\]\.textFont/);

    const badOwnImage = await editor.run("texture_surface", {
      id: "box-1",
      pattern: "grooves",
      faces: ["front"],
      layers: [{ pattern: "image", faces: ["back"], image: "own", imageOwn: null }],
    });
    expect(badOwnImage.ok).toBe(false);
    expect(badOwnImage.error).toMatch(/layers\[0\]\.image/);
  });

  it("keeps a hollow shapedCylinder wall intact when update_object passes a non-number shapedWall", async () => {
    const editor = await openEditor();

    const created = await editor.run("create_shape", { kind: "shapedCylinder", width: 40, depth: 40, height: 20, shapedWall: 5 });
    expect(created.ok).toBe(true);
    const obj = created.data!.object as { id: string; settings?: Record<string, unknown> };
    expect(obj.settings?.shapedWall).toBe(5);

    const updated = await editor.run("update_object", { id: obj.id, shapedWall: "3" });
    expect(updated.ok).toBe(true);
    const after = updated.data!.object as { id: string; settings?: Record<string, unknown> };
    expect(after.settings?.shapedWall).toBe(5);
  });
});
