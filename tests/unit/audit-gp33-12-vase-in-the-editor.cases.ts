// The tests of audit-gp33-12-vase-in-the-editor.part1 to part3.test.ts, which share them out (partOfTests.ts) and set the jsdom environment.
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, vi } from "vitest";
import { t } from "@/lib/i18n";
import { itOfPart } from "./partOfTests";
import { projectShapesFingerprint } from "@/lib/editorHistory";
import { buildVaseBody, type VaseBodyWorkerRequest } from "@/lib/vaseBody";
import type { WorkplaneNote, WorkplaneShape } from "@/types/layerling";

/*
 * The real editor, with its view replaced by the settings panel alone, on a page that keeps the design, with a file on
 * the server or in the browser alone. While a value of a vase is held the view shows it at a coarse step; what is stored,
 * sent, copied or a step to undo never has one, and what was set last is there afterwards.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type Packed = { shapes: WorkplaneShape[]; notes: WorkplaneNote[]; history: { shapes: WorkplaneShape[]; notes?: WorkplaneNote[] }[] };
type ViewProps = { shapes: WorkplaneShape[]; selectedIds: string[]; onSelectShape: (id: string) => void; onVaseAccessories?: () => void; onVaseAssembled?: () => void; onUpdateShape: (id: string, patch: object) => void; onInteractionActiveChange: (active: boolean) => void; shapeInDesign?: WorkplaneShape };
const seen = vi.hoisted(() => ({ packed: [] as unknown[], view: null as unknown, drawn: [] as unknown[] }));
const packed = seen.packed as Packed[];

vi.mock("@/lib/lylProject", async (original) => ({
  ...(await original<object>()),
  exportLylProject: async (project: unknown) => {
    seen.packed.push(project);
    return new Uint8Array([1]);
  },
}));
vi.mock("@/components/WorkplaneViewport", async (original) => {
  const { ShapeInspector } = await import("@/components/workplane/ShapeInspector");
  const { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } = await import("@/lib/workplaneSettings");
  const real = await original<typeof import("@/components/WorkplaneViewport")>();
  return {
    ...real,
    WorkplaneViewport: (props: ViewProps) => {
      seen.view = props;
      if (seen.drawn.at(-1) !== props.shapes) seen.drawn.push(props.shapes);
      const shape = props.shapes.find((entry) => props.selectedIds.length === 1 && entry.id === props.selectedIds[0]);
      // As the real view hands them to its panel (pinned in audit-gp33-12-vase-editor-calls.test.ts).
      const inDesign = props.shapeInDesign ?? shape;
      return shape && inDesign ? createElement(ShapeInspector, {
        shape: inDesign,
        snap: DEFAULT_SNAP_GRID,
        snapOpen: false,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onUpdate: (patch: Partial<WorkplaneShape>, options) => props.onUpdateShape(shape.id, real.patchFromInspector(inDesign, patch, options, false, null)),
        onSnapChange: () => {},
        onSnapOpenChange: () => {},
        onInteractionActiveChange: props.onInteractionActiveChange,
        onVaseAccessories: props.onVaseAccessories,
        onVaseAssembled: props.onVaseAssembled,
      }) : null;
    },
  };
});

/** A worker that answers when the test lets it. */
class HeldWorker {
  static held: Array<() => void> = [];
  static alive = 0;
  static posted = 0;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  private gone = false;
  private vase = false;
  postMessage(request: VaseBodyWorkerRequest) {
    if (!("settings" in request)) return;
    if (!this.vase) HeldWorker.alive += 1;
    this.vase = true;
    HeldWorker.posted += 1;
    HeldWorker.held.push(() => {
      if (!this.gone) this.onmessage?.({ data: { requestId: request.requestId, body: buildVaseBody(request.settings) } });
    });
  }
  addEventListener() {}
  removeEventListener() {}
  terminate() {
    if (this.vase && !this.gone) HeldWorker.alive -= 1;
    this.gone = true;
  }
}

/** The real one: the tests' clock stands still. */
const laterForReal = setImmediate;
const PICTURE = `data:image/png;base64,${"A".repeat(200)}`;
let root: Root | null = null;
let container: HTMLDivElement | null = null;
const it = itOfPart([1, 29, 57]);
vi.setConfig({ testTimeout: 60000 });

