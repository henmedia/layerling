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
 * Discussion #3216, through the real editor: the height band laid at a height given as a number, in the Paint panel and by
 * the assistant (layerling_paint, `from`), counted from the lowest point of the painted bodies to the band's lower edge.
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
    projectId: "p-3216", projectName: "Paint", projectRevision: 1, initialShapes: initial,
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
const button = (name: string) => [...container!.querySelectorAll<HTMLButtonElement>("button")]
  .find((entry) => entry.textContent?.trim() === name || entry.getAttribute("aria-label") === name || entry.title === name);
const click = async (element: HTMLElement | undefined | null) => {
  expect(element).toBeTruthy();
  await act(async () => element!.click());
};
/** Lets the stroke be laid: the editor lays them one after the other, off the click. */
const settle = async () => {
  for (let turn = 0; turn < 5; turn += 1) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
};
const place = () => container!.querySelector<HTMLInputElement>("input[type=range][aria-label='From the bottom']")!
  .closest("label")!.querySelector<HTMLInputElement>("input:not([type=range])")!;
const type = async (text: string) => {
  const field = place();
  await act(async () => {
    field.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, text);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => field.blur());
};
/** From which to which world height the paint of a body reaches. */
async function paintedLevels(shape: WorkplaneShape) {
  const { paintBodyMatrix, paintedBodyMesh } = await import("@/lib/paintMesh");
  const { Vector3 } = await import("three");
  const mesh = paintedBodyMesh(shape)!;
  const matrix = paintBodyMatrix(shape);
  const levels = mesh.faces.flatMap((face, index) => (mesh.colors[index] ? face.map((corner) => new Vector3(...mesh.vertices[corner]).applyMatrix4(matrix).y) : []));
  return levels.length ? [Math.min(...levels), Math.max(...levels)].map((level) => Math.round(level * 100) / 100) : null;
}
const openPaint = async (editor: Awaited<ReturnType<typeof openEditor>>, ids: string[]) => {
  await editor.run("select_objects", { ids });
  await click(button("Paint"));
  await click(button("Height band"));
};

describe("the height band at a height given as a number", () => {
  it("is laid by the panel's button, and a click on the body puts its height into the field", async () => {
    const editor = await openEditor([plate("a", { elevation: 3, height: 40 })]);
    await openPaint(editor, ["a"]);
    await type("20");
    expect(view().paintPick).toMatchObject({ mode: "height", band: 5, bandFrom: 20, bandFloor: 3 });
    await click(button("Paint the band at this height"));
    await settle();
    expect(editor.strokes()).toEqual([["height"]]);
    expect(await paintedLevels(view().shapes[0])).toEqual([23, 28]);
    // Clicked with its middle 12.5 mm above the plate, 9.5 above the body's foot: the lower edge lies at 7.
    await act(async () => view().onPaintPick?.({ shapeId: "a", point: { x: 0, y: 12.5, z: 20 }, normal: { x: 0, y: 0, z: 1 } } as never));
    await settle();
    expect(editor.strokes()).toEqual([["height", "height"]]);
    expect(Number(place().value)).toBe(7);
    expect(await paintedLevels({ ...view().shapes[0], paint: [editor.paint()[1]] })).toEqual([10, 15]);
  });

  it("counts from the lowest of several bodies and runs level through all it meets", async () => {
    const editor = await openEditor([plate("a", { height: 20 }), plate("b", { x: 100, elevation: 10, height: 20 }), plate("c", { x: 200, elevation: 25 })]);
    await openPaint(editor, ["a", "b", "c"]);
    await type("12");
    await click(button("Paint the band at this height"));
    await settle();
    expect(editor.strokes()).toEqual([["height"], ["height"], []]);
    expect(await paintedLevels(view().shapes[0])).toEqual([12, 17]);
    expect(await paintedLevels(view().shapes[1])).toEqual([12, 17]);
  });
});

describe("from in a height stroke of layerling_paint", () => {
  it("lays the band's lower edge above the body's own lowest point, tilted and mirrored bodies too", async () => {
    const editor = await openEditor([plate("a", { elevation: 7, height: 40 }), plate("t", { x: 200, elevation: 30, kind: "cylinder", width: 30, depth: 30, height: 40, rotationX: 50, mirrorY: true })]);
    const { paintBodiesSpan } = await import("@/lib/paintMesh");
    for (const [index, id] of ["a", "t"].entries()) {
      expect(await editor.run("paint_object", { id, strokes: [{ mode: "height", from: 10, band: 4, color: RED }] })).toMatchObject({ ok: true, data: { strokes: 1, skipped: 0 } });
      const { bottom } = paintBodiesSpan([view().shapes[index]])!;
      expect(await paintedLevels(view().shapes[index])).toEqual([10, 14].map((level) => Math.round((bottom + level) * 100) / 100));
    }
    // The tilted cylinder's lowest point is its rim: the box round it, turned along, would reach further down.
    const turn = (50 * Math.PI) / 180;
    expect(paintBodiesSpan([view().shapes[1]])!.bottom).toBeCloseTo(50 - 20 * Math.cos(turn) - 15 * Math.sin(turn), 2);
  });

  it("stacks bands on each other, leaves out one beside the body and says what is wrong", async () => {
    const editor = await openEditor([plate("a", { height: 20 })]);
    const stacked = [0, 5, 10].map((from, index) => ({ mode: "height", from, band: 5, color: [RED, "#2f9e44", "#1c7ed6"][index] }));
    expect(await editor.run("paint_object", { id: "a", strokes: [...stacked, { mode: "height", from: 30, color: RED }] })).toMatchObject({ ok: true, data: { strokes: 3, skipped: 1 } });
    expect(await paintedLevels(view().shapes[0])).toEqual([0, 15]);
    for (const [stroke, error] of [
      [{ mode: "height", from: "5", color: RED }, /strokes\[0\]\.from must be a number from -1000 to 10000/],
      [{ mode: "height", from: 10000.1, color: RED }, /strokes\[0\]\.from must be a number/],
      [{ mode: "height", from: 5, point: [0, 5, 20], color: RED }, /takes point or from, not both/],
      [{ mode: "fill", from: 5, color: RED }, /from is for mode height only/],
      [{ mode: "height", color: RED }, /point must be/],
    ] as Array<[object, RegExp]>) {
      const answer = await editor.run("paint_object", { id: "a", strokes: [stroke] });
      expect(answer.ok).toBe(false);
      expect(answer.error).toMatch(error);
    }
    expect(editor.strokes()).toEqual([["height", "height", "height"]]);
  });
});
