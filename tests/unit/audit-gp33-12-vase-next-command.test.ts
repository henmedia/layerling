// @vitest-environment jsdom
import { act, createElement, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import { buildVaseBody, type VaseBodyWorkerRequest } from "@/lib/vaseBody";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

/** The worker answers when the test lets it. */
class HeldWorker {
  static held: Array<() => void> = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  private gone = false;
  postMessage(request: VaseBodyWorkerRequest) {
    HeldWorker.held.push(() => {
      if (!this.gone) this.onmessage?.({ data: { requestId: request.requestId, body: buildVaseBody(request.settings) } });
    });
  }
  terminate() {
    this.gone = true;
  }
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;

vi.setConfig({ testTimeout: 20000 });

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("Worker", HeldWorker);
  Element.prototype.scrollTo ??= () => {};
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
  HeldWorker.held = [];
});

/**
 * The panels over a small editor that is built as LayerlingEditor is: its commands hold the shapes of the last render,
 * its keys sit in a listener put on the window anew in an effect, the changes of the panels go through refs, and the
 * steps of a hold are one step to undo. Two vases and a box; the first vase is selected.
 */
async function openEditor() {
  const { ShapeInspector, SelectionInspector } = await import("@/components/workplane/ShapeInspector");
  const { makeShapeFromAsset, toolbarShapeAssets } = await import("@/lib/shapeCatalog");
  const { normalizeVaseSettings } = await import("@/lib/vaseSettings");
  const { canonicalizeShape, workplaneShapesEqual } = await import("@/lib/workplaneShapes");
  const { finishVases } = await import("@/lib/vaseDraft");
  const { useVasesSettledFirst } = await import("@/lib/vaseSettling");
  const { releaseControlForView } = await import("@/lib/blurActiveTextField");
  const { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } = await import("@/lib/workplaneSettings");
  const make = (kind: "vase" | "box", id: string, x: number) => {
    const made = makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === kind)!, { x, z: 0 }) as WorkplaneShape;
    return canonicalizeShape({ ...made, id, ...(kind === "vase" ? { vase: normalizeVaseSettings({ ...made.vase, quality: "standard", section: "vieleck", polySides: 6 }) } : {}) });
  };
  const start = [make("vase", "vase-1", 0), make("vase", "vase-2", 200), make("box", "box-1", 400)];
  const editor = { shapes: start, history: [start], copied: [] as WorkplaneShape[], active: false, changed: false, notices: [] as string[] };
  let select: (ids: string[]) => void = () => {};
  let update: (id: string, patch: Partial<WorkplaneShape>) => void = () => {};
  const pressed = { id: "", width: 0, height: 0 };

  function Editor() {
    const [shapes, setShapes] = useState(start);
    const [selectedIds, setSelectedIds] = useState(["vase-1"]);
    select = setSelectedIds;
    const shapesRef = useRef(shapes);
    const selectedIdsRef = useRef(selectedIds);
    useEffect(() => { shapesRef.current = shapes; }, [shapes]);
    useEffect(() => { selectedIdsRef.current = selectedIds; }, [selectedIds]);
    const writeHeld = useCallback(() => {
      if (editor.changed) editor.history = [...editor.history, shapesRef.current];
      editor.changed = false;
    }, []);
    const commit = useCallback((next: WorkplaneShape[], ids?: string[]) => {
      shapesRef.current = editor.shapes = next;
      editor.history = [...editor.history, next];
      editor.changed = false;
      setShapes(next);
      if (ids) setSelectedIds(ids);
    }, []);
    const settle = useCallback((but?: string) => {
      if (finishVases(but)) writeHeld();
    }, [writeHeld]);
    const settleDrawn = useVasesSettledFirst(settle, selectedIdsRef);
    const hold = useCallback((active: boolean) => {
      if (active) {
        settle();
        if (!editor.active) writeHeld();
      }
      const before = editor.active;
      editor.active = active;
      if (before && !active) setTimeout(() => { if (!editor.active) writeHeld(); }, 0);
    }, [settle, writeHeld]);
    const updateTogether = useCallback((changes: readonly { id: string; patch: Partial<WorkplaneShape> }[]) => {
      settle();
      const apply = (current: WorkplaneShape[]) => {
        const next = current.map((shape) => {
          const patches = changes.filter((change) => change.id === shape.id).map((change) => change.patch);
          const patched = canonicalizeShape(Object.assign({ ...shape }, ...patches));
          return workplaneShapesEqual(shape, patched) ? shape : patched;
        });
        return next.some((shape, index) => shape !== current[index]) ? next : current;
      };
      if (changes.some(({ id, patch }) => shapesRef.current.find((shape) => shape.id === id)?.locked && patch.locked === undefined)) {
        editor.notices.push("locked");
        return;
      }
      if (!editor.active) {
        const next = apply(shapesRef.current);
        if (next !== shapesRef.current) commit(next, selectedIdsRef.current);
        return;
      }
      setShapes((current) => {
        const next = apply(current);
        if (next !== current) {
          editor.changed = true;
          shapesRef.current = editor.shapes = next;
        }
        return next;
      });
    }, [commit, settle]);
    update = (id, patch) => updateTogether([{ id, patch }]);
    // From here on the shapes of the render, as in the real editor.
    const selected = useMemo(() => shapes.filter((shape) => selectedIds.includes(shape.id)), [selectedIds, shapes]);
    const duplicate = useCallback(() => commit([...shapes, ...selected.map((shape) => ({ ...shape, id: `${shape.id}-copy` }))]), [commit, selected, shapes]);
    const copy = useCallback(() => { editor.copied = selected; }, [selected]);
    const bundle = useCallback(() => commit([...shapes.filter((shape) => !selected.includes(shape)), { ...selected[0], id: "bundle", kind: "group", groupedShapes: selected } as WorkplaneShape], []), [commit, selected, shapes]);
    const remove = useCallback(() => commit(shapes.filter((shape) => !selected.includes(shape)), []), [commit, selected, shapes]);
    const change = useCallback((patch: Partial<WorkplaneShape>) => commit(shapes.map((shape) => (selected.includes(shape) ? { ...shape, ...patch } : shape))), [commit, selected, shapes]);
    useEffect(() => {
      const onKey = (event: KeyboardEvent) => {
        const key = event.key.toLowerCase();
        if (event.key === "Escape") {
          if (editor.active) editor.notices.push("Escape blocked");
          else setSelectedIds([]);
        } else if (event.target instanceof HTMLInputElement) return;
        else if (event.ctrlKey && key === "d") duplicate();
        else if (event.ctrlKey && key === "c") copy();
        else if (event.ctrlKey && key === "b") bundle();
        else if (event.key === "Delete") remove();
        else if (key === "h") change({ hole: true });
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }, [bundle, change, copy, duplicate, remove]);
    const shared = { snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onSnapChange: () => {}, onSnapOpenChange: () => {}, onInteractionActiveChange: hold };
    return createElement("div", null,
      // The view as it is: a press on a body picks it, then the drag it may become is reported. A handle keeps the size it starts from.
      createElement("div", {
        className: "workplane-plane",
        onPointerDownCapture: (press: ReactPointerEvent) => { if (releaseControlForView(press.currentTarget, press.target) && press.button === 0) settleDrawn(); },
        onPointerDown: (press: ReactPointerEvent) => {
          if (!pressed.id || press.button !== 0) return;
          Object.assign(pressed, (({ width, height }) => ({ width, height }))(shapesRef.current.find((shape) => shape.id === pressed.id)!));
          if (!selectedIdsRef.current.includes(pressed.id)) setSelectedIds([pressed.id]);
          hold(true);
        },
        onPointerUp: () => { if (pressed.id) hold(false); },
      }, createElement("canvas"), createElement("div", { className: "transform-overlay" })),
      createElement("button", { onClick: duplicate }, "Duplicate it"),
      selected.length === 1 ? createElement(ShapeInspector, { ...shared, shape: selected[0], onUpdate: (patch: Partial<WorkplaneShape>) => updateTogether([{ id: selected[0].id, patch }]), onTakeRotationAsZero: () => change({ rotation: 0 }) }) : null,
      selected.length > 1 ? createElement(SelectionInspector, {
        ...shared,
        shapes: selected,
        onSetHole: (hole: boolean) => change({ hole }),
        onSetColor: (color: string) => change({ color }),
        onUpdateShapes: updateTogether,
        onToggleLocked: () => change({ locked: true }),
        onToggleHidden: () => change({ hidden: true }),
      }) : null);
  }
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(Editor)));
  const sides = (shapes: readonly WorkplaneShape[], id = "vase-1") => shapes.find((shape) => shape.id === id)?.vase?.polySides;
  return {
    editor,
    /** The corners of a vase in every step of the history. */
    steps: (id = "vase-1") => editor.history.map((shapes) => sides(shapes, id)),
    now: (id = "vase-1") => editor.shapes.find((shape) => shape.id === id)!,
    sides,
    update: (id: string, patch: Partial<WorkplaneShape>) => update(id, patch),
    pressed,
    /** The selection changed from elsewhere, without a press or a key. */
    pick: (...ids: string[]) => act(() => select(ids)),
  };
}

