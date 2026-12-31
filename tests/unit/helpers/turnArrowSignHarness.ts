import * as THREE from "three";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, expect, vi } from "vitest";
import { quaternionForShape } from "@/lib/geometryRotation";
import { horizontalPlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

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
export const bodies = () => (seen.view as { shapes: WorkplaneShape[] }).shapes;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

export function setupTurnArrowSignTest() {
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
}

export async function unmountEditor() {
  await act(async () => root!.unmount());
  container!.remove();
}

const wait = (ms = 60) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });

export async function openEditor(parts: Partial<WorkplaneShape>[], { workplane, workspace }: { workplane?: PlacementWorkplane; workspace?: Partial<WorkplaneWorkspaceSettings> } = {}) {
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
export type Arrow = keyof typeof ARROWS;
const arrow = (name: Arrow) => container!.querySelector<HTMLButtonElement>(`.rotate-handle[data-handle-key="${ARROWS[name]}"]`)!;

/** What the panel says for a turn. */
export const field = (name: Arrow) => {
  const header = container!.querySelector<HTMLButtonElement>('.property-card.collapsed > .property-card-header[data-linked-card="rotation"]');
  if (header) act(() => header.click());
  return Number(container!.querySelector<HTMLInputElement>(`.range-property[data-property="rotate${name}"] .range-value-control input`)!.value);
};
export const fields = () => (["X", "Y", "Z"] as const).map(field);

/** Opens the box at an arrow and gives the number it starts with. */
const openBox = async (name: Arrow) => {
  await act(async () => arrow(name).click());
  return container!.querySelector<HTMLInputElement>(".rotation-edit input")!.value;
};

export const type = async (name: Arrow, value: string | null) => {
  const start = await openBox(name);
  const input = container!.querySelector<HTMLInputElement>(".rotation-edit input")!;
  if (value !== null) {
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
  await act(async () => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
  await wait();
  return start;
};

/** The turn between two states of a body, as an angle about an axis in degrees. */
export function turnAbout(before: WorkplaneShape, after: WorkplaneShape, axis: THREE.Vector3) {
  const delta = quaternionForShape(after).multiply(quaternionForShape(before).invert());
  if (delta.w < 0) delta.set(-delta.x, -delta.y, -delta.z, -delta.w);
  const angle = THREE.MathUtils.radToDeg(2 * Math.acos(Math.min(1, delta.w)));
  const about = new THREE.Vector3(delta.x, delta.y, delta.z).normalize();
  expect(Math.abs(about.dot(axis)), "it turns about that axis").toBeGreaterThan(0.99999);
  return angle * Math.sign(about.dot(axis));
}

/** Where the user's X, Y and Z point inside: Y runs towards the back, against the inside z. */
export const TOWARDS = { X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 0, -1), Z: new THREE.Vector3(0, 1, 0) };

/** Drags an arrow by some pixels, with wheel notches while it is held, and gives the angle shown at each step. */
export async function drag(name: Arrow, by: [number, number], notches = 0, shiftKey = false) {
  const handle = arrow(name);
  const at = { x: parseFloat(handle.style.getPropertyValue("--overlay-x")), y: parseFloat(handle.style.getPropertyValue("--overlay-y")) };
  const send = (type: string, x: number, y: number, buttons: number) => act(async () => {
    arrow(name).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", isPrimary: true, button: type === "pointermove" ? -1 : 0, buttons, clientX: x, clientY: y, shiftKey }));
  });
  const label = () => Number(container!.querySelector(".rotation-readout")!.textContent!.replace("°", ""));
  await send("pointerdown", at.x, at.y, 1);
  const pressed = label();
  await send("pointermove", at.x + by[0] / 2, at.y + by[1] / 2, 1);
  await send("pointermove", at.x + by[0], at.y + by[1], 1);
  const pulled = label();
  for (let notch = 0; notch < notches; notch += 1) {
    await act(async () => { container!.querySelector("canvas")!.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: -100, clientX: at.x + by[0], clientY: at.y + by[1] })); });
  }
  const wheeled = label();
  await send("pointerup", at.x + by[0], at.y + by[1], 0);
  await wait();
  return { pressed, pulled, wheeled };
}

export const SIDE_FACE: PlacementWorkplane = { ...horizontalPlacementWorkplane(), origin: { x: 20, y: 10, z: 0 }, normal: { x: 1, y: 0, z: 0 }, xAxis: { x: 0, y: 0, z: -1 }, zAxis: { x: 0, y: -1, z: 0 } };
