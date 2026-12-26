// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { referenceImageShape } from "@/lib/referenceImage";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Thirty-seventh whole-project check, E2: what the AI is told and may do on the real editor, through its own bridge, is what
 * the editor's own buttons do: the first object named leads, the open view is meant, a hidden body is not worked on, and a
 * reference image is not called a ruler.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type Answer = { ok: boolean; error?: string; data?: { view?: string; normal?: number[] } };
type Toolbar = { onStartSketch: (operation: "extrude") => void; onToolbarModeChange: (mode: "geometry" | "sketch") => void };
const seen = vi.hoisted(() => ({ view: null as unknown, toolbar: null as unknown }));
const shapesNow = () => (seen.view as { shapes: WorkplaneShape[] }).shapes;
const toolbar = () => seen.toolbar as Toolbar;

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: unknown) => { seen.view = props; return null; },
}));
vi.mock("@/components/workplane/SecondaryToolbar", async (original) => ({
  ...(await original<object>()),
  SecondaryToolbar: (props: unknown) => { seen.toolbar = props; return null; },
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

const body = (id: string, more: object = {}) => ({ id, kind: "box", name: id, x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20, rotation: 0, color: "#cc8844", ...more }) as unknown as WorkplaneShape;
const image = (id = "image", more: object = {}) => ({ ...referenceImageShape({ dataUrl: "data:image/png;base64,AAAA", mimeType: "image/png", pixelWidth: 100, pixelHeight: 100 }, "Plan", id), ...more }) as WorkplaneShape;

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
  const shapes = bodies.map(canonicalizeShape);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
    initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  let count = 0;
  return async (action: string, params: object = {}) => {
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
}

describe("the first object named leads (E2.2)", () => {
  const turned = [body("a"), body("b", { x: 60, rotationZ: 90 })];

  it("in Lay flat, in whatever order the design has them, and the first one shown", async () => {
    // The top of b looks along x, that of a straight up.
    const up = [0, 1, 0];
    for (const [given, hidden, expected] of [[["a", "b"], "", "a"], [["b", "a"], "", "b"], [["b", "a"], "b", "a"]] as const) {
      const run = await openEditor(turned.map((shape) => ({ ...shape, hidden: shape.id === hidden })));
      const answer = await run("lay_flat", { ids: given, face: "top" });
      expect(answer, JSON.stringify(answer)).toMatchObject({ ok: true });
      const isUp = answer.data!.normal!.every((value, axis) => Math.abs(value - up[axis]) < 1e-3);
      expect(isUp, `${given} hidden ${hidden || "none"}`).toBe(expected === "a");
      await act(async () => root?.unmount());
    }
  });

  it("and a reference that is none of them is refused, none at all is not", async () => {
    const run = await openEditor([...turned, body("c", { x: 120 })]);
    expect(await run("lay_flat", { ids: ["a", "b"], face: "top", referenceId: "c" })).toMatchObject({ ok: false, error: "lay_flat referenceId must be one of the objects to lay flat" });
    expect(await run("lay_flat", { ids: ["a", "b"], face: "top", referenceId: null })).toMatchObject({ ok: true });
  });

  it("in Place on face: it stands on the face as it would alone", async () => {
    // One flipped to print on its top stays flipped, the other one stands upright.
    const bodies = [body("a", { rotationX: 180 }), body("b", { x: 60 })];
    const turnAfter = async (ids: string[]) => {
      const run = await openEditor(bodies);
      expect(await run("place_on_face", { ids, point: [200, 40, 0], normal: [1, 0, 0] })).toMatchObject({ ok: true });
      const { rotationX = 0, rotation = 0, rotationZ = 0 } = shapesNow().find((shape) => shape.id === ids[0])!;
      await act(async () => root?.unmount());
      return [rotationX, rotation, rotationZ].map((angle) => Number(angle.toFixed(3)));
    };
    for (const ids of [["a", "b"], ["b", "a"]]) expect(await turnAfter(ids), ids.join()).toEqual(await turnAfter([ids[0]]));
  });
});

describe("the detail level of the open view (E2.3)", () => {
  it("is the 3D view's where a sketch stays open behind it", async () => {
    const run = await openEditor([body("a")]);
    expect((await run("detail_level")).data!.view).toBe("editor");
    await act(async () => toolbar().onStartSketch("extrude"));
    expect((await run("detail_level")).data!.view).toBe("sketch");
    await act(async () => toolbar().onToolbarModeChange("geometry"));
    expect((await run("detail_level")).data!.view).toBe("editor");
  });
});

describe("a hidden body is not worked on, as with the editor's buttons (E2.4)", () => {
  const CALLS: [string, object, string][] = [
    ["perforate_face", { targetId: "a" }, "Show the object before perforating it"],
    ["stencil_bridges", { ids: ["a"] }, "Show the objects before adding stencil bridges"],
    ["support_rib", { targetId: "a" }, "Show the object before adding a support rib"],
    ["push_face", { targetId: "a" }, "Show the object before pushing its face"],
    ["make_cable_channel", { id: "a", entry: { x: -10, y: 10, z: 0 }, exit: { x: 10, y: 10, z: 0 } }, "Show the body before cutting a cable channel into it"],
    ["delete_faces", { id: "a", faceIds: [1] }, "Show the object before deleting its faces"],
    ["cut_out", { partId: "b", hostId: "a" }, "Show both objects before cutting one out of the other"],
    ["cut_out", { partId: "a", hostId: "b" }, "Show both objects before cutting one out of the other"],
    ["punch", { punchId: "b", targetId: "a" }, "Show both objects before punching one through the other"],
    ["apply_edge_treatment", { id: "a", kind: "fillet", amount: 1, edgeIds: [0] }, "Show the object before treating its edges"],
  ];

  it("and says so", async () => {
    const run = await openEditor([body("a", { hidden: true }), body("b", { x: 5 })]);
    const before = shapesNow();
    for (const [action, params, error] of CALLS) expect(await run(action, params), action).toMatchObject({ ok: false, error });
    expect(shapesNow()).toBe(before);
  });
});

describe("what is no solid is called by its name (E2.4)", () => {
  const CALLS: [string, object, string][] = [
    ["group_objects", { ids: ["a", "x"] }, "can't be grouped"],
    ["bundle_objects", { ids: ["a", "x"] }, "can't be bundled"],
    ["intersect_objects", { ids: ["a", "x"] }, "can't be intersected"],
    ["hull_objects", { ids: ["a", "x"] }, "can't be part of a hull"],
    ["blend_objects", { ids: ["a", "x"] }, "can't be part of a blend"],
    ["boolean_cut", { solidIds: ["x"], holeIds: ["a"] }, "can't be a boolean operand"],
    ["split_objects", { ids: ["x"] }, "can't be split"],
    ["offset_object", { id: "x", distance: 1 }, "can't be offset"],
    ["apply_edge_treatment", { id: "x", kind: "fillet", amount: 1, edgeIds: [0] }, "has no edges to treat"],
    ["change_edge_treatment", { id: "x", amount: 1 }, "has no edges to treat"],
  ];

  it.each([["A reference image", () => image("x")], ["A ruler", () => body("x", { kind: "ruler" })]] as const)("%s", async (name, make) => {
    const run = await openEditor([body("a"), make()]);
    for (const [action, params, reason] of CALLS) expect(await run(action, params), action).toMatchObject({ ok: false, error: `${name} isn't a solid and ${reason}` });
  });
});

describe("a blend asked for with null (E2.4)", () => {
  it("takes the usual radius and detail, and still refuses a wrong one", async () => {
    const run = await openEditor([body("a"), body("b", { x: 15 })]);
    expect((await run("blend_objects", { ids: ["a", "b"], radius: 0 })).error).toMatch(/^radius must be a number/);
    expect((await run("blend_objects", { ids: ["a", "b"], detail: "bogus" })).error).toMatch(/^detail must be one of/);
    const answer = await run("blend_objects", { ids: ["a", "b"], radius: null, detail: null });
    expect(answer.error ?? "").not.toMatch(/must be/);
  });
});
