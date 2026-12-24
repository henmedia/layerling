// @vitest-environment jsdom
import { act, createElement, useCallback } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ShapeUpdatePatch, WorkplaneShape } from "@/types/layerling";

/*
 * The real editor, with its view replaced by the settings panel alone. A number is typed in one field and the slider of
 * another one is pulled at once: the field's blur came after the press, ended the hold the drag had just begun, and every
 * step of the drag became a step to undo. Wanted: the typed number is one step, the drag the next.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type ViewProps = { shapes: WorkplaneShape[]; selectedIds: string[]; onSelectShape: (id: string) => void; onUpdateShape: (id: string, patch: ShapeUpdatePatch) => void; onUpdateShapes?: (changes: readonly { id: string; patch: ShapeUpdatePatch }[]) => void; onInteractionActiveChange: (active: boolean) => void; shapeInDesign?: WorkplaneShape };
type Snapshot = { shapes: WorkplaneShape[]; history: { shapes: WorkplaneShape[] }[]; historyIndex: number };
const seen = vi.hoisted(() => ({ view: null as unknown, heard: [] as boolean[] }));

vi.mock("@/components/WorkplaneViewport", async (original) => {
  const { ShapeInspector } = await import("@/components/workplane/ShapeInspector");
  const { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } = await import("@/lib/workplaneSettings");
  const real = await original<typeof import("@/components/WorkplaneViewport")>();
  return {
    ...real,
    WorkplaneViewport: (props: ViewProps) => {
      seen.view = props;
      const tell = props.onInteractionActiveChange;
      const report = useCallback((active: boolean) => {
        seen.heard.push(active);
        tell(active);
      }, [tell]);
      const shape = props.shapes.find((entry) => props.selectedIds.length === 1 && entry.id === props.selectedIds[0]);
      const inDesign = props.shapeInDesign ?? shape;
      return shape && inDesign ? createElement(ShapeInspector, {
        shape: inDesign,
        snap: DEFAULT_SNAP_GRID,
        snapOpen: false,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onUpdate: (patch: Partial<WorkplaneShape>, options) => props.onUpdateShape(shape.id, real.patchFromInspector(inDesign, patch, options, false, null)),
        onSnapChange: () => {},
        onSnapOpenChange: () => {},
        onInteractionActiveChange: report,
      }) : null;
    },
  };
});

let root: Root | null = null;
let container: HTMLDivElement;
let latest: Snapshot | null = null;
vi.setConfig({ testTimeout: 60000 });

beforeAll(async () => {
  await import("@/components/LayerlingEditor");
  vi.useFakeTimers();
}, 180000);
afterAll(() => { vi.useRealTimers(); });
beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  latest = null;
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  container.remove();
  await settle(1000);
});

const settle = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const view = () => seen.view as ViewProps;
const box = () => view().shapes.find((shape) => shape.id === "body")!;

async function open(kind: string, more: Partial<WorkplaneShape> = {}) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { makeShapeFromAsset, toolbarShapeAssets } = await import("@/lib/shapeCatalog");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const made = canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === kind)!, { x: 0, z: 0 }), ...more, id: "body" } as WorkplaneShape);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: `p-${kind}`,
    projectName: "Box",
    projectRevision: 1,
    initialShapes: [made],
    initialHistory: [editorHistoryEntry([made], [], [], horizontalPlacementWorkplane())],
    initialHistoryIndex: 0,
    initialAttachments: [],
    initialAssets: [],
    onHome: () => {},
    onProjectShapesChange: (snapshot: Snapshot) => { latest = snapshot; },
  } as never)));
  await settle(500);
  act(() => view().onSelectShape("body"));
  await settle(100);
}

const slider = (id: string) => container.querySelector<HTMLInputElement>(`[data-property="${id}"] input[type="range"]`)!;
const field = (id: string) => container.querySelector<HTMLInputElement>(`[data-property="${id}"] input[type="text"]`)!;
const write = (input: HTMLInputElement, value: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
};
const pointer = (type: string, target: EventTarget) => {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, "pointerId", { value: 1 });
  target.dispatchEvent(event);
};
/** What a browser does with a press on a slider and a drag: the press, then the change of focus, then the values. */
function drag(id: string, values: string[], focuses = true) {
  act(() => pointer("pointerdown", slider(id)));
  if (focuses) act(() => slider(id).focus());
  for (const value of values) act(() => write(slider(id), value));
  act(() => pointer("pointerup", slider(id)));
}
/** The steps to undo written since the start, as these measures. */
async function steps(...keys: (keyof WorkplaneShape)[]) {
  await settle(30000);
  return latest!.history.slice(1).map((entry) => keys.map((key) => entry.shapes.find((shape) => shape.id === "body")![key]));
}

