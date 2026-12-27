// @vitest-environment jsdom
import path from "node:path";
import { pathToFileURL } from "node:url";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { mcpOpenGroupSummary, type OpenGroupLevel } from "@/lib/openGroupParts";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp40-04: get_scene must only report openGroup/openGroups partIds that
 * currently exist in the scene (not stale ids kept internally for undo/redo
 * after delete/split/group/bundle/boolean_cut), and must not report live open
 * groups while the History view is displaying an earlier state.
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

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await getManifoldRuntime();
  await import("@/components/LayerlingEditor");
}, 240_000);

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

const box = (id: string, more: object = {}) => ({
  id, kind: "box", name: id, x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 16, size: 20, rotation: 0, color: "#cc8844", ...more,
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
    projectId: "p-gp40-04-og", projectName: "OpenGroupSnapshot", projectRevision: 1, initialShapes: initial,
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
  const key = async (k: string, opts: { ctrlKey?: boolean } = {}) => {
    await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts })); });
  };
  return { run, key };
}

describe("audit gp40-04: openGroup snapshot consistency", () => {
  it("filters mcpOpenGroupSummary partIds to presentIds when provided", () => {
    const level: OpenGroupLevel = {
      original: box("g-1"),
      childIds: ["dead-part", "live-part-1", "live-part-2"],
      notes: [],
    };
    const summary = mcpOpenGroupSummary(level, new Set(["live-part-1", "live-part-2", "other"]));
    expect(summary.partIds).toEqual(["live-part-1", "live-part-2"]);
  });

  it("drops deleted/replaced partIds from get_scene openGroup/openGroups while keeping undo working", async () => {
    const editor = await openEditor([box("b1", { x: 0 }), box("b2", { x: 12 }), box("b3", { x: 40 })]);
    const grp = await editor.run("group_objects", { ids: ["b1", "b2"] });
    expect(grp.ok).toBe(true);
    const gid = (grp.data!.object as { id: string }).id;

    const opened = await editor.run("open_group", { id: gid });
    expect(opened.ok).toBe(true);
    const [p1, p2] = opened.data!.partIds as string[];

    // Replace p1 by splitting it; p1 disappears and two split halves replace it.
    const split = await editor.run("split_objects", { ids: [p1], axis: "x" });
    expect(split.ok).toBe(true);

    const scAfterSplit = (await editor.run("get_scene")).data as {
      shapes: { id: string }[];
      openGroup: { groupId: string; partIds: string[] } | null;
      openGroups: { groupId: string; partIds: string[] }[];
    };
    const liveIdsAfterSplit = new Set(scAfterSplit.shapes.map((s) => s.id));
    expect(scAfterSplit.openGroup).not.toBeNull();
    expect(scAfterSplit.openGroup!.partIds).not.toContain(p1);
    expect(scAfterSplit.openGroup!.partIds.every((id) => liveIdsAfterSplit.has(id))).toBe(true);
    expect(scAfterSplit.openGroups[0].partIds).toEqual(scAfterSplit.openGroup!.partIds);

    // Delete p2; p2 must not appear in get_scene openGroup.partIds either.
    const del = await editor.run("delete_objects", { ids: [p2] });
    expect(del.ok).toBe(true);
    const scAfterDel = (await editor.run("get_scene")).data as {
      shapes: { id: string }[];
      openGroup: { groupId: string; partIds: string[] } | null;
      openGroups: { groupId: string; partIds: string[] }[];
    };
    const liveIdsAfterDel = new Set(scAfterDel.shapes.map((s) => s.id));
    expect(scAfterDel.openGroup!.partIds).not.toContain(p2);
    expect(scAfterDel.openGroup!.partIds.every((id) => liveIdsAfterDel.has(id))).toBe(true);

    // Undo brings p2 back and restores it in openGroup.partIds, and close_group rebuilds cleanly.
    await editor.key("z", { ctrlKey: true });
    const scAfterUndo = (await editor.run("get_scene")).data as {
      openGroup: { groupId: string; partIds: string[] } | null;
    };
    expect(scAfterUndo.openGroup!.partIds).toContain(p2);
    const closed = await editor.run("close_group", { cancel: false });
    expect(closed.ok).toBe(true);
  });

  it("keeps a group that is open inside another one among the outer one's parts", async () => {
    const editor = await openEditor([box("b1", { x: 0 }), box("b2", { x: 12 }), box("b3", { x: 40 })]);
    const inner = ((await editor.run("group_objects", { ids: ["b1", "b2"] })).data!.object as { id: string }).id;
    const outer = ((await editor.run("group_objects", { ids: [inner, "b3"] })).data!.object as { id: string }).id;
    const parts = (await editor.run("open_group", { id: outer })).data!.partIds as string[];
    const scene = async () => (await editor.run("get_scene")).data as { shapes: { id: string; groupedCount: number }[]; openGroups: { groupId: string; partIds: string[] }[] };
    const nested = (await scene()).shapes.find((shape) => parts.includes(shape.id) && shape.groupedCount > 0)!.id;
    expect((await editor.run("open_group", { id: nested })).ok).toBe(true);
    const { openGroups } = await scene();
    expect(openGroups.map((level) => level.groupId)).toEqual([outer, nested]);
    expect(openGroups[0].partIds).toEqual(parts);
  });

  it("hides live openGroup/openGroups in get_scene while History view shows an earlier state", async () => {
    const editor = await openEditor([box("b1", { x: 0 }), box("b2", { x: 12 })]);
    const grp = await editor.run("group_objects", { ids: ["b1", "b2"] });
    const gid = (grp.data!.object as { id: string }).id;
    expect((await editor.run("open_group", { id: gid })).ok).toBe(true);

    expect((await editor.run("set_history_view", { open: true, index: 0 })).ok).toBe(true);
    const hvScene = (await editor.run("get_scene")).data as {
      shapes: { id: string }[];
      openGroup: unknown;
      openGroups: unknown[];
    };
    expect(hvScene.shapes).toHaveLength(2);
    expect(hvScene.openGroup).toBeNull();
    expect(hvScene.openGroups).toEqual([]);

    expect((await editor.run("set_history_view", { open: false })).ok).toBe(true);
    const liveScene = (await editor.run("get_scene")).data as {
      openGroup: { groupId: string } | null;
      openGroups: { groupId: string }[];
    };
    expect(liveScene.openGroup?.groupId).toBe(gid);
    expect(liveScene.openGroups).toHaveLength(1);
  });
});
