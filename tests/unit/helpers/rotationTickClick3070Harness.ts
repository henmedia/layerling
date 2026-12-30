import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, beforeAll, vi } from "vitest";
import { quaternionForShape } from "@/lib/geometryRotation";
import { horizontalPlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

export const VIEW = { width: 1200, height: 800 };

export const ARROWS = { X: "rotate-left", Y: "rotate-right", Z: "rotate-bottom" } as const;
export type Arrow = keyof typeof ARROWS;

export type RotationTickHarness = {
  openEditor: (parts: Partial<WorkplaneShape>[], options?: { workplane?: PlacementWorkplane; workspace?: Partial<WorkplaneWorkspaceSettings> }) => Promise<void>;
  close: () => Promise<void>;
  bodies: () => WorkplaneShape[];
  container: () => HTMLDivElement;
  arrow: (name: Arrow) => HTMLButtonElement;
  input: () => HTMLInputElement | null;
  openBox: (name: Arrow) => Promise<void>;
  target: (degrees: number) => SVGPathElement;
  fire: (node: Element, type: string, more?: PointerEventInit) => Promise<void>;
  clickTick: (degrees: number) => Promise<number>;
  typeAngle: (value: number) => Promise<void>;
  wait: (ms?: number) => Promise<void>;
  place: (body: WorkplaneShape) => number[];
  undo: () => Promise<void>;
};

export function setupRotationTickHarness(seen: { view: unknown }): RotationTickHarness {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

  let root: Root | null = null;
  let containerEl: HTMLDivElement | null = null;
  const wait = (ms = 60) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });

  vi.setConfig({ testTimeout: 60000 });
  beforeAll(async () => {
    await import("@/components/LayerlingEditor");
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
    vi.stubGlobal("fetch", async () => { throw new Error("offline"); });
  }, 240000);
  afterAll(async () => {
    await act(async () => root?.unmount());
    root = null;
    containerEl?.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const openEditor = async (parts: Partial<WorkplaneShape>[], { workplane, workspace }: { workplane?: PlacementWorkplane; workspace?: Partial<WorkplaneWorkspaceSettings> } = {}) => {
    const { LayerlingEditor } = await import("@/components/LayerlingEditor");
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const { editorHistoryEntry } = await import("@/lib/editorHistory");
    vi.stubGlobal("fetch", async () => { throw new Error("offline"); });
    const made = parts.map((more, index) => canonicalizeShape({ id: `part${index}`, kind: "box", name: "Box", color: "#ff8800", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 30, height: 20, rotation: 0, ...more } as WorkplaneShape));
    containerEl = document.createElement("div");
    document.body.appendChild(containerEl);
    root = createRoot(containerEl);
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
  };

  const arrow = (name: Arrow) => containerEl!.querySelector<HTMLButtonElement>(`.rotate-handle[data-handle-key="${ARROWS[name]}"]`)!;
  const input = () => containerEl!.querySelector<HTMLInputElement>(".rotation-edit input");
  const openBox = async (name: Arrow) => { await act(async () => arrow(name).click()); };
  const target = (degrees: number) => containerEl!.querySelector<SVGPathElement>(`.rotation-tick-target[data-tick="${degrees}"]`)!;
  const fire = async (node: Element, type: string, more: PointerEventInit = {}) => {
    await act(async () => { node.dispatchEvent(new (type.startsWith("pointer") ? PointerEvent : MouseEvent)(type, { bubbles: true, cancelable: true, button: 0, isPrimary: true, ...more })); });
  };
  const clickTick = async (degrees: number) => {
    await fire(target(degrees), "pointerover");
    const label = containerEl!.querySelector(".rotation-readout.tick")?.textContent ?? "";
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
  const close = async () => { await act(async () => root?.unmount()); root = null; containerEl?.remove(); };
  const place = (body: WorkplaneShape) => [...quaternionForShape(body).toArray(), body.x, body.z, body.elevation ?? 0];
  const undo = async () => {
    await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "z", code: "KeyZ", ctrlKey: true, bubbles: true, cancelable: true })); });
    await wait(150);
  };

  return {
    openEditor,
    close,
    bodies: () => (seen.view as { shapes: WorkplaneShape[] }).shapes,
    container: () => containerEl!,
    arrow,
    input,
    openBox,
    target,
    fire,
    clickTick,
    typeAngle,
    wait,
    place,
    undo,
  };
}