describe("A number typed, then at once the slider of another field pulled (package 85)", () => {
  it("two steps to undo, and Undo takes them back one by one", async () => {
    await open("box");
    const width = box().width;
    act(() => field("height").focus());
    act(() => write(field("height"), "45"));
    drag("width", ["30", "31", "32", "33"]);
    expect(await steps("height", "width")).toEqual([[45, width], [45, 33]]);
  });

  it("the same where a pressed slider takes no focus (Safari, a finger)", async () => {
    await open("box");
    const width = box().width;
    act(() => field("height").focus());
    act(() => write(field("height"), "45"));
    drag("width", ["30", "31", "33"], false);
    expect(document.activeElement).not.toBe(field("height"));
    expect(await steps("height", "width")).toEqual([[45, width], [45, 33]]);
  });

  it("the same when all of it falls into one go of the page", async () => {
    await open("box");
    const width = box().width;
    act(() => {
      field("height").focus();
      write(field("height"), "45");
      pointer("pointerdown", slider("width"));
    });
    act(() => slider("width").focus());
    act(() => write(slider("width"), "30"));
    act(() => write(slider("width"), "33"));
    act(() => pointer("pointerup", slider("width")));
    expect(await steps("height", "width")).toEqual([[45, width], [45, 33]]);
  });

  it("a step by the arrow key first, then typed, then the slider", async () => {
    await open("box");
    const width = box().width;
    act(() => field("height").focus());
    act(() => {
      field("height").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
      write(field("height"), "77");
      pointer("pointerdown", slider("width"));
    });
    act(() => slider("width").focus());
    act(() => write(slider("width"), "50"));
    act(() => pointer("pointerup", slider("width")));
    expect(await steps("height", "width")).toEqual([[77, width], [77, 50]]);
  });

  it("the same with the other value dragged by its name, the field keeping the focus (a finger)", async () => {
    await open("box");
    const width = box().width;
    act(() => field("height").focus());
    act(() => write(field("height"), "45"));
    const name = container.querySelector<HTMLElement>('[data-property="width"] .range-property-name')!;
    const at = (type: string, clientX: number) => act(() => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX });
      Object.defineProperty(event, "pointerId", { value: 1 });
      name.dispatchEvent(event);
    });
    at("pointerdown", 0);
    for (const x of [20, 40, 60]) at("pointermove", x);
    at("pointerup", 60);
    expect(box().width).toBeGreaterThan(width);
    expect(await steps("height", "width")).toEqual([[45, width], [45, box().width]]);
  });

  it("a colour typed, then a slider", async () => {
    await open("box");
    act(() => container.querySelector<HTMLButtonElement>("button.solid-choice")!.click());
    // Opening the card names the colour the box has: a step of its own.
    const colour = container.querySelector<HTMLInputElement>(".color-hex-input")!;
    const height = box().height;
    act(() => colour.focus());
    act(() => write(colour, "#123456"));
    drag("height", ["41", "42", "43"]);
    expect((await steps("color", "height")).slice(1)).toEqual([["#123456", height], ["#123456", 43]]);
  });

  it("nothing typed: only the drag is a step; the field's own slider keeps number and drag in one", async () => {
    await open("box");
    const height = box().height;
    act(() => field("height").focus());
    drag("width", ["30", "33"]);
    expect(await steps("width")).toEqual([[33]]);
    act(() => field("height").focus());
    act(() => write(field("height"), "45"));
    drag("height", ["50", "51"]);
    expect(await steps("width", "height")).toEqual([[33, height], [33, 51]]);
  });

  it("the editor is free afterwards: Undo goes on", async () => {
    await open("box");
    const height = box().height;
    act(() => field("height").focus());
    act(() => write(field("height"), "45"));
    drag("width", ["30", "33"]);
    await settle(500);
    act(() => slider("width").blur());
    const undo = () => act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "z", code: "KeyZ", ctrlKey: true, bubbles: true, cancelable: true })); });
    undo();
    await settle(500);
    expect(box()).toMatchObject({ height: 45 });
    undo();
    await settle(500);
    expect(box().height).toBe(height);
  });

  it.each(["a field", "a slider pressed"])("%s that is greyed out while it is in use lets go", async (what) => {
    await open("box");
    if (what === "a field") act(() => field("height").focus());
    else act(() => pointer("pointerdown", slider("height")));
    expect(seen.heard.at(-1)).toBe(true);
    act(() => view().onUpdateShape("body", { locked: true }));
    expect(field("height").disabled).toBe(true);
    expect(seen.heard.at(-1)).toBe(false);
    const heard = seen.heard.length;
    act(() => pointer("pointerup", slider("height")));
    act(() => view().onUpdateShape("body", { locked: false }));
    expect(seen.heard).toHaveLength(heard);
  });

  it("two changes of different values in one go of a drag both stay", async () => {
    await open("box");
    act(() => view().onInteractionActiveChange(true));
    act(() => {
      view().onUpdateShape("body", { height: 44 });
      view().onUpdateShape("body", { width: 55 });
    });
    act(() => view().onUpdateShape("body", { depth: 66 }));
    act(() => view().onInteractionActiveChange(false));
    expect(await steps("height", "width", "depth")).toEqual([[44, 55, 66]]);
  });
});

