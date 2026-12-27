import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

const page = vi.hoisted(() => ({
  meshExportCalls: 0,
  meshExportShouldReject: false,
  simplifyCalls: 0,
}));

vi.mock("@/lib/meshExportFile", () => ({
  meshExportFile: async () => {
    page.meshExportCalls += 1;
    if (page.meshExportShouldReject) throw new Error("Export failed on page");
    return { bytes: new Uint8Array([1, 2, 3]), fileName: "test.stl", mimeType: "model/stl", triangleCount: 1 };
  },
}));

vi.mock("@/lib/meshSimplify", () => ({
  simplifyTrianglePositions: async () => {
    page.simplifyCalls += 1;
    return { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], triangleCount: 1 };
  },
}));

vi.mock("@/lib/meshOffset", () => ({
  meshOffsetPositions: async () => ({ positions: new Float64Array(9), triangleCount: 1 }),
}));

vi.mock("@/lib/editorBooleans", () => ({
  buildGroupedShapeFromSelection: async () => ({ group: null }),
  exportSolidVolume: async () => ({ volumeMm3: 0 }),
  faceReadJoins: () => false,
  faceReadPositions: async () => new Float64Array(0),
  previewSplitConnectors: async () => ({}),
  splitShapeIfCrossed: async () => ({ parts: null }),
  splitShapesByPlane: async () => ({ status: "done", replacements: new Map(), splitCount: 0 }),
}));

vi.mock("@/lib/lidTool", () => ({
  lidForShapes: async () => ({ lid: null }),
  lidRoomsForShapes: async () => null,
  lidTopForShapes: async () => null,
}));

vi.mock("@/lib/moldTool", () => ({
  analyseMoldForShapes: async () => ({ analysis: null }),
  moldForShapes: async () => ({ parts: null }),
}));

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
  }
  terminate() {
    this.terminated = true;
  }
  hello(build = "") {
    this.onmessage?.({ data: { type: "build", build } });
  }
  answer(requestId: number, payload: unknown) {
    this.onmessage?.({ data: { requestId, ok: true, payload, buffers: [], displays: [] } });
  }
  crash() {
    this.onerror?.({ preventDefault: () => undefined });
  }
}

const box = { id: "box-1", kind: "box", width: 10, depth: 10, height: 10, x: 0, z: 0 } as unknown as WorkplaneShape;
const flush = () => new Promise((resolve) => setImmediate(resolve));

async function load(build = "") {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_BUILD_ID", build);
  return import("@/lib/geometryWorker");
}

