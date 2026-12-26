// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { searchCommands } from "@/lib/commandSearch";
import { customShortcutCommands, isBindableCommandId, writeCustomShortcuts } from "@/lib/customShortcuts";
import { shownTurn } from "@/lib/geometryRotation";
import { horizontalPlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { SELECTION_STEP_COMMANDS, stepAxisVector, VIEW_STEP_COMMANDS } from "@/lib/stepCommands";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

/*
 * Small steps as commands, for keys of your own and the dials of a control deck: turn the selection about X, Y or Z,
 * move it along an axis, turn and slide the view with the selection kept. The real editor with its real view here; only
 * the graphics card is left out.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
const VIEW = { width: 1200, height: 800 };

vi.mock("three", async (original) => {
  const three = await original<typeof import("three")>();
  class WebGLRenderer {
    domElement = document.createElement("canvas");
    constructor() {
      const own: Record<string, unknown> = {
        domElement: this.domElement, shadowMap: {}, info: { render: {}, memory: {}, programs: [] }, capabilities: { getMaxAnisotropy: () => 1, maxTextureSize: 4096 },
        getPixelRatio: () => 1, getSize: (at: { set: (x: number, y: number) => unknown }) => at.set(VIEW.width, VIEW.height), getDrawingBufferSize: (at: { set: (x: number, y: number) => unknown }) => at.set(VIEW.width, VIEW.height),
        getRenderTarget: () => null, getContext: () => ({ getExtension: () => null, isContextLost: () => false, getParameter: () => 0, getContextAttributes: () => ({}) }),
      };
      return new Proxy(this, { get: (_target, key) => (key in own ? own[key as string] : () => undefined), set: (_target, key, value) => { own[key as string] = value; return true; } });
    }
  }
  return { ...three, WebGLRenderer };
});

// The view is the real one; what it is given is kept, to read the bodies as they are.
const seen = vi.hoisted(() => ({ view: null as unknown }));
vi.mock("@/components/WorkplaneViewport", async (original) => {
  const real = await original<typeof import("@/components/WorkplaneViewport")>();
  return { ...real, WorkplaneViewport: (props: Parameters<typeof real.WorkplaneViewport>[0]) => { seen.view = props; return createElement(real.WorkplaneViewport, props); } };
});
const bodies = () => (seen.view as { shapes: WorkplaneShape[] }).shapes;

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 240000);
beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.hasPointerCapture ??= () => false;
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: VIEW.width, bottom: VIEW.height, ...VIEW, toJSON() {} } as DOMRect);
  for (const [key, value] of [["clientWidth", VIEW.width], ["clientHeight", VIEW.height], ["offsetWidth", VIEW.width], ["offsetHeight", VIEW.height]] as const) {
    Object.defineProperty(HTMLElement.prototype, key, { configurable: true, get: () => value });
  }
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const wait = (ms = 60) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });

async function openEditor(parts: Partial<WorkplaneShape>[], { workplane, workspace }: { workplane?: PlacementWorkplane; workspace?: Partial<WorkplaneWorkspaceSettings> } = {}) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  vi.stubGlobal("fetch", async () => { throw new Error("offline"); });
  const made = parts.map((more, index) => canonicalizeShape({ id: `part${index}`, kind: "box", name: "Box", color: "#ff8800", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 30, height: 20, rotation: 0, ...more } as WorkplaneShape));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: made,
    initialHistory: [editorHistoryEntry(made, [], [], workplane ?? horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialPlacementWorkplane: workplane,
    initialWorkspace: { ...DEFAULT_WORKPLANE_WORKSPACE, ...workspace },
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  await wait();
  await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "a", code: "KeyA", ctrlKey: true, bubbles: true, cancelable: true })); });
  await wait(150);
}

const press = (key: string) => act(async () => {
  window.dispatchEvent(new KeyboardEvent("keydown", { key, code: key, bubbles: true, cancelable: true }));
  window.dispatchEvent(new KeyboardEvent("keyup", { key, code: key, bubbles: true, cancelable: true }));
});
const undo = async () => {
  await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "z", code: "KeyZ", ctrlKey: true, bubbles: true, cancelable: true })); });
  await wait(150);
};
const deselect = async () => {
  await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true })); });
  await wait();
};
const selection = () => (seen.view as { selectedIds: string[] }).selectedIds;
const F9 = (id: string, more: Record<string, string> = {}) => writeCustomShortcuts({ [id]: { combo: "F9", label: id }, ...Object.fromEntries(Object.entries(more).map(([key, other]) => [other, { combo: key, label: other }])) });
/** The three angles as the panel shows them. */
const angles = (body = bodies()[0]) => ({ X: shownTurn(body, "x"), Y: shownTurn(body, "z"), Z: shownTurn(body, "y") });
/** Where a body stands, by the interface's axes. */
const at = (body = bodies()[0]) => ({ X: body.x, Y: -body.z, Z: body.elevation ?? 0 });

afterEach(() => writeCustomShortcuts({}));

describe("the step commands", () => {
  it("are 26, each with an id a key can go on and a sign of its own", () => {
    const all = [...SELECTION_STEP_COMMANDS, ...VIEW_STEP_COMMANDS];
    expect(all).toHaveLength(26);
    expect(new Set(all.map(({ id }) => id)).size).toBe(26);
    expect(all.every(({ id }) => isBindableCommandId(id))).toBe(true);
    const listed = all.map((command) => ({ id: command.id, label: command.sign, group: "", keywords: command.keywords }));
    const found = (query: string) => searchCommands(listed, query).map(({ id }) => id);
    expect(found("rotate x 45")).toEqual(expect.arrayContaining(["step-turn-x-plus-45", "step-turn-x-minus-45"]));
    expect(found("drehen y minus")).toEqual(expect.arrayContaining(["step-turn-y-minus-1", "step-turn-y-minus-45"]));
    expect(found("pan left")).toContain("step-view-pan-left");
  });

  it("stay ahead of mere group hits where the words of a label are not spaced", () => {
    for (const [label, group, query] of [["转动视图：← 15°", "视图与工作平面", "视图"], ["หมุนมุมมอง: ←", "มุมมองและระนาบงาน", "มุมมอง"]]) {
      const listed = [{ id: "other", label: "X", group }, { id: "step", label, group, yields: true }];
      expect(searchCommands(listed, query).map(({ id }) => id)).toEqual(["step", "other"]);
    }
  });

  it("stand after every tool of their group when only the group's name is asked for, one that cannot run too", () => {
    const listed = [{ id: "step", label: "Rotate", group: "Arrange", yields: true }, { id: "align", label: "Align", group: "Arrange", enabled: false }];
    expect(searchCommands(listed, "arrange").map(({ id }) => id)).toEqual(["align", "step"]);
  });

  it("count the axes as the interface does: Y away from the viewer, Z up", () => {
    const plate = horizontalPlacementWorkplane();
    expect(stepAxisVector("X", plate).toArray()).toEqual([1, 0, 0]);
    expect(stepAxisVector("Y", plate).toArray().map((value) => value + 0)).toEqual([0, 0, -1]);
    expect(stepAxisVector("Z", plate).toArray()).toEqual([0, 1, 0]);
  });
});

describe("a step command on a key of your own", () => {
  for (const axis of ["X", "Y", "Z"] as const) {
    it(`turns on from the angle the body has, about ${axis}`, async () => {
      const inside = { X: "rotationX", Y: "rotationZ", Z: "rotation" }[axis];
      F9(`step-turn-${axis.toLowerCase()}-plus-45`, { F8: `step-turn-${axis.toLowerCase()}-minus-1` });
      await openEditor([{ [inside]: axis === "Y" ? -10 : 10 }]);
      expect(angles()[axis]).toBeCloseTo(10, 2);
      await press("F9");
      expect(angles()[axis]).toBeCloseTo(55, 2);
      await press("F8");
      expect(angles()).toEqual({ X: 0, Y: 0, Z: 0, [axis]: expect.closeTo(54, 2) });
      expect(selection()).toEqual(["part0"]);
    });

    it(`moves by one grid step along ${axis}, whichever way the view stands`, async () => {
      F9(`step-move-${axis.toLowerCase()}-plus`, { F8: `step-move-${axis.toLowerCase()}-minus` });
      await openEditor([{ elevation: 10 }]);
      await act(async () => window.layerlingOrbitView?.(130, 0));
      const start = at();
      await press("F9");
      const step = at()[axis] - start[axis];
      expect(step).toBeGreaterThan(0);
      expect(at()).toEqual({ ...start, [axis]: expect.closeTo(start[axis] + step, 6) });
      await press("F8");
      await press("F8");
      expect(at()[axis]).toBeCloseTo(start[axis] - step, 6);
    });
  }

  it("makes a quick run of the same dial one step to undo, and another dial a step of its own", async () => {
    F9("step-turn-z-plus-1", { F8: "step-move-x-plus" });
    await openEditor([{}, { x: 80 }]);
    const start = bodies().map((body) => at(body));
    // A quick run by the clock, however busy the computer is.
    const clock = vi.spyOn(Date, "now").mockReturnValue(Date.now());
    for (let turn = 0; turn < 12; turn += 1) await press("F9");
    clock.mockRestore();
    expect(angles().Z).toBeCloseTo(12, 2);
    await press("F8");
    await undo();
    expect(angles().Z).toBeCloseTo(12, 2);
    await undo();
    expect(angles().Z).toBeCloseTo(0, 2);
    bodies().forEach((body, index) => expect(at(body).X).toBeCloseTo(start[index].X, 6));
  });

  it("lets the tools stand first in the command search", async () => {
    await openEditor([{}]);
    const commands = customShortcutCommands<{ id: string; label: string; group: string; keywords?: readonly string[]; enabled: boolean }>();
    const found = (query: string) => searchCommands(commands, query).map(({ id }) => id);
    for (const query of ["rotate", "drehen"]) {
      expect(found(query)[0]).toBe("pivot");
      expect(found(query)).toContain("step-turn-x-plus-45");
    }
    for (const query of ["view", "left", "links", "ansicht"]) {
      const ids = found(query);
      const firstStep = ids.findIndex((id) => id.startsWith("step-"));
      expect(firstStep).toBeGreaterThan(ids.indexOf("view-bar-guide"));
      if (query === "view") expect(firstStep).toBeGreaterThan(ids.indexOf("look-onto-workplane"));
    }
    expect(found("rotate x 45").slice(0, 2)).toEqual(["step-turn-x-plus-45", "step-turn-x-minus-45"]);
  });

  it("leaves a locked body alone, and says so with nothing selected", async () => {
    F9("step-turn-x-plus-45", { F8: "step-move-y-plus" });
    await openEditor([{ locked: true }]);
    const before = JSON.stringify(bodies());
    await press("F9");
    await press("F8");
    await deselect();
    await press("F9");
    await press("F8");
    expect(JSON.stringify(bodies())).toBe(before);
  });

  it("turns and slides the view with the selection kept, and moves no body", async () => {
    F9("step-view-orbit-left", { F8: "step-view-pan-up" });
    await openEditor([{}]);
    const orbit = vi.spyOn(window as Required<Window>, "layerlingOrbitView");
    const pan = vi.spyOn(window as Required<Window>, "layerlingPanView");
    const before = JSON.stringify(bodies());
    await press("F9");
    await press("F8");
    expect(orbit).toHaveBeenCalledWith(15, 0);
    expect(pan).toHaveBeenCalledWith(0, 0.1);
    expect(selection()).toEqual(["part0"]);
    expect(JSON.stringify(bodies())).toBe(before);
  });
});
