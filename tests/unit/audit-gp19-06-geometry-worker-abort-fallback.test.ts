import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

const page = vi.hoisted(() => ({
  slowSimplifyResolve: null as (() => void) | null,
  useSlowSimplify: false,
  throwSyncOnOffset: false,
  offsetCalls: 0,
  simplifyCalls: 0,
}));

vi.mock("@/lib/meshSimplify", () => ({
  simplifyTrianglePositions: async (_pos: ArrayLike<number>, target: number) => {
    page.simplifyCalls += 1;
    if (page.useSlowSimplify) {
      await new Promise<void>((resolve) => {
        page.slowSimplifyResolve = resolve;
      });
    }
    return { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], triangleCount: target };
  },
}));

vi.mock("@/lib/meshOffset", () => ({
  meshOffsetPositions: (_shape: WorkplaneShape, distance: number) => {
    page.offsetCalls += 1;
    if (page.throwSyncOnOffset) throw new Error("sync fallback boom");
    return Promise.resolve({ positions: new Float64Array([distance]), triangleCount: 1 });
  },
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

async function load() {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_BUILD_ID", "");
  return import("@/lib/geometryWorker");
}

describe("Audit gp19-06: geometryWorker abort contract on fallback & dropWorker isolation", () => {
  beforeEach(() => {
    page.slowSimplifyResolve = null;
    page.useSlowSimplify = false;
    page.throwSyncOnOffset = false;
    page.offsetCalls = 0;
    page.simplifyCalls = 0;
    FakeWorker.instances = [];
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("window", {
      location: { href: "http://localhost/editor/" },
      dispatchEvent: () => true,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("does not settle an aborted request when dropWorker falls back to the page", async () => {
    page.useSlowSimplify = true;
    const { simplifyTrianglePositionsOffThread } = await load();
    const ac = new AbortController();
    let settled = false;
    const p = simplifyTrianglePositionsOffThread([0, 0, 0, 1, 0, 0, 0, 1, 0], 10, ac.signal).then(
      () => { settled = true; },
      () => { settled = true; },
    );

    const w1 = FakeWorker.instances[0];
    w1.hello();
    await flush();
    w1.crash();
    await flush();

    // Caller aborts while the page fallback is still running
    ac.abort();
    page.slowSimplifyResolve?.();
    await flush();
    await flush();

    expect(settled).toBe(false);
    void p;
  }, 15_000);

  it("does not settle an aborted request when running directly on the page fallback (no Worker)", async () => {
    vi.stubGlobal("Worker", undefined);
    page.useSlowSimplify = true;
    const { simplifyTrianglePositionsOffThread } = await load();
    const ac = new AbortController();
    let settled = false;
    const p = simplifyTrianglePositionsOffThread([0, 0, 0, 1, 0, 0, 0, 1, 0], 10, ac.signal).then(
      () => { settled = true; },
      () => { settled = true; },
    );

    await flush();
    ac.abort();
    page.slowSimplifyResolve?.();
    await flush();
    await flush();

    expect(settled).toBe(false);
    void p;
  }, 15_000);

  it("isolates a synchronous fallback throw in dropWorker so other orphaned requests still settle", async () => {
    page.throwSyncOnOffset = true;
    const { meshOffsetPositionsOffThread, simplifyTrianglePositionsOffThread } = await load();

    const p1 = meshOffsetPositionsOffThread(box, 1, false);
    const p2 = simplifyTrianglePositionsOffThread([0, 0, 0, 1, 0, 0, 0, 1, 0], 42);
    const w1 = FakeWorker.instances[0];
    w1.hello();
    await flush();
    expect(w1.posted).toHaveLength(2);

    w1.crash();
    await expect(p1).rejects.toThrow("sync fallback boom");
    await expect(p2).resolves.toMatchObject({ triangleCount: 42 });
  });
});
