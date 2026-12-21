import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

const mocks = vi.hoisted(() => ({
  faceReads: 0,
  moldResolve: null as (() => void) | null,
  simplifyResolve: null as (() => void) | null,
  splitOutcome: { status: "done", replacements: new Map(), splitCount: 0 } as unknown,
  splitCalls: 0,
}));

vi.mock("@/lib/editorBooleans", () => ({
  buildGroupedShapeFromSelection: async () => ({ group: null, booleanSelection: [], hasSolid: true, hasHole: false, hasImportedMesh: false, consumed: true }),
  exportSolidVolume: async () => ({ volumeMm3: 1 }),
  faceReadJoins: (shape: { groupedShapes?: unknown[] }) => Boolean(shape.groupedShapes),
  faceReadPositions: async () => {
    mocks.faceReads += 1;
    return new Float64Array([0, 0, 0]);
  },
  previewSplitConnectors: async () => ({ connectors: [] }),
  splitShapeIfCrossed: async () => ({ parts: null }),
  splitShapesByPlane: async (_targets: unknown, _plane: unknown, stillCurrent: () => boolean) => {
    mocks.splitCalls += 1;
    if (!stillCurrent()) return { status: "cancelled" };
    return mocks.splitOutcome;
  },
}));

vi.mock("@/lib/moldTool", () => ({
  analyseMoldForShapes: async () => {
    await new Promise<void>((resolve) => {
      mocks.moldResolve = resolve;
    });
    return { analysis: null, notes: ["page"] };
  },
  moldForShapes: async () => ({ parts: null }),
}));

