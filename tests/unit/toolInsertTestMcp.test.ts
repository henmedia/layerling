// @vitest-environment jsdom
import path from "node:path";
import { pathToFileURL } from "node:url";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/* The tool insert's test print (Discussion #2427) through the real editor, as an AI asks for it. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: () => null,
}));

// The sketch worker is not here: the pockets' body is a box round their outline.
vi.mock("@/lib/editorSketchCad", async (original) => ({
  ...(await original<object>()),
  cadShapeFromSketchProfile: async (profile: SketchProfile, height: number) => {
    const xs = profile.points.map((point) => point.x);
    const zs = profile.points.map((point) => point.z);
    const width = Math.max(...xs) - Math.min(...xs);
    return { id: "sketch", name: "Sketch", kind: "box", color: "#888888", x: (Math.max(...xs) + Math.min(...xs)) / 2, z: (Math.max(...zs) + Math.min(...zs)) / 2, elevation: 0, size: width, width, depth: Math.max(...zs) - Math.min(...zs), height, rotation: 0 };
  },
}));

type Answer = { ok: boolean; error?: string; data?: Record<string, unknown> };

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => {
  // The kernel that cuts the plate, from the files beside the tests instead of the page's address.
  const { setManifoldAssetBase } = await import("@/lib/editorMeshCore");
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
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
    projectId: "p-insert-test", projectName: "InsertTest", projectRevision: 1, initialShapes: initial,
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

describe("create_tool_insert with testPrint", () => {
  const tools = [box("left", { x: -40 }), box("right", { x: 40 })];

  it("places a thin test print in front of what is there, instead of the insert", async () => {
    const editor = await openEditor(tools);
    const answer = await editor.run("create_tool_insert", { ids: ["left", "right"], name: "Try me", testPrint: { part: "both", pockets: [2], thickness: 1.2 } });
    expect(answer.error).toBeUndefined();
    const { object, pockets, insertSize, size } = answer.data as { object: Record<string, unknown>; pockets: number; insertSize: Record<"width" | "depth" | "height", number>; size: Record<"width" | "depth" | "height", number> };
    expect(object).toMatchObject({ name: "Try me" });
    expect(object.toolInsert).toBeUndefined();
    expect(pockets).toBe(2);
    expect(size.height).toBeCloseTo(1.2, 4);
    expect(insertSize.height).toBe(12);
    // The plate for one pocket of 21 mm with its rim of 4 mm, the gap, and the frame as large as the insert in front of it.
    expect(size.width).toBeCloseTo(insertSize.width, 0);
    expect(size.depth).toBeCloseTo(29 + 8 + insertSize.depth, 0);
    const scene = (await editor.run("get_scene")).data as { shapes: { position: { z: number } }[] };
    expect(scene.shapes).toHaveLength(3);
    // The tools stand on the plate's middle line, 20 mm deep.
    expect(scene.shapes[2].position.z - size.depth / 2).toBeGreaterThan(10);
  });

  it("refuses settings out of range and leaves the design as it is", async () => {
    const editor = await openEditor(tools);
    const before = await editor.sceneKey();
    for (const [testPrint, message] of [[{ thickness: 9 }, /0\.4 to 5/], [{ pockets: [3] }, /1 to 2/], [false, /testPrint/]] as const) {
      const answer = await editor.run("create_tool_insert", { ids: ["left", "right"], testPrint });
      expect(answer.ok).toBe(false);
      expect(answer.error).toMatch(message);
    }
    expect(await editor.sceneKey()).toBe(before);
  });
});

describe("create_tool_insert with inlays", () => {
  const tools = [box("left", { x: -40 }), box("right", { x: 40 })];

  it("places the coloured pieces instead of the insert, and refuses them together with a test print", async () => {
    const editor = await openEditor(tools);
    const before = await editor.sceneKey();
    for (const [more, message] of [[{ inlays: true, testPrint: true }, /one at a time/], [{ inlays: { gap: 3 } }, /0 to 2/]] as const) {
      const refused = await editor.run("create_tool_insert", { ids: ["left", "right"], ...more });
      expect(refused.error).toMatch(message);
    }
    expect(await editor.sceneKey()).toBe(before);
    const answer = await editor.run("create_tool_insert", { ids: ["left", "right"], inlays: { thickness: 1.4 } });
    expect(answer.error).toBeUndefined();
    const { object, pockets, size } = answer.data as { object: Record<string, unknown>; pockets: number; size: { width: number; height: number } };
    expect(object.toolInsert).toBeUndefined();
    expect(pockets).toBe(2);
    expect(size.height).toBeCloseTo(1.4, 4);
    expect(((await editor.run("get_scene")).data as { shapes: unknown[] }).shapes).toHaveLength(3);
  });
});