// One clock for all tests: the vase's module remembers when it showed a step last.
beforeAll(async () => {
  // The first load of the editor takes its time on a busy machine, which is not the first test's.
  await import("@/components/LayerlingEditor");
  vi.useFakeTimers();
}, 180000);
afterAll(() => { vi.useRealTimers(); });
beforeEach(() => {
  vi.stubGlobal("Worker", HeldWorker);
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  URL.createObjectURL ??= () => "blob:test";
  URL.revokeObjectURL ??= () => {};
  packed.length = 0;
  seen.drawn.length = 0;
  localStorage.removeItem("layerling.clipboard");
  HeldWorker.held = [];
  HeldWorker.alive = 0;
  HeldWorker.posted = 0;
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  root = null;
  await settle(1000);
  vi.unstubAllGlobals();
});

const settle = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
async function answerAll() {
  for (let round = 0; round < 40 && HeldWorker.held.length; round += 1) {
    const reply = HeldWorker.held.shift()!;
    await act(async () => reply());
    await settle(1);
  }
}
const row = (name: string) => [...container!.querySelectorAll<HTMLLabelElement>("label.range-property")].find((entry) => entry.querySelector(".range-property-name")?.textContent === name)!;
const slider = () => row("Corners").querySelector<HTMLInputElement>('input[type="range"]')!;
const number = () => row("Corners").querySelector<HTMLInputElement>('input[type="text"]')!;
function pointer(type: string, target: EventTarget = slider()) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, "pointerId", { value: 1 });
  act(() => { target.dispatchEvent(event); });
}
function setValue(input: HTMLInputElement | HTMLSelectElement, value: string, type: "input" | "change") {
  const proto = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event(type, { bubbles: true }));
  });
}
const slideTo = (corners: number) => setValue(slider(), String(corners), "input");
/** Takes hold of the slider, and a coarse step of the vase is shown. */
async function drag(corners: number) {
  pointer("pointerdown");
  slideTo(corners);
  await answerAll();
  await settle(400);
}
/** The rim edge chosen from its list: nothing is held, its body is being built. */
function chooseRoundRim() {
  setValue([...container!.querySelectorAll("select")].find((entry) => [...entry.options].map((option) => option.value).join() === "gerade,rund,fase")!, "rund", "change");
}
const letGo = () => pointer("pointerup");
const note = (id: string): WorkplaneNote => ({ id, text: `${id} of the other computer`, x: 0, y: 0, z: 0 });

