// The tests of audit-gp34-77-mcp-real-editor.part1.test.ts to part3.test.ts, which share them out via partOfTests.ts.
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, vi } from "vitest";
import { itOfPart } from "./partOfTests";
const it = itOfPart([1, 13, 25]);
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
  /** How wide the outline and how high the body the kernel was asked for last. */
  asked: { width: 0, height: 0 },
}));
const view = () => seen.view as {
  shapes: WorkplaneShape[];
  onUpdateShape: (id: string, patch: object) => void;
  onUpdateShapeBatch: (updates: { id: string; patch: object }[]) => void;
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
  /** The body the kernel gives: as large as its outline, and exact at that size. */
  const built = (body: WorkplaneShape, sketchProfile: SketchProfile, height: number) => {
    const xs = sketchProfile.points.map((point) => point.x);
    const zs = sketchProfile.points.map((point) => point.z);
    const size = { width: Math.max(...xs) - Math.min(...xs), depth: Math.max(...zs) - Math.min(...zs), height };
    seen.asked = { width: size.width, height };
    return { ...body, edgeTreatments: undefined, sketchProfile, ...size, ...(body.cadBrepFrame ? { cadBrepFrame: { ...body.cadBrepFrame, ...size } } : {}) };
  };
  return {
    ...(await original<object>()),
    sketchBodyAsOperation: async (body: WorkplaneShape, sketchProfile: SketchProfile, sketchOperation: "extrude" | "revolve" | "sweep", _settings?: object, height = 10) => {
      await kernel();
      return seen.fails ? null : { ...built(body, sketchProfile, sketchOperation === "extrude" ? height : 30), sketchOperation: sketchOperation === "extrude" ? undefined : sketchOperation };
    },
    cadShapeFromSketchProfile: async (sketchProfile: SketchProfile, height: number, body: WorkplaneShape) => {
      await kernel();
      if (seen.fails) throw new Error("All profile paths are open");
      return built(body, sketchProfile, height);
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
async function openEditor(more: object = {}, others: WorkplaneShape[] = []) {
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
  const shapes = [body("sketch", { sketchProfile, ...more }), body("box", { x: 60 }), ...others].map(canonicalizeShape);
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

describe("update_object locks a sketch body in the same call it builds it again (cross-read, 2)", () => {
  const exact = { cadBrep: "brep", cadBrepFrame: { width: 20, depth: 20, height: 20, x: 0, z: 0 } };
  const locks = [{ locked: true }, { shapeLocked: true }, {}];

  it.each(locks)("with the width it asks for: %o", async (lock) => {
    for (const ask of [{ stroke: { width: 2 } }, { silhouette: true }, { sketchOperation: "revolve" }]) {
      const editor = await openEditor(exact);
      expect(await editor.run("update_object", { id: "sketch", width: 40, ...ask, ...lock })).toMatchObject({ ok: true });
      expect(seen.asked.width).toBeCloseTo(40, 6);
      expect(editor.find("sketch")).toMatchObject({ width: 40, ...lock });
      expect(await editor.states()).toBe(2);
      await act(async () => root?.unmount());
    }
  });

  it.each(locks)("with the height it asks for, built that high: %o", async (lock) => {
    const editor = await openEditor({ ...exact, sketchOperation: "sweep", height: 30, elevation: 4 });
    expect(await editor.run("update_object", { id: "sketch", sketchOperation: "extrude", height: 25, ...lock })).toMatchObject({ ok: true });
    expect(seen.asked.height).toBe(25);
    expect(editor.find("sketch")).toMatchObject({ height: 25, ...lock });
    expect(editor.find("sketch").cadBrepFrame!.height).toBe(25);
  });
});

describe("a U channel and its lid (cross-read, 1 and 4)", () => {
  const channelWithLid = async (of = "ch") => {
    const { newUChannelLid } = await import("@/lib/bentTubeLid");
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const channel = canonicalizeShape(body("ch", { kind: "bentTube", bentTubeProfile: "uChannel", x: 200, width: 40, depth: 40, height: 60 }));
    const lid = newUChannelLid(channel, 0.2);
    return [channel, { ...lid, id: "lid", bentTubeLid: { ...lid.bentTubeLid!, of } }] as WorkplaneShape[];
  };

  it.each([
    ["the channel", { id: "ch", name: "New" }, 80],
    ["the lid", { id: "lid", color: "#112233" }, 40],
  ] as const)("Esc after a drag of the channel's size leaves the two fitting, where the AI changed %s", async (_name, change, width) => {
    for (const live of [true, false]) {
      const editor = await openEditor({}, await channelWithLid());
      const lidAt = editor.find("lid").width - editor.find("ch").width;
      await act(async () => view().onInteractionActiveChange(true));
      // With one body dragged its lid follows as it goes, with several only at the end.
      await act(async () => (live ? view().onUpdateShape("ch", { width: 80 }) : view().onUpdateShapeBatch([{ id: "ch", patch: { width: 80 } }])));
      expect(editor.find("ch").width).toBe(80);
      expect((await editor.run("update_object", change)).ok).toBe(true);
      await act(async () => { view().onCancelInteraction(); view().onInteractionActiveChange(false); });
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
      expect(editor.find("ch").width).toBe(width);
      expect(editor.find("lid").width - editor.find("ch").width).toBeCloseTo(lidAt * (width / 40), 1);
      const { withUChannelLidFollowing } = await import("@/lib/bentTubeLid");
      expect(withUChannelLidFollowing(view().shapes, "ch").find((shape) => shape.id === "lid")!.width).toBeCloseTo(editor.find("lid").width, 6);
      expect(editor.find(change.id)).toMatchObject(change);
      expect(await editor.states()).toBe(2);
      await act(async () => root?.unmount());
    }
  });

  it("takes its settings from the AI only on its own, and then as the lid it is (Discussion #2929)", async () => {
    const segments = [{ length: 140, bendAngle: 0 }];
    const editor = await openEditor({}, await channelWithLid());
    const before = editor.find("lid");
    for (const change of [{ bentTubeSegments: segments }, { width: 90 }, { bentTubeProfile: "round" }]) {
      expect((await editor.run("update_object", { id: "lid", ...change })).error).toContain("follows its channel");
    }
    expect(editor.find("lid")).toMatchObject({ x: before.x, width: before.width });
    await act(async () => root?.unmount());

    const [channel, lid] = await channelWithLid();
    const own = await openEditor({}, [channel, { ...lid, bentTubeLid: { ...lid.bentTubeLid!, own: true } }]);
    expect((await own.run("update_object", { id: "lid", bentTubeProfile: "round" })).error).toContain("stays uChannel");
    const { bentTubeNaturalDimensions } = await import("@/lib/bentTubeGeometry");
    const answer = await own.run("update_object", { id: "lid", bentTubeSegments: segments });
    expect(answer.data?.object).toMatchObject({ uChannelLid: { follows: false, gap: 0.2 } });
    const longer = own.find("lid");
    // One whose channel is not there is answered as the scene has it.
    await act(async () => root?.unmount());
    const alone = await openEditor({}, [lid]);
    expect((await alone.run("update_object", { id: "lid", name: "L" })).data?.object).toMatchObject({ uChannelLid: { follows: false } });
    const scaled = await alone.run("scale_objects", { id: "lid", percent: 110 });
    expect((scaled.data as { objects?: Array<{ uChannelLid?: { follows: boolean } }> })?.objects?.[0]).toMatchObject({ uChannelLid: { follows: false } });
    const selected = await alone.run("select_objects", { id: "lid" });
    expect((selected.data as { objects?: Array<{ uChannelLid?: { follows: boolean } }> })?.objects?.[0]).toMatchObject({ uChannelLid: { follows: false } });
    // Opening a group containing a lid whose channel is not in the scene reports follows: false.
    await act(async () => root?.unmount());
    const group = body("grp", { kind: "group", groupedShapes: [lid, body("other", { x: 40 })] });
    const opened = await openEditor({}, [group]);
    const openAns = await opened.run("open_group", { id: "grp" });
    expect(openAns.ok).toBe(true);
    const openedLid = (openAns.data as { objects?: Array<{ id: string; uChannelLid?: { follows: boolean } }> })?.objects?.find((entry) => entry.uChannelLid);
    expect(openedLid).toMatchObject({ uChannelLid: { follows: false } });
    // Dragging an orphaned lid's play out and back to its original value sets neither own nor an undo step.
    await act(async () => root?.unmount());
    const noopEditor = await openEditor({}, [lid]);
    const statesBefore = await noopEditor.states();
    const { bentTubeParameterPatch } = await import("@/lib/bentTubeGeometry");
    await act(async () => view().onInteractionActiveChange(true));
    await act(async () => view().onUpdateShape("lid", bentTubeParameterPatch(noopEditor.find("lid"), { bentTubeLid: { ...noopEditor.find("lid").bentTubeLid!, play: 0.3 } })));
    await act(async () => view().onUpdateShape("lid", bentTubeParameterPatch(noopEditor.find("lid"), { bentTubeLid: { ...noopEditor.find("lid").bentTubeLid!, play: 0.2 } })));
    await act(async () => view().onInteractionActiveChange(false));
    expect(noopEditor.find("lid").bentTubeLid).toEqual({ of: "ch", play: 0.2 });
    expect(await noopEditor.states()).toBe(statesBefore);
    const natural = bentTubeNaturalDimensions(longer);
    const asChannel = bentTubeNaturalDimensions({ ...longer, bentTubeLid: undefined });
    expect([longer.width, longer.depth, longer.height]).toEqual([natural.width, natural.depth, natural.height]);
    expect(natural.width).toBeCloseTo(140, 6);
    expect(natural.height).toBeLessThan(asChannel.height);
  });

  it("whose link is found again does not stop a sketch body's change when the person moves a third body", async () => {
    const { withUChannelLidsFollowing } = await import("@/lib/bentTubeLid");
    const [channel, lid] = await channelWithLid("ch-ungroup-1");
    // The editor itself has not looked at the lid yet: its link is one from before an ungroup.
    expect(withUChannelLidsFollowing([channel!, lid!], [channel!, lid!])[1]).not.toBe(lid);
    for (const ask of [{ stroke: { width: 2 } }, { sketchOperation: "revolve" }]) {
      const editor = await openEditor({}, [channel!, lid!]);
      seen.meanwhile = () => view().onUpdateShapeBatch([{ id: "box", patch: { x: 90 } }]);
      expect(await editor.run("update_object", { id: "sketch", ...ask })).toMatchObject({ ok: true });
      expect(editor.find("box").x).toBe(90);
      expect(editor.find("lid").bentTubeLid!.of).toBe("ch");
      await act(async () => root?.unmount());
    }
  });
});

describe("a vase's value held while a command lands", () => {
  it("Esc drops what the vase was asked for and keeps the command's change", async () => {
    const { applyVaseChange, beginVaseDraft, vaseAsAsked, vaseBeingDragged } = await import("@/lib/vaseDraft");
    const { vaseDrawingSettings } = await import("@/lib/vaseShape");
    const vase = body("vase", { kind: "vase", x: 300, width: 90, depth: 90, height: 180 });
    const editor = await openEditor({}, [vase]);
    const before = editor.find("vase");
    const asked = { ...vaseDrawingSettings(before), corners: 7 };
    let hold: { end: () => void } | null = null;
    // The command waits for the kernel when the person takes hold; one that comes later is refused.
    seen.meanwhile = () => {
      view().onInteractionActiveChange(true);
      hold = beginVaseDraft("vase", () => view().onInteractionActiveChange(false));
      const shape = editor.find("vase");
      applyVaseChange(shape, asked as never, (patch) => view().onUpdateShape("vase", patch));
    };
    expect(await editor.run("update_object", { id: "sketch", name: "New", sketchOperation: "revolve" })).toMatchObject({ ok: true });
    expect(vaseBeingDragged()).toBe(true);
    expect((await editor.run("create_shape", { kind: "sphere" })).ok).toBe(false);
    // The view shows a step of it, the design has the vase as it was.
    expect(editor.find("vase")).not.toEqual(before);
    await act(async () => { view().onCancelInteraction(); });
    await act(async () => { hold!.end(); });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
    expect(vaseBeingDragged()).toBe(false);
    expect(vaseAsAsked(editor.find("vase"))).toBe(editor.find("vase"));
    expect(editor.find("vase")).toEqual(before);
    expect(editor.find("sketch")).toMatchObject({ name: "New", sketchOperation: "revolve" });
    expect(await editor.states()).toBe(2);
  });
});