const settle = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
async function answerAll() {
  for (let round = 0; round < 40 && HeldWorker.held.length; round += 1) {
    const reply = HeldWorker.held.shift()!;
    await act(async () => reply());
    await settle(1);
  }
}
async function finish() {
  await answerAll();
  await settle(20000);
  await answerAll();
}
function event(target: EventTarget, type: string) {
  const made = new MouseEvent(type, { bubbles: true, cancelable: true });
  Object.defineProperty(made, "pointerId", { value: 1 });
  act(() => { target.dispatchEvent(made); });
}
const key = (name: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) => act(() => {
  target.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...init }));
});
/** A press as the browser sends it: the field in use is left between the press and the click. */
function click(target: HTMLElement) {
  event(target, "pointerdown");
  act(() => (document.activeElement as HTMLElement | null)?.blur());
  event(target, "pointerup");
  event(target, "click");
}
const row = (name: string) => [...container!.querySelectorAll<HTMLLabelElement>("label.range-property")].find((entry) => entry.querySelector(".range-property-name")?.textContent === name)!;
const range = (name: string) => row(name).querySelector<HTMLInputElement>('input[type="range"]')!;
const number = (name: string) => row(name).querySelector<HTMLInputElement>('input[type="text"]')!;
const labelled = (label: string) => container!.querySelector<HTMLElement>(`[aria-label="${label}"]`)!;
const button = (text: string) => [...container!.querySelectorAll<HTMLButtonElement>("button")].find((entry) => entry.textContent?.trim() === text)!;
function setValue(input: HTMLInputElement | HTMLSelectElement, value: string, type: "input" | "change") {
  const proto = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event(type, { bubbles: true }));
  });
}
/** Corners from 6 over 7, which is shown, to 8, whose body is not there when the slider is let go. */
async function slideTo8() {
  event(range("Corners"), "pointerdown");
  setValue(range("Corners"), "7", "input");
  await answerAll();
  await settle(400);
  setValue(range("Corners"), "8", "input");
  event(range("Corners"), "pointerup");
}