describe("A click on the name after a drag by it", () => {
  it("is taken as the drag's own once, and not at the next press when the drag was broken off", async () => {
    await open("box");
    const name = container.querySelector<HTMLElement>('[data-property="width"] .range-property-name')!;
    const at = (type: string, clientX: number) => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX });
      Object.defineProperty(event, "pointerId", { value: 1 });
      act(() => { name.dispatchEvent(event); });
      return event.defaultPrevented;
    };
    at("pointerdown", 0);
    at("pointermove", 20);
    at("pointerup", 20);
    expect(at("click", 20)).toBe(true);
    at("pointerdown", 0);
    at("pointermove", 20);
    at("pointercancel", 20);
    at("pointerdown", 0);
    at("pointerup", 0);
    expect(at("click", 0)).toBe(false);
  });
});

describe("A value dragged by its name that the typed number takes away or greys out", () => {
  it.each(["taken away", "greyed out", "greyed out in the middle of its drag"])("%s: nothing is held and nothing changes", async (what) => {
    const { RangeProperty } = await import("@/components/workplane/ShapeInspector");
    const { DEFAULT_WORKPLANE_WORKSPACE } = await import("@/lib/workplaneSettings");
    const held: boolean[] = [];
    const changes: number[] = [];
    let greyOut = () => {};
    const { useState } = await import("react");
    function Rows() {
      const [typed, setTyped] = useState(20);
      const [grey, setGrey] = useState(false);
      greyOut = () => setGrey(true);
      const common = { min: 1, max: 100, workspace: DEFAULT_WORKPLANE_WORKSPACE, onInteractionActiveChange: (active: boolean) => { held.push(active); } };
      const gone = typed === 50 && what === "taken away";
      return createElement("div", null,
        createElement(RangeProperty, { ...common, id: "a", label: "A", value: typed, onChange: setTyped }),
        gone ? null : createElement(RangeProperty, { ...common, id: "b", label: "B", value: 20, disabled: grey || (typed === 50 && what === "greyed out"), onChange: (value: number) => { changes.push(value); } }));
    }
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root!.render(createElement(Rows)));
    const name = container.querySelector<HTMLElement>('[data-property="b"] .range-property-name')!;
    const at = (type: string, clientX: number) => act(() => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX });
      Object.defineProperty(event, "pointerId", { value: 1 });
      name.dispatchEvent(event);
    });
    act(() => field("a").focus());
    if (what !== "greyed out in the middle of its drag") act(() => write(field("a"), "50"));
    at("pointerdown", 0);
    at("pointermove", 12);
    if (what === "greyed out in the middle of its drag") {
      expect(held.at(-1)).toBe(true);
      act(() => greyOut());
      changes.length = 0;
    }
    at("pointermove", 40);
    at("pointerup", 40);
    expect(changes).toEqual([]);
    expect(held.at(-1)).toBe(false);
  });
});

describe("A number of a vase typed, then a slider of its size (package 85)", () => {
  it("two steps to undo", async () => {
    const { normalizeVaseSettings } = await import("@/lib/vaseSettings");
    const { vaseShapePatch } = await import("@/lib/vaseShape");
    const vase = normalizeVaseSettings({ section: "vieleck", polySides: 6 });
    await open("vase", { vase, ...vaseShapePatch({ width: 80, depth: 80, height: 100 }, vase), height: 100 });
    act(() => field("vase.polySides").focus());
    act(() => write(field("vase.polySides"), "8"));
    drag("height", ["150", "151", "152"]);
    await settle(30000);
    expect(latest!.history.slice(1).map((entry) => [normalizeVaseSettings(entry.shapes[0].vase).polySides, entry.shapes[0].height])).toEqual([[8, 100], [8, 152]]);
  });
});
