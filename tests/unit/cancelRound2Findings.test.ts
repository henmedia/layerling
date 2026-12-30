// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { TOO_THICK_MESSAGE } from "@/lib/shellLimits";

/*
 * Round 2 regression tests for cancelling Offset, Hollow and Delete face while calculating:
 * 1. Cancelled Hollow stays cancelled on deselect and on Make lid, clears on setting change / Apply.
 * 2. Held Hollowing of body A is unaffected by body B's window (idle close, Offset Apply, stack lid, B preview/cancel).
 * 3. Real Offset error (body moved while running) is shown in the panel, not swallowed as cancel.
 * 4. Closing idle Hollow preview or idle Delete face read does NOT replace the CAD worker;
 *    cancelling Apply while another request waits in cadModifierPendingRef rejects only its own entry,
 *    keeps the worker alive for the other request, and ignores the cancelled late answer (preview or error).
 * 5. Aborted wanted/hardCancel in shellShape throws HollowCalledOff, not raw error (wall 2 -> 3 -> 2 retries).
 * 6. Real kernel refusal while wanted is aborted is remembered in kernelRefusalsRef before throwing HollowCalledOff.
 * 7. Held Escape (event.repeat: true) does not close the window after cancelling.
 * 8. Preview cleared after Cancel, joinOutlineParts settles on abort, withPartsRemade after cancelled Apply.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const seen = vi.hoisted(() => ({
  view: null as unknown,
  tools: null as unknown,
  meshOffsetCalls: 0,
  meshHollowCalls: 0,
  sectionShellCalls: 0,
  groupHang: false,
  groupAbortFired: false,
  fakeLid: false,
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
vi.mock("@/lib/geometryWorker", async (original) => {
  const mod = await original<typeof import("@/lib/geometryWorker")>();
  return {
    ...mod,
    warmGeometryWorker: () => {},
    meshOffsetPositionsOffThread: async () => { seen.meshOffsetCalls += 1; return { failed: true as const }; },
    meshHollowPositionsOffThread: async () => { seen.meshHollowCalls += 1; return { failed: true as const }; },
    sectionShellPositionsOffThread: async () => { seen.sectionShellCalls += 1; return { failed: true as const }; },
    buildGroupedShapeOffThread: (selected: WorkplaneShape[], triangleLimit: number, signal?: AbortSignal, options?: { checkLoose?: "summary" | "verify" }) => {
      if (seen.groupHang) {
        signal?.addEventListener("abort", () => { seen.groupAbortFired = true; }, { once: true });
        return new Promise(() => {});
      }
      return mod.buildGroupedShapeOffThread(selected, triangleLimit, signal, options);
    },
    lidForShapesOffThread: async (targets: readonly WorkplaneShape[], options: unknown, signal?: AbortSignal, workspace?: unknown) => {
      if (seen.fakeLid) {
        const base = targets[0];
        return {
          lid: { ...base, id: "made-lid", name: "Lid", height: 3, x: base.x + 30, elevation: 0 },
        };
      }
      return mod.lidForShapesOffThread(targets, options as never, signal, workspace as never);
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
  all(type: string) {
    return this.posted.filter((m) => m.type === type);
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
  seen.groupHang = false;
  seen.groupAbortFired = false;
  seen.fakeLid = false;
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
const rangeInput = () => container!.querySelector<HTMLInputElement>('.shell-panel input[type="range"], .offset-panel input[type="range"]');
const pressEsc = async (repeat = false) => {
  await act(async () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", repeat, bubbles: true, cancelable: true }));
  });
  await settle(25);
};
const setRange = async (value: number) => {
  const input = rangeInput()!;
  expect(input).toBeTruthy();
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    setter.call(input, String(value));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await settle(30);
};
const activeWorker = () => MockCadWorker.instances.filter((w) => !w.terminated).at(-1)!;
const emitReady = (w: MockCadWorker, id: number, faces?: typeof fakeFaces) =>
  act(async () => w.emit({ type: "ready", requestId: id, edges: [], selectableEdgeIds: [], ...(faces ? { faces } : {}) }));

async function openEditor(count = 1, fetchStub?: typeof fetch) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  vi.stubGlobal("fetch", fetchStub ?? (() => new Promise(() => {})));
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
  await act(async () => view().onSelectShape("box-1"));
  await until(() => expect(MockCadWorker.instances.length).toBeGreaterThanOrEqual(1));
  return shapes;
}

describe("Round 2 findings: cancel while calculating", () => {
  it("1a: cancelled Hollow does NOT restart or land in the design when deselected, and clears old preview", async () => {
    await openEditor(1);
    await act(async () => tools().onHollow());
    await until(() => expect(applyBtn()).toBeTruthy());

    // Let initial preview finish so an earlier preview is shown on screen
    await until(() => expect(activeWorker().latest("prepare")).toBeTruthy());
    const w0 = activeWorker();
    await emitReady(w0, w0.latest("prepare")!.requestId as number);
    await until(() => expect(w0.latest("preview")).toBeTruthy());
    await act(async () => w0.emit(fakePreview(w0.latest("preview")!.requestId as number)));
    await settle(60);
    expect(view().shapes[0].edgeTreatments?.[0].kind).toBe("shell");

    // Change thickness, click Apply, then Cancel
    await setRange(1.5);
    await act(async () => applyBtn()!.click());
    await until(() => expect(activeWorker().all("prepare").length).toBeGreaterThanOrEqual(2));
    await act(async () => cancelBtn()!.click());
    await settle(60);

    // Finding 8: old preview is gone; body is shown as it is in the design (solid)
    expect(view().shapes[0].edgeTreatments).toBeUndefined();

    // Click into empty space (deselect)
    const wAfter = activeWorker();
    await act(async () => view().onSelectShape([]));
    await settle(400);

    // Must close panel, NOT start hollowing, NOT modify the body
    expect(applyBtn()).toBeNull();
    expect(wAfter.all("prepare")).toHaveLength(0);
    expect(view().shapes[0].edgeTreatments).toBeUndefined();
  });

  it("1b: cancelled Hollow is left alone by the Make lid button; changing a setting re-enables preview", async () => {
    await openEditor(1);
    await act(async () => tools().onHollow());
    await until(() => expect(applyBtn()).toBeTruthy());
    await act(async () => applyBtn()!.click());
    await until(() => expect(activeWorker().latest("prepare")).toBeTruthy());
    await act(async () => cancelBtn()!.click());
    await settle(350);
    const wAfter = activeWorker();
    expect(wAfter.all("prepare")).toHaveLength(0);

    // Changing a setting clears cancelled mark and restarts preview
    await setRange(1.4);
    await until(() => expect(wAfter.all("prepare")).toHaveLength(1));

    // Apply and cancel again, then press Make lid: lid opens WITHOUT hollowing box-1
    await act(async () => applyBtn()!.click());
    await act(async () => cancelBtn()!.click());
    await settle(60);
    const wLid = activeWorker();
    await act(async () => tools().onLid());
    await settle(350);
    expect(container!.querySelector(".lid-panel")).toBeTruthy();
    expect(wLid.all("prepare")).toHaveLength(0);
    expect(view().shapes[0].edgeTreatments).toBeUndefined();
  });

  it("2a: held hollowing of box-1 is NOT aborted when box-2 opens and closes an idle Offset window", async () => {
    await openEditor(2);
    await act(async () => view().onSelectShape("box-1"));
    await act(async () => tools().onHollow());
    await until(() => expect(activeWorker().latest("prepare")).toBeTruthy());
    const w1 = activeWorker();
    const prep1 = w1.latest("prepare")!.requestId as number;

    // Select box-2: box-1's hollowing is held
    await act(async () => view().onSelectShape("box-2"));
    await settle(60);
    expect(w1.terminated).toBe(false);

    // Open and close idle Offset window on box-2
    await act(async () => tools().onOffset());
    await until(() => expect(applyBtn()).toBeTruthy());
    await act(async () => cancelBtn()!.click());
    await settle(60);
    expect(w1.terminated).toBe(false);

    // Complete box-1's held hollowing -> lands on box-1
    await emitReady(w1, prep1);
    await until(() => expect(w1.latest("preview")).toBeTruthy());
    await act(async () => w1.emit(fakePreview(w1.latest("preview")!.requestId as number)));
    await until(() => expect(view().shapes[0].edgeTreatments?.[0].kind).toBe("shell"));
    expect(view().shapes[1].edgeTreatments).toBeUndefined();
  });

  it("2b: held hollowing of box-1 survives Offset Apply+Cancel on box-2, and Hollow on box-2 waiting behind box-1 cancels only box-2", async () => {
    await openEditor(2);
    await act(async () => view().onSelectShape("box-1"));
    await act(async () => tools().onHollow());
    await until(() => expect(activeWorker().latest("prepare")).toBeTruthy());
    const w1 = activeWorker();
    const prep1 = w1.latest("prepare")!.requestId as number;

    // Hold box-1 by selecting box-2
    await act(async () => view().onSelectShape("box-2"));
    await settle(60);

    // Open Offset on box-2, Apply, then Cancel -> box-1's worker is NOT killed (also 4b)
    await act(async () => tools().onOffset());
    await until(() => expect(applyBtn()).toBeTruthy());
    await act(async () => applyBtn()!.click());
    await until(() => expect(w1.all("prepare")).toHaveLength(2));
    const prep2 = w1.all("prepare")[1].requestId as number;
    await act(async () => cancelBtn()!.click());
    await settle(40);
    expect(w1.terminated).toBe(false);
    expect(applyBtn()!.disabled).toBe(false);
    // Close Offset panel
    await act(async () => cancelBtn()!.click());
    await settle(30);

    // Open Hollow on box-2 (queues behind held box-1), Apply, then Cancel -> only box-2 called off
    await act(async () => tools().onHollow());
    await until(() => expect(applyBtn()).toBeTruthy());
    await act(async () => applyBtn()!.click());
    await settle(30);
    await act(async () => cancelBtn()!.click());
    await settle(30);
    expect(w1.terminated).toBe(false);
    // Close box-2 Hollow panel
    await act(async () => cancelBtn()!.click());
    await settle(30);

    // Late answer for cancelled box-2 Offset is ignored, and box-1 finishes and lands!
    await emitReady(w1, prep2);
    await emitReady(w1, prep1);
    await until(() => expect(w1.latest("preview")).toBeTruthy());
    await act(async () => w1.emit(fakePreview(w1.latest("preview")!.requestId as number)));
    await until(() => expect(view().shapes[0].edgeTreatments?.[0].kind).toBe("shell"));
    expect(view().shapes[1].edgeTreatments).toBeUndefined();
  });

  it("3: body moving while Offset runs shows the changed error text instead of swallowing it as cancel", async () => {
    await openEditor(1);
    await act(async () => tools().onOffset());
    await until(() => expect(applyBtn()).toBeTruthy());
    await act(async () => applyBtn()!.click());
    await until(() => expect(activeWorker().latest("prepare")).toBeTruthy());
    const w = activeWorker();
    await emitReady(w, w.latest("prepare")!.requestId as number);
    await until(() => expect(w.latest("preview")).toBeTruthy());

    // Move body with ArrowRight while Offset is running
    await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", code: "ArrowRight", bubbles: true })); });
    await act(async () => { window.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight", code: "ArrowRight", bubbles: true })); });
    await settle(400);
    expect(view().shapes[0].x).not.toBe(0);

    await act(async () => w.emit(fakePreview(w.latest("preview")!.requestId as number)));
    await until(() => expect(applyBtn()!.disabled).toBe(false));
    expect(errorEl()?.textContent).toBeTruthy();
    expect(view().shapes[0].edgeTreatments).toBeUndefined();
  });

  it("4a: closing an idle Hollow preview window or idle Delete face reading window does NOT replace the CAD worker", async () => {
    await openEditor(1);
    const w1 = activeWorker();

    // Idle Hollow preview at work -> Cancel closes panel softly without terminating w1
    await act(async () => tools().onHollow());
    await until(() => expect(w1.all("prepare")).toHaveLength(1));
    // The request can go out before the window itself has loaded.
    await until(() => expect(cancelBtn()).toBeTruthy());
    await act(async () => cancelBtn()!.click());
    await settle(40);
    expect(applyBtn()).toBeNull();
    expect(w1.terminated).toBe(false);

    // Idle Delete face reading faces -> Cancel closes panel softly without terminating w1
    await act(async () => tools().onDeleteFace());
    await until(() => expect(w1.all("prepare")).toHaveLength(2));
    // The request can go out before the window itself has loaded.
    await until(() => expect(cancelBtn()).toBeTruthy());
    await act(async () => cancelBtn()!.click());
    await settle(40);
    expect(applyBtn()).toBeNull();
    expect(w1.terminated).toBe(false);
  });

  it("4b: cancelling Apply while an MCP request waits keeps the worker alive, ignores cancelled late error/preview, and lets MCP finish", async () => {
    const { t } = await import("@/lib/i18n");
    const mcpResults: Array<{ commandId?: string; ok?: boolean; error?: string }> = [];
    let pollSent = false;
    await openEditor(1, (async (_url: unknown, init?: { body?: string }) => {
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
    }) as typeof fetch);

    // MCP hollow_object sends prepare #1
    await until(() => expect(activeWorker().all("prepare")).toHaveLength(1));
    const w1 = activeWorker();
    const mcpPrepId = w1.all("prepare")[0].requestId as number;

    // User opens Offset and clicks Apply -> sends prepare #2
    await act(async () => tools().onOffset());
    await until(() => expect(applyBtn()).toBeTruthy());
    await act(async () => applyBtn()!.click());
    await until(() => expect(w1.all("prepare")).toHaveLength(2));
    const offsetPrepId = w1.all("prepare")[1].requestId as number;

    // User clicks Cancel: worker must NOT be replaced; Offset panel is free immediately
    await act(async () => cancelBtn()!.click());
    await settle(30);
    expect(w1.terminated).toBe(false);
    expect(applyBtn()!.disabled).toBe(false);
    expect(errorEl()).toBeNull();
    expect(container!.textContent).toContain(t("status.offsetCancelled"));

    // Late ERROR for the cancelled Offset request must be completely ignored (no edge error notice, no Offset error)
    await act(async () => w1.emit({ type: "error", requestId: offsetPrepId, message: "Kernel refused" }));
    await settle(30);
    expect(errorEl()).toBeNull();
    expect(container!.textContent).not.toContain(t("status.edgeNeedsAdjustment"));

    // MCP hollow_object finishes normally on the SAME worker
    await emitReady(w1, mcpPrepId);
    await until(() => expect(w1.latest("preview")).toBeTruthy());
    const mcpPreviewId = w1.latest("preview")!.requestId as number;
    await act(async () => w1.emit(fakePreview(mcpPreviewId)));
    await until(() => expect(mcpResults).toHaveLength(1));
    expect(mcpResults[0].commandId).toBe("mcp-1");
    expect(mcpResults[0].ok).toBe(true);
  });

  it("5: aborted wanted in shellShape throws HollowCalledOff, not raw kernel error (wall 2 -> 3 -> 2 retries)", async () => {
    await openEditor(1);
    await act(async () => tools().onHollow());
    await until(() => expect(applyBtn()).toBeTruthy());

    // Wall = 2 preview starts (still in prepare)
    await setRange(2);
    await until(() => expect(activeWorker().all("prepare")).toHaveLength(1));
    const w = activeWorker();
    const prep2Id = w.all("prepare")[0].requestId as number;

    // Change wall to 3 while wall=2 is still in prepare -> aborts wall=2's wanted
    await setRange(3);
    await settle(300);

    // Worker returns a raw error for wall=2's prepare (after wanted was aborted):
    // shellShape must throw HollowCalledOff, NOT the raw error, so the runner does not cache wall=2 as failed.
    await act(async () => w.emit({ type: "error", requestId: prep2Id, message: "The CAD kernel returned an empty body" }));
    // Wall=3 now runs and succeeds
    await until(() => expect(w.all("prepare")).toHaveLength(2));
    await emitReady(w, w.all("prepare")[1].requestId as number);
    await until(() => expect(w.all("preview")).toHaveLength(1));
    await act(async () => w.emit(fakePreview(w.all("preview")[0].requestId as number)));
    await settle(60);

    // Change wall BACK to 2: runner must NOT have cached wall=2 as failed -> must ask worker again!
    await setRange(2);
    await until(() => expect(w.all("prepare")).toHaveLength(3));
    await emitReady(w, w.all("prepare")[2].requestId as number);
    await until(() => expect(w.all("preview")).toHaveLength(2));
    await act(async () => w.emit(fakePreview(w.all("preview")[1].requestId as number)));
    await settle(60);
    expect(errorEl()).toBeNull();
  });

  it("6: real kernel refusal while wanted is aborted is remembered in kernelRefusalsRef before throwing HollowCalledOff", async () => {
    await openEditor(1);
    await act(async () => tools().onHollow());
    await until(() => expect(applyBtn()).toBeTruthy());

    // Wall = 2 preview starts
    await setRange(2);
    await until(() => expect(activeWorker().all("prepare")).toHaveLength(1));
    const w = activeWorker();
    await emitReady(w, w.all("prepare")[0].requestId as number);
    await until(() => expect(w.all("preview")).toHaveLength(1));
    const prev2Id = w.all("preview")[0].requestId as number;

    // Change wall to 3 while wall=2 is still in worker -> aborts wall=2's wanted
    await setRange(3);
    await settle(300);

    // Worker returns a REAL kernel refusal (TOO_THICK_MESSAGE) for wall=2
    await act(async () => w.emit({ type: "error", requestId: prev2Id, message: TOO_THICK_MESSAGE }));
    // Wall=3 runs and succeeds
    await until(() => expect(w.all("prepare")).toHaveLength(2));
    await emitReady(w, w.all("prepare")[1].requestId as number);
    await until(() => expect(w.all("preview")).toHaveLength(2));
    await act(async () => w.emit(fakePreview(w.all("preview")[1].requestId as number)));
    await settle(60);
    expect(errorEl()).toBeNull();

    // Change wall BACK to 2: refusal must have been remembered -> panel shows error WITHOUT asking worker a 3rd time!
    await setRange(2);
    await until(() => expect(errorEl()).toBeTruthy());
    expect(w.all("prepare")).toHaveLength(2);
  });

  it("7: held Escape (event.repeat) cancels once and does NOT close Offset, Hollow or Delete face", async () => {
    await openEditor(1);

    // Offset
    await act(async () => tools().onOffset());
    await until(() => expect(applyBtn()).toBeTruthy());
    await act(async () => applyBtn()!.click());
    await until(() => expect(activeWorker().latest("prepare")).toBeTruthy());
    await pressEsc(false); // 1st press cancels
    expect(applyBtn()).toBeTruthy();
    expect(applyBtn()!.disabled).toBe(false);
    await pressEsc(true);  // held key repeat must NOT close
    await pressEsc(true);
    expect(applyBtn()).toBeTruthy();
    await pressEsc(false); // deliberate 2nd press closes
    expect(applyBtn()).toBeNull();

    // Delete face
    await act(async () => tools().onDeleteFace());
    const wDf = activeWorker();
    await until(() => expect(wDf.latest("prepare")).toBeTruthy());
    await emitReady(wDf, wDf.latest("prepare")!.requestId as number, fakeFaces);
    await until(() => expect(applyBtn()).toBeTruthy());
    await act(async () => view().onCadFacePick(0, false));
    await until(() => expect(applyBtn()!.disabled).toBe(false));
    await act(async () => applyBtn()!.click());
    await until(() => expect(wDf.all("prepare")).toHaveLength(2));
    await pressEsc(false); // 1st press cancels
    expect(applyBtn()).toBeTruthy();
    expect(applyBtn()!.disabled).toBe(false);
    await pressEsc(true);  // held key repeat must NOT close
    await pressEsc(true);
    expect(applyBtn()).toBeTruthy();
    await pressEsc(false); // deliberate 2nd press closes
    expect(applyBtn()).toBeNull();
  });

  it("8: joinOutlineParts settles immediately on abort and withPartsRemade after cancelled Apply does not commit or break next Apply", async () => {
    // 8a: joinOutlineParts (sliced from real LayerlingEditor) rejects with HollowCalledOff instead of hanging when buildGroupedShapeOffThread never answers after abort.
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const ts = await import("typescript");
    const { combineAbortSignals, HollowCalledOff } = await import("@/lib/hollowCallOff");
    const src = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = src.indexOf("const joinOutlineParts = useCallback(");
    const end = src.indexOf("const offsetShape = useCallback(", start);
    const snippet = `${src.slice(start, end)}\nreturn joinOutlineParts;`;
    const code = ts.transpileModule(snippet, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
    let workerSignalAborted = false;
    const joinOutlineParts = new Function(
      "useCallback", "combineAbortSignals", "geometryAbortRef", "HollowCalledOff",
      "buildGroupedShapeOffThread", "workspaceSettingsRef",
      code,
    )(
      (cb: unknown) => cb,
      combineAbortSignals,
      { current: new AbortController() },
      HollowCalledOff,
      (_parts: unknown, _limit: number, sig?: AbortSignal) => {
        sig?.addEventListener("abort", () => { workerSignalAborted = true; }, { once: true });
        return new Promise(() => {}); // geometryWorker never settles an aborted request
      },
      { current: { booleanTriangleLimit: 100000 } },
    ) as (parts: WorkplaneShape[], signal?: AbortSignal) => Promise<WorkplaneShape | null>;
    const abort = new AbortController();
    const pending = joinOutlineParts([], abort.signal);
    abort.abort();
    await expect(pending).rejects.toBeInstanceOf(HollowCalledOff);
    expect(workerSignalAborted).toBe(true);

    // 8b: Open edge panel must not show a timeout message on cancel (source invariant on onAbort).
    const onAbortStart = src.indexOf("onAbort = () => {", src.indexOf("const postCadModifierRequestAsync = useCallback("));
    const onAbortEnd = src.indexOf("cadModifierPendingRef.current.set(requestId", onAbortStart);
    expect(src.slice(onAbortStart, onAbortEnd)).not.toContain("cadModifierTimeoutMessage");
  });

  it("8c: cancelling Hollow Apply during withPartsRemade (exactLid) lays nothing in and lets an immediate re-Apply succeed", async () => {
    seen.fakeLid = true;
    const { LayerlingEditor } = await import("@/components/LayerlingEditor");
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const { editorHistoryEntry } = await import("@/lib/editorHistory");
    const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
    const { lidDefaults } = await import("@/lib/lidTool");
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const box = canonicalizeShape({
      id: "box-1", kind: "box", name: "Box 1", x: 0, z: 0, elevation: 0,
      width: 20, depth: 20, height: 20, rotation: 0, color: "#cc8844",
    } as unknown as WorkplaneShape);
    const lid = canonicalizeShape({
      id: "lid-1", kind: "box", name: "Lid 1", x: 40, z: 0, elevation: 0,
      width: 22, depth: 22, height: 3, rotation: 0, color: "#cc8844",
      lidFor: { body: "box-1", options: lidDefaults(0.2), parts: [] },
    } as unknown as WorkplaneShape);
    const shapes = [box, lid];
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root!.render(createElement(LayerlingEditor, {
      projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
      initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
      initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
    } as never)));
    await act(async () => view().onSelectShape("box-1"));
    await until(() => expect(MockCadWorker.instances.length).toBeGreaterThanOrEqual(1));

    await act(async () => tools().onHollow());
    await until(() => expect(applyBtn()).toBeTruthy());
    await act(async () => applyBtn()!.click());

    // Complete hollowing on w1 so Apply enters withPartsRemade -> exactLid (posts 2nd prepare)
    const w1 = activeWorker();
    await until(() => expect(w1.all("prepare")).toHaveLength(1));
    await emitReady(w1, w1.all("prepare")[0].requestId as number);
    await until(() => expect(w1.all("preview")).toHaveLength(1));
    await act(async () => w1.emit(fakePreview(w1.all("preview")[0].requestId as number)));
    await until(() => expect(w1.all("prepare")).toHaveLength(2));

    // Cancel while exactLid (inside withPartsRemade) is running
    await act(async () => cancelBtn()!.click());
    await settle(40);
    expect(w1.terminated).toBe(true);
    expect(applyBtn()!.disabled).toBe(false);
    expect(view().shapes[0].edgeTreatments).toBeUndefined();

    // Immediate re-Apply must succeed cleanly on replacement worker
    const w2 = activeWorker();
    await act(async () => applyBtn()!.click());
    await until(() => expect(w2.all("prepare")).toHaveLength(1));
    await emitReady(w2, w2.all("prepare")[0].requestId as number);
    await until(() => expect(w2.all("preview")).toHaveLength(1));
    await act(async () => w2.emit(fakePreview(w2.all("preview")[0].requestId as number)));
    await until(() => expect(w2.all("prepare")).toHaveLength(2));
    await emitReady(w2, w2.all("prepare")[1].requestId as number);
    await until(() => expect(w2.all("preview")).toHaveLength(2));
    await act(async () => w2.emit(fakePreview(w2.all("preview")[1].requestId as number)));
    await until(() => expect(applyBtn()).toBeNull());
    expect(view().shapes[0].edgeTreatments?.[0].kind).toBe("shell");
  });

  it("9: 'too thick' for an exact body, answered after a setting moved on, does not send it to the mesh later", async () => {
    await openEditor(1);
    // An offset leaves a mesh with its exact body behind it.
    await act(async () => tools().onOffset());
    await until(() => expect(applyBtn()).toBeTruthy());
    await act(async () => applyBtn()!.click());
    const w = activeWorker();
    await until(() => expect(w.all("prepare")).toHaveLength(1));
    await emitReady(w, w.latest("prepare")!.requestId as number);
    await until(() => expect(w.all("preview")).toHaveLength(1));
    await act(async () => w.emit(fakePreview(w.latest("preview")!.requestId as number)));
    await until(() => expect(applyBtn()).toBeNull());
    expect(view().shapes[0].cadBrep && view().shapes[0].importedMesh).toBeTruthy();

    const button = (label: RegExp) => [...container!.querySelectorAll("button")].find((entry) => label.test(entry.textContent ?? ""))!;
    await act(async () => tools().onHollow());
    await until(() => expect(w.all("prepare")).toHaveLength(2));
    await emitReady(w, w.latest("prepare")!.requestId as number);
    await until(() => expect(w.all("preview")).toHaveLength(2));
    const refused = w.latest("preview")!.requestId as number;
    await act(async () => button(/^Sharp/).click());
    await settle(320);
    await act(async () => w.emit({ type: "error", requestId: refused, message: TOO_THICK_MESSAGE }));
    await settle(80);
    await act(async () => button(/^Round/).click());
    await settle(320);
    // Whatever was at work for the other setting comes back, then the kernel is asked again for this one.
    for (let round = 0; round < 3; round++) {
      for (const message of w.all("prepare").slice(2)) await emitReady(w, message.requestId as number);
      for (const message of w.all("preview").slice(2)) await act(async () => w.emit({ type: "error", requestId: message.requestId, message: TOO_THICK_MESSAGE }));
      await settle(80);
    }
    expect(seen.meshHollowCalls).toBe(0);
    expect(errorEl()?.textContent).toMatch(/thinner wall/);
  });

  it("9b: only a refusal that means the same next time is remembered: 'too thick' never for a body the kernel has exactly, a group included", async () => {
    const { calledOffRefusalLasts } = await import("@/lib/meshHollow");
    const { CANNOT_HOLLOW_MESSAGE } = await import("@/lib/shellLimits");
    const importedMesh = { positions: [...cubePositions], normals: [...cubeNormals], indices: [...cubeIndices] };
    const body = (own: object) => ({ id: "b", kind: "mesh", x: 0, z: 0, elevation: 0, rotation: 0, width: 20, depth: 20, height: 20, ...own }) as unknown as WorkplaneShape;
    const child = body({ id: "c", kind: "box" });
    const tooThick = new Error(TOO_THICK_MESSAGE);
    const cannot = new Error(CANNOT_HOLLOW_MESSAGE);
    for (const exact of [body({ importedMesh, cadBrep: "B" }), body({ importedMesh, cadBrep: "B", groupedShapes: [child] })]) {
      expect(calledOffRefusalLasts(exact, tooThick)).toBe(false);
      expect(calledOffRefusalLasts(exact, cannot)).toBe(true);
    }
    // A mesh and nothing behind it goes to the mesh in any case; a box is asked by its measures.
    for (const other of [body({ importedMesh }), body({ kind: "box" })]) expect(calledOffRefusalLasts(other, tooThick)).toBe(true);
    expect(calledOffRefusalLasts(body({ importedMesh }), new Error("open or non-manifold"))).toBe(false);
  });

  it("10: the history view opened while the lid is made again says that edits are blocked", async () => {
    seen.fakeLid = true;
    const { LayerlingEditor } = await import("@/components/LayerlingEditor");
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const { editorHistoryEntry } = await import("@/lib/editorHistory");
    const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
    const { lidDefaults } = await import("@/lib/lidTool");
    const { t } = await import("@/lib/i18n");
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const make = (own: object) => canonicalizeShape({ kind: "box", z: 0, elevation: 0, rotation: 0, color: "#cc8844", ...own } as unknown as WorkplaneShape);
    const shapes = [
      make({ id: "box-1", name: "Box 1", x: 0, width: 20, depth: 20, height: 20 }),
      make({ id: "lid-1", name: "Lid", x: 40, width: 22, depth: 22, height: 3, lidFor: { body: "box-1", options: lidDefaults(0.2), parts: [] } }),
    ];
    const plane = horizontalPlacementWorkplane();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root!.render(createElement(LayerlingEditor, {
      projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
      initialHistory: [editorHistoryEntry([], [], [], plane), editorHistoryEntry(shapes, [], [], plane)], initialHistoryIndex: 1,
      initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
    } as never)));
    await act(async () => view().onSelectShape("box-1"));
    await until(() => expect(MockCadWorker.instances.length).toBeGreaterThanOrEqual(1));
    await act(async () => tools().onHollow());
    await until(() => expect(applyBtn()).toBeTruthy());
    await act(async () => applyBtn()!.click());
    const w = activeWorker();
    await until(() => expect(w.all("prepare")).toHaveLength(1));
    await emitReady(w, w.latest("prepare")!.requestId as number);
    await until(() => expect(w.all("preview")).toHaveLength(1));
    await act(async () => w.emit(fakePreview(w.latest("preview")!.requestId as number)));
    // The lid is being made again.
    await until(() => expect(w.all("prepare")).toHaveLength(2));
    await act(async () => tools().onHistoryView());
    await settle(50);
    await emitReady(w, w.latest("prepare")!.requestId as number);
    await settle(150);
    if (w.all("preview").length > 1) await act(async () => w.emit(fakePreview(w.latest("preview")!.requestId as number)));
    await until(() => expect(container!.textContent).toContain(t("status.historyViewBlocksEdits")));
  });
});
