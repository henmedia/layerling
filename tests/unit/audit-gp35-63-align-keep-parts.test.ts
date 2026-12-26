// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { LayerlingMcpShapeSummary } from "@/lib/layerlingMcpProtocol";

/*
 * Audit gp35-63: align_objects with mode "size" must wait for rebuildKeepingParts on keepParts groups
 * (matching update_object and scale_objects) so its answer returns the rebuilt parts and undo takes one step.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: () => null,
}));

type Answer = {
  ok: boolean;
  error?: string;
  data?: {
    object?: LayerlingMcpShapeSummary;
    objects?: LayerlingMcpShapeSummary[];
    resized?: number;
    shapes?: LayerlingMcpShapeSummary[];
  };
};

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
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-align-keep", projectName: "AlignKeepParts", projectRevision: 1, initialShapes: [],
    initialHistory: [editorHistoryEntry([], [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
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

describe("Audit gp35-63: align_objects mode size rebuilds keepParts groups before answering", () => {
  it("returns the rebuilt children in the align_objects answer and undoes in one step", async () => {
    const editor = await openEditor();

    const plate = await editor.run("create_shape", { kind: "box", x: 0, z: 0, width: 40, depth: 20, height: 10 });
    expect(plate.ok).toBe(true);
    const hole = await editor.run("create_shape", { kind: "cylinder", x: 12, z: 0, width: 6, depth: 6, height: 14, hole: true });
    expect(hole.ok).toBe(true);

    const grouped = await editor.run("group_objects", { ids: [plate.data!.object!.id, hole.data!.object!.id] });
    expect(grouped.ok).toBe(true);
    const groupId = grouped.data!.object!.id;

    const setKeep = await editor.run("update_object", { id: groupId, groupResize: "keepParts" });
    expect(setKeep.ok).toBe(true);
    expect(setKeep.data!.object!.groupResize).toBe("keepParts");

    const anchor = await editor.run("create_shape", { kind: "box", x: 0, z: 40, width: 80, depth: 20, height: 10 });
    expect(anchor.ok).toBe(true);
    const anchorId = anchor.data!.object!.id;

    const beforeHistory = await editor.run("set_history_view", {});
    const beforeStates = Number((beforeHistory.data as { states?: number } | undefined)?.states ?? 0);
    const beforeCurrent = Number((beforeHistory.data as { current?: number } | undefined)?.current ?? 0);

    // Group spans x in [-20, +20] (width 40); anchor spans [-40, +40] (width 80).
    // Aligning max-x in mode "size" stretches the group to [-20, +40] (width 60).
    const aligned = await editor.run("align_objects", {
      ids: [groupId, anchorId],
      anchorId,
      axis: "x",
      target: "max",
      mode: "size",
    });
    expect(aligned.ok).toBe(true);
    expect(aligned.data!.resized).toBe(1);

    const returnedGroup = aligned.data!.objects!.find((shape) => shape.id === groupId)!;
    expect(returnedGroup.dimensions.width).toBeCloseTo(60, 2);

    const returnedChildren = (returnedGroup.children ?? []) as LayerlingMcpShapeSummary[];
    const returnedPlate = returnedChildren.find((child) => !child.hole)!;
    const returnedHole = returnedChildren.find((child) => child.hole)!;
    // Rebuilt before returning: plate stretched to 60 mm while the small hole kept its 6 mm diameter.
    expect(returnedPlate.dimensions.width).toBeCloseTo(60, 2);
    expect(returnedHole.dimensions.width).toBeCloseTo(6, 2);
    expect(returnedHole.dimensions.depth).toBeCloseTo(6, 2);

    // Align + keepParts rebuild must be a single undo step (states increased by 1).
    const afterHistory = await editor.run("set_history_view", {});
    expect((afterHistory.data as { states?: number } | undefined)?.states).toBe(beforeStates + 1);
    const undone = await editor.run("set_history_view", { apply: true, index: beforeCurrent });
    expect(undone.ok).toBe(true);
    const scene = await editor.run("get_scene", {});
    expect(scene.ok).toBe(true);
    const afterUndo = scene.data!.shapes!.find((shape) => shape.id === groupId)!;
    expect(afterUndo.dimensions.width).toBeCloseTo(40, 2);
  });
});
