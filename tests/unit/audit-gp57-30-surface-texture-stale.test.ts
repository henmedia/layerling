// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { normalizeSurfaceTexture, type SurfaceTextureSettings } from "@/lib/surfaceTexture";
import type { SurfaceTextureOutcome } from "@/lib/surfaceTextureShape";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type PendingLayer = {
  pattern: SurfaceTextureSettings["pattern"];
  resolve: (outcome: SurfaceTextureOutcome) => void;
};

let pendingLayers: PendingLayer[] = [];
let capturedOnSurfaceTexture: ((settings: SurfaceTextureSettings, layers?: readonly SurfaceTextureSettings[]) => Promise<void>) | undefined;

const DUMMY_POSITIONS = new Float64Array([
  0, 0, 0, 20, 0, 0, 20, 20, 0,
  0, 0, 0, 20, 20, 0, 0, 20, 0,
]);

function fakeOutcome(): SurfaceTextureOutcome {
  return {
    positions: new Float64Array(DUMMY_POSITIONS),
    stats: {
      triangles: 2,
      projection: "planar",
      around: 0,
      spacing: 2,
      limited: false,
      tooDeep: false,
      bedClamped: false,
    },
    fill: null,
    part: null,
    under: null,
  };
}

vi.mock("@/lib/surfaceTextureShape", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/surfaceTextureShape")>();
  return {
    ...original,
    surfaceTextureInputAsync: vi.fn(async () => new Float64Array(DUMMY_POSITIONS)),
    textureSurfaceOffThread: vi.fn((_positions: Float64Array, settings: SurfaceTextureSettings) => new Promise<SurfaceTextureOutcome>((resolve) => {
      pendingLayers.push({ pattern: settings.pattern, resolve });
    })),
  };
});

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: { onSurfaceTexture?: (settings: SurfaceTextureSettings, layers?: readonly SurfaceTextureSettings[]) => Promise<void> }) => {
    capturedOnSurfaceTexture = props.onSurfaceTexture;
    return null;
  },
}));

type Answer = { ok: boolean; error?: string; data?: Record<string, unknown> };
let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60_000 });

beforeEach(() => {
  pendingLayers = [];
  capturedOnSurfaceTexture = undefined;
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({
    matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});

afterEach(async () => {
  for (const item of pendingLayers) item.resolve(fakeOutcome());
  pendingLayers = [];
  await act(async () => root?.unmount());
  root = null;
  container?.remove();
  container = null;
  vi.unstubAllGlobals();
});

function box(id: string, x: number): WorkplaneShape {
  return canonicalizeShape({
    id, kind: "box", name: id, color: "#3b82f6",
    size: 20, width: 20, depth: 20, height: 20,
    x, z: 0, elevation: 0, rotation: 0,
  });
}

async function openEditor(initialShapes: WorkplaneShape[], selectedIds: string[] = [initialShapes[0].id]) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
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
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-gp57-30-stale", projectName: "SurfaceStale", projectRevision: 1, initialShapes,
    initialHistory: [editorHistoryEntry(initialShapes, selectedIds, [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  let count = 0;
  const run = async (action: string, params: object = {}) => {
    let answer!: Answer;
    await act(async () => {
      const id = `c${count += 1}`;
      const promise = new Promise<Answer>((resolve) => answers.set(id, resolve));
      queue.push({ id, action, params });
      wake();
      answer = await promise;
    });
    return answer;
  };
  const key = async (k: string, opts: { ctrlKey?: boolean } = {}) => {
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts }));
    });
  };
  const waitForLayers = async (minCount: number) => {
    for (let i = 0; i < 40 && pendingLayers.length < minCount; i += 1) {
      await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
    }
  };
  return { run, key, waitForLayers };
}

describe("audit gp57-30: makeSurfaceTexture stops between layers when overtaken or stale", () => {
  it("does not dispatch later layers of an overtaken multi-layer surface texture run", async () => {
    const editor = await openEditor([box("b1", 0)]);
    expect((await editor.run("select_objects", { ids: ["b1"] })).ok).toBe(true);
    expect(capturedOnSurfaceTexture).toBeTypeOf("function");

    const layer0 = normalizeSurfaceTexture({ pattern: "knurl" });
    const layer1 = normalizeSurfaceTexture({ pattern: "grooves", faces: [{ at: [0.5, 1, 0.5], normal: [0, 1, 0] }] });
    const layer2 = normalizeSurfaceTexture({ pattern: "bricks", faces: [{ at: [1, 0.5, 0.5], normal: [1, 0, 0] }] });
    const newer = normalizeSurfaceTexture({ pattern: "squares" });

    // Start run 1 (3 layers: knurl, grooves, bricks).
    let firstRun!: Promise<void>;
    await act(async () => {
      firstRun = capturedOnSurfaceTexture!(layer0, [layer1, layer2]);
    });
    await editor.waitForLayers(1);
    expect(pendingLayers.map((p) => p.pattern)).toEqual(["knurl"]);

    // Start run 2 (1 layer: squares) on the same body before run 1 finishes layer 0.
    let secondRun!: Promise<void>;
    await act(async () => {
      secondRun = capturedOnSurfaceTexture!(newer, []);
    });
    await editor.waitForLayers(2);
    expect(pendingLayers.map((p) => p.pattern)).toEqual(["knurl", "squares"]);

    // Resolve run 1's first layer: because run 1 is overtaken, it must drop immediately and never start grooves/bricks.
    await act(async () => {
      pendingLayers[0].resolve(fakeOutcome());
      await new Promise((r) => setTimeout(r, 40));
    });
    expect(pendingLayers.map((p) => p.pattern)).toEqual(["knurl", "squares"]);
    await act(async () => {
      await firstRun;
    });

    // Resolve run 2 cleanly so no promise hangs.
    await act(async () => {
      pendingLayers[1].resolve(fakeOutcome());
      await secondRun;
    });
  });

  it("does not dispatch later layers when Undo invalidates an in-flight multi-layer run", async () => {
    const editor = await openEditor([box("b1", 0)]);
    await editor.run("create_shape", { kind: "box", x: 30, z: 0, width: 10, depth: 10, height: 10 });
    expect((await editor.run("select_objects", { ids: ["b1"] })).ok).toBe(true);
    expect(capturedOnSurfaceTexture).toBeTypeOf("function");

    const layer0 = normalizeSurfaceTexture({ pattern: "knurl" });
    const layer1 = normalizeSurfaceTexture({ pattern: "grooves", faces: [{ at: [0.5, 1, 0.5], normal: [0, 1, 0] }] });
    const layer2 = normalizeSurfaceTexture({ pattern: "bricks", faces: [{ at: [1, 0.5, 0.5], normal: [1, 0, 0] }] });

    let run!: Promise<void>;
    await act(async () => {
      run = capturedOnSurfaceTexture!(layer0, [layer1, layer2]);
    });
    await editor.waitForLayers(1);
    expect(pendingLayers.map((p) => p.pattern)).toEqual(["knurl"]);

    // User undoes while layer 0 is in-flight.
    await editor.key("z", { ctrlKey: true });

    // Resolve layer 0: run must stop before dispatching layer 1 ("grooves") or layer 2 ("bricks").
    await act(async () => {
      pendingLayers[0].resolve(fakeOutcome());
      await new Promise((r) => setTimeout(r, 40));
    });
    expect(pendingLayers.map((p) => p.pattern)).toEqual(["knurl"]);
    await act(async () => {
      await run;
    });
  });
});
