// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { CAD_WORKER_RESTARTED_MESSAGE } from "@/lib/cadModifierRuntime";

/*
 * Real LayerlingEditor tests for cancelling Offset, Hollow and Delete face while calculating:
 * worker termination & replacement, panel staying open with values, Escape & second cancel,
 * late answer rejection, fallback-chain stop, multi-body batch stop, concurrent MCP error,
 * and 10x start/cancel with no orphaned workers.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const seen = vi.hoisted(() => ({
  view: null as unknown,
  tools: null as unknown,
  meshOffsetCalls: 0,
  meshHollowCalls: 0,
  sectionShellCalls: 0,
  outlineOffsetCalls: 0,
}));

type ViewApi = {
  shapes: WorkplaneShape[];
  onSelectShape: (id: string | string[], mode?: "replace" | "toggle") => void;
  onCadFacePick: (faceId: number, wall: boolean) => void;
};
const view = () => seen.view as ViewApi;
const tools = () => seen.tools as Record<string, () => void>;

vi.mock("@/components/workplane/SecondaryToolbar", async (original) => ({
  ...(await original<object>()),
  SecondaryToolbar: (props: unknown) => { seen.tools = props; return null; },
}));
vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: unknown) => { seen.view = props; return null; },
}));
vi.mock("@/lib/geometryWorker", async (original) => ({
  ...(await original<object>()),
  warmGeometryWorker: () => {},
  meshOffsetPositionsOffThread: async () => { seen.meshOffsetCalls += 1; return { failed: true as const }; },
  meshHollowPositionsOffThread: async () => { seen.meshHollowCalls += 1; return { failed: true as const }; },
  sectionShellPositionsOffThread: async () => { seen.sectionShellCalls += 1; return { failed: true as const }; },
}));
vi.mock("@/lib/outlineOffset", async (original) => {
  const mod = await original<typeof import("@/lib/outlineOffset")>();
  return {
    ...mod,
    offsetThroughOutlines: async (...args: Parameters<typeof mod.offsetThroughOutlines>) => {
      seen.outlineOffsetCalls += 1;
      return mod.offsetThroughOutlines(...args);
    },
  };
});

class MockCadWorker {
  static instances: MockCadWorker[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: { preventDefault: () => void }) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  posted: Array<Record<string, unknown>> = [];
  terminated = false;
  constructor() {
    MockCadWorker.instances.push(this);
  }
  postMessage(message: Record<string, unknown>) {
    this.posted.push(message);
    if (message.type === "warm") {
      queueMicrotask(() => this.emit({ type: "kernelReady" }));
    }
  }
  terminate() {
    this.terminated = true;
  }
  emit(data: unknown) {
    this.onmessage?.({ data });
  }
  latest(type: string) {
    return [...this.posted].reverse().find((m) => m.type === type);
  }
}

const cubePositions = new Float32Array([
  -10, 0, -10, 10, 0, -10, 10, 20, -10, -10, 20, -10,
  -10, 0, 10, 10, 0, 10, 10, 20, 10, -10, 20, 10,
]);
const cubeNormals = new Float32Array(cubePositions.length);
const cubeIndices = new Uint32Array([
  0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6,
  0, 4, 5, 0, 5, 1, 2, 6, 7, 2, 7, 3,
  0, 3, 7, 0, 7, 4, 1, 5, 6, 1, 6, 2,
]);
const fakeFaces = {
  list: [{ id: 0, kind: "plane", area: 400, center: { x: 0, y: 20, z: 0 }, normal: { x: 0, y: 1, z: 0 }, neighbours: [] }],
  mesh: { positions: cubePositions, indices: cubeIndices, triangleFaces: new Uint32Array(12) },
};
const fakePreview = (requestId: number) => ({
  type: "preview",
  requestId,
  positions: new Float32Array(cubePositions),
  normals: new Float32Array(cubeNormals),
  indices: new Uint32Array(cubeIndices),
  brep: "FAKE_BREP",
  deflection: { linear: 0.1, angular: 0.5 },
  displayEdges: new Float32Array(0),
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 600000);

beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  MockCadWorker.instances = [];
  seen.meshOffsetCalls = 0;
  seen.meshHollowCalls = 0;
  seen.sectionShellCalls = 0;
  seen.outlineOffsetCalls = 0;
  vi.stubGlobal("Worker", MockCadWorker);
});

afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  vi.unstubAllGlobals();
});

const settle = (ms = 40) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });
async function until(check: () => void, limitMs = 8000) {
  for (const end = Date.now() + limitMs; ;) {
    await settle(25);
    try { return check(); } catch (error) { if (Date.now() > end) throw error; }
  }
}
const cancelBtn = () => container!.querySelector<HTMLButtonElement>(".edge-modifier-footer .secondary");
const applyBtn = () => container!.querySelector<HTMLButtonElement>(".edge-modifier-footer .primary");
const errorEl = () => container!.querySelector<HTMLElement>(".edge-modifier-error");
const pressEsc = async () => {
  await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true })); });
  await settle(25);
};
const activeWorker = () => MockCadWorker.instances.filter((w) => !w.terminated).at(-1)!;

async function openEditor(count = 1) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  const shapes: WorkplaneShape[] = Array.from({ length: count }, (_, idx) => canonicalizeShape({
    id: `box-${idx + 1}`, kind: "box", name: `Box ${idx + 1}`, x: idx * 50, z: 0, elevation: 0,
    width: 20, depth: 20, height: 20, rotation: 0, color: "#cc8844",
  } as unknown as WorkplaneShape));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
    initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  await act(async () => view().onSelectShape(count === 1 ? "box-1" : shapes.map((s) => s.id)));
  await until(() => expect(MockCadWorker.instances.length).toBeGreaterThanOrEqual(1));
  return shapes;
}

describe("Cancel while calculating for Offset, Hollow and Delete face", () => {
  it("Offset: cancels running CAD calculation, keeps values, ignores late answer, stops fallback chain, closes on 2nd cancel, works on retry", async () => {
    const { t } = await import("@/lib/i18n");
    await openEditor(1);
    const before = view().shapes[0];
    await act(async () => tools().onOffset());
    await until(() => expect(applyBtn()).toBeTruthy());

    await act(async () => applyBtn()!.click());
    await until(() => expect(activeWorker().latest("prepare")).toBeTruthy());
    const w1 = activeWorker();
    const prepId = w1.latest("prepare")!.requestId as number;
    await act(async () => w1.emit({ type: "ready", requestId: prepId, edges: [], selectableEdgeIds: [] }));
    await until(() => expect(w1.latest("preview")).toBeTruthy());
    const previewId = w1.latest("preview")!.requestId as number;

    expect(applyBtn()!.disabled).toBe(true);
    expect(cancelBtn()!.disabled).toBe(false);

    // Click Cancel while calculating
    await act(async () => cancelBtn()!.click());
    await settle(30);

    expect(w1.terminated).toBe(true);
    expect(MockCadWorker.instances.filter((w) => !w.terminated)).toHaveLength(1);
    expect(applyBtn()!.disabled).toBe(false);
    expect(errorEl()).toBeNull();
    expect(container!.textContent).toContain(t("status.offsetCancelled"));
    // No fallback triggered
    expect(seen.meshOffsetCalls).toBe(0);
    expect(seen.outlineOffsetCalls).toBe(0);
    // Late answer on old worker ignored
    await act(async () => w1.emit(fakePreview(previewId)));
    await settle(30);
    expect(view().shapes[0].edgeTreatments).toBeUndefined();
    expect(view().shapes[0].id).toBe(before.id);

    // Fresh Apply afterwards succeeds on replacement worker
    const w2 = activeWorker();
    await act(async () => applyBtn()!.click());
    await until(() => expect(w2.latest("prepare")).toBeTruthy());
    const p2 = w2.latest("prepare")!.requestId as number;
    await act(async () => w2.emit({ type: "ready", requestId: p2, edges: [], selectableEdgeIds: [] }));
    await until(() => expect(w2.latest("preview")).toBeTruthy());
    const pr2 = w2.latest("preview")!.requestId as number;
    await act(async () => w2.emit(fakePreview(pr2)));
    await until(() => expect(applyBtn()).toBeNull());
    expect(view().shapes[0].edgeTreatments?.[0].kind).toBe("offset");
  });

  it("Offset batch over 2 bodies: stops mid-batch and applies nothing half-way", async () => {
    await openEditor(2);
    await act(async () => tools().onOffset());
    await until(() => expect(applyBtn()).toBeTruthy());

    await act(async () => applyBtn()!.click());
    const w1 = activeWorker();
    // Complete body 1
    await until(() => expect(w1.posted.filter((m) => m.type === "prepare")).toHaveLength(1));
    const p1 = w1.posted.filter((m) => m.type === "prepare")[0].requestId as number;
    await act(async () => w1.emit({ type: "ready", requestId: p1, edges: [], selectableEdgeIds: [] }));
    await until(() => expect(w1.posted.filter((m) => m.type === "preview")).toHaveLength(1));
    const pr1 = w1.posted.filter((m) => m.type === "preview")[0].requestId as number;
    await act(async () => w1.emit(fakePreview(pr1)));

    // Body 2 now in flight
    await until(() => expect(w1.posted.filter((m) => m.type === "prepare")).toHaveLength(2));
    // Cancel during body 2
    await pressEsc();

    expect(w1.terminated).toBe(true);
    expect(applyBtn()!.disabled).toBe(false);
    expect(errorEl()).toBeNull();
    // Neither body 1 nor body 2 modified
    expect(view().shapes.every((s) => !s.edgeTreatments?.length)).toBe(true);
    // Second Escape closes the panel
    await pressEsc();
    expect(applyBtn()).toBeNull();
  });

  it("Hollow: cancels running calculation via Escape, keeps panel open without restarting preview, stops fallback chain, closes on 2nd Escape", async () => {
    const { t } = await import("@/lib/i18n");
    await openEditor(1);
    await act(async () => tools().onHollow());
    await until(() => expect(applyBtn()).toBeTruthy());

    await act(async () => applyBtn()!.click());
    await until(() => expect(activeWorker().latest("prepare")).toBeTruthy());
    const w1 = activeWorker();
    const prepId = w1.latest("prepare")!.requestId as number;
    await act(async () => w1.emit({ type: "ready", requestId: prepId, edges: [], selectableEdgeIds: [] }));
    await until(() => expect(w1.latest("preview")).toBeTruthy());

    expect(applyBtn()!.disabled).toBe(true);
    expect(cancelBtn()!.disabled).toBe(false);

    await pressEsc();

    expect(w1.terminated).toBe(true);
    expect(applyBtn()!.disabled).toBe(false);
    expect(errorEl()).toBeNull();
    expect(container!.textContent).toContain(t("status.shellCancelled"));
    expect(seen.meshHollowCalls).toBe(0);
    expect(seen.sectionShellCalls).toBe(0);

    // Wait >350ms to verify preview does NOT auto-restart the cancelled calculation
    const w2 = activeWorker();
    await settle(360);
    expect(w2.latest("prepare")).toBeUndefined();

    // Second Escape closes the panel
    await pressEsc();
    expect(applyBtn()).toBeNull();
    expect(view().shapes[0].edgeTreatments).toBeUndefined();
  });

  it("Delete face: cancels running deletion, keeps picked faces, ignores late answer, closes on 2nd Cancel, works on retry", async () => {
    const { t } = await import("@/lib/i18n");
    await openEditor(1);
    await act(async () => tools().onDeleteFace());
    const w1 = activeWorker();
    await until(() => expect(w1.latest("prepare")).toBeTruthy());
    const readId = w1.latest("prepare")!.requestId as number;
    await act(async () => w1.emit({ type: "ready", requestId: readId, edges: [], selectableEdgeIds: [], faces: fakeFaces }));
    await until(() => expect(applyBtn()).toBeTruthy());

    // Pick face 0
    await act(async () => view().onCadFacePick(0, false));
    await until(() => expect(applyBtn()!.disabled).toBe(false));

    // Apply delete face
    await act(async () => applyBtn()!.click());
    await until(() => expect(w1.posted.filter((m) => m.type === "prepare")).toHaveLength(2));
    const p2 = w1.posted.filter((m) => m.type === "prepare")[1].requestId as number;
    await act(async () => w1.emit({ type: "ready", requestId: p2, edges: [], selectableEdgeIds: [], faces: fakeFaces }));
    await until(() => expect(w1.latest("preview")).toBeTruthy());
    const previewId = w1.latest("preview")!.requestId as number;

    expect(applyBtn()!.disabled).toBe(true);
    expect(cancelBtn()!.disabled).toBe(false);

    // Cancel while deleting
    await act(async () => cancelBtn()!.click());
    await settle(30);

    expect(w1.terminated).toBe(true);
    expect(applyBtn()!.disabled).toBe(false); // Face 0 is STILL picked!
    expect(errorEl()).toBeNull();
    expect(container!.textContent).toContain(t("status.deleteFaceCancelled"));

    // Late answer ignored
    await act(async () => w1.emit(fakePreview(previewId)));
    await settle(30);
    expect(view().shapes[0].edgeTreatments).toBeUndefined();

    // Retry succeeds
    const w2 = activeWorker();
    await act(async () => applyBtn()!.click());
    await until(() => expect(w2.latest("prepare")).toBeTruthy());
    const rp = w2.latest("prepare")!.requestId as number;
    await act(async () => w2.emit({ type: "ready", requestId: rp, edges: [], selectableEdgeIds: [], faces: fakeFaces }));
    await until(() => expect(w2.latest("preview")).toBeTruthy());
    const rpr = w2.latest("preview")!.requestId as number;
    await act(async () => w2.emit(fakePreview(rpr)));
    await until(() => expect(applyBtn()).toBeNull());
    expect(view().shapes[0].edgeTreatments?.[0].kind).toBe("deleteFace");
  });

  it("10x start/cancel leaves exactly 1 live worker and no error", async () => {
    await openEditor(1);
    await act(async () => tools().onOffset());
    await until(() => expect(applyBtn()).toBeTruthy());

    for (let i = 0; i < 10; i += 1) {
      const worker = activeWorker();
      await act(async () => applyBtn()!.click());
      await until(() => expect(worker.latest("prepare")).toBeTruthy());
      await act(async () => cancelBtn()!.click());
      await settle(15);
      expect(worker.terminated).toBe(true);
      expect(applyBtn()!.disabled).toBe(false);
      expect(errorEl()).toBeNull();
    }
    expect(MockCadWorker.instances.filter((w) => !w.terminated)).toHaveLength(1);
    expect(MockCadWorker.instances.filter((w) => w.terminated).length).toBeGreaterThanOrEqual(10);
  });

  it("keeps the CAD worker alive for a concurrent MCP bridge call when user cancels Offset, and ignores Offset's late answer", async () => {
    const { t } = await import("@/lib/i18n");
    const mcpResults: Array<{ commandId?: string; ok?: boolean; error?: string }> = [];
    let pollSent = false;
    await openEditor(1);
    // Stub fetch for MCP bridge: deliver one hollow_object command, then capture the result post.
    vi.stubGlobal("fetch", async (_url: unknown, init?: { body?: string }) => {
      const body = init?.body ? JSON.parse(init.body) as { type?: string; result?: { commandId?: string; ok?: boolean; error?: string } } : {};
      if (body.type === "result" && body.result) {
        mcpResults.push(body.result);
        return { ok: true, json: async () => ({}) };
      }
      if (body.type === "poll" && !pollSent) {
        pollSent = true;
        return { ok: true, json: async () => ({ command: { id: "mcp-1", action: "hollow_object", params: { id: "box-1", thickness: 2 } } }) };
      }
      return new Promise(() => {});
    });
    // Re-mount editor so the MCP poll loop uses our stubbed fetch
    await act(async () => root?.unmount());
    container?.remove();
    container = null;
    root = null;
    MockCadWorker.instances = [];
    const { LayerlingEditor } = await import("@/components/LayerlingEditor");
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const { editorHistoryEntry } = await import("@/lib/editorHistory");
    const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
    const shapes = [canonicalizeShape({ id: "box-1", kind: "box", name: "Box 1", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20, rotation: 0, color: "#cc8844" } as unknown as WorkplaneShape)];
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root!.render(createElement(LayerlingEditor, {
      projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
      initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
      initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
    } as never)));
    await act(async () => view().onSelectShape("box-1"));

    // Wait for MCP hollow_object to post its prepare request to the CAD worker
    await until(() => expect(activeWorker().posted.filter((m) => m.type === "prepare")).toHaveLength(1));
    const w1 = activeWorker();
    const mcpPrepId = w1.posted.filter((m) => m.type === "prepare")[0].requestId as number;

    // User opens Offset and clicks Apply (posts a second prepare request to the same CAD worker)
    await act(async () => tools().onOffset());
    await until(() => expect(applyBtn()).toBeTruthy());
    await act(async () => applyBtn()!.click());
    await until(() => expect(w1.posted.filter((m) => m.type === "prepare")).toHaveLength(2));
    const offsetPrepId = w1.posted.filter((m) => m.type === "prepare")[1].requestId as number;

    // User clicks Cancel: worker stays alive for MCP; Offset panel is free immediately
    await act(async () => cancelBtn()!.click());
    await settle(30);
    expect(w1.terminated).toBe(false);
    expect(applyBtn()!.disabled).toBe(false);
    expect(errorEl()).toBeNull();
    expect(container!.textContent).toContain(t("status.offsetCancelled"));

    // Late answer for cancelled Offset is ignored; MCP finishes cleanly on the same worker
    await act(async () => w1.emit({ type: "error", requestId: offsetPrepId, message: "Kernel error" }));
    await act(async () => w1.emit({ type: "ready", requestId: mcpPrepId, edges: [], selectableEdgeIds: [] }));
    await until(() => expect(w1.latest("preview")).toBeTruthy());
    await act(async () => w1.emit(fakePreview(w1.latest("preview")!.requestId as number)));
    await until(() => expect(mcpResults).toHaveLength(1));
    expect(mcpResults[0].commandId).toBe("mcp-1");
    expect(mcpResults[0].ok).toBe(true);
    expect(CAD_WORKER_RESTARTED_MESSAGE).toBe("The CAD worker was restarted; try again");
  });
});
