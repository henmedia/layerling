// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { rotationTicksReachable } from "@/components/workplane/transformOverlayTypes";
import { quaternionForShape } from "@/lib/geometryRotation";
import { horizontalPlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

/*
 * Discussion #3070: with the angle field open at a turn arrow, a click on a tick of the wheel turns the body there, by the
 * same way as the number typed. The real editor with its real view here; only the graphics card is left out.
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

const ARROWS = { X: "rotate-left", Y: "rotate-right", Z: "rotate-bottom" } as const;
type Arrow = keyof typeof ARROWS;
const arrow = (name: Arrow) => container!.querySelector<HTMLButtonElement>(`.rotate-handle[data-handle-key="${ARROWS[name]}"]`)!;
const input = () => container!.querySelector<HTMLInputElement>(".rotation-edit input");
const openBox = async (name: Arrow) => { await act(async () => arrow(name).click()); };
const target = (degrees: number) => container!.querySelector<SVGPathElement>(`.rotation-tick-target[data-tick="${degrees}"]`)!;
const fire = async (node: Element, type: string, more: PointerEventInit = {}) => {
  await act(async () => { node.dispatchEvent(new (type.startsWith("pointer") ? PointerEvent : MouseEvent)(type, { bubbles: true, cancelable: true, button: 0, isPrimary: true, ...more })); });
};
/** A press and let go on a tick, as a mouse does it; what stood beside the tick while it was pointed at. */
const clickTick = async (degrees: number) => {
  await fire(target(degrees), "pointerover");
  const label = container!.querySelector(".rotation-readout.tick")?.textContent ?? "";
  for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) await fire(target(degrees), type);
  await wait();
  return Number(label.replace("°", ""));
};
const typeAngle = async (value: number) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input()!, String(value));
    input()!.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => { input()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
  await wait();
};
const close = async () => { await act(async () => root?.unmount()); root = null; container?.remove(); };
const place = (body: WorkplaneShape) => [...quaternionForShape(body).toArray(), body.x, body.z, body.elevation ?? 0];
const undo = async () => {
  await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "z", code: "KeyZ", ctrlKey: true, bubbles: true, cancelable: true })); });
  await wait(150);
};

const CASES: [string, Partial<WorkplaneShape>[], Parameters<typeof openEditor>[1]?][] = [
  ["a body as it was made", [{}]],
  ["a body turned about up", [{ rotation: 33.37 }]],
  ["a body turned about two axes", [{ rotation: 20, rotationX: 35 }]],
  ["two bodies", [{ x: -40 }, { x: 40, rotation: 15 }]],
  ["arrows on the plate's axes", [{ rotation: 20, rotationX: 35 }], { workspace: { rotationArrowsOnPlate: true } }],
];

