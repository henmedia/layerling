// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { shapesBeforeDragWithStep } from "@/lib/dragCancelWithStep";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * GP33-84: while a U channel's size is dragged its lid goes along. Locked by the AI just then, the lid kept the size of the
 * drag when Esc took the channel back, and no longer fitted; being locked, it could not follow either. On the real editor
 * through its bridge.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type Answer = { ok: boolean; error?: string; data?: { states?: number } };
const seen = vi.hoisted(() => ({ view: null as unknown }));
const view = () => seen.view as {
  shapes: WorkplaneShape[];
  onUpdateShape: (id: string, patch: object) => void;
  onInteractionActiveChange: (active: boolean) => void;
  onCancelInteraction: () => void;
};
vi.mock("@/components/WorkplaneViewport", async (original) => ({ ...(await original<object>()), WorkplaneViewport: (props: unknown) => { seen.view = props; return null; } }));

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

const body = (id: string, more: object = {}) => ({ id, kind: "box", name: id, x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20, rotation: 0, color: "#cc8844", ...more }) as unknown as WorkplaneShape;

/** The editor and its bridge: `run` sends a command and waits for the answer. */
async function openEditor(others: WorkplaneShape[]) {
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
  const shapes = [...others].map(canonicalizeShape);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
    initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  let count = 0;
  const run = async (action: string, params: object) => {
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
  const find = (id: string) => view().shapes.find((shape) => shape.id === id)!;
  return { run, find, states: async () => (await run("set_history_view", {})).data!.states };
}

describe("gp33-84: a body locked during a drag that Esc takes back", () => {
  it.each([
    ["locked", { locked: true }],
    ["held in shape", { shapeLocked: true }],
    ["locked and renamed", { locked: true, name: "Cover" }],
  ])("gp33-84 the lid of a U channel, %s, fits again", async (_name, change) => {
    const { newUChannelLid } = await import("@/lib/bentTubeLid");
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const channel = canonicalizeShape(body("ch", { kind: "bentTube", bentTubeProfile: "uChannel", width: 40, depth: 40, height: 60 }));
    const lid = newUChannelLid(channel, 0.2);
    const editor = await openEditor([channel, { ...lid, id: "lid", bentTubeLid: { ...lid.bentTubeLid!, of: "ch" } }] as WorkplaneShape[]);
    const before = editor.find("lid");
    await act(async () => view().onInteractionActiveChange(true));
    await act(async () => view().onUpdateShape("ch", { width: 80 }));
    expect(editor.find("lid").width).toBeGreaterThan(before.width + 20);
    expect(await editor.run("update_object", { id: "lid", ...change })).toMatchObject({ ok: true });
    await act(async () => { view().onCancelInteraction(); view().onInteractionActiveChange(false); });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
    expect(editor.find("ch").width).toBe(40);
    expect(editor.find("lid")).toEqual({ ...before, ...change });
    expect(await editor.states()).toBe(2);
  });

  it("gp33-84 keeps what the step itself changed of a body it locked, and leaves an unlocked one as it was", () => {
    const start = [body("a"), body("b")];
    const dragged = [body("a", { width: 50, x: 9 }), body("b", { width: 50 })];
    const step = [{ ...dragged[0], locked: true, width: 33 }, { ...dragged[1], name: "New" }];
    expect(shapesBeforeDragWithStep(start, dragged, step)).toEqual([{ ...start[0], locked: true, width: 33 }, step[1]]);
  });
});
