// The tests of audit-gp33-12-vase-panel-and-board.part1.test.ts to part4.test.ts, which share them out via partOfTests.ts.
import { act, createElement, useEffect, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import { itOfPart } from "./partOfTests";
const it = itOfPart([1, 23, 49, 75]);
import { buildVaseBody, type VaseBodyWorkerRequest } from "@/lib/vaseBody";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

/** A worker that answers when the test lets it. */
class HeldWorker {
  static requests: VaseBodyWorkerRequest[] = [];
  static held: Array<() => void> = [];
  static alive = 0;
  constructor() {
    HeldWorker.alive += 1;
  }
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  private gone = false;
  postMessage(request: VaseBodyWorkerRequest) {
    HeldWorker.requests.push(request);
    HeldWorker.held.push(() => {
      if (!this.gone) this.onmessage?.({ data: { requestId: request.requestId, body: buildVaseBody(request.settings) } });
    });
  }
  terminate() {
    if (!this.gone) HeldWorker.alive -= 1;
    this.gone = true;
  }
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;

// The whole panel is mounted and vases are built: on a busy machine the first test alone takes longer than the usual 5 s.
vi.setConfig({ testTimeout: 20000 });

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("Worker", HeldWorker);
  Element.prototype.scrollTo ??= () => {};
  (SVGElement.prototype as unknown as { getScreenCTM: () => null }).getScreenCTM ??= () => null;
  (SVGElement.prototype as unknown as { setPointerCapture: () => void }).setPointerCapture ??= () => {};
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
  HeldWorker.requests = [];
  HeldWorker.held = [];
  HeldWorker.alive = 0;
});

type Vase = NonNullable<WorkplaneShape["vase"]>;

/**
 * The settings panel with its drawing window over a small editor: it keeps the vase as the real one does (steps of a
 * hold are one step to undo, written when the hold ends; undo is refused while something is held).
 */
async function openEditor(settings: Partial<Vase> = {}) {
  const { ShapeInspector } = await import("@/components/workplane/ShapeInspector");
  const { makeShapeFromAsset, toolbarShapeAssets } = await import("@/lib/shapeCatalog");
  const { normalizeVaseSettings, vaseDraftBuild } = await import("@/lib/vaseSettings");
  const { canonicalizeShape, workplaneShapesEqual } = await import("@/lib/workplaneShapes");
  const { releaseIdleVaseWorker, vaseShapePatch } = await import("@/lib/vaseShape");
  const { finishVases, forgetVases, useVaseSteps, vaseBeingDragged, vaseStepsUnderWay, vasesWaiting } = await import("@/lib/vaseDraft");
  const { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } = await import("@/lib/workplaneSettings");
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "vase")!;
  const made = makeShapeFromAsset(asset, { x: 0, z: 0 }) as WorkplaneShape;
  const start = canonicalizeShape({ ...made, id: "vase-1", vase: normalizeVaseSettings({ ...made.vase, quality: "standard", section: "vieleck", polySides: 6, ...settings }) });
  const editor = { shape: start, history: [start], index: 0, active: false, changed: false, closed: false, late: 0 };
  let show: (shape: WorkplaneShape) => void = () => {};
  const update = (patch: Partial<WorkplaneShape>) => {
    if (editor.closed) editor.late += 1;
    settleVases();
    // Whatever comes to the design has the vase's own body: nothing builds it coarse any more, and it comes in no hold.
    if (patch.vase) expect([vaseDraftBuild("vase-1"), editor.active && vaseStepsUnderWay()]).toEqual([false, false]);
    const next = canonicalizeShape({ ...editor.shape, ...patch });
    if (workplaneShapesEqual(editor.shape, next)) return;
    editor.shape = next;
    if (editor.active) editor.changed = true;
    else step();
    show(next);
  };
  const step = () => {
    editor.history = [...editor.history.slice(0, editor.index + 1), editor.shape];
    editor.index += 1;
    editor.changed = false;
  };
  // The end of a hold writes its step a moment later; a step written before that has it already.
  const writeHeld = () => {
    if (editor.changed && !workplaneShapesEqual(editor.history[editor.index], editor.shape)) step();
    editor.changed = false;
  };
  const settleVases = () => {
    if (finishVases()) writeHeld();
  };
  const hold = (active: boolean) => {
    if (active) {
      settleVases();
      if (!editor.active) writeHeld();
    }
    if (active === editor.active) return;
    editor.active = active;
    if (!active) setTimeout(() => { if (!editor.active) writeHeld(); }, 0);
  };
  let drawnNow = start;
  let select: (selected: boolean) => void = () => {};
  let selectOther: (other: WorkplaneShape | null) => void = () => {};
  function Editor() {
    const [shape, setShape] = useState(start);
    const [selected, setSelected] = useState(true);
    const [other, setOther] = useState<WorkplaneShape | null>(null);
    selectOther = setOther;
    show = setShape;
    select = setSelected;
    // As the real editor: the view, and the panel in it, have the coarse step laid over the design.
    const step = useVaseSteps().get(shape.id);
    const drawn = step ? canonicalizeShape({ ...shape, ...step }) : shape;
    drawnNow = drawn;
    // As the real editor closes: React runs this ahead of the clean-ups of the panel and the board.
    useEffect(() => () => {
      if (finishVases(undefined, true)) writeHeld();
      editor.closed = true;
      forgetVases();
      releaseIdleVaseWorker();
    }, []);
    if (!selected) return null;
    return createElement(ShapeInspector, {
      shape: other ?? drawn,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate: other ? () => {} : update,
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
      onInteractionActiveChange: hold,
    });
  }
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(Editor)));
  // The drawing window's code comes with its first opening; from then on it opens at once.
  await import("@/components/workplane/VaseDrawingWindow");
  act(() => drawButton().click());
  for (let round = 0; round < 50 && !board(); round += 1) await act(async () => { await Promise.resolve(); });
  act(() => drawButton().click());
  await settle(100);
  return {
    editor,
    vase: () => editor.shape.vase!,
    /** The vase as the view draws it. */
    drawn: () => drawnNow.vase!,
    /** The vase is no longer selected: its panel and board go. */
    deselect: () => act(() => select(false)),
    /** Another shape is selected: the panel stays and shows that one, its focused field with it. */
    selectAnother: (kind: "vase" | "box") => {
      const made = makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === kind)!, { x: 200, z: 0 }) as WorkplaneShape;
      // A vase with the same rows, so the row in use stays in the panel.
      const same = kind === "vase" ? { vase: normalizeVaseSettings({ ...made.vase, quality: "standard", section: "vieleck", polySides: 5 }) } : {};
      act(() => selectOther(canonicalizeShape({ ...made, ...same, id: `${kind}-2` })));
    },
    /** Delete: finished first, then its panel goes. */
    remove: () => act(() => { settleVases(); select(false); }),
    /** A change that is none of the vase's settings. */
    paint: (color: string) => act(() => update({ color })),
    /** The design is closed. */
    close: () => {
      act(() => root!.unmount());
      root = null;
    },
    /** Whether a vase is held or waited for, wherever it came from. */
    busy: () => vaseBeingDragged() || vasesWaiting() || vaseStepsUnderWay(),
    /** Undo as the editor does it: refused while something is held. */
    undo: () => {
      act(settleVases);
      if (editor.active || editor.index === 0) return false;
      editor.index -= 1;
      editor.shape = editor.history[editor.index];
      act(() => show(editor.shape));
      return true;
    },
    redo: () => {
      act(settleVases);
      if (editor.active || editor.index >= editor.history.length - 1) return false;
      editor.index += 1;
      editor.shape = editor.history[editor.index];
      act(() => show(editor.shape));
      return true;
    },
    /** A change by an assistant (MCP): on the finished vase; false, refused, while a value of it is dragged. */
    assistant: (vase: Partial<Vase>) => {
      act(settleVases);
      if (vaseBeingDragged()) return false;
      act(() => {
        const settings = normalizeVaseSettings({ ...editor.shape.vase, ...vase });
        editor.shape = canonicalizeShape({ ...editor.shape, ...vaseShapePatch(editor.shape, settings) });
        step();
        show(editor.shape);
      });
      return true;
    },
  };
}

