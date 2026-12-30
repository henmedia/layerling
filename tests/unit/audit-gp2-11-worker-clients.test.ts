import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUILD_ID } from "@/lib/buildStamp";
import { DEFAULT_VASE_SETTINGS } from "@/lib/vaseSettings";

class FakeWorker {
  static instances: FakeWorker[] = [];
  static throwOnConstruct = false;
  static throwOnPost = false;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onmessageerror: ((event: MessageEvent) => void) | null = null;
  terminated = false;
  posted: unknown[] = [];

  constructor() {
    if (FakeWorker.throwOnConstruct) throw new Error("SecurityError: Worker blocked");
    FakeWorker.instances.push(this);
  }

  postMessage(message: unknown) {
    if (FakeWorker.throwOnPost) throw new Error("DataCloneError");
    this.posted.push(message);
  }

  terminate() {
    this.terminated = true;
  }
}

describe("Audit gp2-11: worker client construction, postMessage, and stale-onmessage guards", () => {
  const originalWorker = globalThis.Worker;
  const originalWindow = globalThis.window;

  beforeEach(() => {
    FakeWorker.instances = [];
    FakeWorker.throwOnConstruct = false;
    FakeWorker.throwOnPost = false;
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

  it("vaseShapePatchOffThread falls back to main thread and does not deadlock when new Worker throws", async () => {
    FakeWorker.throwOnConstruct = true;
    const { vaseShapePatchOffThread } = await import("@/lib/vaseShape");
    const applied: unknown[] = [];
    expect(() => {
      vaseShapePatchOffThread(
        { id: "vase-1", width: 40, depth: 40, height: 60 },
        { ...DEFAULT_VASE_SETTINGS, wall: 2 },
        (patch) => applied.push(patch),
      );
    }).not.toThrow();
    expect(applied).toHaveLength(1);

    // Next call after worker becomes available must not be stuck behind building === true.
    FakeWorker.throwOnConstruct = false;
    vaseShapePatchOffThread(
      { id: "vase-2", width: 45, depth: 45, height: 65 },
      { ...DEFAULT_VASE_SETTINGS, wall: 2.5 },
      (patch) => applied.push(patch),
    );
    expect(FakeWorker.instances).toHaveLength(1);
    expect(FakeWorker.instances[0].posted).toHaveLength(1);
  });

  it("vaseShapePatchOffThread terminates worker, falls back, and unlocks queue when postMessage throws", async () => {
    FakeWorker.throwOnPost = true;
    const { vaseShapePatchOffThread } = await import("@/lib/vaseShape");
    const applied: unknown[] = [];
    expect(() => {
      vaseShapePatchOffThread(
        { id: "vase-1", width: 40, depth: 40, height: 60 },
        { ...DEFAULT_VASE_SETTINGS, wall: 2 },
        (patch) => applied.push(patch),
      );
    }).not.toThrow();
    expect(applied).toHaveLength(1);
    expect(FakeWorker.instances).toHaveLength(1);
    expect(FakeWorker.instances[0].terminated).toBe(true);

    // Subsequent call starts a fresh worker cleanly.
    FakeWorker.throwOnPost = false;
    vaseShapePatchOffThread(
      { id: "vase-2", width: 42, depth: 42, height: 62 },
      { ...DEFAULT_VASE_SETTINGS, wall: 2.2 },
      (patch) => applied.push(patch),
    );
    expect(FakeWorker.instances).toHaveLength(2);
    expect(FakeWorker.instances[1].posted).toHaveLength(1);
  });

  it("vaseShapePatchOffThread ignores late onmessage from a replaced worker", async () => {
    const { vaseShapePatchOffThread } = await import("@/lib/vaseShape");
    const applied: unknown[] = [];
    vaseShapePatchOffThread(
      { id: "vase-1", width: 40, depth: 40, height: 60 },
      { ...DEFAULT_VASE_SETTINGS, wall: 2 },
      (patch) => applied.push(patch),
    );
    const firstWorker = FakeWorker.instances[0];
    // It has started (its first word is its build): one that never did is not tried again (gp45-04).
    firstWorker.onmessage!(new MessageEvent("message", { data: { type: "build", build: BUILD_ID } }));
    // Drop first worker via error (triggers main-thread fallback).
    firstWorker.onerror!(new Event("error"));
    expect(applied).toHaveLength(1);

    // Start a second worker.
    vaseShapePatchOffThread(
      { id: "vase-2", width: 50, depth: 50, height: 70 },
      { ...DEFAULT_VASE_SETTINGS, wall: 3 },
      (patch) => applied.push(patch),
    );
    expect(FakeWorker.instances).toHaveLength(2);
    const secondWorker = FakeWorker.instances[1];
    const req = secondWorker.posted[0] as { requestId: number };

    // A late message from the dropped firstWorker carrying the new requestId must be ignored.
    firstWorker.onmessage!(new MessageEvent("message", { data: { requestId: req.requestId, error: "stale" } }));
    expect(applied).toHaveLength(1);
    expect(secondWorker.terminated).toBe(false);
  });

  it("designContentOffThread terminates worker and falls back on page when postMessage throws", async () => {
    FakeWorker.throwOnPost = true;
    const { designContentOffThread } = await import("@/lib/designContentOffThread");
    const raw = new Uint8Array([1, 2, 3, 4]);
    const result = await designContentOffThread(raw);
    expect(FakeWorker.instances).toHaveLength(1);
    expect(FakeWorker.instances[0].terminated).toBe(true);
    expect(result).toEqual(raw);
  });

  it("textureSurfaceOffThread falls back to page when new Worker throws and ignores late onmessage from replaced worker", async () => {
    FakeWorker.throwOnConstruct = true;
    const { textureSurfaceOffThread } = await import("@/lib/surfaceTextureShape");
    const settings = { pattern: "stripes", depth: 0.5, spacing: 2, angle: 0, sides: ["all"] } as unknown as Parameters<typeof textureSurfaceOffThread>[1];
    // Degenerate zero-area triangle proves execution reached onPage() as a Promise rather than throwing SecurityError synchronously.
    await expect(textureSurfaceOffThread(new Float64Array(9), settings)).rejects.toThrow("The body has no usable triangles");
    expect(FakeWorker.instances).toHaveLength(0);

    // Now allow worker construction and verify late onmessage from a replaced worker is ignored.
    FakeWorker.throwOnConstruct = false;
    const first = textureSurfaceOffThread(new Float64Array(9), settings);
    const firstWorker = FakeWorker.instances[0];
    // It has started (its first word is its build): one that never did is not tried again (gp45-04).
    firstWorker.onmessage!(new MessageEvent("message", { data: { type: "build", build: BUILD_ID } }));
    firstWorker.onerror!(new Event("error"));
    await expect(first).rejects.toThrow("The surface texture worker stopped");

    const second = textureSurfaceOffThread(new Float64Array(9), settings);
    const secondWorker = FakeWorker.instances[1];
    const req = secondWorker.posted[0] as { requestId: number };
    firstWorker.onmessage!(new MessageEvent("message", { data: { requestId: req.requestId, error: "stale" } }));

    // Complete second request cleanly on secondWorker.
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

  it("editorSketchCad ignores late onmessage from a replaced worker", async () => {
    const { remeshCadBrep } = await import("@/lib/editorSketchCad");
    const defl = { linear: 0.1, angular: 0.5 };
    const first = remeshCadBrep("BREP", defl, defl);
    const firstWorker = FakeWorker.instances[0];
    firstWorker.onerror!(new Event("error"));
    await expect(first).rejects.toThrow();

    const second = remeshCadBrep("BREP", defl, defl);
    const secondWorker = FakeWorker.instances[1];
    const req = secondWorker.posted[0] as { requestId: number };
    firstWorker.onmessage!(new MessageEvent("message", { data: { type: "error", requestId: req.requestId, message: "stale" } }));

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
});
