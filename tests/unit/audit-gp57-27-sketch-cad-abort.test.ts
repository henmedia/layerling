// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cadShapeFromSketchProfile, remeshCadBrep, releaseIdleSketchCadWorker } from "@/lib/editorSketchCad";
import type { SketchProfile } from "@/types/layerling";

/*
 * Audit gp57-27: switching designs during a slow sketch CAD build left the abandoned OCCT build running in the
 * module-level sketchCadWorker (releaseIdleSketchCadWorker does nothing while pending > 0), blocking the next
 * design's sketch builds for up to 30-120 seconds.
 */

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

  reply(data: unknown) {
    if (this.terminated) return;
    this.onmessage?.({ data } as MessageEvent);
  }
}

const originalWorker = globalThis.Worker;

const squareProfile: SketchProfile = {
  points: [
    { id: "p1", x: 0, z: 0 },
    { id: "p2", x: 10, z: 0 },
    { id: "p3", x: 10, z: 10 },
    { id: "p4", x: 0, z: 10 },
  ],
  segments: [
    { id: "s1", startId: "p1", endId: "p2", kind: "line" },
    { id: "s2", startId: "p2", endId: "p3", kind: "line" },
    { id: "s3", startId: "p3", endId: "p4", kind: "line" },
    { id: "s4", startId: "p4", endId: "p1", kind: "line" },
  ],
  images: [],
};

const builtPayload = (requestId: number) => ({
  type: "built",
  requestId,
  positions: new Float64Array([0, 0, 0, 10, 0, 0, 10, 10, 0]),
  edges: new Float64Array(),
  brep: "BREP",
  min: [0, 0, 0],
  max: [10, 10, 10],
});

beforeEach(() => {
  releaseIdleSketchCadWorker();
  FakeWorker.instances = [];
  Object.defineProperty(globalThis, "Worker", { configurable: true, value: FakeWorker });
});

afterEach(() => {
  releaseIdleSketchCadWorker();
  Object.defineProperty(globalThis, "Worker", { configurable: true, value: originalWorker });
});

describe("Audit gp57-27: aborting sketch CAD worker requests on design switch", () => {
  it("terminates a busy sketch CAD worker immediately when the design's AbortSignal fires", async () => {
    const controller = new AbortController();
    const build = (cadShapeFromSketchProfile as (p: SketchProfile, h: number, e?: unknown, signal?: AbortSignal) => Promise<unknown>)(
      squareProfile,
      10,
      null,
      controller.signal,
    );

    expect(FakeWorker.instances).toHaveLength(1);
    const firstWorker = FakeWorker.instances[0];
    expect(firstWorker.posted).toHaveLength(1);
    expect(firstWorker.terminated).toBe(false);

    controller.abort();

    await expect(build).rejects.toMatchObject({ name: "AbortError" });
    expect(firstWorker.terminated).toBe(true);

    // Next design starts a fresh worker immediately instead of waiting behind the abandoned build.
    const next = remeshCadBrep("BREP", { linear: 0.1, angular: 0.5 }, { linear: 0.2, angular: 0.5 });
    expect(FakeWorker.instances).toHaveLength(2);
    const secondWorker = FakeWorker.instances[1];
    expect(secondWorker.posted).toHaveLength(1);
    secondWorker.reply(builtPayload(secondWorker.posted[0].requestId!));
    expect((await next)?.type).toBe("built");
  });

  it("re-posts non-aborted queued requests to a fresh worker when the front request is aborted", async () => {
    const controller = new AbortController();
    const abortedBuild = (cadShapeFromSketchProfile as (p: SketchProfile, h: number, e?: unknown, signal?: AbortSignal) => Promise<unknown>)(
      squareProfile,
      10,
      null,
      controller.signal,
    );
    const queuedRemesh = remeshCadBrep("BREP-2", { linear: 0.1, angular: 0.5 }, { linear: 0.2, angular: 0.5 });

    expect(FakeWorker.instances).toHaveLength(1);
    const firstWorker = FakeWorker.instances[0];
    expect(firstWorker.posted).toHaveLength(2);

    controller.abort();

    await expect(abortedBuild).rejects.toMatchObject({ name: "AbortError" });
    expect(firstWorker.terminated).toBe(true);
    expect(FakeWorker.instances).toHaveLength(2);

    const replacement = FakeWorker.instances[1];
    expect(replacement.posted).toHaveLength(1);
    expect(replacement.posted[0].type).toBe("remesh");
    replacement.reply(builtPayload(replacement.posted[0].requestId!));
    expect((await queuedRemesh)?.type).toBe("built");
  });
});
