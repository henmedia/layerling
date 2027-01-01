// @vitest-environment jsdom
import manifoldModule from "manifold-3d";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import type { WorkplaneViewport as Viewport } from "@/components/WorkplaneViewport";
import { setLanguage } from "@/lib/i18n";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #3232, part 2, through the real editor: the borders between painted colours smoothed and strokes laid
 * across the body's middle as well, by the assistant (layerling_paint, mode "smooth" and "mirror") and in the Paint
 * panel, each as one step for Undo.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const viewport = vi.hoisted(() => ({ props: null as unknown }));
vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: unknown) => {
    viewport.props = props;
    return null;
  },
}));
const view = () => viewport.props as ComponentProps<typeof Viewport>;

type Answer = { ok: boolean; error?: string; data?: Record<string, unknown> };

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => {
  // The kernel the circles and lines are cut into the mesh with, as the browser loads it.
  const kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
  await import("@/components/LayerlingEditor");
  await import("@/components/workplane/PaintPanel");
}, 240000);
beforeEach(async () => {
  await setLanguage("en", false);
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});

/** A plate 60 x 40 mm and 10 mm high, its middle over the origin. */
const plate = (id: string, more: object = {}) => ({
  id, kind: "box", name: id, x: 0, z: 0, elevation: 0, width: 60, depth: 40, height: 10, size: 20, rotation: 0, color: "#1c7ed6", ...more,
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
    projectId: "p-3232-2", projectName: "Paint", projectRevision: 1, initialShapes: initial,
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
  /** The strokes the bodies carry as the view draws them: the kind of each. */
  const strokes = () => view().shapes.map((shape) => (shape.paint ?? []).map((stroke) => stroke.mode));
  const paint = (index = 0) => view().shapes[index].paint ?? [];
  return { run, strokes, paint };
}

const RED = "#e03131";
/** A line 2 mm wide drawn across the plate's top with a shaky hand: its two borders run in small waves. */
const shaky = {
  mode: "brush", color: RED, diameter: 2,
  path: Array.from({ length: 90 }, (_, index) => [-25 + index * 0.56, 10, Math.sin(index * 2.2) * 0.6 + Math.sin(index * 0.12) * 5]),
};
const circle = (point: number[], more: object = {}) => ({ mode: "circle", color: RED, diameter: 6, point, ...more });
const press = async (init: KeyboardEventInit) => act(async () => {
  window.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
});
const button = (name: string) => [...container!.querySelectorAll<HTMLButtonElement>("button")]
  .find((entry) => entry.textContent?.trim() === name || entry.getAttribute("aria-label") === name || entry.title === name);
const click = async (element: HTMLElement | undefined | null) => {
  expect(element).toBeTruthy();
  await act(async () => element!.click());
};
/** Lets the stroke the view handed over be laid: the editor lays them one after the other, off the click. */
const settle = async () => {
  for (let turn = 0; turn < 5; turn += 1) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
};
const notice = () => container!.querySelector(".editor-status")?.textContent ?? "";

describe("mode smooth of layerling_paint", () => {
  it("smooths the borders laid so far as a stroke of its own, and one Undo takes the whole call back", async () => {
    const editor = await openEditor([plate("a")]);
    const answer = await editor.run("paint_object", { id: "a", strokes: [shaky, { mode: "smooth" }] });
    expect(answer).toMatchObject({ ok: true, data: { strokes: 2, skipped: 0, cut: true, colors: [RED] } });
    expect(answer.data).not.toHaveProperty("smoothLimited");
    expect(answer.data).not.toHaveProperty("mirrored");
    expect(editor.paint()[1]).toEqual({ mode: "smooth", size: [60, 10, 40], strength: 2, angle: 45 });
    // The same line left rough has more faces: smoothing took the corners of the waves out.
    const rough = await editor.run("paint_object", { id: "a", clear: true, strokes: [shaky] });
    expect(rough.data!.paintedFaces as number).toBeGreaterThan(answer.data!.paintedFaces as number);
    await press({ key: "z", ctrlKey: true });
    expect(editor.strokes()).toEqual([["brush", "smooth"]]);
    await press({ key: "z", ctrlKey: true });
    expect(editor.strokes()).toEqual([[]]);
  });

  it("takes strength, angle and a path with its width, each up to the ends of its range", async () => {
    const editor = await openEditor([plate("a")]);
    const smoothed = async (given: object) => {
      const answer = await editor.run("paint_object", { id: "a", clear: true, strokes: [shaky, { mode: "smooth", ...given }] });
      expect(answer.ok, JSON.stringify([given, answer.error])).toBe(true);
      return { data: answer.data!, laid: editor.paint()[1] };
    };
    // The greatest strength and the widest angle: the line is smoothed, and the stroke is kept as it was asked for.
    const most = await smoothed({ strength: 50, angle: 180 });
    expect(most.data).toMatchObject({ strokes: 2, skipped: 0 });
    expect(most.laid).toEqual({ mode: "smooth", size: [60, 10, 40], strength: 50, angle: 180 });
    // The least of both are taken as well: 0.1 mm evens out nothing of a line that shakes by a millimetre, so the
    // stroke is left out and counted, not refused.
    const least = await smoothed({ strength: 0.1, angle: 5 });
    expect(least.data).toMatchObject({ strokes: 1, skipped: 1 });
    expect(least.laid).toBeUndefined();
    // Along a path, with the widest brush there is and with the narrowest.
    const wide = await smoothed({ strength: 3, path: [[-25, 10, 0], [0, 10, 3]], diameter: 1000 });
    expect(wide.data).toMatchObject({ strokes: 2, skipped: 0 });
    expect(wide.laid).toEqual({ mode: "smooth", size: [60, 10, 40], strength: 3, angle: 45, path: [[-25, 10, 0], [0, 10, 3]], diameter: 1000 });
    // 0.2 mm wide in the plate's corner, the brush reaches no border.
    const narrow = await smoothed({ path: [[20, 10, -15]], diameter: 0.2 });
    expect(narrow.data).toMatchObject({ strokes: 1, skipped: 1 });
    // On the line's own border it does: the stroke is laid, however little of the border lies under it.
    const [x, , z] = shaky.path[40];
    const on = await smoothed({ strength: 3, path: [[x, 10, z + 1], [x + 0.4, 10, z + 1.05]], diameter: 1.2 });
    expect(on.laid).toMatchObject({ mode: "smooth", strength: 3, diameter: 1.2 });
  });

  it("leaves out a stroke that finds every border smooth already", async () => {
    const editor = await openEditor([plate("a")]);
    const answer = await editor.run("paint_object", { id: "a", strokes: [circle([0, 10, 0], { diameter: 16 }), { mode: "smooth" }] });
    expect(answer).toMatchObject({ ok: true, data: { strokes: 1, skipped: 1 } });
    expect(editor.strokes()).toEqual([["circle"]]);
    // Nor is there anything to smooth on a body without paint.
    expect(await editor.run("paint_object", { id: "a", clear: true, strokes: [{ mode: "smooth" }] })).toMatchObject({ ok: true, data: { strokes: 0, skipped: 1 } });
  });

  it("says what is wrong and changes nothing", async () => {
    const editor = await openEditor([plate("a")]);
    await editor.run("paint_object", { id: "a", strokes: [shaky] });
    const bad: Array<[object, RegExp]> = [
      [{ mode: "smooth", strength: 0.09 }, /strokes\[0\]\.strength must be a number from 0\.1 to 50/],
      [{ mode: "smooth", strength: 50.01 }, /strokes\[0\]\.strength must be a number from 0\.1 to 50/],
      [{ mode: "smooth", strength: "2" }, /strokes\[0\]\.strength must be a number/],
      [{ mode: "smooth", angle: 4.99 }, /strokes\[0\]\.angle must be a number from 5 to 180/],
      [{ mode: "smooth", angle: 180.5 }, /strokes\[0\]\.angle must be a number from 5 to 180/],
      [{ mode: "smooth", path: [[0, 10, 0]], diameter: 0.19 }, /strokes\[0\]\.diameter must be a number/],
      [{ mode: "smooth", path: [] }, /strokes\[0\]\.path must be a list of points/],
      [{ mode: "smooth", path: "top" }, /strokes\[0\]\.path must be a list of points/],
      [{ mode: "smooth", path: [[0, 10]] }, /strokes\[0\]\.path must be a list of points/],
      [{ mode: "smooth", mirror: ["x"] }, /strokes\[0\]\.mirror needs a path/],
      [{ mode: "smooth", path: [[0, 10, 0]], mirror: ["w"] }, /strokes\[0\]\.mirror must be a list of "x", "y" and "z"/],
      [{ ...circle([0, 10, 0]), mirror: "x" }, /strokes\[0\]\.mirror must be a list of "x", "y" and "z"/],
      [{ ...circle([0, 10, 0]), mirror: [1] }, /strokes\[0\]\.mirror must be a list of "x", "y" and "z"/],
      [{ mode: "smoother" }, /strokes\[0\]\.mode must be fill, circle, brush, height, lasso, gaps or smooth/],
      [{ mode: "gaps", mirror: ["x"] }, /strokes\[0\]\.mirror: gaps are filled on the whole body/],
      [{ mode: "gaps", mirror: "x" }, /strokes\[0\]\.mirror must be a list of "x", "y" and "z"/],
    ];
    for (const [stroke, message] of bad) {
      const answer = await editor.run("paint_object", { id: "a", strokes: [stroke] });
      expect(answer.ok, JSON.stringify(stroke)).toBe(false);
      expect(answer.error, JSON.stringify(stroke)).toMatch(message);
    }
    expect(editor.strokes()).toEqual([["brush"]]);
    // An empty list is no mirror, for gaps as for any stroke.
    expect(await editor.run("paint_object", { id: "a", strokes: [{ mode: "gaps", mirror: [] }] })).toMatchObject({ ok: true });
  });
});

describe("mirror of layerling_paint", () => {
  it("lays a stroke on the other side of the body too, across one axis or several", async () => {
    const editor = await openEditor([plate("a")]);
    // The left end face filled, and the right one with it.
    const ends = await editor.run("paint_object", { id: "a", strokes: [{ mode: "fill", color: RED, point: [-30, 5, 0], mirror: ["x"] }] });
    expect(ends).toMatchObject({ ok: true, data: { strokes: 2, mirrored: 1, skipped: 0 } });
    const [left, right] = editor.paint();
    expect(left.point![0]).toBeCloseTo(-30, 6);
    expect(right.point![0]).toBeCloseTo(30, 6);
    expect(right.normal![0]).toBeCloseTo(-left.normal![0], 6);
    // A circle on the top, across left-right and front-back: four of them; top-bottom as well: eight.
    const four = await editor.run("paint_object", { id: "a", clear: true, strokes: [circle([-20, 10, -12], { mirror: ["x", "z"] })] });
    expect(four).toMatchObject({ ok: true, data: { strokes: 4, mirrored: 3 } });
    expect(editor.paint().map((stroke) => [Math.round(stroke.point![0]), Math.round(stroke.point![1]), Math.round(stroke.point![2])]).sort().join(" "))
      .toBe([[-20, 10, -12], [-20, 10, 12], [20, 10, -12], [20, 10, 12]].sort().join(" "));
    const eight = await editor.run("paint_object", { id: "a", clear: true, strokes: [circle([-20, 10, -12], { mirror: ["x", "y", "z"] })] });
    expect(eight).toMatchObject({ ok: true, data: { strokes: 8, mirrored: 7 } });
    expect(editor.paint().filter((stroke) => Math.round(stroke.point![1]) === 0)).toHaveLength(4);
    // One Undo takes the stroke back together with its mirror images.
    await press({ key: "z", ctrlKey: true });
    expect(editor.strokes()[0]).toHaveLength(4);
    // An empty list is no mirror.
    expect((await editor.run("paint_object", { id: "a", clear: true, strokes: [circle([-20, 10, -12], { mirror: [] })] })).data).toMatchObject({ strokes: 1 });
  });

  it("leaves out a mirror image that would paint what is painted already", async () => {
    const editor = await openEditor([plate("a")]);
    // The top runs through the left-right mirror: filled, its mirror image is the same face.
    const top = await editor.run("paint_object", { id: "a", strokes: [{ mode: "fill", color: RED, point: [-10, 10, 0], mirror: ["x"] }] });
    expect(top).toMatchObject({ ok: true, data: { strokes: 1, skipped: 0 } });
    expect(top.data).not.toHaveProperty("mirrored");
  });

  it("mirrors in the body's own axes, however the body is turned", async () => {
    const editor = await openEditor([plate("a", { rotation: 90 })]);
    // Turned a quarter, the plate's long side runs front to back: its end faces look along z now.
    const ends = await editor.run("paint_object", { id: "a", strokes: [{ mode: "fill", color: RED, point: [0, 5, -30], mirror: ["x"] }] });
    expect(ends).toMatchObject({ ok: true, data: { strokes: 2, mirrored: 1 } });
    // The strokes are kept in the body's own frame: there the ends lie left and right, as on the plate not turned.
    const [near, far] = editor.paint();
    expect(Math.abs(near.point![0])).toBeCloseTo(30, 6);
    expect(far.point![0]).toBeCloseTo(-near.point![0], 6);
    expect([near.point![2], far.point![2]].map(Math.abs).every((value) => value < 1e-6)).toBe(true);
    // In the scene that is the other end, 60 mm away front to back: a fill clicked there lands on the same face.
    const other = await editor.run("paint_object", { id: "a", strokes: [{ mode: "fill", color: "#2f9e44", point: [0, 5, 30] }] });
    expect(other).toMatchObject({ ok: true, data: { strokes: 3, skipped: 0, colors: [RED, "#2f9e44"] } });
    expect(editor.paint()[2].point![0]).toBeCloseTo(far.point![0], 6);
  });

  it("smooths along the mirrored path as well", async () => {
    const editor = await openEditor([plate("a")]);
    const mirroredLine = { ...shaky, path: shaky.path.map(([x, y, z]) => [x, y, -z]) };
    const lines = { ...shaky, path: shaky.path.map(([x, y, z]) => [x, y, z + 10]) };
    const others = { ...mirroredLine, path: mirroredLine.path.map(([x, y, z]) => [x, y, z - 10]) };
    const answer = await editor.run("paint_object", {
      id: "a", strokes: [lines, others, { mode: "smooth", path: lines.path.filter((_, index) => index % 6 === 0), diameter: 6, mirror: ["z"] }],
    });
    expect(answer).toMatchObject({ ok: true, data: { strokes: 4, mirrored: 1, skipped: 0 } });
    const [, , near, far] = editor.paint();
    expect(far).toMatchObject({ mode: "smooth", diameter: 6, strength: 2, angle: 45 });
    expect(far.path!.map(([x, , z]) => [x, -z])).toEqual(near.path!.map(([x, , z]) => [x, z]));
  });
});

describe("Smooth borders and the mirror in the Paint panel", () => {
  async function painting(bodies: WorkplaneShape[] = [plate("a")]) {
    const editor = await openEditor(bodies);
    await editor.run("select_objects", { ids: bodies.map((body) => body.id) });
    await click(button("Paint"));
    await vi.waitFor(() => expect(container!.querySelector(".paint-panel")).not.toBeNull());
    return editor;
  }
  const slider = (label: string) => container!.querySelector<HTMLInputElement>(`.paint-panel input[type=range][aria-label='${label}']`);

  it("offers the tool, with its settings in place of the colours, and hands them to the view", async () => {
    await painting();
    expect(button("Smooth all borders")).toBeUndefined();
    expect(container!.querySelector(".paint-panel .custom-color")).not.toBeNull();
    await click(button("Smooth borders"));
    expect(view().paintPick).toMatchObject({ mode: "smooth", smoothStrength: 2, smoothAngle: 45, mirrorX: false, mirrorY: false, mirrorZ: false });
    expect(container!.querySelector(".paint-panel .custom-color")).toBeNull();
    expect(button("Eraser")).toBeUndefined();
    for (const label of ["Even out steps up to", "Keep corners and edges from", "Brush size"]) expect(slider(label), label).toBeTruthy();
    expect(button("Smooth all borders")).toBeTruthy();
    // Another tool brings the colours back and keeps what was set for smoothing.
    await click(button("Circle"));
    expect(view().paintPick).toMatchObject({ mode: "circle", smoothStrength: 2, smoothAngle: 45 });
    expect(container!.querySelector(".paint-panel .custom-color")).not.toBeNull();
    expect(button("Smooth all borders")).toBeUndefined();
  });

  it("smooths every border of the painted bodies at once, as one step, and says when there is nothing to do", async () => {
    const editor = await openEditor([plate("a"), plate("b", { x: 80 }), plate("c", { x: 160 })]);
    await editor.run("paint_object", { id: "a", strokes: [shaky] });
    await editor.run("paint_object", { id: "b", strokes: [circle([80, 10, 0], { diameter: 16 })] });
    await editor.run("select_objects", { ids: ["a", "b", "c"] });
    await click(button("Paint"));
    await click(button("Smooth borders"));
    await click(button("Smooth all borders"));
    // The shaky line is smoothed; the round circle and the body without paint get no stroke.
    expect(editor.strokes()).toEqual([["brush", "smooth"], ["circle"], []]);
    expect(notice()).toContain("Borders smoothed");
    await press({ key: "z", ctrlKey: true });
    expect(editor.strokes()).toEqual([["brush"], ["circle"], []]);
    await press({ key: "y", ctrlKey: true });
    expect(editor.strokes()).toEqual([["brush", "smooth"], ["circle"], []]);
  });

  it("lays no stroke where every border is smooth already, and says so", async () => {
    const editor = await openEditor([plate("a"), plate("b", { x: 80 })]);
    await editor.run("paint_object", { id: "a", strokes: [circle([0, 10, 0], { diameter: 16 })] });
    await editor.run("select_objects", { ids: ["a", "b"] });
    await click(button("Paint"));
    await click(button("Smooth borders"));
    await click(button("Smooth all borders"));
    expect(editor.strokes()).toEqual([["circle"], []]);
    expect(notice()).toContain("The borders there are smooth already");
  });

  it("smooths every border after a stroke still waiting for its turn, which is kept", async () => {
    const editor = await openEditor([plate("a")]);
    await editor.run("paint_object", { id: "a", strokes: [shaky] });
    await editor.run("select_objects", { ids: ["a"] });
    await click(button("Paint"));
    await click(button("Circle"));
    const { Vector3 } = await import("three");
    await click(button("Smooth borders"));
    const smoothAll = button("Smooth all borders")!;
    const samples = shaky.path.slice(0, 40).map(([x, y, z]) => ({ shapeId: "a", point: new Vector3(x, y, z), normal: new Vector3(0, 1, 0) }));
    await act(async () => {
      view().onPaintBrush!(samples as never);
      smoothAll.click();
    });
    await settle();
    expect(editor.strokes()).toEqual([["brush", "smooth", "smooth"]]);
    expect(editor.paint()[1].path).toBeDefined();
    expect(editor.paint()[2].path).toBeUndefined();
  });

  it("names the objects a tool insert asks for that are not there", async () => {
    const editor = await openEditor([plate("a")]);
    const answer = await editor.run("create_tool_insert", { ids: ["a", "gone"] });
    expect(answer).toMatchObject({ ok: false });
    expect(answer.error).toContain("No object with the id gone");
  });

  it("smooths under the brush alone: the line drawn in the view becomes the stroke's path", async () => {
    const editor = await painting();
    await editor.run("paint_object", { id: "a", strokes: [shaky] });
    await click(button("Smooth borders"));
    const { Vector3 } = await import("three");
    const samples = shaky.path.filter((_, index) => index < 45 && index % 5 === 0).map(([x, y, z]) => ({ shapeId: "a", point: new Vector3(x, y, z), normal: new Vector3(0, 1, 0) }));
    await act(async () => view().onPaintBrush!(samples as never));
    await settle();
    expect(editor.strokes()).toEqual([["brush", "smooth"]]);
    const stroke = editor.paint()[1];
    expect(stroke.path).toHaveLength(samples.length);
    expect(stroke.diameter).toBe(view().paintPick!.diameter);
    expect(stroke.color).toBeUndefined();
    await press({ key: "z", ctrlKey: true });
    expect(editor.strokes()).toEqual([["brush"]]);
    // Beside every border the brush finds nothing, and no stroke is kept.
    await act(async () => view().onPaintBrush!([{ shapeId: "a", point: new Vector3(20, 10, -17), normal: new Vector3(0, 1, 0) }] as never));
    await settle();
    expect(editor.strokes()).toEqual([["brush"]]);
    expect(notice()).toContain("The borders there are smooth already");
  });

  it("paints the other side too with the mirror on, as one step, and keeps the mirror for the next tool", async () => {
    const editor = await painting();
    const mirror = () => container!.querySelector("[role=group][aria-label='Mirror']");
    expect([...mirror()!.querySelectorAll("button")].map((entry) => [entry.textContent?.trim(), entry.getAttribute("aria-pressed")]))
      .toEqual([["Left–right", "false"], ["Top–bottom", "false"], ["Front–back", "false"]]);
    await click(button("Left–right"));
    expect(view().paintPick).toMatchObject({ mirrorX: true, mirrorY: false, mirrorZ: false });
    expect(button("Left–right")!.getAttribute("aria-pressed")).toBe("true");
    const { Vector3 } = await import("three");
    // A fill of the left end face: the right one is filled with it.
    await act(async () => view().onPaintPick!({ shapeId: "a", point: new Vector3(-30, 5, 0), normal: new Vector3(-1, 0, 0) } as never));
    await settle();
    expect(editor.strokes()).toEqual([["fill", "fill"]]);
    expect(editor.paint().map((stroke) => Math.round(stroke.point![0]))).toEqual([-30, 30]);
    await press({ key: "z", ctrlKey: true });
    expect(editor.strokes()).toEqual([[]]);
    // A fill of the top, which the mirror runs through, is laid once.
    await act(async () => view().onPaintPick!({ shapeId: "a", point: new Vector3(-10, 10, 0), normal: new Vector3(0, 1, 0) } as never));
    await settle();
    expect(editor.strokes()).toEqual([["fill"]]);
    await press({ key: "z", ctrlKey: true });
    // Two mirrors, a circle and a brush line: four of each.
    await click(button("Front–back"));
    await click(button("Circle"));
    expect(view().paintPick).toMatchObject({ mode: "circle", mirrorX: true, mirrorZ: true });
    await act(async () => view().onPaintPick!({ shapeId: "a", point: new Vector3(-20, 10, -12), normal: new Vector3(0, 1, 0) } as never));
    await settle();
    expect(editor.strokes()).toEqual([["circle", "circle", "circle", "circle"]]);
    await click(button("Brush"));
    await act(async () => view().onPaintBrush!([[-25, -15], [-20, -14], [-15, -15]].map(([x, z]) => ({ shapeId: "a", point: new Vector3(x, 10, z), normal: new Vector3(0, 1, 0) })) as never));
    await settle();
    expect(editor.strokes()[0].slice(4)).toEqual(["brush", "brush", "brush", "brush"]);
    await press({ key: "z", ctrlKey: true });
    expect(editor.strokes()[0]).toHaveLength(4);
    // Switched off again, a stroke is a stroke.
    await click(button("Left–right"));
    await click(button("Front–back"));
    expect(view().paintPick).toMatchObject({ mirrorX: false, mirrorZ: false });
    await click(button("Circle"));
    await act(async () => view().onPaintPick!({ shapeId: "a", point: new Vector3(0, 10, 0), normal: new Vector3(0, 1, 0) } as never));
    await settle();
    expect(editor.strokes()[0]).toHaveLength(5);
  });

  it("fills every area a drag came over as one step, on several bodies and with the mirror", async () => {
    const editor = await painting([plate("a"), plate("b", { x: 80 })]);
    const { Vector3 } = await import("three");
    const at = (shapeId: string, point: [number, number, number], normal: [number, number, number]) => ({ shapeId, point: new Vector3(...point), normal: new Vector3(...normal) });
    const left = at("a", [-30, 5, 0], [-1, 0, 0]);
    const top = at("a", [0, 10, 0], [0, 1, 0]);
    const other = at("b", [80, 10, 0], [0, 1, 0]);
    await act(async () => view().onPaintBrush!([left, top, other] as never));
    await settle();
    expect(editor.strokes()).toEqual([["fill", "fill"], ["fill"]]);
    expect(notice()).toContain("Painted");
    await press({ key: "z", ctrlKey: true });
    expect(editor.strokes()).toEqual([[], []]);
    // The mirror gives the right end its fill; the top, which it runs through, and the end the drag came to itself get one each.
    await click(button("Left–right"));
    await act(async () => view().onPaintBrush!([left, top, at("a", [30, 5, 0], [1, 0, 0])] as never));
    await settle();
    expect(editor.strokes()).toEqual([["fill", "fill", "fill"], []]);
    // Over what has the colour already there is nothing to do, and no stroke is kept.
    await act(async () => view().onPaintBrush!([top, left] as never));
    await settle();
    expect(editor.strokes()).toEqual([["fill", "fill", "fill"], []]);
    expect(notice()).toContain("There was nothing of the body to paint there.");
    // The eraser goes the same way.
    await click(button("Eraser"));
    await act(async () => view().onPaintBrush!([top, left] as never));
    await settle();
    expect(editor.strokes()[0]).toHaveLength(6);
    expect(editor.paint().slice(3).every((stroke) => stroke.color === undefined)).toBe(true);
  });

  it("lays as many areas of a dragged fill as the body has room for, and says so", async () => {
    const { PAINT_MAX_STROKES } = await import("@/lib/paint");
    const full = Array.from({ length: PAINT_MAX_STROKES - 1 }, () => ({ mode: "fill", color: "#2f9e44", size: [60, 10, 40], point: [0, 10, 0], normal: [0, 1, 0], angle: 30 }));
    const editor = await painting([plate("a", { paint: full } as never)]);
    const { Vector3 } = await import("three");
    const samples = [[[-30, 5, 0], [-1, 0, 0]], [[30, 5, 0], [1, 0, 0]]].map(([point, normal]) => ({ shapeId: "a", point: new Vector3(...point), normal: new Vector3(...normal) }));
    await act(async () => view().onPaintBrush!(samples as never));
    await settle();
    expect(editor.strokes()[0]).toHaveLength(PAINT_MAX_STROKES);
    expect(Math.round(editor.paint().at(-1)!.point![0])).toBe(-30);
    expect(notice()).toContain(`This body carries ${PAINT_MAX_STROKES} strokes`);
    await act(async () => view().onPaintBrush!([...samples].reverse() as never));
    await settle();
    expect(editor.strokes()[0]).toHaveLength(PAINT_MAX_STROKES);
  });
});