/** Built once for all tests, by how far the vase is turned. */
const framesOf = new Map<number, Map<number, { width: number; depth: number }>>();
/** The page with the editor: one vase with six corners, turned, so a coarse body's frame is another one. */
async function openPage(onServer = true) {
  const twist = 33;
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { makeShapeFromAsset, toolbarShapeAssets } = await import("@/lib/shapeCatalog");
  const { normalizeVaseSettings } = await import("@/lib/vaseSettings");
  const { releaseIdleVaseWorker, vaseShapePatch } = await import("@/lib/vaseShape");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const { serverDesignParts } = await import("@/lib/serverDesignParts");
  const { vaseStepsUnderWay, vasesWaiting, vaseBeingDragged } = await import("@/lib/vaseDraft");
  const made = makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "vase")!, { x: 0, z: 0 }) as WorkplaneShape;
  const vase = (sides: number) => normalizeVaseSettings({ ...made.vase, quality: "standard", section: "vieleck", polySides: sides, twist });
  const start = canonicalizeShape({ ...made, id: "vase-1", vase: vase(6), ...vaseShapePatch(made, vase(6)) });
  /** The frame of the vase with these corners in its own detail. */
  const frames = framesOf.get(twist) ?? new Map([6, 7, 8, 9].map((sides) => {
    return [sides, vaseShapePatch(start, vase(sides))];
  }));
  framesOf.set(twist, frames);
  // Built for the comparison only: the editor starts without them, and its bodies take the worker's time.
  releaseIdleVaseWorker();
  const stateOf = (shapes: WorkplaneShape[], notes: WorkplaneNote[] = []) => ({
    shapes,
    history: [editorHistoryEntry(shapes, [], notes, horizontalPlacementWorkplane())],
    historyIndex: 0,
    attachments: [],
    assets: [],
  });
  const server = serverDesignParts();
  const page = { entry: stateOf([start]) as ReturnType<typeof stateOf>, stored: [] as WorkplaneShape[][], sent: [] as Packed[], keptBeside: [] as WorkplaneShape[][] };
  let render: () => void = () => {};
  server.came(page.entry);
  (window as unknown as { layerlingCaptureCanvasAsync: () => Promise<string> }).layerlingCaptureCanvasAsync = () => Promise.resolve(PICTURE);
  function Page() {
    const [revision, setRevision] = useState(1);
    render = () => setRevision((count) => count + 1);
    return createElement(LayerlingEditor, {
      projectId: "p1",
      projectName: "Vase",
      projectRevision: revision,
      ...(onServer ? { serverFileName: "Vase.lyl", serverParts: server } : {}),
      initialShapes: page.entry.shapes,
      initialHistory: page.entry.history,
      initialHistoryIndex: page.entry.historyIndex,
      initialAttachments: page.entry.attachments,
      initialAssets: page.entry.assets,
      onHome: () => {},
      onKeepOwnVersion: ({ shapes }: { shapes: WorkplaneShape[] }) => { page.keptBeside.push(shapes); },
      onProjectShapesChange: (snapshot: never) => {
        page.entry = snapshot;
        page.stored.push((snapshot as { shapes: WorkplaneShape[] }).shapes);
        render();
      },
      onSaveSharedProject: async ({ packed: parts }: { packed: Parameters<typeof server.sent>[0] }) => {
        if (server.outdated(parts as never)) throw Object.assign(new Error("outdated"), { outdated: true });
        page.sent.push(packed.at(-1)!);
        server.sent(parts);
        return "";
      },
    } as never);
  }
  const view = () => seen.view as ViewProps;
  const open = async () => {
    container?.remove();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root!.render(createElement(Page)));
    await settle(500);
    act(() => view().onSelectShape("vase-1"));
  };
  await open();
  const look = (shape: WorkplaneShape) => {
    const sides = shape.vase!.polySides;
    const frame = frames.get(sides)!;
    return `${sides}${Math.hypot(shape.width - frame.width, shape.depth! - frame.depth) < 0.003 ? "" : " coarse"}${shape.vase!.rimEdge === "rund" ? " round" : ""}`;
  };
  const looks = (states: WorkplaneShape[][]) => [...new Set(states.flat().filter((shape) => shape.vase).map(look))].sort();
  return {
    page,
    server,
    start,
    open,
    look,
    /** The vase as the view draws it: its corners, and whether its frame is a coarse body's. */
    now: () => look(view().shapes[0]),
    /** What the view drew, one after the other, since `from`. */
    drawn: (from = 0) => (seen.drawn.slice(from) as WorkplaneShape[][]).map((shapes) => look(shapes[0])).filter((entry, index, all) => entry !== all[index - 1]),
    corners: () => slider().value,
    steps: () => page.entry.history.map((step) => `${look(step.shapes[0])}${step.notes?.length ? ` +${step.notes.length}` : ""}`),
    kept: () => looks(page.stored),
    sent: () => page.sent.map((project) => `${look(project.shapes[0])}${project.notes.length ? ` +${project.notes.length}` : ""}`),
    /** Every vase that left the scene: stored, packed for a file or the server, a step to undo, or copied. */
    everywhere: () => looks([
      ...page.stored,
      ...page.entry.history.map((step) => step.shapes),
      ...packed.flatMap((project) => [project.shapes, ...project.history.map((step) => step.shapes)]),
      (JSON.parse(localStorage.getItem("layerling.clipboard") ?? "{}") as { shapes?: WorkplaneShape[] }).shapes ?? [],
    ]),
    busy: () => vaseBeingDragged() || vaseStepsUnderWay() || vasesWaiting(),
    /** Another computer wrote the file, and it is opened again here. */
    comes: (shapes: WorkplaneShape[], notes: WorkplaneNote[] = []) => {
      page.entry = stateOf(shapes, notes);
      server.came(page.entry);
      act(render);
    },
    select: (id: string) => act(() => view().onSelectShape(id)),
    update: (patch: object) => act(() => view().onUpdateShape("vase-1", patch)),
    escape: () => act(() => (view() as unknown as { onCancelInteraction: () => void }).onCancelInteraction()),
  };
}
/** Everything asked for is built, and the pauses before the page and the server get it are over. */
async function finish() {
  await answerAll();
  await settle(1000);
  await answerAll();
  await settle(9000);
}

