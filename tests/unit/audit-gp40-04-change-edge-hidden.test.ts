// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp40-04: change_edge_treatment must refuse hidden bodies (matching
 * apply_edge_treatment, add_moulding, hollow_object, offset_object and delete_faces)
 * and leave the scene and selection unchanged.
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

beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 240_000);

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

const plainBox = (id: string, more: object = {}) => ({
  id, kind: "box", name: id, x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 16, size: 20, rotation: 0, color: "#cc8844", ...more,
}) as unknown as WorkplaneShape;

const filletedBox = (id: string, more: object = {}) => {
  const before = plainBox(id);
  const feature = { kind: "fillet" as const, amount: 1.5, edgeIds: [0, 1, 2, 3] };
  return {
    ...before,
    edgeTreatments: [feature],
    edgeTreatmentHistory: [{ id: "e-1", feature, before }],
    ...more,
  } as unknown as WorkplaneShape;
};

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
    projectId: "p-gp40-04-ceh", projectName: "ChangeEdgeHidden", projectRevision: 1, initialShapes: initial,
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
  return { run };
}

describe("audit gp40-04: change_edge_treatment refuses hidden bodies", () => {
  it("rejects hidden bodies before touching edge history or the CAD worker, leaving the scene unchanged", async () => {
    const editor = await openEditor([
      filletedBox("visible-1"),
      filletedBox("hidden-1", { hidden: true }),
      filletedBox("locked-1", { locked: true }),
      filletedBox("shapelocked-1", { shapeLocked: true }),
    ]);
    const docKey = async () => {
      const d = (await editor.run("get_scene", { includeRawShapes: true })).data!;
      return JSON.stringify({ shapes: d.shapes, rawShapes: d.rawShapes, selectedIds: d.selectedIds, openGroups: d.openGroups });
    };
    const before = await docKey();

    // Same amount hits the no-op early return unless hidden is refused up front; different amount would rebuild.
    for (const amount of [1.5, 2.0]) {
      const res = await editor.run("change_edge_treatment", { id: "hidden-1", amount });
      expect(res.ok, `hidden amount=${amount}`).toBe(false);
      expect(res.error, `hidden amount=${amount}`).toMatch(/Show the object before treating its edges/);
      expect(await docKey()).toBe(before);
    }

    // Locked and shapeLocked bodies stay refused too.
    for (const id of ["locked-1", "shapelocked-1"]) {
      const res = await editor.run("change_edge_treatment", { id, amount: 2.0 });
      expect(res.ok, id).toBe(false);
      expect(res.error, id).toMatch(/Unlock/);
    }

    // Visible body with unchanged amount still succeeds (no-op path intact).
    const vis = await editor.run("change_edge_treatment", { id: "visible-1", amount: 1.5 });
    expect(vis.ok).toBe(true);
  });
});
