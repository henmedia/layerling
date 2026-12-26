// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { loadTextFonts } from "@/lib/textFonts";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-22: layer_text must return its built cable channel setting (`cable`) alongside layers/keyring/flush/back,
 * and layer_icon must return its built layers, keyring, and flush alongside width, finishedWidth, and back.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: () => null,
}));

vi.mock("@/lib/editorSketchCad", async (original) => ({
  ...(await original<object>()),
  cadShapeFromSketchProfile: async (sketchProfile: SketchProfile, height: number, body?: WorkplaneShape | null) => {
    const xs = sketchProfile.points.map((point) => point.x);
    const zs = sketchProfile.points.map((point) => point.z);
    const width = Math.max(1, Math.max(...xs) - Math.min(...xs));
    const depth = Math.max(1, Math.max(...zs) - Math.min(...zs));
    return {
      id: body?.id ?? `sketch-${Math.random().toString(36).slice(2, 8)}`,
      kind: "box",
      name: body?.name ?? "Sketch",
      x: 0,
      z: 0,
      elevation: 0,
      width,
      depth,
      height,
      size: Math.max(width, depth),
      rotation: 0,
      color: body?.color ?? "#cc8844",
      sketchProfile,
    } as WorkplaneShape;
  },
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

const corners = [["a", 0, 0], ["b", 20, 0], ["c", 20, 20], ["d", 0, 20]] as const;
const squareProfile = {
  points: corners.map(([id, x, z]) => ({ id, x, z })),
  segments: corners.map(([id], index) => ({ id: `s${id}`, type: "line", startId: id, endId: corners[(index + 1) % 4]![0] })),
} as unknown as SketchProfile;

async function openEditor() {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { makeShapeFromAsset, toolbarShapeAssets } = await import("@/lib/shapeCatalog");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const queue: object[] = [];
  const answers = new Map<string, (answer: Answer) => void>();
  let wake = () => {};
  const realFetch = globalThis.fetch;
  vi.stubGlobal("fetch", async (url: string, init?: { body?: string; signal?: AbortSignal }) => {
    if (typeof url === "string" && !url.includes("/api/layerling-mcp")) return realFetch(url, init as RequestInit);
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
  const textAsset = toolbarShapeAssets.find((entry) => entry.kind === "text")!;
  const textShape = canonicalizeShape({ ...makeShapeFromAsset(textAsset, { x: 0, z: 0 }), id: "text-1", text: "Ada", font: "Sans" } as WorkplaneShape);
  const iconShape = canonicalizeShape({ id: "icon-1", kind: "box", name: "Icon", x: 50, z: 0, elevation: 0, width: 20, depth: 20, height: 2, size: 20, rotation: 0, color: "#cc8844", sketchProfile: squareProfile } as WorkplaneShape);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-tags", projectName: "Tags", projectRevision: 1, initialShapes: [textShape, iconShape],
    initialHistory: [editorHistoryEntry([textShape, iconShape], [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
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

describe("Audit gp35-22: layer_text and layer_icon return every built option they take", () => {
  it("layer_text returns cable when set and null when cleared", async () => {
    const editor = await openEditor();
    const withCable = await editor.run("layer_text", {
      id: "text-1",
      cable: { diameter: 4, grip: 1 },
    });
    expect(withCable.error).toBeUndefined();
    expect(withCable.ok).toBe(true);
    expect(withCable.data?.cable).toMatchObject({ diameter: 4, grip: 1 });

    const cleared = await editor.run("layer_text", {
      id: "text-1",
      cable: null,
    });
    expect(cleared.error).toBeUndefined();
    expect(cleared.ok).toBe(true);
    expect(cleared.data?.cable).toBeNull();
  });

  it("layer_icon returns layers, keyring, and flush alongside width, finishedWidth, and back", async () => {
    const editor = await openEditor();
    const made = await editor.run("layer_icon", {
      id: "icon-1",
      width: 24,
      keyring: { side: "left", diameter: 4 },
      flush: { depth: 0.8 },
    });
    expect(made).toMatchObject({ ok: true });
    expect(Array.isArray(made.data?.layers)).toBe(true);
    expect((made.data?.layers as unknown[]).length).toBeGreaterThanOrEqual(2);
    expect(made.data?.keyring).toMatchObject({ side: "left", diameter: 4 });
    expect(made.data?.flush).toEqual({ depth: 0.8 });
  });
});