/** A value in use in its field, at a coarse step: seven corners. */
async function stepInField() {
  act(() => number().focus());
  act(() => { number().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true })); });
  await answerAll();
  await settle(400);
}
const press = (label: string) => container!.querySelector<HTMLButtonElement>(`button[aria-label^="${label}"]`)!.click();
const WAYS: Record<string, () => void> = {
  "save now": () => { window.dispatchEvent(new Event("layerling:save-now")); },
  hidden: () => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    delete (document as { visibilityState?: unknown }).visibilityState;
  },
  pagehide: () => { window.dispatchEvent(new Event("pagehide")); },
  Home: () => press(t("editor.homeDashboard")),
  close: () => {
    root?.unmount();
    root = null;
  },
};
const PLACES = [["with a file on the server", true], ["in the browser alone", false]] as const;

describe.each(PLACES)("Audit gp33-12: a vase whose value is held, in the editor, a design %s", (_, onServer) => {
  it("only the view shows the coarse steps; the design changes once, and the view never goes back to the vase before", async () => {
    const it = await openPage(onServer);
    const from = seen.drawn.length - 1;
    await drag(7);
    expect([it.now(), it.corners()]).toEqual(["7 coarse", "7"]);
    await settle(6000);
    expect([it.kept(), packed.length]).toEqual([[], 0]);
    slideTo(8);
    letGo();
    // The answer comes on its own, as from a worker, not inside an act: React draws when it does in a browser.
    const environment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    environment.IS_REACT_ACT_ENVIRONMENT = false;
    while (HeldWorker.held.length) {
      HeldWorker.held.shift()!();
      for (let turn = 0; turn < 10; turn += 1) await new Promise((resolve) => laterForReal(resolve));
    }
    environment.IS_REACT_ACT_ENVIRONMENT = true;
    expect(it.drawn(from)).toEqual(["6", "7 coarse", "8"]);
    await finish();
    expect([it.kept(), it.steps(), it.everywhere(), it.busy()]).toEqual([["8"], ["6", "8"], ["6", "8"], false]);
    expect(it.sent()).toEqual(onServer ? ["8"] : []);
  });

  it("taken back with Escape: the view, the panel and the design as before, nothing stored", async () => {
    const it = await openPage(onServer);
    await drag(7);
    it.escape();
    expect([it.now(), it.corners(), it.busy()]).toEqual(["6", "6", false]);
    letGo();
    await finish();
    expect([it.now(), it.kept().filter((state) => state !== "6"), it.steps(), it.busy()]).toEqual(["6", [], ["6"], false]);
  });

  it.each(Object.keys(WAYS).flatMap((way) => ["a field in use", "a slider let go of", "a choice"].map((what) => [way, what])))("%s, with %s and the worker silent: stored at once, in its own detail", async (way, what) => {
    const it = await openPage(onServer);
    if (what === "a field in use") await stepInField();
    else if (what === "a choice") chooseRoundRim();
    else {
      await drag(7);
      letGo();
    }
    const posted = HeldWorker.posted;
    act(() => WAYS[way]());
    const now = what === "a choice" ? "6 round" : "7";
    expect([it.kept(), it.steps(), it.busy(), HeldWorker.posted - posted]).toEqual([[now], ["6", now], false, 0]);
    if (way === "close") {
      expect(HeldWorker.alive).toBe(0);
      await settle(6000);
      expect(it.sent()).toEqual(onServer ? [now] : []);
      await it.open();
    }
    expect(it.now()).toBe(now);
    await finish();
    expect([it.now(), it.kept(), it.steps()]).toEqual([now, [now], ["6", now]]);
    expect([...new Set(it.sent())]).toEqual(onServer ? [now] : []);
  });

  it.each(["Diameter", "Height"].flatMap((name) => ["pressed", "reached with Tab"].map((how) => [name, how])))("Corners in use, then the field %s %s and left again, nothing typed: the coarse body's size does not come into the design", async (name, how) => {
    const it = await openPage(onServer);
    await stepInField();
    expect(it.now()).toBe("7 coarse");
    const field = row(name).querySelector<HTMLInputElement>('input[type="text"]')!;
    if (how === "pressed") pointer("pointerdown", field);
    else act(() => { number().dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true })); });
    act(() => field.focus());
    if (how === "pressed") act(() => { field.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 })); });
    await answerAll();
    await settle(400);
    act(() => field.blur());
    await finish();
    expect([it.now(), it.everywhere(), it.steps(), it.busy()]).toEqual(["7", ["6", "7"], ["6", "7"], false]);
  });

  it.each(["a slider let go of", "a choice", "a field never left"])("a worker that never answers, after %s: the vase is built here, and the panel shows what the design has", async (what) => {
    const it = await openPage(onServer);
    if (what === "a choice") chooseRoundRim();
    else if (what === "a field never left") await stepInField();
    else {
      await drag(7);
      letGo();
    }
    HeldWorker.held = [];
    await settle(what === "a field never left" ? 28500 : 8500);
    const now = what === "a choice" ? "6 round" : "7";
    expect([it.now(), it.corners(), it.steps(), it.busy()]).toEqual([now, now[0], ["6", now], false]);
  });

  // What of the editor a random order meets; each is what a person, the page or the worker does.
  it.each([1, 2, 3, 4, 5, 6])("random orders (%i): nothing coarse leaves the view, and the last value asked for is there", async (seed) => {
    let state = seed * 7919 + (onServer ? 1 : 0);
    const random = (below: number) => (state = (state * 1103515245 + 12345) % 2147483648) % 4096 % below;
    const it = await openPage(onServer);
    let down = false;
    // What the design has to end with; null where something has taken a value back.
    let asked: string | null = "6";
    const orders: Record<string, () => unknown> = {
      hold: () => { if (!down) pointer("pointerdown"); down = true; },
      slide: () => {
        if (!down) return;
        const corners = String(6 + random(4));
        slideTo(Number(corners));
        if (asked !== null) asked = corners;
      },
      release: () => { if (down) letGo(); down = false; },
      answer: () => act(async () => HeldWorker.held.shift()?.()),
      answers: answerAll,
      wait: () => settle([50, 400, 2500][random(3)]),
      paint: () => it.update({ color: random(2) ? "#ff0000" : "#00ff00" }),
      copy: () => act(() => press(t("editor.tool.copy"))),
      undo: () => { asked = null; act(() => press(t("editor.tool.undo"))); },
      escape: () => { asked = null; it.escape(); },
      save: () => act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true, cancelable: true })); }),
      "save now": () => act(WAYS["save now"]),
      hidden: () => act(WAYS.hidden),
      ...(onServer ? { note: () => it.comes(it.page.entry.shapes, [note("n1")]) } : {}),
    };
    const names = Object.keys(orders);
    const done: string[] = [];
    for (let count = 0; count < 40; count += 1) {
      // Taking something back is rarer, or no order would say what the end has to be.
      const name = count < 4 ? ["hold", "slide", "answers", "wait"][count] : names[random(names.length)];
      if ((name === "undo" || name === "escape") && random(3)) continue;
      done.push(name);
      await orders[name]();
      expect(it.everywhere().filter((entry) => entry.includes("coarse")), done.join(", ")).toEqual([]);
    }
    if (down) letGo();
    await finish();
    expect([it.busy(), it.everywhere().filter((entry) => entry.includes("coarse")), it.corners()], done.join(", ")).toEqual([false, [], it.now()]);
    expect(it.look(it.page.entry.shapes[0]), done.join(", ")).toBe(it.now());
    if (asked !== null) expect(it.now(), done.join(", ")).toBe(asked);
  });
});

