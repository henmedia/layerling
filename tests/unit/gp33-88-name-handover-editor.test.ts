// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * GP33-88, cross-read: on the real editor, through the commands of its bridge, a group keeps what says where its name
 * comes from when it is opened and closed, when parts go in and out, and when it is made. Bundles, which need no kernel.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type Answer = { ok: boolean; error?: string; data?: { object?: { id: string } } };
const seen = vi.hoisted(() => ({ view: null as unknown }));
vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: unknown) => {
    seen.view = props;
    return null;
  },
}));
const shapes = () => (seen.view as { shapes: WorkplaneShape[] }).shapes;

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

const body = (id: string, x: number, more: object = {}) => ({ id, kind: "box", name: "Box", x, z: 0, elevation: 0, width: 20, depth: 20, height: 20, rotation: 0, color: "#cc8844", ...more }) as unknown as WorkplaneShape;

async function openEditor(initial: WorkplaneShape[]) {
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
  const list = initial.map(canonicalizeShape);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: list,
    initialHistory: [editorHistoryEntry(list, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  let count = 0;
  return async (action: string, params: object) => {
    let answer!: Answer;
    await act(async () => {
      const id = `c${count += 1}`;
      const answered = new Promise<Answer>((resolve) => answers.set(id, resolve));
      queue.push({ id, action, params });
      wake();
      answer = await answered;
    });
    expect(answer).toMatchObject({ ok: true });
    return answer;
  };
}

/** A bundle of three boxes with this name and these marks, and a box beside it. */
async function withBundle(more: object) {
  const { groupedShape } = await import("@/lib/editorBooleans");
  const bundle = { ...groupedShape([body("a", 0), body("b", 40), body("c", 80)])!, id: "bundle", groupOperation: "bundle", ...more } as WorkplaneShape;
  return openEditor([bundle, body("d", 160)]);
}
const marks = [
  { name: "Group", nameTyped: true },
  { name: "Box", defaultNameOf: { kind: "box" } },
];
const bundle = () => shapes().find((shape) => shape.id === "bundle");

describe("a group's name", () => {
  it.each(marks)("stays what it was when the group is opened and closed: %o", async (mark) => {
    const run = await withBundle(mark);
    await run("open_group", { id: "bundle" });
    expect(bundle()).toBeUndefined();
    await run("close_group", {});
    expect(bundle()).toMatchObject(mark);
  });

  it.each(marks)("stays what it was when parts go in and out: %o", async (mark) => {
    const run = await withBundle(mark);
    await run("add_to_group", { groupId: "bundle", ids: ["d"] });
    expect(bundle()!.groupedShapes).toHaveLength(4);
    expect(bundle()).toMatchObject(mark);
    await run("take_out_of_group", { groupId: "bundle", partId: bundle()!.groupedShapes![0].id });
    expect(bundle()!.groupedShapes).toHaveLength(3);
    expect(bundle()).toMatchObject(mark);
  });

  it("is the one its part was given, as typed", async () => {
    const run = await openEditor([body("a", 0, { name: "Box", nameTyped: true }), body("b", 40)]);
    const answer = await run("bundle_objects", { ids: ["a", "b"] });
    expect(shapes().find((shape) => shape.id === answer.data!.object!.id)).toMatchObject({ name: "Box", nameTyped: true });
  });
});
