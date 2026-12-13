import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onmessageerror: ((event: MessageEvent) => void) | null = null;
  terminated = false;
  throwOnPost = false;
  posted: unknown[] = [];

  constructor() {
    FakeWorker.instances.push(this);
  }

  postMessage(message: unknown) {
    if (this.throwOnPost) throw new Error("DataCloneError");
    this.posted.push(message);
  }

  terminate() {
    this.terminated = true;
  }
}

describe("Audit gp-11: worker client error, messageerror, and stale-worker guards", () => {
  const originalWorker = globalThis.Worker;
  const originalWindow = globalThis.window;

  beforeEach(() => {
    FakeWorker.instances = [];
    vi.stubGlobal("Worker", FakeWorker);
    if (typeof globalThis.window === "undefined") {
      vi.stubGlobal("window", {
        setTimeout: globalThis.setTimeout.bind(globalThis),
        clearTimeout: globalThis.clearTimeout.bind(globalThis),
        location: { href: "http://localhost/" },
      });
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalWorker !== undefined) globalThis.Worker = originalWorker;
    if (originalWindow !== undefined) globalThis.window = originalWindow;
    vi.resetModules();
  });

  it("exactOfferFitsOffThread resolves false and terminates worker on messageerror", async () => {
    const { exactOfferFitsOffThread } = await import("@/lib/makeExactOffer");
    const promise = exactOfferFitsOffThread([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    expect(FakeWorker.instances).toHaveLength(1);
    const worker = FakeWorker.instances[0];
    expect(typeof worker.onmessageerror).toBe("function");
    worker.onmessageerror!(new MessageEvent("messageerror"));
    await expect(promise).resolves.toBe(false);
    expect(worker.terminated).toBe(true);
  });

  it("surfaceTextureShape rejects on messageerror and ignores late onerror from a replaced worker", async () => {
    const { textureSurfaceOffThread } = await import("@/lib/surfaceTextureShape");
    const settings = { pattern: "stripes", depth: 0.5, spacing: 2, angle: 0, sides: ["all"] } as unknown as Parameters<typeof textureSurfaceOffThread>[1];
    const first = textureSurfaceOffThread(new Float64Array(9), settings);
    const firstWorker = FakeWorker.instances[0];
    expect(typeof firstWorker.onmessageerror).toBe("function");
    firstWorker.onmessageerror!(new MessageEvent("messageerror"));
    await expect(first).rejects.toThrow("The surface texture worker stopped");
    expect(firstWorker.terminated).toBe(true);

    // Start a second worker; a late onerror from the already-replaced firstWorker must not kill the second worker.
    const second = textureSurfaceOffThread(new Float64Array(9), settings);
    expect(FakeWorker.instances).toHaveLength(2);
    const secondWorker = FakeWorker.instances[1];
    firstWorker.onerror!(new Event("error"));
    expect(secondWorker.terminated).toBe(false);

    // Complete second request cleanly.
    const req = secondWorker.posted[0] as { requestId: number };
    secondWorker.onmessage!(new MessageEvent("message", {
      data: {
        requestId: req.requestId,
        positions: new Float64Array(9),
        stats: { nothing: false },
        fill: null,
        part: null,
      },
    }));
    await expect(second).resolves.toMatchObject({ stats: { nothing: false } });
  });

  it("editorSketchCad remeshCadBrep rejects on messageerror and ignores late onerror from a replaced worker", async () => {
    const { remeshCadBrep } = await import("@/lib/editorSketchCad");
    const defl = { linear: 0.1, angular: 0.5 };
    const first = remeshCadBrep("BREP", defl, defl);
    const firstWorker = FakeWorker.instances[0];
    expect(typeof firstWorker.onmessageerror).toBe("function");
    firstWorker.onmessageerror!(new MessageEvent("messageerror"));
    await expect(first).rejects.toThrow();
    expect(firstWorker.terminated).toBe(true);

    const second = remeshCadBrep("BREP", defl, defl);
    expect(FakeWorker.instances).toHaveLength(2);
    const secondWorker = FakeWorker.instances[1];
    firstWorker.onerror!(new Event("error"));
    expect(secondWorker.terminated).toBe(false);

    const req = secondWorker.posted[0] as { requestId: number };
    secondWorker.onmessage!(new MessageEvent("message", {
      data: {
        type: "built",
        requestId: req.requestId,
        positions: new Float32Array(9),
        normals: new Float32Array(9),
        indices: new Uint32Array(3),
        triangleCount: 1,
        brep: "BREP",
        deflection: defl,
      },
    }));
    await expect(second).resolves.toMatchObject({ type: "built", triangleCount: 1 });
  });

  it("geometryWorker does not post to a worker that was dropped while awaiting startWorker", async () => {
    const { BUILD_ID } = await import("@/lib/buildStamp");
    const { simplifyTrianglePositionsOffThread } = await import("@/lib/geometryWorker");

    // Start worker w1 and warm it up so startWorker() is already resolved.
    const acA = new AbortController();
    const pA = simplifyTrianglePositionsOffThread([0, 0, 0, 1, 0, 0, 0, 1, 0], 1, acA.signal);
    expect(FakeWorker.instances).toHaveLength(1);
    const w1 = FakeWorker.instances[0];
    w1.onmessage!(new MessageEvent("message", { data: { type: "build", build: BUILD_ID } }));
    await Promise.resolve();
    expect(w1.posted).toHaveLength(1);

    // Task B starts while w1 is ready and suspends at `await startWorker()`.
    const pB = simplifyTrianglePositionsOffThread([0, 0, 0, 1, 0, 0, 0, 1, 0], 1);
    // Before Task B's microtask runs, Task A aborts (pending.size === 0 -> dropWorker terminates w1).
    acA.abort();
    expect(w1.terminated).toBe(true);
    void pA;

    // Task B resumes, detects ready !== worker, and starts a fresh worker w2 instead of posting to dead w1.
    await Promise.resolve();
    await Promise.resolve();
    expect(w1.posted).toHaveLength(1);
    expect(FakeWorker.instances).toHaveLength(2);
    const w2 = FakeWorker.instances[1];
    w2.onmessage!(new MessageEvent("message", { data: { type: "build", build: BUILD_ID } }));
    await Promise.resolve();
    await Promise.resolve();
    expect(w2.posted).toHaveLength(1);

    // Reply on w2 so pB resolves cleanly.
    const req = w2.posted[0] as { requestId: number };
    w2.onmessage!(new MessageEvent("message", {
      data: {
        requestId: req.requestId,
        ok: true,
        payload: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], triangleCount: 1 },
        buffers: [],
        displays: [],
      },
    }));
    await expect(pB).resolves.toMatchObject({ triangleCount: 1 });
  });
});