describe("Audit gp33-12: what else meets a vase whose value is held", () => {
  it.each(["editor.tool.copy", "editor.tool.duplicate"] as const)("a button of the toolbar that does not take the focus, as in Safari (%s): what it takes has the last value", async (tool) => {
    const it = await openPage();
    await stepInField();
    act(() => press(t(tool)));
    const taken = tool === "editor.tool.copy" ? JSON.parse(localStorage.getItem("layerling.clipboard")!).shapes[0] : (seen.view as ViewProps).shapes[1];
    expect([it.now(), it.look(taken)]).toEqual(["7", "7"]);
    await finish();
    expect(it.steps()).toEqual(tool === "editor.tool.copy" ? ["6", "7"] : ["6", "7", "7"]);
  });

  it.each(["outliner.lock", "contextMenu.lockShape"] as const)("a button of the panel that is none of the vase's (%s): it finds the last value", async (button) => {
    const it = await openPage();
    await stepInField();
    act(() => container!.querySelector<HTMLButtonElement>(`.shape-inspector button[aria-label="${t(button)}"]`)!.click());
    const [vase] = (seen.view as ViewProps).shapes;
    expect([it.now(), Boolean(vase.locked || vase.shapeLocked)]).toEqual(["7", true]);
  });

  it.each(["inspector.vasePartsMake", "vase.partsAssemble"] as const)("the vase's parts made with a value in use (%s): they are made for the last value", async (button) => {
    const it = await openPage();
    it.update({ vase: { ...it.start.vase!, saucerMode: "schale" } });
    await finish();
    await stepInField();
    const find = () => [...container!.querySelectorAll<HTMLButtonElement>(".shape-inspector button")].find((entry) => entry.textContent === t(button));
    if (!find()) act(() => container!.querySelector<HTMLButtonElement>('[aria-controls="vase-parts-vase-1"]')!.click());
    expect(it.now()).toBe("7 coarse");
    act(() => find()!.click());
    expect([it.now(), (seen.view as ViewProps).shapes.length > 1, it.busy()]).toEqual(["7", true, false]);
  });

  // A press without a click in the vase's field, then what the browser sends for a click on Lock.
  it.each([
    ["the field pressed with the mouse, Lock with a finger", [["pointerdown", "field", 0], ["mousedown", "field", 0], ["pointerdown", "lock", 0]]],
    ["the right button pressed in the vase's field meanwhile", [["pointerdown", "lock", 0], ["mousedown", "lock", 0], ["mousedown", "field", 2]]],
    ["another finger put down in the vase's field meanwhile", [["pointerdown", "lock", 0], ["pointerdown", "field", 0]]],
  ] as const)("a click on Lock, %s: it finds the last value", async (_, events) => {
    const it = await openPage();
    await stepInField();
    const lock = container!.querySelector(`.shape-inspector button[aria-label="${t("outliner.lock")}"]`)!;
    for (const [type, where, button] of [...events, ["click", "lock", 0]] as const) {
      act(() => { (where === "lock" ? lock : number()).dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, detail: 1, button })); });
    }
    expect([it.now(), Boolean((seen.view as ViewProps).shapes[0].locked)]).toEqual(["7", true]);
  });

  /** The panel's own sliders, by the name of their row. */
  const rowSlider = (name: string) => row(name).querySelector<HTMLInputElement>('input[type="range"]')!;

  it.each([true, false])("a value in use in its field, then the Diameter slider dragged, the field losing the focus with the press: %s", async (blurs) => {
    const it = await openPage();
    await stepInField();
    pointer("pointerdown", rowSlider("Diameter"));
    if (blurs) act(() => number().blur());
    expect(it.now()).toBe("7");
    for (const size of ["100", "105"]) {
      setValue(rowSlider("Diameter"), size, "input");
      await answerAll();
      await settle(400);
    }
    pointer("pointerup", rowSlider("Diameter"));
    if (!blurs) act(() => number().blur());
    await finish();
    const [vase] = it.page.entry.shapes;
    const frame = framesOf.get(33)!.get(7)!;
    expect([vase.vase!.polySides, it.page.entry.history.length, it.busy()]).toEqual([7, 3, false]);
    expect(Math.max(vase.width, vase.depth!)).toBeCloseTo(105, 3);
    expect(vase.width / vase.depth!).toBeCloseTo(frame.width / frame.depth, 4);
  });

  it.each(["outliner-drag-handle", "scrubbable"])("a press on what a drag begins with (%s): a value in use counts first", async (name) => {
    const it = await openPage();
    await stepInField();
    const handle = container!.appendChild(document.createElement("span"));
    handle.className = name;
    pointer("pointerdown", handle);
    expect([it.now(), it.busy()]).toEqual(["7", false]);
  });

  it("a tilted vase dragged over several values and back rests on the plate as one set to that value at once", async () => {
    const heights: number[] = [];
    for (const values of [[7], [7, 8, 7]]) {
      const it = await openPage();
      it.update({ rotationX: 30 });
      await finish();
      pointer("pointerdown");
      for (const value of values) {
        slideTo(value);
        await answerAll();
        if (values.length > 1) await settle(400);
      }
      letGo();
      await finish();
      expect(it.now()).toBe("7");
      heights.push(it.page.entry.shapes[0].elevation ?? 0);
      act(() => WAYS.close());
    }
    expect(heights[1]).toBeCloseTo(heights[0], 6);
  });

  it("a slider of the vase dragged while a field of it keeps the focus, as in Safari: over with the slider", async () => {
    const it = await openPage();
    act(() => number().focus());
    const twist = rowSlider("Twist (°)");
    pointer("pointerdown", twist);
    setValue(twist, "45", "input");
    await answerAll();
    await settle(400);
    pointer("pointerup", twist);
    await answerAll();
    await settle(1000);
    expect([it.busy(), it.page.entry.shapes[0].vase!.twist]).toEqual([false, 45]);
  });

  it("a slider let go of outside the panel: its body stays with the worker", async () => {
    const it = await openPage();
    await drag(7);
    letGo();
    act(() => { container!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 })); });
    expect([it.now(), it.busy()]).toEqual(["7 coarse", true]);
    await finish();
    expect([it.now(), it.steps()]).toEqual(["7", ["6", "7"]]);
  });

  it("another shape selected with the slider held: one step of the vase it was for, in its own detail", async () => {
    const it = await openPage();
    await drag(7);
    it.select("");
    await finish();
    expect([it.now(), it.steps(), it.busy()]).toEqual(["7", ["6", "7"], false]);
  });

  it.each([true, false])("a save by hand; the slider still held: %s", async (held) => {
    const it = await openPage();
    await drag(7);
    if (!held) letGo();
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true, cancelable: true })); });
    await settle(50);
    // Refused as during any drag; one let go of is finished and goes along.
    expect([packed.length > 0, it.everywhere()]).toEqual([!held, held ? ["6"] : ["6", "7"]]);
    if (held) letGo();
    await finish();
    expect([it.now(), it.busy()]).toEqual(["7", false]);
  });

  it.each(["the slider held", "a choice being built"])("a state from the server with a note, %s: both are there", async (what) => {
    const it = await openPage();
    if (what === "the slider held") await drag(7);
    else chooseRoundRim();
    it.comes([it.start], [note("n1")]);
    if (what === "the slider held") {
      slideTo(8);
      letGo();
    }
    await finish();
    const now = what === "the slider held" ? "8" : "6 round";
    expect([it.now(), it.steps().at(-1), it.sent().at(-1), it.busy()]).toEqual([now, `${now} +1`, `${now} +1`, false]);
  });

  it("the start page asks what the editor holds while a choice is being built: it is in it", async () => {
    const it = await openPage();
    chooseRoundRim();
    let held: { shapes: WorkplaneShape[] } | null | undefined;
    act(() => { held = it.server.holds?.() as typeof held; });
    expect(it.look(held!.shapes[0])).toBe("6 round");
  });

  it.each(["the slider held", "a choice being built"])("a state from the server with other bodies, %s: nothing of the vase comes in over them later", async (what) => {
    const it = await openPage();
    if (what === "the slider held") await drag(7);
    else chooseRoundRim();
    it.comes([{ ...it.start, x: 50 }]);
    if (what === "the slider held") letGo();
    // A choice made is a change of here: a copy of it is kept.
    else expect(it.page.keptBeside.map((shapes) => it.look(shapes[0]))).toEqual(["6 round"]);
    await finish();
    await settle(30000);
    it.select("vase-1");
    expect([it.page.entry.shapes[0].x, (seen.view as ViewProps).shapes[0].x, it.corners(), it.busy(), it.everywhere().filter((entry) => entry.includes("coarse"))]).toEqual([50, 50, it.now(), false, []]);
  });
});
