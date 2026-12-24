// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildVaseBody, type VaseBodyWorkerRequest } from "@/lib/vaseBody";
import { normalizeVaseSettings } from "@/lib/vaseSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

/** Worker whose replies are released manually by the test so races and timeouts are deterministic. */
class ControlledWorker {
  static requests: VaseBodyWorkerRequest[] = [];
  static held: Array<{ request: VaseBodyWorkerRequest; reply: () => void }> = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  terminated = false;
  postMessage(request: VaseBodyWorkerRequest) {
    ControlledWorker.requests.push(request);
    ControlledWorker.held.push({
      request,
      reply: () => {
        if (this.terminated) return;
        this.onmessage?.({ data: { requestId: request.requestId, body: buildVaseBody(request.settings) } });
      },
    });
  }
  terminate() {
    this.terminated = true;
  }
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetModules();
  ControlledWorker.requests = [];
  ControlledWorker.held = [];
});

function makeVase(id: string, overrides: Record<string, unknown> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "vase")!;
  const base = makeShapeFromAsset(asset, { x: 0, z: 0 }) as WorkplaneShape;
  return {
    ...base,
    id,
    vase: normalizeVaseSettings({ ...base.vase, quality: "standard", ...overrides }),
  };
}

function flushWorkerAll() {
  while (ControlledWorker.held.length) {
    const next = ControlledWorker.held.shift()!;
    act(() => next.reply());
  }
}

function pointer(target: Element, type: string, x: number, y: number) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
  Object.defineProperty(event, "pointerId", { value: 1 });
  target.dispatchEvent(event);
}

async function dragPointInWindow(panel: HTMLElement, index: number) {
  const svg = panel.querySelector<SVGSVGElement>(".vase-drawing-host svg")!;
  (svg as unknown as { setPointerCapture: () => void }).setPointerCapture = () => {};
  (SVGElement.prototype as unknown as { getScreenCTM: () => null }).getScreenCTM ??= () => null;
  const hit = panel.querySelectorAll(".vase-drawing-host .vz-hit")[index];
  act(() => pointer(hit, "pointerdown", 10, 10));
  act(() => pointer(svg, "pointermove", 20, 10));
  await act(async () => {
    vi.advanceTimersByTime(20);
  });
  act(() => pointer(svg, "pointerup", 20, 10));
}

