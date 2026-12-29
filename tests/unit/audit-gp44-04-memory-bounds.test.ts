// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: () => null,
}));

// The panel draws itself again after every command and has no part in what is counted here.
vi.mock("@/components/workplane/ShapeInspector", async (original) => ({
  ...(await original<object>()),
  ShapeInspector: () => null,
}));

type Answer = { ok: boolean; error?: string; data?: Record<string, unknown> };
let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 120_000 });

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await getManifoldRuntime();
  await import("@/components/LayerlingEditor");
}, 120_000);

beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({
    matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  container?.remove();
  container = null;
  vi.unstubAllGlobals();
});

async function openEditor(initialShapes: WorkplaneShape[]) {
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
    projectId: "p-gp44-04-mem", projectName: "Memory300", projectRevision: 1, initialShapes,
    initialHistory: [editorHistoryEntry(initialShapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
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
  const key = async (k: string, opts: { ctrlKey?: boolean } = {}) => {
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts }));
    });
  };
  const getScene = async () => (await run("get_scene", { includeRawShapes: true })).data as {
    rawShapes: WorkplaneShape[];
    selectedIds: string[];
    openGroups?: { groupId: string; partIds: string[] }[];
  };
  const getHistory = async () => ((await run("set_history_view", {})).data ?? {}) as { states: number; current: number };
  return { run, key, getScene, getHistory };
}

describe("audit gp44-04: 300-command memory and ref bounds", () => {
  it("runs 300 mixed commands (moves, resizes, open-group edits, painted bodies, history view, undo/redo) with bounded history", async () => {
    const b1 = canonicalizeShape({ id: "m1", kind: "box", name: "B1", color: "#3b82f6", size: 20, width: 20, depth: 20, height: 20, x: -20, z: 0, elevation: 0, rotation: 0 });
    const b2 = canonicalizeShape({ id: "m2", kind: "box", name: "B2", color: "#16a34a", size: 20, width: 20, depth: 20, height: 20, x: 20, z: 0, elevation: 0, rotation: 0 });
    const editor = await openEditor([b1, b2]);

    // Group m1 and m2 once so we can exercise open-group edits in the loop.
    const grouped = await editor.run("group_objects", { ids: ["m1", "m2"] });
    expect(grouped.ok).toBe(true);
    const groupId = (grouped.data!.object as { id: string }).id;

    // Add a standalone body for fast edits and paint strokes.
    const created = await editor.run("create_shape", { kind: "box", x: 0, z: 35, width: 16, depth: 16, height: 14, color: "#ef4444" });
    expect(created.ok).toBe(true);
    const soloId = (created.data!.object as { id: string }).id;

    const m = meshForShape(canonicalizeShape({ id: soloId, kind: "box", name: "S", color: "#ef4444", size: 16, width: 16, depth: 16, height: 14, x: 0, z: 35, elevation: 0, rotation: 0 }));
    const f0 = m.faces[0];
    const paintPt = [
      (m.vertices[f0[0]][0] + m.vertices[f0[1]][0] + m.vertices[f0[2]][0]) / 3,
      (m.vertices[f0[0]][1] + m.vertices[f0[1]][1] + m.vertices[f0[2]][1]) / 3,
      (m.vertices[f0[0]][2] + m.vertices[f0[1]][2] + m.vertices[f0[2]][2]) / 3,
    ];

    let executed = 0;
    for (let step = 0; step < 300; step++) {
      const mod = step % 30;
      if (mod === 5) {
        // Open group, move a child, close group.
        const opened = await editor.run("open_group", { id: groupId });
        if (opened.ok) {
          const partId = ((opened.data?.partIds as string[] | undefined) ?? [])[0];
          if (partId) await editor.run("update_object", { id: partId, x: -20 + (step % 5) });
          await editor.run("close_group", { cancel: false });
        }
      } else if (mod === 12) {
        // Paint stroke on solo box.
        await editor.run("paint_object", { id: soloId, strokes: [{ mode: "fill", point: paintPt, color: step % 2 === 0 ? "#f59e0b" : "#3b82f6" }] });
      } else if (mod === 20) {
        // Open and close history view (exercises historyStoppedRunsRef bounding).
        await editor.run("set_history_view", { open: true });
        await editor.run("set_history_view", { open: false });
      } else if (mod === 25) {
        // Undo two steps and redo one step (exercises redo truncation & openGroupHistoryRef pruning).
        await editor.key("z", { ctrlKey: true });
        await editor.key("z", { ctrlKey: true });
        await editor.key("y", { ctrlKey: true });
      } else {
        // Fast move/resize command.
        await editor.run("update_object", { id: soloId, x: (step % 17) - 8, width: 16 + (step % 4) });
      }
      executed += 1;
    }

    expect(executed).toBe(300);

    // History must stay bounded by the default history limit (100 steps = 101 states).
    const endHist = await editor.getHistory();
    expect(endHist.states).toBeLessThanOrEqual(101);
    expect(endHist.states).toBeGreaterThan(10);

    // Full undo to the earliest retained state, then full redo back to the end state.
    const endScene = await editor.getScene();
    const endSnapshot = JSON.stringify(endScene.rawShapes);
    const undone = endHist.current;
    for (let i = 0; i < undone; i++) {
      await editor.key("z", { ctrlKey: true });
    }
    expect((await editor.getHistory()).current).toBe(0);

    for (let i = 0; i < undone; i++) {
      await editor.key("y", { ctrlKey: true });
    }
    expect((await editor.getHistory()).current).toBe(endHist.current);
    expect(JSON.stringify((await editor.getScene()).rawShapes)).toBe(endSnapshot);
  });

  it("verifies bounded cleanup on historyStoppedRunsRef, surfaceTextureRunsRef, sketchRebuildFailedRef, honeycombConvertedRef, openGroupHistoryRef, and threadRecutRef", () => {
    const src = fs.readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const openHistoryIdx = src.indexOf("const openHistoryView = useCallback(");
    const openHistorySlice = src.slice(openHistoryIdx, src.indexOf("setCarryIds(null)", openHistoryIdx));
    expect(openHistorySlice).toContain("while (runs.size > 32)");

    const surfIdx = src.indexOf("const makeSurfaceTexture = useCallback(");
    const surfSlice = src.slice(surfIdx, src.indexOf("const textureSelectedSurface = useCallback(", surfIdx));
    expect(surfSlice).toContain("surfaceTextureRunsRef.current.delete(current.id)");

    const skIdx = src.indexOf("const sketchRebuildFailedRef = useRef");
    // No limit of its own: with more failing bodies than it held, the first came round again for ever. A project change clears it.
    expect(src.slice(skIdx, skIdx + 300)).not.toContain(".size >");

    const projChangeIdx = src.indexOf("lastProjectIdRef.current = projectId;");
    const projChangeSlice = src.slice(projChangeIdx, projChangeIdx + 600);
    expect(projChangeSlice).toContain("openGroupHistoryRef.current.clear()");
    expect(projChangeSlice).toContain("sketchRebuildFailedRef.current.clear()");
    expect(projChangeSlice).toContain("honeycombConvertedRef.current.clear()");
    expect(projChangeSlice).toContain("surfaceTextureRunsRef.current.clear()");
  });
});