/**
 * A vase let go of a moment ago is finished in the very event that brings the next command (vaseSettling.ts), and drawn:
 * the command holds the shapes of the last render.
 */
describe("Audit gp33-12: the next command finds the finished vase", () => {
  it("Ctrl+D: the copy and the vase have the last value", async () => {
    const it = await openEditor();
    await slideTo8();
    key("d", { ctrlKey: true });
    await finish();
    expect([it.sides(it.editor.shapes), it.sides(it.editor.shapes, "vase-1-copy"), it.steps()]).toEqual([8, 8, [6, 8, 8]]);
  });
  it("Ctrl+D after a choice", async () => {
    const it = await openEditor();
    setValue([...container!.querySelectorAll<HTMLLabelElement>("label.select-property")].find((entry) => entry.querySelector("span")?.textContent === "Cross-section")!.querySelector("select")!, "welle", "change");
    key("d", { ctrlKey: true });
    await finish();
    expect([it.now().vase!.section, it.now("vase-1-copy").vase!.section, it.editor.history.length]).toEqual(["welle", "welle", 3]);
  });
  it("Ctrl+C", async () => {
    const it = await openEditor();
    await slideTo8();
    key("c", { ctrlKey: true });
    expect(it.sides(it.editor.copied)).toBe(8);
    await finish();
    expect(it.steps()).toEqual([6, 8]);
  });
  it("Ctrl+B, with a second vase picked in the view", async () => {
    const it = await openEditor();
    await slideTo8();
    it.pick("vase-1", "vase-2");
    key("b", { ctrlKey: true });
    await finish();
    expect(it.sides(it.now("bundle").groupedShapes!)).toBe(8);
    expect(it.steps()).toEqual([6, 8, undefined]);
  });
  it("Delete, of a second vase picked in the view", async () => {
    const it = await openEditor();
    await slideTo8();
    it.pick("vase-2");
    key("Delete");
    await finish();
    expect([it.steps(), it.steps("vase-2")]).toEqual([[6, 8, 8], [6, 6, undefined]]);
  });
  it("H", async () => {
    const it = await openEditor();
    await slideTo8();
    key("h");
    await finish();
    expect([it.steps(), it.now().hole]).toEqual([[6, 8, 8], true]);
  });
  it("a number typed, then a button of the toolbar", async () => {
    const it = await openEditor();
    act(() => number("Corners").focus());
    setValue(number("Corners"), "9", "input");
    click(button("Duplicate it"));
    await finish();
    expect([it.sides(it.editor.shapes), it.sides(it.editor.shapes, "vase-1-copy"), it.steps(), it.editor.active]).toEqual([9, 9, [6, 9, 9], false]);
  });

  it.each([
    ["locked", (it: WorkplaneShape) => it.locked, () => container!.querySelector<HTMLElement>('[aria-keyshortcuts="Control+L"]')!],
    ["a hole", (it: WorkplaneShape) => it.hole, () => button("Hole (H)") ?? labelled("Hole")],
    ["transparent", (it: WorkplaneShape) => it.transparent, () => [...container!.querySelectorAll<HTMLElement>("label")].find((entry) => entry.textContent?.startsWith("Transparent"))!.querySelector("input")!],
  ] as const)("in the panel of several shapes: both %s, as a step after the vase's own", async (_, read, control) => {
    const it = await openEditor();
    await slideTo8();
    it.pick("vase-1", "vase-2");
    click(control());
    await finish();
    expect([it.steps(), Boolean(read(it.now())), Boolean(read(it.now("vase-2"))), it.editor.history.map((shapes) => Boolean(read(shapes[0]))), it.editor.notices]).toEqual([[6, 8, 8], true, true, [false, false, true], []]);
  });

  it("in the panel of another shape: a step of its own after the vase's", async () => {
    const it = await openEditor();
    await slideTo8();
    it.pick("box-1");
    click(button("Hole (H)") ?? labelled("Hole"));
    await finish();
    expect([it.steps(), it.editor.history.map((shapes) => Boolean(shapes[2].hole)), it.editor.active]).toEqual([[6, 8, 8], [false, false, true], false]);
  });
  it("in the panel of another vase: that one goes on without waiting, the first is finished", async () => {
    const it = await openEditor();
    await slideTo8();
    it.pick("vase-2");
    HeldWorker.held = [];
    event(range("Corners"), "pointerdown");
    expect([it.steps(), it.editor.active]).toEqual([[6, 8], true]);
    setValue(range("Corners"), "5", "input");
    event(range("Corners"), "pointerup");
    await finish();
    expect([it.steps(), it.steps("vase-2")]).toEqual([[6, 8, 8], [6, 6, 5]]);
  });
  it("in its own panel, a tool that works on the shape as it is drawn", async () => {
    const it = await openEditor();
    act(() => it.update("vase-1", { rotation: 30 }));
    if (!button(t("inspector.rotationAsZero"))) click(button(t("inspector.rotation")));
    await slideTo8();
    click(button(t("inspector.rotationAsZero")));
    await finish();
    expect([it.steps(), it.now().rotation]).toEqual([[6, 6, 8, 8], 0]);
  });
  it("in its own panel the next choice does not wait for the body", async () => {
    const it = await openEditor();
    await slideTo8();
    event(button("Lampshade"), "pointerdown");
    event(button("Lampshade"), "click");
    expect(it.editor.history).toHaveLength(1);
    await finish();
    expect([it.steps(), it.now().vase!.purpose]).toEqual([[6, 8], "lampe"]);
  });

  it("a body picked in the view stays picked, and H is for it", async () => {
    const it = await openEditor();
    await slideTo8();
    it.pressed.id = "box-1";
    for (const type of ["pointerdown", "pointerup", "click"]) event(container!.querySelector("canvas")!, type);
    key("h");
    await finish();
    expect([it.now("box-1").hole, Boolean(it.now().hole), it.steps()]).toEqual([true, false, [6, 8, 8]]);
  });
  it("a handle of the vase in the view starts from the size asked for", async () => {
    const it = await openEditor();
    click(button("Lampshade"));
    it.pressed.id = "vase-1";
    event(container!.querySelector("canvas")!, "pointerdown");
    expect(it.pressed.height).toBe(160);
    event(container!.querySelector("canvas")!, "pointerup");
    await finish();
    expect(it.editor.history.map((shapes) => shapes[0].height)).toEqual([180, 160]);
  });
  it.each(["canvas", ".transform-overlay"])("turning the camera with another button waits for nothing, over the %s", async (where) => {
    const it = await openEditor();
    await slideTo8();
    act(() => { container!.querySelector(where)!.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: 2 })); });
    expect(it.editor.history).toHaveLength(1);
    await finish();
    expect(it.steps()).toEqual([6, 8]);
  });

  // The field still holds the vase when the press comes: it hands its value on in the middle of it.
  it.each([["Corners", "8"], ["Height", "150"]])("%s typed and a body pressed in the view: the body stays picked, and H is for it", async (name, value) => {
    const it = await openEditor();
    act(() => number(name).focus());
    setValue(number(name), value, "input");
    it.pressed.id = "box-1";
    for (const type of ["pointerdown", "pointerup", "click"]) event(container!.querySelector("canvas")!, type);
    expect(it.editor.history).toHaveLength(2);
    key("h");
    await finish();
    expect([it.now("box-1").hole, Boolean(it.now().hole), it.editor.history.length]).toEqual([true, false, 3]);
    expect(String(name === "Corners" ? it.now().vase!.polySides : it.now().height)).toBe(value);
  });
  it("Corners typed and a handle of the vase pressed: the drag starts from the size with them", async () => {
    const it = await openEditor();
    act(() => number("Corners").focus());
    setValue(number("Corners"), "3", "input");
    it.pressed.id = "vase-1";
    event(container!.querySelector("canvas")!, "pointerdown");
    const { width } = it.pressed;
    event(container!.querySelector("canvas")!, "pointerup");
    await finish();
    expect(width).toBe(it.now().width);
    expect([width < it.editor.history[0][0].width, it.steps()]).toEqual([true, [6, 3]]);
  });
  it("a number typed and the camera turned with another button: the body is not waited for", async () => {
    const it = await openEditor();
    act(() => number("Corners").focus());
    setValue(number("Corners"), "8", "input");
    act(() => { container!.querySelector("canvas")!.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: 2 })); });
    expect(it.editor.history).toHaveLength(1);
    await finish();
    expect(it.steps()).toEqual([6, 8]);
  });

  it.each([
    ["the start page in front", "editor-stage", ""],
    ["a dialog open", "", "true"],
  ])("%s: a press and a key there finish nothing", async (_, className, modal) => {
    const it = await openEditor();
    await slideTo8();
    const front = document.body.appendChild(document.createElement("div"));
    front.className = className;
    if (modal) front.setAttribute("aria-modal", modal);
    event(front, "pointerdown");
    key("x", {}, front);
    front.remove();
    expect(it.editor.history).toHaveLength(1);
    await finish();
    expect(it.steps()).toEqual([6, 8]);
  });
  it("nothing is looked up on the page for a press or a key while no vase waits, and for no key while one is held", async () => {
    await openEditor();
    const looked = [vi.spyOn(Element.prototype, "closest"), vi.spyOn(document, "querySelector"), vi.spyOn(document, "querySelectorAll")];
    const quiet = (types = ["pointerdown", "click", "keydown"]) => { for (const type of types) window.dispatchEvent(type === "keydown" ? new KeyboardEvent(type, { key: "q" }) : new MouseEvent(type)); };
    quiet();
    event(range("Corners"), "pointerdown");
    setValue(range("Corners"), "7", "input");
    looked.forEach((spy) => spy.mockClear());
    quiet(["keydown"]);
    expect(looked.map((spy) => spy.mock.calls.length)).toEqual([0, 0, 0]);
    event(range("Corners"), "pointerup");
    quiet();
    expect(looked[1].mock.calls.length + looked[2].mock.calls.length).toBeGreaterThan(0);
    looked.forEach((spy) => spy.mockRestore());
    await finish();
  });

  it("the Height field steps from the size asked for with the use", async () => {
    const it = await openEditor();
    click(button("Lampshade"));
    expect(number("Height").value).toMatch(/^160/);
    act(() => number("Height").focus());
    key("ArrowUp", {}, number("Height"));
    act(() => number("Height").blur());
    await finish();
    expect([it.now().height, it.now().vase!.purpose, it.editor.history.map((shapes) => shapes[0].height)]).toEqual([161, "lampe", [180, 160, 161]]);
  });
  it("Escape on the slider just let go is not swallowed", async () => {
    const it = await openEditor();
    await slideTo8();
    key("Escape", {}, range("Corners"));
    await finish();
    expect([it.steps(), it.editor.notices, container!.querySelector(".shape-inspector")]).toEqual([[6, 8], [], null]);
  });
});