const settle = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

/** Lets the worker answer everything it is asked, also what comes on top. */
async function answerAll() {
  for (let round = 0; round < 40 && HeldWorker.held.length; round += 1) {
    const reply = HeldWorker.held.shift()!;
    await act(async () => reply());
    await settle(1);
  }
}

function pointer(target: EventTarget, type: string, x: number, y: number) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
  Object.defineProperty(event, "pointerId", { value: 1 });
  act(() => { target.dispatchEvent(event); });
}

const drawButton = () => [...container!.querySelectorAll<HTMLButtonElement>("button")].find((button) => button.textContent === "Draw the vase")!;
const board = () => document.querySelector<HTMLElement>(".vase-drawing-window")!;

/** Takes a point of the board and drags it some way, frame by frame, then lets it go. */
async function dragPoint(index: number, by = 12) {
  const svg = board().querySelector<SVGSVGElement>(".vase-drawing-host svg")!;
  pointer(board().querySelectorAll(".vase-drawing-host .vz-hit")[index], "pointerdown", 10, 10);
  for (const part of [1, 2, 3]) {
    pointer(svg, "pointermove", 10 + (by * part) / 3, 10);
    await settle(20);
  }
  pointer(svg, "pointerup", 10 + by, 10);
}

const rangeNamed = (name: string) => [...container!.querySelectorAll<HTMLLabelElement>("label.range-property")]
  .find((row) => row.querySelector(".range-property-name")?.textContent === name)!
  .querySelector<HTMLInputElement>('input[type="range"]')!;

function setValue(input: HTMLInputElement | HTMLSelectElement, value: string, event: "input" | "change") {
  const proto = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event(event, { bubbles: true }));
  });
}

const slide = (name: string, value: number) => setValue(rangeNamed(name), String(value), "input");
const choose = (name: string, value: string) => setValue([...container!.querySelectorAll<HTMLLabelElement>("label.select-property")]
  .find((row) => row.querySelector("span")?.textContent === name)!.querySelector("select")!, value, "change");