describe("a click on a tick of the turn wheel (Discussion #3070)", () => {
  for (const [what, parts, options] of CASES) {
    for (const name of ["X", "Y", "Z"] as const) {
      it(`turns ${what} as the typed number does, arrow ${name}`, async () => {
        for (const tick of [45, 292.5]) {
          await openEditor(parts, options);
          await openBox(name);
          const base = Number(input()!.value);
          const before = bodies().map(place);
          const turn = await clickTick(tick);
          expect(Math.abs(turn)).toBe(tick === 45 ? 45 : 67.5);
          expect(input()).toBeNull();
          const clicked = bodies().map(place);
          expect(clicked).not.toEqual(before);
          await close();
          await openEditor(parts, options);
          await openBox(name);
          await typeAngle(base + turn);
          bodies().map(place).forEach((typed, body) => typed.forEach((value, at) => expect(clicked[body][at]).toBeCloseTo(value, 3)));
          await close();
        }
      });
    }
  }

  it("puts the needle on the tick pointed at, and is one step to undo", async () => {
    await openEditor([{ x: -40 }, { x: 40 }]);
    const before = bodies().map(place);
    await openBox("Z");
    await fire(target(90), "pointerover");
    const aimed = container!.querySelector(".rotation-tick.aimed")!;
    const needle = container!.querySelector(".rotation-current-line")!;
    const angle = (line: Element) => Math.atan2(Number(line.getAttribute("y2")), Number(line.getAttribute("x2")));
    expect(angle(needle)).toBeCloseTo(angle(aimed), 6);
    await clickTick(90);
    expect(bodies().map(place)).not.toEqual(before);
    await undo();
    bodies().map(place).forEach((now, body) => now.forEach((value, at) => expect(value).toBeCloseTo(before[body][at], 6)));
  });

  it("drops a number begun in the field, and turns nothing at the zero", async () => {
    await openEditor([{ rotation: 33.37 }]);
    const before = bodies().map(place);
    await openBox("Z");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input()!, "70");
      input()!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await clickTick(0);
    expect(input()).toBeNull();
    expect(bodies().map(place)).toEqual(before);
  });

  const key = (type: string, shiftKey: boolean) => act(async () => { window.dispatchEvent(new KeyboardEvent(type, { key: "Shift", shiftKey })); });

  it("turns to the tick that was pressed when Shift is let go before the click", async () => {
    await openEditor([{}]);
    await openBox("Z");
    await key("keydown", true);
    const pressed = target(11.25);
    await fire(pressed, "pointerdown");
    await fire(pressed, "mousedown");
    await key("keyup", false);
    expect(pressed.isConnected).toBe(true);
    expect(pressed.dataset.tick).toBe("11.25");
    for (const type of ["pointerup", "mouseup", "click"]) await fire(pressed, type);
    await wait();
    const { x, y, z, w } = quaternionForShape(bodies()[0]);
    expect(2 * Math.acos(Math.abs(w)) * 180 / Math.PI).toBeCloseTo(11.25, 2);
    expect(Math.hypot(x, z)).toBeCloseTo(0, 6);
    expect(Math.abs(y)).toBeGreaterThan(0);
  });

  it("turns at a finger's tap that takes the cursor from the field first, and drops the number begun", async () => {
    await openEditor([{}]);
    await openBox("Z");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input()!, "70");
      input()!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const tapped = target(90);
    await fire(tapped, "pointerdown", { pointerType: "touch" });
    await act(async () => input()!.blur());
    await fire(tapped, "pointerup", { pointerType: "touch" });
    await fire(tapped, "click");
    await wait();
    expect(2 * Math.acos(Math.abs(quaternionForShape(bodies()[0]).w)) * 180 / Math.PI).toBeCloseTo(90, 2);
  });

  it("goes on with the field when a pressed tick is let go elsewhere", async () => {
    await openEditor([{}]);
    const before = bodies().map(place);
    await openBox("Z");
    await fire(target(90), "pointerdown");
    await act(async () => input()!.blur());
    await fire(target(180), "pointerup");
    expect(bodies().map(place)).toEqual(before);
    expect(document.activeElement).toBe(input());
    await typeAngle(30);
    expect(2 * Math.acos(Math.abs(quaternionForShape(bodies()[0]).w)) * 180 / Math.PI).toBeCloseTo(30, 2);
  });

  it("holds no press once the window was left, and hears no other finger", async () => {
    await openEditor([{}]);
    const count = () => container!.querySelectorAll(".rotation-tick-target").length;
    await openBox("Z");
    await fire(target(90), "pointerdown", { pointerId: 1 });
    await act(async () => { window.dispatchEvent(new Event("blur")); });
    await key("keydown", true);
    expect(count()).toBe(32);
    const pressed = target(11.25);
    await fire(pressed, "pointerdown", { pointerId: 1 });
    await fire(target(90), "pointerup", { pointerId: 2, isPrimary: false });
    await key("keyup", false);
    expect(pressed.isConnected).toBe(true);
    await fire(pressed, "pointerup", { pointerId: 1 });
    await wait(600);
    // No click came: the finer ticks go, and the field is still there.
    expect(count()).toBe(16);
    expect(input()).not.toBeNull();
  });

  it("applies the number when the cursor went to another field after a press without a click", async () => {
    await openEditor([{}]);
    await openBox("Z");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input()!, "30");
      input()!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const other = document.body.appendChild(document.createElement("input"));
    await fire(target(90), "pointerdown", { pointerId: 1 });
    await act(async () => other.focus());
    await fire(target(90), "pointerup", { pointerId: 1 });
    await wait(600);
    expect(document.activeElement).toBe(other);
    other.remove();
    expect(input()).toBeNull();
    expect(2 * Math.acos(Math.abs(quaternionForShape(bodies()[0]).w)) * 180 / Math.PI).toBeCloseTo(30, 2);
  });

  it("takes no clicks on a wheel seen from its side", () => {
    expect(rotationTicksReachable({ a: 1.5, b: 0, c: 0, d: 0.05 })).toBe(false);
    expect(rotationTicksReachable({ a: 1.5, b: 0, c: 0, d: 0.75 })).toBe(true);
    expect(rotationTicksReachable({ a: 1, b: 0.5, c: 1, d: 0.52 })).toBe(false);
    expect(rotationTicksReachable({ a: 0, b: 0, c: 0, d: 0 })).toBe(false);
  });

  it("offers the finer ticks while Shift is held, and none without the field", async () => {
    await openEditor([{}]);
    const count = () => container!.querySelectorAll(".rotation-tick-target").length;
    expect(count()).toBe(0);
    await openBox("Z");
    expect(count()).toBe(16);
    await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", shiftKey: true })); });
    expect(count()).toBe(32);
    expect(Math.abs(await clickTick(11.25))).toBe(11.25);
    expect(count()).toBe(0);
  });
});
