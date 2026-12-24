// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * GP33-84: a command of the AI that cuts a hole answers what is wrong with the cut, as the message on the screen and as
 * cut_out and punch do. On the real editor, through its own bridge; the view and the kernel are replaced, the kernel by one
 * that leaves three open edges and closes one small hole.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const cut = vi.hoisted(() => ({ news: {} as object }));
vi.mock("@/components/WorkplaneViewport", async (original) => ({ ...(await original<object>()), WorkplaneViewport: () => null }));
vi.mock("@/lib/geometryWorker", async (original) => ({
  ...(await original<object>()),
  buildGroupedShapeOffThread: async (parts: WorkplaneShape[]) => ({
    group: { ...parts[0], id: "made", groupedShapes: parts },
    failureNotice: "",
    ...cut.news,
  }),
}));
// A frame round the holes where a border is asked for, without the kernel that would cut the holes off at it.
vi.mock("@/lib/holePatternShapes", async (original) => {
  const real = await original<typeof import("@/lib/holePatternShapes")>();
  return {
    ...real,
    holePatternShapes: (...given: Parameters<typeof real.holePatternShapes>) => {
      const plan = real.holePatternShapes(...given);
      return given[1].edgeBorder ? { ...plan, frame: { ...plan.holes[0], id: "frame", hole: false } } : plan;
    },
  };
});
// The pocket's own body: one hole, without the kernel that would build it.
vi.mock("@/lib/faceToolBody", async (original) => ({
  ...(await original<object>()),
  faceToolBodies: async (source: WorkplaneShape) => [{ ...source, id: "pocket", hole: true, width: 10, depth: 10 }],
}));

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

const body = (id: string, more: object = {}) => ({ id, kind: "box", name: id, x: 0, z: 0, elevation: 0, width: 40, depth: 40, height: 20, rotation: 0, color: "#cc8844", ...more }) as unknown as WorkplaneShape;

type Answer = { ok: boolean; error?: string; data?: { warning?: string; closedHoles?: number } };
async function ask(action: string, params: object): Promise<Answer> {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const queue: object[] = [];
  let answered = (_answer: Answer) => {};
  let wake = () => {};
  vi.stubGlobal("fetch", async (_url: string, init?: { body?: string; signal?: AbortSignal }) => {
    const asked = init?.body ? JSON.parse(init.body) : {};
    while (asked.type === "poll" && !queue.length) {
      await new Promise<void>((resolve, reject) => {
        wake = resolve;
        init?.signal?.addEventListener("abort", () => reject(new DOMException("closed", "AbortError")));
      });
    }
    if (asked.type === "result") answered(asked.result);
    return { ok: true, json: async () => (asked.type === "poll" ? { command: queue.shift() } : { ok: true }) };
  });
  const shapes = [body("box"), body("lid", { elevation: 20 }), body("hole", { hole: true, width: 5, depth: 5 })].map(canonicalizeShape);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
    initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  let answer!: Answer;
  await act(async () => {
    const wait = new Promise<Answer>((resolve) => { answered = resolve; });
    queue.push({ id: "c1", action, params });
    wake();
    answer = await wait;
  });
  return answer;
}

const commands: [string, object, number][] = [
  ["boolean_cut", { solidIds: ["box"], holeIds: ["hole"] }, 1],
  ["group_objects", { ids: ["box", "hole"] }, 1],
  ["thread_insert", { targetId: "box", size: "M3", targetFace: "front" }, 1],
  ["magnet_pocket", { targetId: "box", partner: false }, 1],
  // The pocket goes into two bodies: both are counted.
  ["magnet_pocket", { targetId: "box" }, 2],
  ["perforate_face", { targetId: "box", targetFace: "front", size: 4 }, 1],
  // With a frame laid round the holes: two cuts, both counted.
  ["perforate_face", { targetId: "box", targetFace: "front", size: 6, border: 3 }, 2],
  ["push_face", { targetId: "box", targetFace: "front", direction: "in", depth: 2 }, 1],
  ["array_objects", { ids: ["box", "hole"], count: 2, offsetX: 60, group: true }, 1],
  ["make_cable_channel", { id: "box", entry: { x: -20, y: 10, z: 0 }, exit: { x: 20, y: 10, z: 0 }, diameter: 4 }, 1],
];

describe("gp33-84: the answer to a command that cuts says what is wrong with the cut", () => {
  it.each(commands)("gp33-84 %s %o", async (action, params, bodies) => {
    const { t } = await import("@/lib/i18n");
    cut.news = { openGapEdges: 3, closedHoles: 1 };
    const answer = await ask(action, params);
    expect(answer.error).toBeUndefined();
    expect(answer.data).toMatchObject({ warning: t("status.cutLeftOpen", { count: 3 * bodies }), closedHoles: bodies });
    expect(container!.textContent).toContain(t("status.cutLeftOpen", { count: 3 * bodies }));
  });

  it.each(commands)("gp33-84 and nothing when it is clean: %s %o", async (action, params) => {
    cut.news = {};
    const answer = await ask(action, params);
    expect(answer.error).toBeUndefined();
    expect(answer.data).not.toHaveProperty("warning");
    expect(answer.data).not.toHaveProperty("closedHoles");
  });
});