/** What came of it: the settings looked at, the undo steps, whether something is still held. */
const outcome = (it: Awaited<ReturnType<typeof openEditor>>) => ({
  quality: it.vase().quality,
  section: it.vase().section,
  sides: it.vase().polySides,
  steps: it.editor.history.length - 1,
  held: it.editor.active,
});
const press = (name: string) => pointer(rangeNamed(name), "pointerdown", 5, 5);
const letGo = (name: string) => pointer(rangeNamed(name), "pointerup", 5, 5);
const tab = (name: string) => act(() => [...board().querySelectorAll<HTMLButtonElement>(".vase-drawing-tabs button")].find((button) => button.textContent === name)!.click());
async function finish() {
  await answerAll();
  await settle(20000);
  await answerAll();
}
const button = (name: string) => [...container!.querySelectorAll<HTMLButtonElement>("button")].find((entry) => entry.textContent?.trim() === name)!;
const points = (vase: Vase) => JSON.stringify(vase.profilePoints ?? null);

/**
 * The panel and the drawing board change the same vase, and a body of one is often still being built when the other
 * goes on. What was set last is what the vase gets, with everything set before it, in its own detail, and the editor
 * is not left holding it.
 */
describe("Audit gp33-12: the vase's panel and its drawing board change it one after the other", () => {
  it("takes a choice in the panel after a drag on the board: both are there, in the own detail", async () => {
    const vase = await openEditor();
    act(() => drawButton().click());
    await dragPoint(0);
    choose("Cross-section", "welle");
    await finish();
    expect({ ...outcome(vase), drawn: points(vase.vase()) !== "null" }).toEqual({ quality: "standard", section: "welle", sides: 6, steps: 1, held: false, drawn: true });
  });
  it("goes on with a drag on another tab", async () => {
    const vase = await openEditor();
    act(() => drawButton().click());
    await dragPoint(0);
    tab("Twist");
    act(() => [...board().querySelectorAll<HTMLButtonElement>("button")].find((button) => button.textContent === "Draw as a curve")!.click());
    await dragPoint(1);
    await finish();
    expect({ ...outcome(vase), drawn: points(vase.vase()) !== "null", twist: vase.vase().twistMode }).toEqual({ quality: "standard", section: "vieleck", sides: 6, steps: 1, held: false, drawn: true, twist: "kurve" });
  });
  it("takes a choice in the panel after a point moved with the arrow keys", async () => {
    const vase = await openEditor();
    act(() => drawButton().click());
    const svg = board().querySelector<SVGSVGElement>(".vase-drawing-host svg")!;
    pointer(board().querySelectorAll(".vase-drawing-host .vz-hit")[1], "pointerdown", 10, 10);
    pointer(svg, "pointerup", 10, 10);
    await finish();
    const steps = vase.editor.history.length - 1;
    const height = vase.editor.shape.height, width = vase.editor.shape.width;
    act(() => { svg.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", shiftKey: true, bubbles: true })); });
    act(() => { svg.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", shiftKey: true, bubbles: true })); });
    const before = points(vase.vase());
    choose("Cross-section", "welle");
    await finish();
    expect({ ...outcome(vase), extra: vase.editor.history.length - 1 - steps, changed: points(vase.vase()) !== before, height: vase.editor.shape.height === height, wider: vase.editor.shape.width > width }).toEqual({ quality: "standard", section: "welle", sides: 6, steps: steps + 1, extra: 1, held: false, changed: true, height: true, wider: true });
  });
  it("takes an assistant's change after a drag on the board", async () => {
    const vase = await openEditor();
    act(() => drawButton().click());
    await dragPoint(0);
    vase.assistant({ polySides: 9 });
    await finish();
    expect(outcome(vase)).toEqual({ quality: "standard", section: "vieleck", sides: 9, steps: 2, held: false });
  });
  it("takes a choice in the panel after a drag, the window closed in between", async () => {
    const vase = await openEditor();
    act(() => drawButton().click());
    await dragPoint(0);
    act(() => drawButton().click());
    choose("Cross-section", "welle");
    await finish();
    expect(outcome(vase)).toEqual({ quality: "standard", section: "welle", sides: 6, steps: 1, held: false });
  });
  it("a slider dragged, let go and dragged again is one step to undo", async () => {
    const vase = await openEditor();
    press("Corners"); slide("Corners", 7); await answerAll(); await settle(400); slide("Corners", 8); letGo("Corners");
    expect(vase.editor.active).toBe(true);
    press("Corners"); slide("Corners", 9); slide("Corners", 10); letGo("Corners");
    await finish();
    expect(outcome(vase)).toEqual({ quality: "standard", section: "vieleck", sides: 10, steps: 1, held: false });
    expect(vase.undo()).toBe(true);
    expect(vase.vase().polySides).toBe(6);
  });
  it("a slider pressed again without moving it does not end the hold before its body is there", async () => {
    const vase = await openEditor();
    press("Corners"); slide("Corners", 7); await answerAll(); await settle(400); slide("Corners", 8); letGo("Corners");
    press("Corners"); letGo("Corners");
    await finish();
    expect(outcome(vase)).toEqual({ quality: "standard", section: "vieleck", sides: 8, steps: 1, held: false });
  });
  it("undo takes back a choice still being built, and nothing else", async () => {
    const vase = await openEditor();
    choose("Cross-section", "welle");
    await finish();
    choose("Body form", "fass");
    expect(vase.undo()).toBe(true);
    expect({ ...outcome(vase), profile: vase.vase().profile }).toEqual({ quality: "standard", section: "welle", sides: 6, steps: 2, held: false, profile: "flasche" });
    await finish();
    expect({ ...outcome(vase), profile: vase.vase().profile }).toEqual({ quality: "standard", section: "welle", sides: 6, steps: 2, held: false, profile: "flasche" });
    expect(vase.editor.history[2].vase!.profile).toBe("fass");
  });
  it("an assistant's change right after a slider keeps the slider's value and stays", async () => {
    const vase = await openEditor();
    press("Corners"); slide("Corners", 7); await answerAll(); await settle(400); slide("Corners", 8); letGo("Corners");
    vase.assistant({ twist: 33 });
    await finish();
    expect({ ...outcome(vase), twist: vase.vase().twist }).toMatchObject({ quality: "standard", sides: 8, twist: 33, held: false });
  });
  it("a point dragged, let go and dragged again is one step to undo", async () => {
    const vase = await openEditor();
    act(() => drawButton().click());
    await dragPoint(0);
    await dragPoint(0, 24);
    await finish();
    expect(outcome(vase)).toEqual({ quality: "standard", section: "vieleck", sides: 6, steps: 1, held: false });
  });
  it("a drag on the board right after a slider keeps the slider's last value", async () => {
    const vase = await openEditor();
    act(() => drawButton().click());
    press("Corners"); slide("Corners", 7); await answerAll(); await settle(400); slide("Corners", 8); letGo("Corners");
    await dragPoint(0);
    await finish();
    expect(outcome(vase)).toEqual({ quality: "standard", section: "vieleck", sides: 8, steps: 1, held: false });
  });
  it("Escape in the middle of a drag leaves the vase in its own detail", async () => {
    const vase = await openEditor();
    act(() => drawButton().click());
    const svg = board().querySelector<SVGSVGElement>(".vase-drawing-host svg")!;
    pointer(board().querySelectorAll(".vase-drawing-host .vz-hit")[0], "pointerdown", 10, 10);
    pointer(svg, "pointermove", 20, 10);
    await settle(20);
    act(() => { board().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    await finish();
    expect(outcome(vase)).toEqual({ quality: "standard", section: "vieleck", sides: 6, steps: 1, held: false });
  });
  it("a slider grabbed while a number is being typed keeps both", async () => {
    const vase = await openEditor();
    const field = rangeNamed("Corners").closest("label")!.querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => field.focus());
    setValue(field, "9", "input");
    press("Twist (°)");
    act(() => field.blur());
    for (const value of [10, 20, 30]) { slide("Twist (°)", value); await answerAll(); await settle(400); }
    letGo("Twist (°)");
    await finish();
    expect({ ...outcome(vase), twist: vase.vase().twist }).toEqual({ quality: "standard", section: "vieleck", sides: 9, steps: 1, held: false, twist: 30 });
  });
  it("a worker that never answers after a slider: built here, the hold ends", async () => {
    const vase = await openEditor();
    press("Corners"); slide("Corners", 7); await answerAll(); await settle(400); slide("Corners", 8); letGo("Corners");
    HeldWorker.held = [];
    await settle(60000);
    expect(outcome(vase)).toEqual({ quality: "standard", section: "vieleck", sides: 8, steps: 1, held: false });
  });
  it("a worker that never answers after a drag on the board: built here, the drag ends", async () => {
    const vase = await openEditor();
    act(() => drawButton().click());
    await dragPoint(0);
    HeldWorker.held = [];
    await settle(60000);
    expect(outcome(vase)).toEqual({ quality: "standard", section: "vieleck", sides: 6, steps: 1, held: false });
  });
  it("the vase deselected before its body is there: one step to undo in the own detail, from the slider and from the board", async () => {
    const vase = await openEditor();
    press("Corners"); slide("Corners", 7); await answerAll(); await settle(400); slide("Corners", 8); letGo("Corners");
    vase.deselect();
    await settle(50);
    expect([vase.vase().polySides, vase.busy()]).toEqual([6, true]);
    await finish();
    expect(vase.editor.history.map((shape) => shape.vase!.polySides)).toEqual([6, 8]);
    expect(vase.editor.active).toBe(false);
  });
  it("the vase deselected after a drag on the board: one step, and Undo leaves no Draft detail", async () => {
    const vase = await openEditor();
    act(() => drawButton().click());
    await dragPoint(0);
    vase.deselect();
    await settle(50);
    await finish();
    expect(outcome(vase)).toEqual({ quality: "standard", section: "vieleck", sides: 6, steps: 1, held: false });
    expect(vase.editor.history.every((shape) => shape.vase!.quality === "standard")).toBe(true);
    expect(vase.undo()).toBe(true);
    expect(vase.vase()).toEqual(vase.editor.history[0].vase);
  });
  it("undo right after a drag takes the whole drag back at once", async () => {
    const vase = await openEditor();
    act(() => drawButton().click());
    await dragPoint(0);
    expect(vase.undo()).toBe(true);
    await finish();
    expect({ ...outcome(vase), index: vase.editor.index, drawn: points(vase.vase()) !== "null" }).toEqual({ quality: "standard", section: "vieleck", sides: 6, steps: 1, held: false, index: 0, drawn: false });
  });
  it("the board draws a curve from a twist still being built", async () => {
    const vase = await openEditor();
    act(() => drawButton().click());
    tab("Twist");
    press("Twist (°)"); slide("Twist (°)", 90); letGo("Twist (°)");
    act(() => [...board().querySelectorAll<HTMLButtonElement>("button")].find((button) => button.textContent === "Draw as a curve")!.click());
    await finish();
    const angles = vase.vase().twistPoints!.map((point) => Number(point[1]));
    expect(Math.max(...angles) - Math.min(...angles)).toBeCloseTo(90, 5);
    expect(outcome(vase)).toMatchObject({ quality: "standard", steps: 1, held: false });
  });
  it("two points moved with the arrow keys, with a choice and a colour in between, are both there", async () => {
    const vase = await openEditor({ section: "kreis" });
    act(() => drawButton().click());
    const svg = board().querySelector<SVGSVGElement>(".vase-drawing-host svg")!;
    pointer(board().querySelectorAll(".vase-drawing-host .vz-hit")[1], "pointerdown", 10, 10);
    pointer(svg, "pointerup", 10, 10);
    await finish();
    const arrow = () => act(() => { svg.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", shiftKey: true, bubbles: true })); });
    const width = () => vase.editor.shape.width;
    const before = width();
    arrow();
    await finish();
    const one = width() - before;
    expect(one).toBeGreaterThan(5);
    arrow();
    choose("Cross-section", "welle");
    vase.paint("#ff0000");
    arrow();
    await finish();
    expect(vase.vase().section).toBe("welle");
    expect(vase.editor.shape.color).toBe("#ff0000");
    expect(width() - before).toBeCloseTo(3 * one, 0);
  });
  it("a use chosen with a size of its own keeps it when the next choice follows", async () => {
    const vase = await openEditor();
    act(() => button("Lampshade").click());
    choose("Cross-section", "welle");
    await finish();
    expect({ ...outcome(vase), purpose: vase.vase().purpose, width: Math.round(vase.editor.shape.width), height: vase.editor.shape.height }).toEqual({ quality: "standard", section: "welle", sides: 6, steps: 1, held: false, purpose: "lampe", width: 180, height: 160 });
  });
  it("a use chosen right after the board changed the size leaves that size alone", async () => {
    const vase = await openEditor();
    act(() => drawButton().click());
    const svg = board().querySelector<SVGSVGElement>(".vase-drawing-host svg")!;
    const top = board().querySelectorAll(".vase-drawing-host .vz-hit").length - 1;
    pointer(board().querySelectorAll(".vase-drawing-host .vz-hit")[top], "pointerdown", 10, 10);
    pointer(svg, "pointerup", 10, 10);
    await finish();
    act(() => { svg.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", shiftKey: true, bubbles: true })); });
    act(() => button("Lampshade").click());
    await finish();
    expect(vase.vase().purpose).toBe("lampe");
    expect(vase.editor.shape.height).toBeCloseTo(190, 5);
    expect(vase.editor.shape.width).toBeLessThan(100);
  });
  it("the height set right after a drag on the board stays", async () => {
    const vase = await openEditor();
    act(() => drawButton().click());
    await dragPoint(0);
    slide("Height", 90);
    await finish();
    expect({ ...outcome(vase), height: vase.editor.shape.height, drawn: points(vase.vase()) !== "null" }).toEqual({ quality: "standard", section: "vieleck", sides: 6, steps: 2, held: false, height: 90, drawn: true });
  });
  it("the steps of a drag are the view's alone and never carry the Draft detail, from the slider or the board", async () => {
    const vase = await openEditor();
    act(() => drawButton().click());
    const { vaseDraftBuild } = await import("@/lib/vaseSettings");
    press("Corners"); slide("Corners", 7); await answerAll(); await settle(400);
    expect([vase.vase().polySides, vase.drawn().polySides, vase.drawn().quality, vaseDraftBuild("vase-1")]).toEqual([6, 7, "standard", true]);
    letGo("Corners");
    await finish();
    const svg = board().querySelector<SVGSVGElement>(".vase-drawing-host svg")!;
    pointer(board().querySelectorAll(".vase-drawing-host .vz-hit")[0], "pointerdown", 10, 10);
    pointer(svg, "pointermove", 20, 10);
    await settle(20);
    expect([points(vase.vase()), points(vase.drawn()) !== "null", vase.drawn().quality, vaseDraftBuild("vase-1")]).toEqual(["null", true, "standard", true]);
    pointer(svg, "pointerup", 20, 10);
    await finish();
    expect([vase.vase().quality, vaseDraftBuild("vase-1"), vase.editor.active]).toEqual(["standard", false, false]);
  });
  it("another vase taken hold of while this one is being built: this one is finished first, as a step of its own", async () => {
    const vase = await openEditor();
    const { applyVaseChange, beginVaseDraft } = await import("@/lib/vaseDraft");
    press("Corners"); slide("Corners", 7); await answerAll(); await settle(400); slide("Corners", 8); letGo("Corners");
    const other = vi.fn();
    const hold = beginVaseDraft("vase-2", () => {});
    expect([vase.vase().polySides, vase.editor.active]).toEqual([8, false]);
    applyVaseChange({ id: "vase-2", width: 60, depth: 60, height: 90 }, vase.vase(), other);
    hold.end();
    await finish();
    expect(outcome(vase)).toEqual({ quality: "standard", section: "vieleck", sides: 8, steps: 1, held: false });
    expect(other).toHaveBeenCalled();
  });
  it.each(["vase", "box"] as const)("another %s selected while the slider is still held: that hold ends, as one step of the vase it was for", async (kind) => {
    const vase = await openEditor();
    const { vaseDraftBuild } = await import("@/lib/vaseSettings");
    const slider = rangeNamed("Corners");
    press("Corners"); slide("Corners", 9); await answerAll(); await settle(400);
    expect([vase.vase().polySides, vase.drawn().polySides, vase.editor.active]).toEqual([6, 9, true]);
    vase.selectAnother(kind);
    pointer(slider, "pointerup", 5, 5);
    await finish();
    expect({ ...outcome(vase), draft: vaseDraftBuild("vase-1") }).toEqual({ quality: "standard", section: "vieleck", sides: 9, steps: 1, held: false, draft: false });
    expect(vase.undo()).toBe(true);
  });
  it.each(["vase", "box"] as const)("another %s selected while a number is being typed: nothing stays held", async (kind) => {
    const vase = await openEditor();
    const { applyVaseChange, finishVases } = await import("@/lib/vaseDraft");
    const field = rangeNamed("Corners").closest("label")!.querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => field.focus());
    setValue(field, "9", "input");
    expect(vase.editor.active).toBe(true);
    vase.selectAnother(kind);
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    await finish();
    expect(vase.editor.active).toBe(false);
    // Nor does the first vase count as held: a change of it can be finished before something builds on it.
    act(() => applyVaseChange({ id: "vase-1", width: 80, depth: 80, height: 120 }, { ...vase.vase(), polySides: 5 }, () => {}));
    expect(finishVases()).toBe(true);
  });
  it("redo brings back what undo took right after it was asked for", async () => {
    const vase = await openEditor();
    press("Corners"); slide("Corners", 7); await answerAll(); await settle(400); slide("Corners", 8); letGo("Corners");
    expect(vase.undo()).toBe(true);
    expect(vase.vase().polySides).toBe(6);
    expect(vase.redo()).toBe(true);
    await finish();
    expect(outcome(vase)).toEqual({ quality: "standard", section: "vieleck", sides: 8, steps: 1, held: false });
  });
  it("the vase deleted while its body is being built: nothing is left held", async () => {
    const vase = await openEditor();
    press("Corners"); slide("Corners", 7); await answerAll(); await settle(400); slide("Corners", 8); letGo("Corners");
    vase.remove();
    await finish();
    expect(vase.editor.active).toBe(false);
    expect(vase.editor.history.map((shape) => shape.vase!.polySides)).toEqual([6, 8]);
  });
  it("a slider pulled back to a value built before is not overtaken by the step in between", async () => {
    const vase = await openEditor();
    press("Corners"); slide("Corners", 7); await answerAll(); await settle(400);
    slide("Corners", 8);
    slide("Corners", 7);
    await settle(5000);
    await answerAll();
    expect(vase.drawn().polySides).toBe(7);
    letGo("Corners");
    await finish();
    expect(outcome(vase)).toEqual({ quality: "standard", section: "vieleck", sides: 7, steps: 1, held: false });
  });
  it("a colour set right after a slider is a step of its own, on the finished vase", async () => {
    const vase = await openEditor();
    press("Corners"); slide("Corners", 7); await answerAll(); await settle(400); slide("Corners", 8); letGo("Corners");
    vase.paint("#ff0000");
    await finish();
    expect(vase.editor.history.map((shape) => [shape.vase!.polySides, shape.color === "#ff0000"])).toEqual([[6, false], [8, false], [8, true]]);
    expect(vase.editor.active).toBe(false);
  });
  it("an assistant's change while a slider is dragged is refused: no step in between in the history", async () => {
    const vase = await openEditor();
    press("Corners"); slide("Corners", 7); await answerAll(); await settle(400);
    expect(vase.assistant({ twist: 33 })).toBe(false);
    slide("Corners", 8); letGo("Corners");
    expect(vase.assistant({ twist: 33 })).toBe(true);
    await finish();
    expect(vase.editor.history.map((shape) => [shape.vase!.polySides, shape.vase!.twist])).toEqual([[6, 0], [8, 0], [8, 33]]);
    expect(vase.editor.active).toBe(false);
  });
  it("an assistant's change while a point of the board is dragged is refused from its first move on, and taken after", async () => {
    const vase = await openEditor();
    act(() => drawButton().click());
    const svg = board().querySelector<SVGSVGElement>(".vase-drawing-host svg")!;
    pointer(board().querySelectorAll(".vase-drawing-host .vz-hit")[0], "pointerdown", 10, 10);
    expect(vase.assistant({ polySides: 5 })).toBe(true);
    pointer(svg, "pointermove", 18, 10);
    expect(vase.assistant({ polySides: 9 })).toBe(false);
    pointer(svg, "pointerup", 18, 10);
    expect(vase.assistant({ polySides: 9 })).toBe(true);
    await finish();
    expect(vase.editor.history.map((shape) => shape.vase!.polySides)).toEqual([6, 5, 5, 9]);
    expect(points(vase.vase())).not.toBe("null");
  });
  it("a slider or a field only pressed, nothing changed yet: an assistant goes on as before", async () => {
    const vase = await openEditor();
    press("Corners");
    expect(vase.assistant({ twist: 33 })).toBe(true);
    slide("Corners", 8); letGo("Corners");
    await finish();
    expect({ ...outcome(vase), twist: vase.vase().twist }).toMatchObject({ quality: "standard", sides: 8, twist: 33, held: false });
  });
  it("the design closed while a vase is being built: nothing comes in afterwards", async () => {
    const vase = await openEditor();
    const { vaseDraftBuild } = await import("@/lib/vaseSettings");
    press("Corners"); slide("Corners", 7); await answerAll(); await settle(400); slide("Corners", 8); letGo("Corners");
    vase.close();
    const left = vase.vase().polySides;
    expect(vaseDraftBuild("vase-1")).toBe(false);
    await answerAll();
    await settle(60000);
    expect(vase.vase().polySides).toBe(left);
    expect(HeldWorker.alive).toBe(0);
  });
  it("after a worker that never answered the next choice gets a new one at once", async () => {
    const vase = await openEditor();
    press("Corners"); slide("Corners", 7); await answerAll(); await settle(400); slide("Corners", 8); letGo("Corners");
    HeldWorker.held = [];
    await settle(8100);
    expect(outcome(vase)).toEqual({ quality: "standard", section: "vieleck", sides: 8, steps: 1, held: false });
    choose("Cross-section", "welle");
    expect(HeldWorker.held).toHaveLength(1);
    await answerAll();
    expect(outcome(vase)).toEqual({ quality: "standard", section: "welle", sides: 8, steps: 2, held: false });
  });
});

const numberField = (name: string) => rangeNamed(name).closest("label")!.querySelector<HTMLInputElement>('input[type="text"]')!;
const drawing = () => board().querySelector<SVGSVGElement>(".vase-drawing-host svg")!;
const lose = (target: EventTarget) => pointer(target, "lostpointercapture", 0, 0);
const grab = (hit: Element) => {
  pointer(hit, "pointerdown", 10, 10);
  pointer(drawing(), "pointermove", 22, 10);
};

/** Every way a value of a vase is taken hold of, and what its owner does to let go of it. */
const HOLDS: Record<string, { board?: boolean; begin: () => void; letGo: () => void; lost: () => void; blur: () => void }> = {
  slider: {
    begin: () => { press("Corners"); slide("Corners", 9); },
    letGo: () => letGo("Corners"),
    lost: () => pointer(window, "pointercancel", 0, 0),
    blur: () => act(() => { rangeNamed("Corners").dispatchEvent(new FocusEvent("focusout", { bubbles: true })); }),
  },
  "number field": {
    begin: () => {
      act(() => numberField("Corners").focus());
      act(() => { numberField("Corners").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true })); });
    },
    letGo: () => act(() => numberField("Corners").blur()),
    lost: () => act(() => numberField("Corners").blur()),
    blur: () => act(() => numberField("Corners").blur()),
  },
  wheel: {
    begin: () => {
      act(() => numberField("Corners").focus());
      act(() => { numberField("Corners").dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true })); });
    },
    letGo: () => act(() => numberField("Corners").blur()),
    lost: () => act(() => numberField("Corners").blur()),
    blur: () => act(() => numberField("Corners").blur()),
  },
  "board point": {
    board: true,
    begin: () => { act(() => drawButton().click()); grab(board().querySelectorAll(".vase-drawing-host .vz-hit")[1]); },
    letGo: () => pointer(drawing(), "pointerup", 22, 10),
    lost: () => lose(drawing()),
    blur: () => act(() => { window.dispatchEvent(new Event("blur")); }),
  },
  tangent: {
    board: true,
    begin: () => {
      act(() => drawButton().click());
      pointer(board().querySelectorAll(".vase-drawing-host .vz-hit")[1], "pointerdown", 10, 10);
      pointer(drawing(), "pointerup", 10, 10);
      grab(board().querySelector(".vz-tknob")!.nextElementSibling!);
    },
    letGo: () => pointer(drawing(), "pointerup", 22, 10),
    lost: () => lose(drawing()),
    blur: () => act(() => { window.dispatchEvent(new Event("blur")); }),
  },
};
type It = Awaited<ReturnType<typeof openEditor>>;

/** What can come in between. `ends`: it ends the hold itself; otherwise the hold goes on until its owner lets go. */
const ENDS: Record<string, { ends: (board: boolean) => boolean; steps?: number; closes?: boolean; run: (it: It, hold: (typeof HOLDS)[string]) => void | Promise<unknown> }> = {
  "let go": { ends: () => true, run: (_, hold) => hold.letGo() },
  "the pointer lost": { ends: () => true, run: (_, hold) => hold.lost() },
  "the focus lost": { ends: () => true, run: (_, hold) => hold.blur() },
  "the panel closed": { ends: () => true, run: (it) => it.deselect() },
  "the board closed": { ends: (onBoard) => onBoard, run: () => { if (board()) act(() => drawButton().click()); } },
  "another vase picked": { ends: () => true, run: (it) => it.selectAnother("vase") },
  "another body picked": { ends: () => true, run: (it) => it.selectAnother("box") },
  Undo: { ends: () => false, run: (it) => { expect(it.undo()).toBe(false); } },
  "an assistant": { ends: () => false, run: (it) => { expect(it.assistant({ twist: 33 })).toBe(false); } },
  "the design changed": { ends: () => true, closes: true, run: (it) => it.close() },
  "the watchdog": { ends: () => true, run: () => settle(20100) },
};

/**
 * A hold is one thing with an owner. Whatever ends it, nothing stays held or coarse, it is one step to undo at most, and
 * what its owner says afterwards does nothing.
 */
describe.each(Object.keys(HOLDS))("Audit gp33-12: a vase held by the %s, ended by", (name) => {
  it.each(Object.keys(ENDS))("%s", async (ending) => {
    const it = await openEditor();
    const { vaseDraftBuild } = await import("@/lib/vaseSettings");
    const hold = HOLDS[name], end = ENDS[ending];
    hold.begin();
    await settle(20);
    await answerAll();
    await settle(400);
    expect([it.editor.active, vaseDraftBuild("vase-1"), it.busy()]).toEqual([true, true, true]);
    const before = it.editor.history.length;
    await end.run(it, hold);
    if (!end.ends(Boolean(hold.board))) {
      expect(it.busy()).toBe(true);
      hold.letGo();
    }
    if (end.closes) {
      // The page's own frame runs out; a worker's, a hold's or a body's clock would still be there.
      await settle(20);
      expect([HeldWorker.alive, it.busy(), vi.getTimerCount()]).toEqual([0, false, 0]);
    }
    await answerAll();
    await settle(400);
    const after = () => ({ busy: it.busy(), active: !end.closes && it.editor.active, coarse: vaseDraftBuild("vase-1"), steps: it.editor.history.length - before <= 1, asked: HeldWorker.held.length, late: it.editor.late });
    const clean = { busy: false, active: false, coarse: false, steps: true, asked: 0, late: 0 };
    expect(after()).toEqual(clean);
    // The owner lets go once more: that hold is over.
    if (!end.closes && document.querySelector(hold.board ? ".vase-drawing-host svg" : ".shape-inspector input[type=range]") && !ending.startsWith("another")) hold.letGo();
    await settle(60000);
    expect(after()).toEqual(clean);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("Audit gp33-12: a hold that is over", () => {
  it("a drag that goes on after the watchdog is a drag again, from the vase as it is then", async () => {
    const it = await openEditor();
    HOLDS["board point"].begin();
    await settle(20100);
    await answerAll();
    await settle(10);
    expect(it.assistant({ polySides: 9 })).toBe(true);
    pointer(drawing(), "pointermove", 40, 10);
    expect(it.assistant({ polySides: 5 })).toBe(false);
    await settle(20);
    pointer(drawing(), "pointerup", 40, 10);
    await finish();
    expect(outcome(it)).toMatchObject({ sides: 9, quality: "standard", steps: 3, held: false });
  });
  it("the end of a drag the watchdog has ended does not write over what an assistant did since", async () => {
    const it = await openEditor();
    HOLDS["board point"].begin();
    await settle(20100);
    await answerAll();
    await settle(10);
    expect(it.assistant({ polySides: 9, twist: 33 })).toBe(true);
    const steps = it.editor.history.length, asked = HeldWorker.requests.length;
    pointer(drawing(), "pointerup", 22, 10);
    // Nothing is built for it either.
    expect(HeldWorker.requests).toHaveLength(asked);
    await finish();
    expect([it.vase().twist, it.vase().polySides, it.editor.history.length]).toEqual([33, 9, steps]);
  });
  it("a tangent takes the focus from the number field in use, as a point does", async () => {
    const it = await openEditor();
    act(() => drawButton().click());
    pointer(board().querySelectorAll(".vase-drawing-host .vz-hit")[1], "pointerdown", 10, 10);
    pointer(drawing(), "pointerup", 10, 10);
    act(() => numberField("Corners").focus());
    grab(board().querySelector(".vz-tknob")!.nextElementSibling!);
    expect(document.activeElement).toBe(drawing());
    await settle(20);
    pointer(drawing(), "pointerup", 22, 10);
    act(() => drawButton().click());
    await finish();
    expect([it.busy(), it.editor.active]).toEqual([false, false]);
  });
  it("a touch whose capture goes from the point to the board drags on", async () => {
    const it = await openEditor();
    HOLDS.tangent.begin();
    lose(board().querySelector(".vz-hit")!);
    expect(it.assistant({ twist: 33 })).toBe(false);
    HOLDS.tangent.letGo();
    await finish();
    expect(it.busy()).toBe(false);
  });
  it("a slider taken hold of after another vase was picked with a slider still held is one drag", async () => {
    const it = await openEditor();
    HOLDS.slider.begin();
    await settle(20);
    it.selectAnother("vase");
    pointer(rangeNamed("Corners"), "pointerup", 5, 5);
    await finish();
    press("Corners");
    expect(it.editor.active).toBe(true);
    letGo("Corners");
    await finish();
    expect([it.busy(), it.editor.active]).toEqual([false, false]);
  });
  it("the design closed while the worker builds: no worker, no timer, nothing comes in", async () => {
    const it = await openEditor();
    choose("Cross-section", "welle");
    expect(HeldWorker.alive).toBe(1);
    it.close();
    expect([HeldWorker.alive, vi.getTimerCount(), it.busy()]).toEqual([0, 0, false]);
    await answerAll();
    await settle(60000);
    expect([HeldWorker.alive, it.editor.late]).toEqual([0, 0]);
  });
});
