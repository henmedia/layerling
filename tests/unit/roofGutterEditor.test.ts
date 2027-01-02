// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { CadModifierEdge, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { GUTTER_DEFAULTS } from "@/lib/gutter";
import { setLanguage } from "@/lib/i18n";
import { writeMouldingSettings } from "@/lib/mouldingSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Roof gutter editor behaviour (Discussion #3130):
 * 1. Stale gutter/profile preview responses must use the requested profile, only store gutterPipes/missingPipes
 *    and show status.gutterNoWall when still wanted, and clear pipes/missingPipes whenever preview becomes null.
 * 2. Auto-picked eaves are cleared when leaving "gutter" untouched, while manually picked or quick-selected edges stay.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type ViewportCapture = {
  shapes: WorkplaneShape[];
  selectedIds: string[];
  selectedModifierEdgeIds: number[];
  onSelectShape?: (id: string, additive?: boolean) => void;
  onModifierEdgeToggle?: (id: number, singleEdge?: boolean) => void;
};
let viewportProps: ViewportCapture = { shapes: [], selectedIds: [], selectedModifierEdgeIds: [] };

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: ViewportCapture) => {
    viewportProps = props;
    return null;
  },
}));

class FakeCadWorker {
  static instances: FakeCadWorker[] = [];
  onmessage: ((event: MessageEvent<CadModifierWorkerResponse>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  messages: CadModifierWorkerRequest[] = [];
  constructor() {
    FakeCadWorker.instances.push(this);
  }
  postMessage(message: CadModifierWorkerRequest) {
    this.messages.push(message);
  }
  terminate() {}
  emit(data: CadModifierWorkerResponse) {
    this.onmessage?.({ data } as MessageEvent<CadModifierWorkerResponse>);
  }
}

const tri = {
  positions: new Float32Array([0, 0, 0, 10, 0, 0, 0, 10, 0]),
  normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
  indices: new Uint32Array([0, 1, 2]),
  brep: "BREP",
  displayEdges: [],
};

const sampleEdges: CadModifierEdge[] = [
  { id: 1, points: [-10, 20, 10, 10, 20, 10], angle: 90, display: true, selectable: true, manifold: true, boundary: false },
  { id: 2, points: [-10, 20, -10, 10, 20, -10], angle: 90, display: true, selectable: true, manifold: true, boundary: false },
  { id: 3, points: [-10, 0, 10, -10, 20, 10], angle: 90, display: true, selectable: true, manifold: true, boundary: false },
];

const boxShape = (): WorkplaneShape => ({
  id: "house-1", kind: "box", name: "House", x: 0, z: 0, elevation: 0,
  width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#cc8844",
}) as unknown as WorkplaneShape;

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 240000);

beforeEach(async () => {
  await setLanguage("en", false);
  window.localStorage.clear();
  FakeCadWorker.instances = [];
  viewportProps = { shapes: [], selectedIds: [], selectedModifierEdgeIds: [] };
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  vi.stubGlobal("Worker", FakeCadWorker);
  vi.stubGlobal("fetch", async (_url: string, init?: { body?: string; signal?: AbortSignal }) => {
    const asked = init?.body ? JSON.parse(init.body) : {};
    if (asked.type === "poll") {
      await new Promise<void>((_, reject) => {
        if (init?.signal?.aborted) reject(new DOMException("closed", "AbortError"));
        else init?.signal?.addEventListener("abort", () => reject(new DOMException("closed", "AbortError")), { once: true });
      });
    }
    return { ok: true, json: async () => ({ ok: true }) };
  });
});

afterEach(async () => {
  vi.useRealTimers();
  await act(async () => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});

async function openMouldingEditor() {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const initial = [canonicalizeShape(boxShape())];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-gutter-editor", projectName: "GutterEditor", projectRevision: 1, initialShapes: initial,
    initialHistory: [editorHistoryEntry(initial, ["house-1"], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));

  // Select the house and open the Moulding tool from the secondary toolbar.
  if (!viewportProps.selectedIds.includes("house-1")) {
    await act(async () => { viewportProps.onSelectShape?.("house-1"); });
  }
  const mouldingButton = [...container.querySelectorAll<HTMLButtonElement>("button")].find((button) => !button.disabled && /moulding/i.test(button.getAttribute("aria-label") ?? button.title ?? button.textContent ?? ""));
  expect(mouldingButton, "enabled Moulding toolbar button").toBeTruthy();
  await act(async () => { mouldingButton!.click(); });

  const worker = FakeCadWorker.instances.find((instance) => instance.messages.some((message) => message.type === "prepare"));
  expect(worker, `cadModifier worker (instances=${FakeCadWorker.instances.length}, msgs=${JSON.stringify(FakeCadWorker.instances.map((w) => w.messages.map((m) => m.type)))})`).toBeTruthy();
  const prepare = worker!.messages.find((message) => message.type === "prepare")!;
  await act(async () => {
    worker!.emit({
      type: "ready",
      requestId: prepare.requestId,
      edges: sampleEdges,
      selectableEdgeIds: [1, 2, 3],
      eaveEdgeIds: [1, 2],
    });
  });

  const radio = (label: string) => [...container!.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((button) => button.textContent?.trim() === label)!;
  const button = (pattern: RegExp) => [...container!.querySelectorAll<HTMLButtonElement>("button")].find((candidate) => pattern.test(candidate.textContent ?? ""))!;
  return { worker: worker!, radio, button };
}

describe("roof gutter editor behaviour", () => {
  it("drops stale gutter pipes and missingPipes notice on mid-flight profile switch, and clears pipes on Clear/change/edge pick", async () => {
    vi.useFakeTimers();
    writeMouldingSettings({ profile: "gutter", sketchId: null, width: 3, height: 4, otherFace: false, gutter: GUTTER_DEFAULTS });
    const { worker, radio, button } = await openMouldingEditor();

    // First, let a wanted gutter preview with 1 pipe and 1 missing pipe arrive.
    await act(async () => { vi.advanceTimersByTime(150); });
    const firstReq = [...worker.messages].reverse().find((message) => message.type === "preview")!;
    await act(async () => {
      worker.emit({
        type: "preview",
        requestId: firstReq.requestId,
        ...tri,
        deflection: 0.05,
        components: [tri, tri],
        missingPipes: 1,
      });
    });
    expect(viewportProps.shapes.map((shape) => shape.name)).toEqual(["House", "Roof gutter", "Downpipe"]);
    expect(container!.querySelector('[role="note"]')?.textContent).toMatch(/Downpipes left out: 1/);

    // Clear must drop both preview and gutterPipes/missingPipes immediately.
    await act(async () => { button(/^Clear$/i).click(); });
    expect(viewportProps.shapes.map((shape) => shape.name)).toEqual(["House"]);
    expect(container!.querySelector('[role="note"]')).toBeNull();

    // Manually pick edge 1 so switching away from gutter keeps the edge selected and keeps request in flight.
    await act(async () => { viewportProps.onModifierEdgeToggle?.(1); });
    await act(async () => { vi.advanceTimersByTime(150); });
    const gutterReq = [...worker.messages].reverse().find((message) => message.type === "preview")!;
    expect(gutterReq.type === "preview" && gutterReq.moulding?.profile).toBe("gutter");

    // While the gutter preview is in flight, switch profile to Cove (within the 120 ms debounce).
    await act(async () => { radio("Cove").click(); });
    expect(viewportProps.shapes.map((shape) => shape.name)).toEqual(["House"]);

    // Now the in-flight gutter answer arrives: it must be built with the ASKED profile ("Roof gutter"),
    // NOT store gutterPipes or missingPipes, and NOT show the gutterNoWall notice.
    await act(async () => {
      worker.emit({
        type: "preview",
        requestId: gutterReq.requestId,
        ...tri,
        deflection: 0.05,
        components: [tri, tri],
        missingPipes: 2,
      });
    });
    expect(viewportProps.shapes.map((shape) => shape.name)).toEqual(["House", "Roof gutter"]);
    expect(viewportProps.shapes.some((shape) => shape.name === "Downpipe")).toBe(false);
    expect(container!.querySelector('[role="note"]')).toBeNull();
    expect(container!.textContent).not.toMatch(/Downpipes left out: 2/);

    // Reverse: let the Cove preview go out, switch to Roof gutter mid-flight, then deliver the Cove answer.
    await act(async () => { vi.advanceTimersByTime(150); });
    const coveReq = [...worker.messages].reverse().find((message) => message.type === "preview")!;
    expect(coveReq.type === "preview" && coveReq.moulding?.profile).toBe("cove");
    await act(async () => { radio("Roof gutter").click(); });
    await act(async () => {
      worker.emit({
        type: "preview",
        requestId: coveReq.requestId,
        ...tri,
        deflection: 0.05,
      });
    });
    // Asked profile was "cove", so the preview must stay named "Moulding", not "Roof gutter".
    expect(viewportProps.shapes.map((shape) => shape.name)).toEqual(["House", "Moulding"]);
  });

  it("clears auto-picked eaves when leaving gutter untouched, but keeps manually picked or quick-selected edges", async () => {
    vi.useFakeTimers();
    writeMouldingSettings({ profile: "gutter", sketchId: null, width: 3, height: 4, otherFace: false, gutter: GUTTER_DEFAULTS });
    const { worker, radio, button } = await openMouldingEditor();

    // Auto-picked eaves are selected immediately on ready.
    expect(viewportProps.selectedModifierEdgeIds).toEqual([1, 2]);
    await act(async () => { vi.advanceTimersByTime(150); });
    const req1 = [...worker.messages].reverse().find((message) => message.type === "preview")!;
    await act(async () => {
      worker.emit({ type: "preview", requestId: req1.requestId, ...tri, deflection: 0.05, components: [tri, tri] });
    });
    expect(viewportProps.shapes.map((shape) => shape.name)).toEqual(["House", "Roof gutter", "Downpipe"]);

    // Leaving gutter without touching edges clears auto-picked eaves, preview, pipes, and busy.
    await act(async () => { radio("Ogee").click(); });
    expect(viewportProps.selectedModifierEdgeIds).toEqual([]);
    expect(viewportProps.shapes.map((shape) => shape.name)).toEqual(["House"]);
    const beforeCount = worker.messages.filter((message) => message.type === "preview").length;
    await act(async () => { vi.advanceTimersByTime(200); });
    expect(worker.messages.filter((message) => message.type === "preview")).toHaveLength(beforeCount);

    // Switching back to Roof gutter auto-picks eaves again.
    await act(async () => { radio("Roof gutter").click(); });
    expect(viewportProps.selectedModifierEdgeIds).toEqual([1, 2]);
    await act(async () => { vi.advanceTimersByTime(150); });
    const req2 = [...worker.messages].reverse().find((message) => message.type === "preview")!;
    await act(async () => {
      worker.emit({ type: "preview", requestId: req2.requestId, ...tri, deflection: 0.05, components: [tri] });
    });

    // Manually toggling an edge forgets eavesAutoPicked, so leaving gutter keeps the edges.
    await act(async () => { viewportProps.onModifierEdgeToggle?.(3); });
    expect(viewportProps.selectedModifierEdgeIds).toEqual([1, 2, 3]);
    await act(async () => { radio("Cove").click(); });
    expect(viewportProps.selectedModifierEdgeIds).toEqual([1, 2, 3]);

    // Quick selection while in gutter also forgets eavesAutoPicked, so leaving gutter keeps them.
    await act(async () => { button(/^Clear$/i).click(); });
    await act(async () => { radio("Roof gutter").click(); });
    expect(viewportProps.selectedModifierEdgeIds).toEqual([1, 2]);
    await act(async () => { button(/^Top edges$/i).click(); });
    expect(viewportProps.selectedModifierEdgeIds).toEqual([1, 2]);
    await act(async () => { radio("Ogee").click(); });
    expect(viewportProps.selectedModifierEdgeIds).toEqual([1, 2]);
  });
});
