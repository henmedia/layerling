// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OffsetPanel } from "@/components/workplane/OffsetPanel";
import { ShellPanel } from "@/components/workplane/ShellPanel";
import { DeleteFacePanel } from "@/components/workplane/DeleteFacePanel";
import { combineAbortSignals, HollowCalledOff } from "@/lib/hollowCallOff";
import { t } from "@/lib/i18n";
import { DEFAULT_WORKSPACE_SETTINGS, type WorkplaneShape } from "@/types/layerling";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";
const WORKSPACE: WorkplaneWorkspaceSettings = DEFAULT_WORKSPACE_SETTINGS ?? {
  units: "mm",
  scale: "1:1",
  accuracy: 0.1,
  gridSize: 200,
  snapGrid: 1,
  booleanTriangleLimit: 300000,
} as WorkplaneWorkspaceSettings;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function mount(element: ReturnType<typeof createElement>) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => root!.render(element));
  return container;
}

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("OffsetPanel, ShellPanel and DeleteFacePanel cancel usability while busy", () => {
  it("OffsetPanel keeps Cancel and header X enabled while busy, and disables them only when cancelDisabled is true", () => {
    const onCancel = vi.fn();
    const onApply = vi.fn();
    const baseProps = {
      targetName: "Box 1",
      distance: 1,
      shrink: false,
      sideways: false,
      keepCopy: false,
      edges: "round" as const,
      workspace: WORKSPACE,
      busy: true,
      error: null,
      appliedFeatureCount: 0,
      reversibleFeatureCount: 0,
      historyOptions: [],
      onRemoveFeature: vi.fn(),
      onDistanceChange: vi.fn(),
      onShrinkChange: vi.fn(),
      onSidewaysChange: vi.fn(),
      onKeepCopyChange: vi.fn(),
      onEdgesChange: vi.fn(),
      onApply,
      onCancel,
    };
    const view = mount(createElement(OffsetPanel, baseProps));
    const closeBtn = view.querySelector<HTMLButtonElement>(`button[aria-label="${t("offset.cancel")}"]`)!;
    const cancelBtn = view.querySelector<HTMLButtonElement>(".edge-modifier-footer button.secondary")!;
    const applyBtn = view.querySelector<HTMLButtonElement>(".edge-modifier-footer button.primary")!;
    expect(closeBtn.disabled).toBe(false);
    expect(cancelBtn.disabled).toBe(false);
    expect(applyBtn.disabled).toBe(true);
    act(() => {
      cancelBtn.click();
      closeBtn.click();
      applyBtn.click();
    });
    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(onApply).not.toHaveBeenCalled();

    mount(createElement(OffsetPanel, { ...baseProps, cancelDisabled: true }));
    expect(closeBtn.disabled).toBe(true);
    expect(cancelBtn.disabled).toBe(true);
  });

  it("ShellPanel keeps Cancel and header X enabled while busy, and disables them only when cancelDisabled is true", () => {
    const onCancel = vi.fn();
    const onApply = vi.fn();
    const baseProps = {
      targetName: "Box 1",
      thickness: 2,
      maxThickness: 10,
      openings: "top" as const,
      edges: "round" as const,
      stack: 0,
      stackOffered: false,
      gridCells: 0,
      gridFit: false,
      gridMax: 0,
      gridColumns: 0,
      gridRows: 0,
      dividers: null,
      shelf: 0,
      shelfHeight: 5,
      shelfOffered: false,
      workspace: WORKSPACE,
      busy: true,
      error: null,
      appliedFeatureCount: 0,
      reversibleFeatureCount: 0,
      historyOptions: [],
      onRemoveFeature: vi.fn(),
      onThicknessChange: vi.fn(),
      onOpeningsChange: vi.fn(),
      onEdgesChange: vi.fn(),
      onStackChange: vi.fn(),
      onGridChange: vi.fn(),
      onGridSize: vi.fn(),
      onDividersChange: vi.fn(),
      onShelfChange: vi.fn(),
      onShelfHeightChange: vi.fn(),
      onApply,
      onCancel,
    };
    const view = mount(createElement(ShellPanel, baseProps));
    const closeBtn = view.querySelector<HTMLButtonElement>(`button[aria-label="${t("shell.cancel")}"]`)!;
    const cancelBtn = view.querySelector<HTMLButtonElement>(".edge-modifier-footer button.secondary")!;
    const applyBtn = view.querySelector<HTMLButtonElement>(".edge-modifier-footer button.primary")!;
    expect(closeBtn.disabled).toBe(false);
    expect(cancelBtn.disabled).toBe(false);
    expect(applyBtn.disabled).toBe(true);
    act(() => {
      cancelBtn.click();
      closeBtn.click();
      applyBtn.click();
    });
    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(onApply).not.toHaveBeenCalled();

    mount(createElement(ShellPanel, { ...baseProps, cancelDisabled: true }));
    expect(closeBtn.disabled).toBe(true);
    expect(cancelBtn.disabled).toBe(true);
  });

  it("DeleteFacePanel keeps Cancel and header X enabled while busy", () => {
    const onCancel = vi.fn();
    const view = mount(createElement(DeleteFacePanel, {
      targetName: "Box 1",
      faceCount: 1,
      thinCount: 0,
      preparing: false,
      busy: true,
      error: null,
      appliedFeatureCount: 0,
      reversibleFeatureCount: 0,
      historyOptions: [],
      onRemoveFeature: vi.fn(),
      onClear: vi.fn(),
      onApply: vi.fn(),
      onCancel,
    }));
    const closeBtn = view.querySelector<HTMLButtonElement>(`button[aria-label="${t("deleteFace.cancel")}"]`)!;
    const cancelBtn = view.querySelector<HTMLButtonElement>(".edge-modifier-footer button.secondary")!;
    expect(closeBtn.disabled).toBe(false);
    expect(cancelBtn.disabled).toBe(false);
    act(() => {
      cancelBtn.click();
      closeBtn.click();
    });
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});

describe("combineAbortSignals", () => {
  it("aborts when either input aborts and cleans up listeners on dispose", () => {
    const a = new AbortController();
    const b = new AbortController();
    const joined = combineAbortSignals(a.signal, b.signal);
    expect(joined.signal?.aborted).toBe(false);
    b.abort();
    expect(joined.signal?.aborted).toBe(true);

    const c = new AbortController();
    const d = new AbortController();
    const disposed = combineAbortSignals(c.signal, d.signal);
    disposed.dispose();
    c.abort();
    expect(disposed.signal?.aborted).toBe(false);
  });
});

describe("geometryWorker cancellation for meshOffset and openWall", () => {
  class FakeWorker {
    static instances: FakeWorker[] = [];
    onmessage: ((event: { data: unknown }) => void) | null = null;
    onerror: ((event: { preventDefault: () => void }) => void) | null = null;
    onmessageerror: (() => void) | null = null;
    posted: Array<{ requestId: number; task: string }> = [];
    terminated = false;
    constructor() {
      FakeWorker.instances.push(this);
    }
    postMessage(message: { requestId: number; task: string }) {
      this.posted.push(message);
      if (message.task === "warm") {
        queueMicrotask(() => this.answer(message.requestId, undefined));
      }
    }
    terminate() {
      this.terminated = true;
    }
    hello() {
      this.onmessage?.({ data: { type: "build", build: "" } });
    }
    answer(requestId: number, payload: unknown) {
      this.onmessage?.({ data: { requestId, ok: true, payload, buffers: [] } });
    }
  }

  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  const box = { id: "box", kind: "box", name: "Box", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#cc8844" } as unknown as WorkplaneShape;

  beforeEach(() => {
    FakeWorker.instances = [];
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubEnv("NEXT_PUBLIC_BUILD_ID", "");
  });

  it("stops meshOffset immediately on abort and re-sends waiting printCheck to a fresh worker", async () => {
    vi.resetModules();
    const { meshOffsetPositionsOffThread, checkPrintOffThread } = await import("@/lib/geometryWorker");
    const abort = new AbortController();
    void meshOffsetPositionsOffThread(box, 1, false, abort.signal);
    const printPromise = checkPrintOffThread([box], { nozzle: 0.4 });
    const first = FakeWorker.instances[0];
    first.hello();
    await flush();
    expect(first.posted.map((m) => m.task)).toEqual(["meshOffset", "printCheck"]);

    abort.abort();
    expect(first.terminated).toBe(true);
    await flush();
    const second = FakeWorker.instances[1];
    expect(second).toBeDefined();
    second.hello();
    await flush();
    expect(second.posted.map((m) => m.task)).toEqual(["printCheck"]);
    second.answer(second.posted[0].requestId, { nozzleMm: 0.4, checkedOn: "worker" });
    await expect(printPromise).resolves.toEqual({ nozzleMm: 0.4, checkedOn: "worker" });
  });

  it("stops openWall immediately on abort and re-sends waiting printCheck to a fresh worker", async () => {
    vi.resetModules();
    const { openWallPositionsOffThread, checkPrintOffThread } = await import("@/lib/geometryWorker");
    const abort = new AbortController();
    void openWallPositionsOffThread(box, box, { cell: 9, web: 1.5, seed: 1 }, 2, ["top"], abort.signal);
    const printPromise = checkPrintOffThread([box], { nozzle: 0.4 });
    const first = FakeWorker.instances[0];
    first.hello();
    await flush();
    expect(first.posted.map((m) => m.task)).toEqual(["openWall", "printCheck"]);

    abort.abort();
    expect(first.terminated).toBe(true);
    await flush();
    const second = FakeWorker.instances[1];
    expect(second).toBeDefined();
    second.hello();
    await flush();
    expect(second.posted.map((m) => m.task)).toEqual(["printCheck"]);
    second.answer(second.posted[0].requestId, { nozzleMm: 0.4, checkedOn: "worker" });
    await expect(printPromise).resolves.toEqual({ nozzleMm: 0.4, checkedOn: "worker" });
  });

  it("leaves no orphaned workers after 10 start/cancel cycles of meshOffset", async () => {
    vi.resetModules();
    const { meshOffsetPositionsOffThread, callOffGeometryTask } = await import("@/lib/geometryWorker");
    for (let i = 0; i < 10; i += 1) {
      const abort = new AbortController();
      void meshOffsetPositionsOffThread(box, 1, false, abort.signal);
      const live = FakeWorker.instances.filter((w) => !w.terminated);
      expect(live).toHaveLength(1);
      live[0].hello();
      await flush();
      callOffGeometryTask(abort);
      await flush();
    }
    const stillLive = FakeWorker.instances.filter((w) => !w.terminated);
    expect(stillLive.length).toBeLessThanOrEqual(1);
    expect(FakeWorker.instances.filter((w) => w.terminated).length).toBeGreaterThanOrEqual(10);
  });

  it("aborts offsetThroughOutlines with HollowCalledOff before running", async () => {
    vi.resetModules();
    const { offsetThroughOutlines } = await import("@/lib/outlineOffset");
    const { HollowCalledOff: FreshHollowCalledOff } = await import("@/lib/hollowCallOff");
    const abort = new AbortController();
    abort.abort();
    await expect(offsetThroughOutlines(box, 1, false, "round", async () => null, { signal: abort.signal })).rejects.toBeInstanceOf(FreshHollowCalledOff);
  });
});