describe("Audit gp33-12: vase off-thread fallback timers and superseding races", () => {
  it("a hold ended and superseded by a non-held panel edit cancels its 8 s timer, waits for that edit in full detail, and never clobbers it", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", ControlledWorker);
    const { vaseDraftBuild } = await import("@/lib/vaseSettings");
    const { applyVaseChange, beginVaseDraft } = await import("@/lib/vaseDraft");

    const frame = { id: "v-nonheld", width: 80, depth: 80, height: 120 };
    const v1 = normalizeVaseSettings({ section: "vieleck", polySides: 5, quality: "standard" });
    const v2 = normalizeVaseSettings({ section: "vieleck", polySides: 7, quality: "standard" });
    const applied: Array<{ source: string; polySides: number }> = [];
    const released = vi.fn();

    const hold = beginVaseDraft(frame.id, released);
    applyVaseChange(frame, v1, (patch) => applied.push({ source: "hold1", polySides: patch.vase.polySides }));
    // Answer coarse step so the worker is free for the full build.
    flushWorkerAll();
    expect(vaseDraftBuild(frame.id)).toBe(true);

    // End the hold: queues full build for v1 and arms the 8 s fallback timer.
    hold.end();
    expect(ControlledWorker.held).toHaveLength(1);
    expect(released).not.toHaveBeenCalled();

    // Before the worker finishes v1's full build, the user clicks a non-held setting (v2).
    applyVaseChange(frame, v2, (patch) => applied.push({ source: "click2", polySides: patch.vase.polySides }));

    // The coarse body stays on show until v2's is there (drawn in full before, it would be built on the editor's own
    // thread), and the hold is over only then: a step to undo written now would have the coarse state in it.
    expect(vaseDraftBuild(frame.id)).toBe(true);
    expect(released).not.toHaveBeenCalled();

    // Worker finishes v1 (dropped) and then v2 (applied in full detail, not coarse "entwurf").
    flushWorkerAll();
    const v2Req = ControlledWorker.requests.find((r) => r.settings.polySides === 7);
    expect(v2Req).toBeDefined();
    expect(v2Req!.settings.quality).toBe("standard");
    expect(applied.at(-1)).toEqual({ source: "click2", polySides: 7 });
    expect(vaseDraftBuild(frame.id)).toBe(false);
    expect(released).toHaveBeenCalledTimes(1);

    // Advance past 8 s: orphaned timer must NOT fire or clobber v2 with v1!
    const countBefore = applied.length;
    await vi.advanceTimersByTimeAsync(16000);
    expect(applied).toHaveLength(countBefore);
    expect(released).toHaveBeenCalledTimes(1);
  }, 20000);

  it("a hold ended and superseded by a second hold cancels its 8 s timer and does not end the second hold early or clobber it", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", ControlledWorker);
    const { vaseDraftBuild } = await import("@/lib/vaseSettings");
    const { applyVaseChange, beginVaseDraft } = await import("@/lib/vaseDraft");

    const frame = { id: "v-rehold", width: 80, depth: 80, height: 120 };
    const v1 = normalizeVaseSettings({ section: "vieleck", polySides: 5, quality: "standard" });
    const v2 = normalizeVaseSettings({ section: "vieleck", polySides: 8, quality: "standard" });
    const updates: Array<{ from: string; polySides: number }> = [];
    const rel1 = vi.fn();
    const rel2 = vi.fn();

    const hold1 = beginVaseDraft(frame.id, rel1);
    applyVaseChange(frame, v1, (patch) => updates.push({ from: "h1", polySides: patch.vase.polySides }));
    flushWorkerAll();

    hold1.end();
    expect(ControlledWorker.held).toHaveLength(1);

    // Second hold begins before hold1's full build completes, and stays held past 8 s.
    const hold2 = beginVaseDraft(frame.id, rel2);
    applyVaseChange(frame, v2, (patch) => updates.push({ from: "h2", polySides: patch.vase.polySides }));
    flushWorkerAll();
    // Let hold 2's coarse step show, then hold past hold 1's 8 s fallback window.
    await vi.advanceTimersByTimeAsync(400);
    const countAfterH2 = updates.length;
    expect(updates).toEqual([]);

    await vi.advanceTimersByTimeAsync(9000);
    // Hold 1's 8 s timer must NOT have fired, ended hold 2, turned off draft mode, or clobbered v2.
    expect(rel1).not.toHaveBeenCalled();
    expect(vaseDraftBuild(frame.id)).toBe(true);
    expect(updates).toHaveLength(countAfterH2);

    // Releasing hold 2 completes cleanly in full detail.
    hold2.end();
    flushWorkerAll();
    expect(rel2).toHaveBeenCalledTimes(1);
    expect(vaseDraftBuild(frame.id)).toBe(false);
    expect(updates.at(-1)).toEqual({ from: "h2", polySides: 8 });
  }, 20000);

  it("usePendingVase follows from a change in the panel to one on the board, and is over with its body", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", ControlledWorker);
    const { applyVaseChange, applyVaseDrawing, usePendingVase } = await import("@/lib/vaseDraft");

    const frame = { id: "v-pending", width: 80, depth: 80, height: 120 };
    const vPanel = normalizeVaseSettings({ section: "vieleck", polySides: 6, quality: "standard" });
    const vDraw = normalizeVaseSettings({ section: "vieleck", polySides: 9, quality: "standard" });

    let observed: unknown = "unset";
    function Probe() {
      observed = usePendingVase(frame.id);
      return null;
    }
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root!.render(createElement(Probe)));
    expect(observed).toBeNull();

    act(() => applyVaseChange(frame, vPanel, () => {}));
    expect(observed).toBe(vPanel);

    // Drawing window submits a newer build for the same vase before the worker answers.
    const drawApplied = vi.fn();
    act(() => {
      applyVaseDrawing({ id: frame.id, vase: vPanel }, { ...vDraw, height: 120, diameter: 80 }, drawApplied);
    });
    expect((observed as { polySides: number }).polySides).toBe(9);

    flushWorkerAll();
    expect(drawApplied).toHaveBeenCalledTimes(1);
    expect(observed).toBeNull();
  }, 20000);

  it("VaseDrawingWindow build superseded by a panel edit cancels its 8 s timer and never clobbers the panel edit", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", ControlledWorker);
    const { VaseDrawingWindow } = await import("@/components/workplane/VaseDrawingWindow");
    const { applyVaseChange } = await import("@/lib/vaseDraft");

    const shape = makeVase("v-draw-panel", { section: "vieleck", polySides: 6, twist: 20 });
    const drawUpdates: Array<Partial<WorkplaneShape>> = [];
    const panelUpdates: Array<Partial<WorkplaneShape>> = [];
    const holds: boolean[] = [];

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(createElement(VaseDrawingWindow, {
        shape,
        disabled: false,
        onUpdate: (patch) => drawUpdates.push(patch),
        onInteractionActiveChange: (active) => holds.push(active),
        onClose: () => {},
      }));
    });
    const panelEl = document.querySelector<HTMLElement>(".vase-drawing-window")!;
    await dragPointInWindow(panelEl, 0);
    // The final full drawing build is now waiting on the worker.
    expect(ControlledWorker.held.length).toBeGreaterThan(0);
    const updatesBeforePanel = drawUpdates.length;

    // User makes a non-held edit in the panel before the worker answers.
    const panelVase = normalizeVaseSettings({ ...shape.vase, polySides: 10 });
    act(() => {
      applyVaseChange({ id: shape.id, width: shape.width, depth: shape.depth, height: shape.height }, panelVase, (patch) => panelUpdates.push(patch));
    });
    // The drag's steps are on the vase in the Draft detail: it is over once the panel's body is there.
    expect(holds.at(-1)).toBe(true);

    // Answer the worker (panel edit finishes).
    flushWorkerAll();
    expect(holds.at(-1)).toBe(false);
    expect(panelUpdates).toHaveLength(1);
    expect(drawUpdates).toHaveLength(updatesBeforePanel);

    // Advance past 8 s: the superseded drawing build's fallback timer must NOT fire or clobber the panel edit!
    await vi.advanceTimersByTimeAsync(16000);
    expect(drawUpdates).toHaveLength(updatesBeforePanel);
  }, 20000);

  it("superseded vaseDrawingPatchOffThread never synchronously builds the stale body on the main thread at 8 s", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", ControlledWorker);
    const { vaseDrawingPatchOffThread, vaseShapePatchOffThread } = await import("@/lib/vaseShape");

    const shape = { id: "v-no-sync-build", vase: normalizeVaseSettings({ section: "vieleck", polySides: 6, quality: "standard" }) };
    const staleDrawing = { ...normalizeVaseSettings(shape.vase), polySides: 9, height: 115, diameter: 77 };
    const newerDrawing = { ...normalizeVaseSettings(shape.vase), polySides: 7, height: 115, diameter: 77 };
    const staleApplied = vi.fn();
    const newerApplied = vi.fn();

    // Start staleDrawing (worker does not answer it yet), then supersede with newerDrawing.
    vaseDrawingPatchOffThread(shape, staleDrawing, staleApplied);
    vaseDrawingPatchOffThread(shape, newerDrawing, newerApplied);

    // Flush the worker (staleDrawing's cancelled reply is ignored, newerDrawing finishes).
    flushWorkerAll();
    expect(newerApplied).toHaveBeenCalledTimes(1);
    expect(staleApplied).not.toHaveBeenCalled();

    // Advance past 8 s: staleDrawing's fallback timer must NOT have run or populated builtCache on the main thread.
    await vi.advanceTimersByTimeAsync(16000);
    expect(staleApplied).not.toHaveBeenCalled();

    // Proof that staleDrawing was never built into builtCache: requesting its body still goes to the worker.
    const reqsBefore = ControlledWorker.requests.length;
    vaseShapePatchOffThread({ id: shape.id, width: 77, depth: 77, height: 115 }, normalizeVaseSettings({ ...staleDrawing, height: shape.vase.height, diameter: shape.vase.diameter }), () => {}, { full: true });
    expect(ControlledWorker.requests.length).toBe(reqsBefore + 1);
  }, 20000);

  it("an in-flight build of the drawing window goes on over its own coarse steps, and is finished before Undo or an MCP change", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", ControlledWorker);
    const { VaseDrawingWindow } = await import("@/components/workplane/VaseDrawingWindow");
    const { finishVases } = await import("@/lib/vaseDraft");

    const shape = makeVase("v-draw-undo", { section: "vieleck", polySides: 6 });
    const drawUpdates: Array<Partial<WorkplaneShape>> = [];
    const holds: boolean[] = [];
    const renderWith = (next: WorkplaneShape) => {
      act(() => {
        root!.render(createElement(VaseDrawingWindow, {
          shape: next,
          disabled: false,
          onUpdate: (patch) => drawUpdates.push(patch),
          onInteractionActiveChange: (active) => holds.push(active),
          onClose: () => {},
        }));
      });
    };

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    renderWith(shape);

    const panelEl = document.querySelector<HTMLElement>(".vase-drawing-window")!;
    await dragPointInWindow(panelEl, 0);
    expect(ControlledWorker.held.length).toBeGreaterThan(0);
    const ownDraftPatch = drawUpdates.at(-1)!;
    const countBeforeOwnEcho = drawUpdates.length;

    // 1) Re-rendering with our OWN emitted draft patch must NOT cancel our in-flight final build (GP31 lesson).
    renderWith({ ...shape, ...ownDraftPatch });
    expect(holds.at(-1)).toBe(true);

    // 2) Undo and an MCP change have it finished first (LayerlingEditor: settleVases) and put another vase there.
    act(() => { expect(finishVases()).toBe(true); });
    expect(drawUpdates).toHaveLength(countBeforeOwnEcho + 1);
    const undone = makeVase(shape.id, { section: "kreis", polySides: 4, wall: 4 });
    renderWith(undone);
    expect(holds.at(-1)).toBe(false);

    // Even if the worker later replies and 16 s elapse, the stale drawing patch must NOT clobber Undo/MCP.
    flushWorkerAll();
    await vi.advanceTimersByTimeAsync(16000);
    expect(drawUpdates).toHaveLength(countBeforeOwnEcho + 1);
  }, 20000);

  it("still falls back after 8 s when the worker genuinely stalls without a superseding change", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", ControlledWorker);
    const { vaseDraftBuild } = await import("@/lib/vaseSettings");
    const { applyVaseChange, beginVaseDraft } = await import("@/lib/vaseDraft");
    const { vaseDrawingPatch, vaseDrawingPatchOffThread } = await import("@/lib/vaseShape");

    // 1) The end of a hold on a silent worker still finishes at 8 s.
    const frame = { id: "v-stall-draft", width: 70, depth: 70, height: 100 };
    const vase = normalizeVaseSettings({ section: "vieleck", polySides: 5, quality: "standard" });
    const updates: unknown[] = [];
    const released = vi.fn();
    const hold = beginVaseDraft(frame.id, released);
    applyVaseChange(frame, vase, (p) => updates.push(p));
    flushWorkerAll();
    // Past the pause between two coarse steps shown.
    await vi.advanceTimersByTimeAsync(400);
    hold.end();
    // Worker never answers:
    await vi.advanceTimersByTimeAsync(8000);
    expect(released).toHaveBeenCalledTimes(1);
    expect(vaseDraftBuild(frame.id)).toBe(false);
    expect(updates).toHaveLength(1);

    // 2) vaseDrawingPatchOffThread on a silent worker still finishes at 8 s.
    const shape = { id: "v-stall-draw", vase: normalizeVaseSettings({ section: "vieleck", twist: 30, quality: "entwurf" }) };
    const drawing = { ...normalizeVaseSettings(shape.vase), height: 90, diameter: 60 };
    const applied = vi.fn();
    vaseDrawingPatchOffThread(shape, drawing, applied);
    await vi.advanceTimersByTimeAsync(8000);
    expect(applied).toHaveBeenCalledTimes(1);
    expect(applied.mock.calls[0][0]).toEqual(vaseDrawingPatch(shape, drawing));
  }, 20000);

  it("a worker stuck at a vase nobody waits for any more is given up on by the next one, so only that one waits", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", ControlledWorker);
    const { applyVaseChange, dropVases } = await import("@/lib/vaseDraft");
    const vase = (polySides: number) => normalizeVaseSettings({ section: "vieleck", polySides, quality: "standard" });
    const applied: number[] = [];
    const change = (id: string, sides: number) => applyVaseChange({ id, width: 60, depth: 60, height: 77 }, vase(sides), (patch) => applied.push(patch.vase.polySides));
    change("v-stuck", 5);
    dropVases(true);
    ControlledWorker.held = [];
    change("v-next", 6);
    await vi.advanceTimersByTimeAsync(8000);
    expect(applied).toEqual([6]);
    change("v-next", 7);
    flushWorkerAll();
    expect(applied).toEqual([6, 7]);
  }, 20000);
});
