// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VaseDrawingWindow } from "@/components/workplane/VaseDrawingWindow";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { buildVaseBody, type VaseBodyWorkerRequest } from "@/lib/vaseBody";
import { useVaseSteps } from "@/lib/vaseDraft";
import { vaseDraftBuild } from "@/lib/vaseSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

/**
 * The end of a drag in the vase drawing window (Discussion #2232): the vase in its own detail is built on the worker,
 * not on the thread the editor runs on, and the drag counts as over only once that body is there - said right before it is
 * handed on, so the editor takes both as one step of undo -, also when the window was closed in the meantime.
 */
class FakeWorker {
  static requests: VaseBodyWorkerRequest[] = [];
  static held: (() => void)[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  postMessage(request: VaseBodyWorkerRequest) {
    FakeWorker.requests.push(request);
    // The answer waits until the test lets it go: so it can look at the window while the body is being built.
    FakeWorker.held.push(() => this.onmessage?.({ data: { requestId: request.requestId, body: buildVaseBody(request.settings) } }));
  }
  terminate() {}
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  FakeWorker.requests = [];
  FakeWorker.held = [];
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function mount(events: string[]) {
  vi.stubGlobal("Worker", FakeWorker);
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "vase")!;
  const shape = makeShapeFromAsset(asset, { x: 0, z: 0 }) as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  // The drag's steps are built coarse, for the 3D view alone, its end in the vase's own detail: the one update. The
  // settings never say Draft.
  const onUpdate = (patch: { vase?: { quality?: string } }) => events.push(patch.vase?.quality !== shape.vase!.quality ? "Draft in the settings" : vaseDraftBuild(shape.id) ? "coarse in the design" : "end");
  const View = () => {
    if (useVaseSteps().has(shape.id)) events.push("step");
    return null;
  };
  const onInteractionActiveChange = (active: boolean) => events.push(active ? "hold" : "let go");
  act(() => {
    root!.render(createElement("div", null, createElement(View), createElement(VaseDrawingWindow, { shape, disabled: false, onUpdate, onInteractionActiveChange, onClose: () => {} } as never)));
  });
  return document.querySelector<HTMLElement>(".vase-drawing-window")!;
}

function pointer(target: Element, type: string, x: number, y: number) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
  Object.defineProperty(event, "pointerId", { value: 1 });
  target.dispatchEvent(event);
}

/** Takes a point of the side view and drags it a little, frame by frame, then lets it go. */
async function dragPoint(panel: HTMLElement, index: number) {
  const svg = panel.querySelector<SVGSVGElement>(".vase-drawing-host svg")!;
  (svg as unknown as { setPointerCapture: () => void }).setPointerCapture = () => {};
  // jsdom lays nothing out: 1 px is 1 mm, y upwards, so the point moves by the way the pointer goes (#3274).
  (SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => ({ inverse: () => ({}) });
  vi.stubGlobal("DOMPoint", class {
    constructor(public x: number, public y: number) {}
    matrixTransform() { return { x: this.x, y: -this.y }; }
  });
  const hit = panel.querySelectorAll(".vase-drawing-host .vz-hit")[index];
  act(() => pointer(hit, "pointerdown", 10, 10));
  for (const x of [14, 18, 22]) {
    act(() => pointer(svg, "pointermove", x, 10));
    await act(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
  }
  act(() => pointer(svg, "pointerup", 22, 10));
}

async function answerWorker() {
  while (FakeWorker.held.length) await act(async () => FakeWorker.held.shift()!());
}

describe("letting go of a drag in the vase drawing window (Discussion #2232)", () => {
  it("builds the vase in its own detail on the worker and ends the drag once it is on the vase", async () => {
    const events: string[] = [];
    const panel = mount(events);
    await dragPoint(panel, 0);
    // The drag's steps came, built coarse; the full body is being built on the worker and the drag is not over yet.
    expect(events[0]).toBe("hold");
    expect(events).toContain("step");
    expect(events.every((event) => event === "hold" || event === "step")).toBe(true);
    expect(FakeWorker.requests).not.toHaveLength(0);
    await answerWorker();
    expect(events.slice(-2)).toEqual(["let go", "end"]);
    expect(events.filter((event) => event === "let go")).toHaveLength(1);
  });

  it("ends the drag once the body is on the vase when the window closes in the meantime", async () => {
    const events: string[] = [];
    const panel = mount(events);
    // Another point than above: the bodies built there are known and would come at once.
    await dragPoint(panel, 1);
    act(() => root!.unmount());
    root = null;
    expect(events).not.toContain("let go");
    await answerWorker();
    expect(events.slice(-2)).toEqual(["let go", "end"]);
    expect(events.filter((event) => event === "let go")).toHaveLength(1);
  });
});
