// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import type { WorkplaneViewport as Viewport } from "@/components/WorkplaneViewport";
import { setLanguage } from "@/lib/i18n";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #3232 through the real editor: a colour replaced everywhere on a body, by the assistant (layerling_paint,
 * replaceColors) and in the Paint panel; the colour picker; the fill's angle by the wheel.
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

const box = (id: string, more: object = {}) => ({
  id, kind: "box", name: id, x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#1c7ed6", ...more,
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
    projectId: "p-3232", projectName: "Paint", projectRevision: 1, initialShapes: initial,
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
  /** The bodies as the view draws them: own colour and the colours of the strokes. */
  const colors = () => view().shapes.map((shape) => [shape.color, ...(shape.paint ?? []).map((stroke) => stroke.color)]);
  return { run, colors };
}

const fill = (color: string, point: number[]) => ({ mode: "fill", color, point });
const press = async (init: KeyboardEventInit) => act(async () => {
  window.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
});
const button = (name: string) => [...container!.querySelectorAll<HTMLButtonElement>("button")]
  .find((entry) => entry.textContent?.trim() === name || entry.getAttribute("aria-label") === name || entry.title === name);
const click = async (element: HTMLElement | undefined | null) => {
  expect(element).toBeTruthy();
  await act(async () => element!.click());
};

describe("replaceColors of layerling_paint", () => {
  it("turns paint and the body's own colour, one after the other, then lays the strokes, in one step", async () => {
    const editor = await openEditor([box("a"), box("b", { x: 40 })]);
    await editor.run("paint_object", { id: "a", strokes: [fill("#e03131", [0, 20, 0]), fill("#2f9e44", [0, 10, 10])] });
    const answer = await editor.run("paint_object", {
      id: "a", replaceColors: [{ from: "#E03131", to: "#ffd43b" }, { from: "#1c7ed6", to: "#111111" }], strokes: [fill("#ffffff", [10, 10, 0])],
    });
    expect(answer).toMatchObject({ ok: true, data: { strokes: 3, replaced: 2, skipped: 0, colors: ["#ffd43b", "#2f9e44", "#ffffff"] } });
    expect(editor.colors()).toEqual([["#111111", "#ffd43b", "#2f9e44", "#ffffff"], ["#1c7ed6"]]);
    await press({ key: "z", ctrlKey: true });
    expect(editor.colors()).toEqual([["#1c7ed6", "#e03131", "#2f9e44"], ["#1c7ed6"]]);
    // Without strokes, on a body without paint: its own colour.
    expect(await editor.run("paint_object", { id: "b", replaceColors: [{ from: "#1c7ed6", to: "#e03131" }] })).toMatchObject({ ok: true, data: { strokes: 0, replaced: 1 } });
    expect(editor.colors()[1]).toEqual(["#e03131"]);
  });

  it("says what is wrong and changes nothing", async () => {
    const editor = await openEditor([box("a")]);
    await editor.run("paint_object", { id: "a", strokes: [fill("#e03131", [0, 20, 0])] });
    const before = editor.colors();
    const bad: Array<[object, RegExp]> = [
      [{ replaceColors: "red" }, /replaceColors must be a list/],
      [{ replaceColors: [null] }, /replaceColors\[0\]/],
      [{ replaceColors: [{ from: "#e03131" }] }, /two different colours/],
      [{ replaceColors: [{ from: "red", to: "#ffffff" }] }, /two different colours/],
      [{ replaceColors: [{ from: "#e03131", to: "#E03131" }] }, /two different colours/],
      [{ replaceColors: [{ from: "#e03131", to: "#ffffff" }, { from: "#e03131", to: "#111111" }] }, /replaceColors\[1\]\.from: the body shows no #e03131; it shows #1c7ed6, #ffffff/],
      [{ clear: true, replaceColors: [{ from: "#e03131", to: "#ffffff" }] }, /do not go together/],
    ];
    for (const [params, message] of bad) {
      const answer = await editor.run("paint_object", { id: "a", ...params });
      expect(answer.ok, JSON.stringify(params)).toBe(false);
      expect(answer.error, JSON.stringify(params)).toMatch(message);
    }
    expect(editor.colors()).toEqual(before);
    expect(await editor.run("paint_object", { id: "a", clear: true, replaceColors: [] })).toMatchObject({ ok: true, data: { strokes: 0 } });
    expect(await editor.run("paint_object", { id: "a", replaceColors: null })).toMatchObject({ ok: true });
  });
});

describe("the Paint panel in the editor", () => {
  async function painting() {
    const editor = await openEditor([box("a"), box("b", { x: 40 }), box("c", { x: 80 })]);
    await editor.run("paint_object", { id: "a", strokes: [fill("#e03131", [0, 20, 0])] });
    await editor.run("select_objects", { ids: ["a", "b"] });
    await click(button("Paint"));
    await vi.waitFor(() => expect(container!.querySelector(".paint-panel")).not.toBeNull());
    return editor;
  }
  const chosen = () => container!.querySelector(".paint-panel .custom-color span")?.textContent;

  it("replaces a colour on the painted bodies alone, as one step for Undo", async () => {
    const editor = await painting();
    await click(container!.querySelector<HTMLElement>(".paint-panel button[title='#D41721']"));
    const group = () => container!.querySelector("[role=radiogroup][aria-label='Replace a colour everywhere']");
    expect([...group()!.querySelectorAll("button")].map((entry) => entry.title)).toEqual(["#1C7ED6", "#E03131"]);
    await click(group()!.querySelector<HTMLElement>("button[title='#1C7ED6']"));
    await click(button("Replace with #D41721"));
    expect(editor.colors()).toEqual([["#d41721", "#e03131"], ["#d41721"], ["#1c7ed6"]]);
    expect([...group()!.querySelectorAll("button")].map((entry) => entry.title)).toEqual(["#E03131"]);
    expect(button("Replace with #D41721")!.disabled).toBe(true);
    await press({ key: "z", ctrlKey: true });
    expect(editor.colors()).toEqual([["#1c7ed6", "#e03131"], ["#1c7ed6"], ["#1c7ed6"]]);
  });

  it("takes a colour from the view, waits on beside a body, and is put away by Esc before the panel", async () => {
    await painting();
    expect(view().paintPick).toMatchObject({ mode: "fill", angle: 30 });
    await click(button("Eraser"));
    expect(view().paintPick).toMatchObject({ mode: "fill", color: null });
    await click(button("Pick up a colour"));
    expect(view().paintPick?.mode).toBe("pick");
    await act(async () => view().onPaintColorPick!(null));
    expect(view().paintPick?.mode).toBe("pick");
    await act(async () => view().onPaintColorPick!("#7f8081"));
    expect(view().paintPick).toMatchObject({ mode: "fill", color: "#7f8081" });
    expect(chosen()).toBe("#7F8081");
    // Another tool or a colour of the palette chosen instead puts it away too.
    for (const other of ["Circle", "Eraser"]) {
      await click(button("Pick up a colour"));
      await click(button(other));
      expect(view().paintPick?.mode).toBe("circle");
    }
    // The eraser was on when the picker was taken: pressed now, it is on again, not off.
    expect(view().paintPick?.color).toBeNull();
    await click(button("Pick up a colour"));
    expect(button("Eraser")!.getAttribute("aria-pressed")).toBe("false");
    await click(button("Eraser"));
    expect(view().paintPick).toMatchObject({ mode: "circle", color: null });
    expect(button("Eraser")!.getAttribute("aria-pressed")).toBe("true");
    await click(button("Pick up a colour"));
    await press({ key: "Escape" });
    expect(view().paintPick?.mode).toBe("circle");
    await press({ key: "Escape" });
    expect(view().paintPick).toBeNull();
    expect(container!.querySelector(".paint-panel")).toBeNull();
  });

  it("steps the fill's angle, and keeps it for the next time", async () => {
    await painting();
    await act(async () => view().onPaintAngleStep!(1));
    expect(view().paintPick?.angle).toBe(32);
    for (let step = 0; step < 3; step += 1) await act(async () => view().onPaintAngleStep!(-1));
    expect(view().paintPick?.angle).toBe(26);
    await click(button("Done"));
    await click(button("Paint"));
    expect(view().paintPick?.angle).toBe(26);
  });
});
