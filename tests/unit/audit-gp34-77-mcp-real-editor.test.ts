// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp34-77: commands of the AI on the real editor, through its own bridge. The view is replaced, and the sketch
 * kernel by one that answers when the test says so: what the person does meanwhile must stay, and a call that cannot be
 * done must leave the design as it was, without a step.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type Answer = { ok: boolean; error?: string; data?: { object?: { dimensions: { height: number } }; states?: number } };
const seen = vi.hoisted(() => ({
  view: null as unknown,
  /** What happens while the kernel builds, and whether the sketch gives a body. */
  meanwhile: null as null | (() => void),
  fails: false,
}));
const view = () => seen.view as {
  shapes: WorkplaneShape[];
  onUpdateShape: (id: string, patch: object) => void;
  onInteractionActiveChange: (active: boolean) => void;
  onCancelInteraction: () => void;
};

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: unknown) => {
    seen.view = props;
    return null;
  },
}));
vi.mock("@/lib/editorSketchCad", async (original) => {
  const kernel = async () => {
    await Promise.resolve();
    seen.meanwhile?.();
    seen.meanwhile = null;
  };
  return {
    ...(await original<object>()),
    sketchBodyAsOperation: async (body: WorkplaneShape, sketchProfile: SketchProfile, sketchOperation: "extrude" | "revolve" | "sweep") => {
      await kernel();
      return seen.fails ? null : { ...body, edgeTreatments: undefined, sketchProfile, sketchOperation: sketchOperation === "extrude" ? undefined : sketchOperation, height: sketchOperation === "extrude" ? 10 : 30 };
    },
    cadShapeFromSketchProfile: async (sketchProfile: SketchProfile, height: number, body: WorkplaneShape) => {
      await kernel();
      if (seen.fails) throw new Error("All profile paths are open");
      return { ...body, edgeTreatments: undefined, sketchProfile, height };
    },
  };
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 240000);
beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  seen.meanwhile = null;
  seen.fails = false;
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});

const corners = [["a", 0, 0], ["b", 20, 0], ["c", 20, 20], ["d", 0, 20]] as const;
const sketchProfile = {
  points: corners.map(([id, x, z]) => ({ id, x, z })),
  segments: corners.map(([id], index) => ({ id: `s${id}`, type: "line", startId: id, endId: corners[(index + 1) % 4]![0] })),
} as unknown as SketchProfile;
const body = (id: string, more: object = {}) => ({ id, kind: "box", name: id, x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20, rotation: 0, color: "#cc8844", ...more }) as unknown as WorkplaneShape;

