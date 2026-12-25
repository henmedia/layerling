// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The AI's bridge on the real editor: a screw hole, a sector and a curved arrow asked for with one size became an oval,
 * though their panel shows one diameter (package 91). One size is the diameter; of two different ones the width counts,
 * and the answer says so.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type Answer = { ok: boolean; error?: string; data?: { object?: { id: string }; notPossible?: string[] } };
const seen = vi.hoisted(() => ({ view: null as unknown }));
const shapes = () => (seen.view as { shapes: WorkplaneShape[] }).shapes;
vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: unknown) => {
    seen.view = props;
    return null;
  },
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

/** The editor with one body, and its bridge: `run` sends a command and waits for the answer. */
async function openEditor(kind: string, more: Partial<WorkplaneShape> = {}) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { makeShapeFromAsset, toolbarShapeAssets } = await import("@/lib/shapeCatalog");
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
  const made = [canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === kind)!, { x: 0, z: 0 }), id: "part", width: 20, depth: 20, size: 20, ...more } as WorkplaneShape)];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: made,
    initialHistory: [editorHistoryEntry(made, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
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
    expect(answer.error).toBeUndefined();
    return answer.data!;
  };
  const footprint = (id = "part") => {
    const shape = shapes().find((entry) => entry.id === id)!;
    return [shape.width, shape.depth];
  };
  /** Updates the body and gives its new width and depth, and whether the answer says that a depth was left out. */
  const update = async (params: object) => {
    const data = await run("update_object", { id: "part", ...params });
    return [...footprint(), ...(data.notPossible?.some((text) => /depth was not taken/.test(text)) ? ["said"] : [])];
  };
  return { run, footprint, update };
}

const KINDS: Array<[string, Partial<WorkplaneShape>]> = [
  ["counterbore", {}], ["countersink", {}], ["doubleCountersink", {}], ["sector", {}], ["arrow", { arrowStyle: "curved" }],
];

describe("update_object on a shape with one diameter", () => {
  it.each(KINDS)("%s: width, depth or size alone is the diameter, and of two the width counts", async (kind, more) => {
    const { update } = await openEditor(kind, more);
    expect(await update({ width: 24 })).toEqual([24, 24]);
    expect(await update({ depth: 26 })).toEqual([26, 26]);
    expect(await update({ size: 22 })).toEqual([22, 22]);
    expect(await update({ width: 25, depth: 25 })).toEqual([25, 25]);
    expect(await update({ width: 30, depth: 18 })).toEqual([30, 30, "said"]);
    expect(await update({ height: 9, color: "#00ff00" })).toEqual([30, 30]);
  });

  it.each(KINDS)("%s held as an oval: stays it until another size is asked for", async (kind, more) => {
    const { update } = await openEditor(kind, { ...more, depth: 12 });
    expect(await update({ color: "#00ff00", height: 9 })).toEqual([20, 12]);
    expect(await update({ width: 20, depth: 12 })).toEqual([20, 12]);
    expect(await update({ width: 20 })).toEqual([20, 12]);
    expect(await update({ depth: 12 })).toEqual([20, 12]);
    expect(await update({ depth: 14 })).toEqual([14, 14]);
  });

  it("a slot keeps two sizes; switched off with a size it is round", async () => {
    const { update } = await openEditor("countersink", { screwHoleSlot: true, width: 30, depth: 10 });
    expect(await update({ width: 34 })).toEqual([34, 10]);
    expect(await update({ width: 14, depth: 6.6 })).toEqual([14, 6.6]);
    expect(await update({ screwHoleSlot: false, width: 12 })).toEqual([12, 12]);
    expect(await update({ screwHoleSlot: true, width: 20, depth: 8 })).toEqual([20, 8]);
    expect(await update({ screwHoleSlot: false })).toEqual([8, 8]);
  });

  it("an arrow bent in the same call is round, straightened it takes two sizes", async () => {
    const { update } = await openEditor("arrow", { arrowStyle: "straight", width: 40, depth: 16 });
    expect(await update({ depth: 18 })).toEqual([40, 18]);
    expect(await update({ arrowStyle: "curved", width: 50, depth: 30 })).toEqual([50, 50, "said"]);
    expect(await update({ arrowStyle: "straight", width: 44, depth: 15 })).toEqual([44, 15]);
    // Bent without a size, or with one of them.
    expect(await update({ arrowStyle: "curved" })).toEqual([44, 44]);
    await update({ arrowStyle: "straight" });
    expect(await update({ arrowStyle: "curved", depth: 28 })).toEqual([28, 28]);
  });

  it("other shapes take a depth of their own as before", async () => {
    const { update } = await openEditor("ellipse");
    expect(await update({ depth: 11 })).toEqual([20, 11]);
  });
});

describe("create_shape", () => {
  it("makes them round, and says when a depth was left out", async () => {
    const { run, footprint } = await openEditor("box");
    const create = async (params: object) => {
      const data = await run("create_shape", params);
      return [...footprint(data.object!.id), ...(data.notPossible ? ["said"] : [])];
    };
    for (const [kind, more] of KINDS) {
      const shape = kind === "arrow" ? { kind, ...more } : { kind };
      expect(await create({ ...shape, width: 24 }), kind).toEqual([24, 24]);
      expect(await create({ ...shape, depth: 26 }), kind).toEqual([26, 26]);
      expect(await create({ ...shape, width: 30, depth: 18 }), kind).toEqual([30, 30, "said"]);
    }
    expect(await create({ kind: "countersink", screwHoleSlot: true, width: 14, depth: 6.6 })).toEqual([14, 6.6]);
    expect(await create({ kind: "arrow", width: 40, depth: 16 })).toEqual([40, 16]);
    expect(await create({ kind: "ellipse", width: 40, depth: 16 })).toEqual([40, 16]);
  });
});