vi.mock("@/lib/meshSimplify", () => ({
  simplifyTrianglePositions: async () => {
    await new Promise<void>((resolve) => {
      mocks.simplifyResolve = resolve;
    });
    return { positions: new Float64Array([0, 0, 0]), triangleCount: 1 };
  },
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
    this.onmessage?.({ data: { requestId, ok: true, payload, buffers: [] } });
  }
}

const box = { id: "b1", kind: "box" } as unknown as WorkplaneShape;
const text = { id: "t1", kind: "text" } as unknown as WorkplaneShape;
const pair = { id: "pair", kind: "box", groupedShapes: [{ id: "a", kind: "box" }, { id: "b", kind: "box" }] } as unknown as WorkplaneShape;
const plane = { axis: "x" as const, normal: [1, 0, 0] as [number, number, number], position: 0 };
const flush = () => new Promise((resolve) => setImmediate(resolve));

function trackSettled(promise: Promise<unknown>) {
  const state = { settled: false };
  void promise.then(() => { state.settled = true; }, () => { state.settled = true; });
  return state;
}

async function load() {
  vi.resetModules();
  return import("@/lib/geometryWorker");
}

describe("Audit gp29-07: remaining geometryWorker abort paths", () => {
  beforeEach(() => {
    mocks.faceReads = 0;
    mocks.moldResolve = null;
    mocks.simplifyResolve = null;
    mocks.splitOutcome = { status: "done", replacements: new Map(), splitCount: 0 };
    mocks.splitCalls = 0;
    FakeWorker.instances = [];
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("window", {
      location: { href: "http://localhost/editor/" },
      dispatchEvent: () => undefined,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("previewStretchOffThread never settles when already aborted or when splitShapesByPlane is cancelled", async () => {
    const { previewStretchOffThread } = await load();

    // 1. Already aborted on a text target (must not resolve to null)
    const aborted = new AbortController();
    aborted.abort();
    const textPreview = trackSettled(previewStretchOffThread([text], plane, 10, aborted.signal));
    const boxPreview = trackSettled(previewStretchOffThread([box], plane, 10, aborted.signal));

    // 2. Cancelled mid-flight (splitShapesByPlane returns { status: "cancelled" })
    mocks.splitOutcome = { status: "cancelled" };
    const mid = new AbortController();
    const cancelledPreview = trackSettled(previewStretchOffThread([box], plane, 10, mid.signal));

    await flush();
    await flush();
    expect(textPreview.settled).toBe(false);
    expect(boxPreview.settled).toBe(false);
    expect(cancelledPreview.settled).toBe(false);
    expect(mocks.splitCalls).toBe(1); // Only the non-aborted mid-flight call reached splitShapesByPlane

    // Control: non-aborted text target still returns null immediately.
    expect(await previewStretchOffThread([text], plane, 10, new AbortController().signal)).toBeNull();
  });

  it("analyseMoldOffThread and simplifyKeptSourceOffThread honour AbortSignal during second-missing onPage fallback", async () => {
    const { analyseMoldOffThread, simplifyKeptSourceOffThread } = await load();

    const moldAc = new AbortController();
    const moldState = trackSettled(analyseMoldOffThread([box], { kind: "twoPart" } as never, moldAc.signal));
    const worker = FakeWorker.instances[0];
    worker.hello();
    await flush();
    // First attempt returns missing -> triggers retry ask(true)
    worker.answer(worker.posted[0].requestId, { missing: true });
    await flush();
    // Second attempt also returns missing -> enters onPage fallback
    worker.answer(worker.posted[1].requestId, { missing: true });
    await flush();
    expect(mocks.moldResolve).not.toBeNull();
    moldAc.abort();
    mocks.moldResolve!();
    await flush();
    await flush();
    expect(moldState.settled).toBe(false);

    const simplifyAc = new AbortController();
    const simplifyState = trackSettled(simplifyKeptSourceOffThread(new Float64Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 10, simplifyAc.signal));
    await flush();
    const simplifyPosts = () => worker.posted.filter((m) => m.task === "simplify");
    worker.answer(simplifyPosts()[0].requestId, { missing: true });
    await flush();
    worker.answer(simplifyPosts()[1].requestId, { missing: true });
    await flush();
    expect(mocks.simplifyResolve).not.toBeNull();
    simplifyAc.abort();
    mocks.simplifyResolve!();
    await flush();
    await flush();
    expect(simplifyState.settled).toBe(false);
  });

  it("FaceReadKeeper.forClick with an already-aborted signal does not drop kept reads, spawn worker work, or flicker busy", async () => {
    const { createFaceReadKeeper, subscribeGeometryBusy } = await load();
    const keeper = createFaceReadKeeper(() => undefined);
    const busy: boolean[] = [];
    subscribeGeometryBusy((value) => busy.push(value));

    keeper.readAhead(pair, "f");
    const worker = FakeWorker.instances[0];
    worker.hello();
    await flush();
    expect(worker.posted.filter((m) => m.task === "face")).toHaveLength(1);
    expect(busy).not.toContain(true);

    // 1. Already-aborted click on a DIFFERENT fingerprint (ahead === null): must not kill kept read or spawn a new face read.
    const abortedOther = new AbortController();
    abortedOther.abort();
    const otherClick = trackSettled(keeper.forClick(pair, "g", abortedOther.signal, () => true));
    await flush();
    expect(otherClick.settled).toBe(false);
    expect(worker.terminated).toBe(false);
    expect(worker.posted.filter((m) => m.task === "face")).toHaveLength(1);
    expect(busy).not.toContain(true);

    // 2. Already-aborted click on the SAME fingerprint (ahead !== null): must not flicker busy to true.
    const abortedSame = new AbortController();
    abortedSame.abort();
    const sameClick = trackSettled(keeper.forClick(pair, "f", abortedSame.signal, () => true));
    await flush();
    expect(sameClick.settled).toBe(false);
    expect(busy).not.toContain(true);
  });

  it("runFallback skips executing the page fallback when aborted synchronously before its microtask runs", async () => {
    const { faceReadPositionsOffThread } = await load();
    const ac = new AbortController();
    const read = trackSettled(faceReadPositionsOffThread(box, ac.signal));
    ac.abort();
    await flush();
    await flush();
    expect(read.settled).toBe(false);
    expect(mocks.faceReads).toBe(0);
  });
});