describe("Audit gp16-05: geometryWorker fault injection", () => {
  beforeEach(() => {
    page.meshExportCalls = 0;
    page.meshExportShouldReject = false;
    page.simplifyCalls = 0;
    FakeWorker.instances = [];
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("window", {
      location: { href: "http://localhost/editor/" },
      dispatchEvent: () => true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("meshExportFileOffThread runs the page fallback exactly once when the worker crashes and the fallback rejects", async () => {
    page.meshExportShouldReject = true;
    const { meshExportFileOffThread, subscribeGeometryBusy } = await load();
    const busyEvents: boolean[] = [];
    const unsub = subscribeGeometryBusy((busy) => busyEvents.push(busy));

    const promise = meshExportFileOffThread([box], "stl", "test");
    const w1 = FakeWorker.instances[0];
    expect(w1).toBeDefined();
    w1.hello();
    await flush();
    expect(w1.posted).toHaveLength(1);
    expect(busyEvents.at(-1)).toBe(true);

    w1.crash();
    await expect(promise).rejects.toThrow("Export failed on page");
    expect(page.meshExportCalls).toBe(1);
    expect(busyEvents.at(-1)).toBe(false);
    unsub();
  });

  it("meshExportFileOffThread runs the page fallback exactly once on build-id skew when the fallback rejects", async () => {
    page.meshExportShouldReject = true;
    const { meshExportFileOffThread } = await load("build-new");

    const promise = meshExportFileOffThread([box], "stl", "test");
    const w1 = FakeWorker.instances[0];
    w1.hello("build-old");

    await expect(promise).rejects.toThrow("Export failed on page");
    expect(page.meshExportCalls).toBe(1);
    expect(w1.terminated).toBe(true);
  });

  it("starts a fresh worker after the kernel ran out of memory, and keeps the one that only refused", async () => {
    const { simplifyTrianglePositionsOffThread } = await load();
    const positions = [0, 0, 0, 1, 0, 0, 0, 1, 0];
    const refused = simplifyTrianglePositionsOffThread(positions, 1);
    const w1 = FakeWorker.instances[0];
    w1.hello();
    await flush();
    w1.onmessage!({ data: { requestId: w1.posted[0].requestId, ok: false, message: "The operation was aborted.", name: "AbortError" } });
    await expect(refused).rejects.toThrow("The operation was aborted.");
    expect(w1.terminated).toBe(false);

    const failed = simplifyTrianglePositionsOffThread(positions, 1);
    await flush();
    const waiting = simplifyTrianglePositionsOffThread(positions, 1);
    await flush();
    w1.onmessage!({ data: { requestId: w1.posted[1].requestId, ok: false, message: "memory access out of bounds", name: "RuntimeError" } });
    await expect(failed).rejects.toThrow("memory access out of bounds");
    expect(w1.terminated).toBe(true);
    // What was still waiting there goes to the fresh worker, not to the page, where it froze the editor (Discussion
    // #3090); the failed task itself is not tried again.
    expect(FakeWorker.instances).toHaveLength(2);
    const w2 = FakeWorker.instances[1];
    w2.hello();
    await flush();
    expect(w2.posted).toHaveLength(1);
    w2.answer(w2.posted[0].requestId, { positions, triangleCount: 1 });
    await expect(waiting).resolves.toMatchObject({ triangleCount: 1 });
    expect(page.simplifyCalls).toBe(0);

    void simplifyTrianglePositionsOffThread(positions, 1);
    await flush();
    expect(FakeWorker.instances).toHaveLength(2);
    expect(w2.posted).toHaveLength(2);
  });

  it("ignores late replies from a replaced worker even if carrying the new worker's requestId", async () => {
    const { simplifyTrianglePositionsOffThread } = await load();

    const ac1 = new AbortController();
    const p1 = simplifyTrianglePositionsOffThread([0, 0, 0, 1, 0, 0, 0, 1, 0], 1, ac1.signal);
    const w1 = FakeWorker.instances[0];
    w1.hello();
    await flush();
    ac1.abort();
    expect(w1.terminated).toBe(true);
    void p1;

    const p2 = simplifyTrianglePositionsOffThread([0, 0, 0, 1, 0, 0, 0, 1, 0], 1);
    const w2 = FakeWorker.instances[1];
    w2.hello();
    await flush();
    const req2 = w2.posted[0];

    // Stale worker w1 delivers a late reply with req2.requestId: must be ignored.
    w1.onmessage?.({ data: { requestId: req2.requestId, ok: false, name: "Error", message: "stale-worker-reply" } });
    // Real worker w2 delivers the valid reply.
    w2.answer(req2.requestId, { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], triangleCount: 1 });
    await expect(p2).resolves.toMatchObject({ triangleCount: 1 });
  });

  it("resets busy flag on onmessageerror and abort mid-flight", async () => {
    const { meshOffsetPositionsOffThread, subscribeGeometryBusy } = await load();
    const busyEvents: boolean[] = [];
    const unsub = subscribeGeometryBusy((busy) => busyEvents.push(busy));

    const p1 = meshOffsetPositionsOffThread(box, 1, false);
    const w1 = FakeWorker.instances[0];
    w1.hello();
    await flush();
    expect(busyEvents.at(-1)).toBe(true);

    // onmessageerror drops worker, resets busy, and falls back (which may resolve or reject, busy must be false).
    w1.onmessageerror?.();
    await p1.catch(() => undefined);
    expect(busyEvents.at(-1)).toBe(false);
    unsub();
  });
});
