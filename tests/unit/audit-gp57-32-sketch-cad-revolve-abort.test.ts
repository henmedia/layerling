// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cadShapeFromSketchProfile,
  releaseIdleSketchCadWorker,
  shapeFromRevolvedSketchProfile,
  sketchBodyAsOperation,
} from "@/lib/editorSketchCad";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp57-32:
 * 1. Revolve and switched-operation sketch CAD builds (`shapeFromRevolvedSketchProfile`, `sketchBodyAsOperation`) must
 *    accept and forward `AbortSignal` so switching designs terminates the busy OCCT worker and rejects with AbortError
 *    instead of falling back to a main-thread mesh revolve.
 * 2. Aborting multiple pending sketch CAD requests that share the same AbortSignal must not spawn a throwaway worker for
 *    an already-aborted sibling request.
 */

vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<object>()),
  getManifoldRuntime: async () => ({}),
}));

type PostedMessage = { requestId?: number; type?: string; [key: string]: unknown };

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  posted: PostedMessage[] = [];
  terminated = false;

  constructor() {
    FakeWorker.instances.push(this);
  }

  postMessage(message: PostedMessage) {
    this.posted.push(message);
  }

  terminate() {
    this.terminated = true;
  }
}

const originalWorker = globalThis.Worker;

const leftSquareProfile: SketchProfile = {
  points: [
    { id: "p1", x: -20, z: 0 },
    { id: "p2", x: -10, z: 0 },
    { id: "p3", x: -10, z: 10 },
    { id: "p4", x: -20, z: 10 },
  ],
  segments: [
    { id: "s1", startId: "p1", endId: "p2", kind: "line" },
    { id: "s2", startId: "p2", endId: "p3", kind: "line" },
    { id: "s3", startId: "p3", endId: "p4", kind: "line" },
    { id: "s4", startId: "p4", endId: "p1", kind: "line" },
  ],
  images: [],
};

beforeEach(() => {
  releaseIdleSketchCadWorker();
  FakeWorker.instances = [];
  Object.defineProperty(globalThis, "Worker", { configurable: true, value: FakeWorker });
});

afterEach(() => {
  releaseIdleSketchCadWorker();
  Object.defineProperty(globalThis, "Worker", { configurable: true, value: originalWorker });
});

describe("Audit gp57-32: sketch CAD abort for revolve, operation switch, and shared-signal siblings", () => {
  it("terminates the worker and rejects with AbortError on shapeFromRevolvedSketchProfile abort instead of mesh fallback", async () => {
    const controller = new AbortController();
    const build = (shapeFromRevolvedSketchProfile as (p: SketchProfile, s: object, e?: unknown, signal?: AbortSignal) => Promise<unknown>)(
      leftSquareProfile,
      { sweepAngle: 360 },
      null,
      controller.signal,
    );
    await new Promise((r) => setTimeout(r, 10));
    expect(FakeWorker.instances).toHaveLength(1);
    const worker = FakeWorker.instances[0];
    expect(worker.terminated).toBe(false);

    controller.abort();

    await expect(build).rejects.toMatchObject({ name: "AbortError" });
    expect(worker.terminated).toBe(true);
  });

  it("forwards AbortSignal through sketchBodyAsOperation", async () => {
    const controller = new AbortController();
    const existing = {
      id: "body-1", name: "Part", kind: "mesh", color: "#d41721", x: 0, z: 0, elevation: 0,
      size: 10, width: 10, depth: 10, height: 10, rotation: 0,
    } as unknown as WorkplaneShape;
    const build = (sketchBodyAsOperation as (e: WorkplaneShape, p: SketchProfile, op: "revolve", r?: object, h?: number, signal?: AbortSignal) => Promise<unknown>)(
      existing,
      leftSquareProfile,
      "revolve",
      { sweepAngle: 360 },
      10,
      controller.signal,
    );
    await new Promise((r) => setTimeout(r, 10));
    expect(FakeWorker.instances).toHaveLength(1);

    controller.abort();

    await expect(build).rejects.toMatchObject({ name: "AbortError" });
    expect(FakeWorker.instances[0].terminated).toBe(true);
  });

  it("does not spawn a throwaway worker when multiple pending builds share the same aborted AbortSignal", async () => {
    const controller = new AbortController();
    const first = cadShapeFromSketchProfile(leftSquareProfile, 10, null, controller.signal);
    const second = cadShapeFromSketchProfile(leftSquareProfile, 15, null, controller.signal);
    expect(FakeWorker.instances).toHaveLength(1);

    controller.abort();

    await expect(first).rejects.toMatchObject({ name: "AbortError" });
    await expect(second).rejects.toMatchObject({ name: "AbortError" });
    expect(FakeWorker.instances).toHaveLength(1);
    expect(FakeWorker.instances[0].terminated).toBe(true);
  });
});