/** The editor with a sketch body and a box, and its bridge: `run` sends a command and waits for the answer. */
async function openEditor(more: object = {}) {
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
  const shapes = [body("sketch", { sketchProfile, ...more }), body("box", { x: 60 })].map(canonicalizeShape);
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

const asks: [string, object][] = [
  ["another kind of body", { sketchOperation: "revolve" }],
  ["a stroke", { stroke: { width: 2 } }],
  ["a new outline", { sketchProfile }],
];

describe.each(asks)("update_object on a sketch body: %s", (_name, ask) => {
  it("does not write over what the person did to the body meanwhile", async () => {
    const editor = await openEditor();
    seen.meanwhile = () => view().onUpdateShape("sketch", { x: 33 });
    const answer = await editor.run("update_object", { id: "sketch", ...ask });
    expect(answer).toMatchObject({ ok: false, error: "The object changed while updating; run the command again" });
    expect(editor.find("sketch").x).toBe(33);
  });

  it("goes on when the person changed another body, and keeps that change", async () => {
    const editor = await openEditor();
    seen.meanwhile = () => view().onUpdateShape("box", { x: 90 });
    expect(await editor.run("update_object", { id: "sketch", name: "New", ...ask })).toMatchObject({ ok: true });
    expect(editor.find("sketch").name).toBe("New");
    expect(editor.find("box").x).toBe(90);
  });

  it("leaves no half change and no step where the sketch gives no such body", async () => {
    const editor = await openEditor();
    seen.fails = true;
    expect((await editor.run("update_object", { id: "sketch", name: "New", x: 77, ...ask })).ok).toBe(false);
    expect(editor.find("sketch")).toMatchObject({ name: "sketch", x: 0 });
    expect(await editor.states()).toBe(1);
  });

  it("is one step, and a locked body is unlocked in the same call", async () => {
    const editor = await openEditor({ locked: true });
    expect(await editor.run("update_object", { id: "sketch", name: "New", x: 5, locked: false, ...ask })).toMatchObject({ ok: true });
    expect(editor.find("sketch")).toMatchObject({ name: "New", x: 5 });
    expect(editor.find("sketch").locked).toBeFalsy();
    expect(await editor.states()).toBe(2);
  });
});

describe("update_object says that a sketch body's edge treatments went with the rebuild", () => {
  it.each(asks)("for %s", async (_name, ask) => {
    const { t } = await import("@/lib/i18n");
    const treated = await openEditor({ edgeTreatments: [{ kind: "fillet", amount: 1, edgeIds: [0] }] });
    expect(treated.find("sketch").edgeTreatments).toHaveLength(1);
    expect(await treated.run("update_object", { id: "sketch", ...ask })).toMatchObject({ ok: true });
    expect(container!.textContent).toContain(t("status.sketchUpdatedEdgesLost"));
    await act(async () => root?.unmount());
    const plain = await openEditor();
    expect(await plain.run("update_object", { id: "sketch", ...ask })).toMatchObject({ ok: true });
    expect(container!.textContent).not.toContain(t("status.sketchUpdatedEdgesLost"));
  });
});

describe("update_object makes an extrusion of another kind of sketch body", () => {
  it("as high as the call says, 10 mm where it says nothing", async () => {
    for (const [height, expected] of [[25, 25], [undefined, 10]] as const) {
      const editor = await openEditor({ sketchOperation: "sweep", height: 30, elevation: 4 });
      const answer = await editor.run("update_object", { id: "sketch", sketchOperation: "extrude", ...(height ? { height } : {}) });
      expect(answer.data!.object!.dimensions.height).toBe(expected);
      expect(editor.find("sketch").elevation).toBeCloseTo(4, 9);
      await act(async () => root?.unmount());
    }
  });
});

describe("a drag held while the AI works", () => {
  const drag = async (ends: "Esc" | "let go", action: string, params: object) => {
    const editor = await openEditor();
    await act(async () => view().onInteractionActiveChange(true));
    await act(async () => view().onUpdateShape("sketch", { x: 7 }));
    expect((await editor.run(action, params)).ok).toBe(true);
    await act(async () => view().onUpdateShape("sketch", { x: 9 }));
    await act(async () => {
      if (ends === "Esc") view().onCancelInteraction();
      view().onInteractionActiveChange(false);
    });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
    return editor;
  };
  const scene = () => view().shapes.map((shape) => [shape.kind, shape.x]);
  const cases: [string, object, unknown[]][] = [
    ["create_shape", { kind: "sphere", x: 100 }, [["box", 0], ["box", 60], ["sphere", 100]]],
    ["update_object", { id: "box", x: 200 }, [["box", 0], ["box", 200]]],
    ["delete_objects", { ids: ["box"] }, [["box", 0]]],
  ];

  it.each(cases)("Esc takes the drag back and keeps what %s did, as one step", async (action, params, expected) => {
    const editor = await drag("Esc", action, params);
    expect(scene()).toEqual(expected);
    expect(await editor.states()).toBe(2);
    await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true })); });
    expect(scene()).toEqual([["box", 0], ["box", 60]]);
  });

  it.each([{ rotation: 370.123456789 }, { rotationX: 33.3333333333, rotationZ: -190 }, { width: 20.123456789, depth: 7 }, { height: 0.0001, elevation: 1e-9 }])("Esc takes a turn or a new size back too: %o", async (patch) => {
    const editor = await openEditor();
    const { x, width, depth, height, rotation, rotationX, rotationZ, elevation } = editor.find("sketch");
    await act(async () => view().onInteractionActiveChange(true));
    await act(async () => view().onUpdateShape("sketch", patch));
    // Two commands in one drag: neither step's change is lost.
    expect((await editor.run("create_shape", { kind: "sphere", x: 100 })).ok).toBe(true);
    expect((await editor.run("update_object", { id: "box", x: 200 })).ok).toBe(true);
    await act(async () => { view().onCancelInteraction(); view().onInteractionActiveChange(false); });
    expect(editor.find("sketch")).toMatchObject({ x, width, depth, height, rotation, elevation });
    expect([editor.find("sketch").rotationX, editor.find("sketch").rotationZ]).toEqual([rotationX, rotationZ]);
    expect(scene().slice(1)).toEqual([["box", 200], ["sphere", 100]]);
  });

  it("Esc keeps what the command changed on the dragged body itself", async () => {
    const editor = await drag("Esc", "update_object", { id: "sketch", name: "New" });
    expect(editor.find("sketch").name).toBe("New");
    expect(await editor.states()).toBe(2);
  });

  it("let go keeps both", async () => {
    await drag("let go", "create_shape", { kind: "sphere", x: 100 });
    expect(scene()).toEqual([["box", 9], ["box", 60], ["sphere", 100]]);
  });

  it("Esc in a later drag takes back that one alone", async () => {
    const editor = await drag("Esc", "create_shape", { kind: "sphere", x: 100 });
    await act(async () => view().onInteractionActiveChange(true));
    await act(async () => view().onUpdateShape("box", { x: 1 }));
    await act(async () => { view().onCancelInteraction(); view().onInteractionActiveChange(false); });
    expect(scene()).toEqual([["box", 0], ["box", 60], ["sphere", 100]]);
    expect(await editor.states()).toBe(2);
  });
});
