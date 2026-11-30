import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * A surface texture that runs out of time used to leave its worker at work: every later texture waited behind it and
 * ran out of time as well, until the page was loaded again. The worker is ended now and the next texture gets a new one.
 */

type Posted = { requestId: number };

class FakeWorker {
  static made: FakeWorker[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  posted: Posted[] = [];
  terminated = false;
  constructor() {
    FakeWorker.made.push(this);
  }
  postMessage(message: Posted) {
    this.posted.push(message);
  }
  terminate() {
    this.terminated = true;
  }
}

describe("a surface texture that takes too long", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    FakeWorker.made = [];
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("window", { setTimeout: (run: () => void, ms: number) => setTimeout(run, ms), clearTimeout: (timer: number) => clearTimeout(timer) });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("ends its worker, lets what waited behind it go, and the next texture runs on a new worker", async () => {
    const { textureSurfaceOffThread } = await import("@/lib/surfaceTextureShape");
    const { normalizeSurfaceTexture } = await import("@/lib/surfaceTexture");
    const settings = normalizeSurfaceTexture({});
    const soup = () => new Float64Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);

    const stuck = textureSurfaceOffThread(soup(), settings);
    const stuckFailed = expect(stuck).rejects.toThrow("The surface texture took too long");
    // A second one a minute later: it waits behind the first on the same worker.
    await vi.advanceTimersByTimeAsync(60_000);
    const waiting = textureSurfaceOffThread(soup(), settings);
    const waitingFailed = expect(waiting).rejects.toThrow("The surface texture worker stopped");
    expect(FakeWorker.made).toHaveLength(1);
    expect(FakeWorker.made[0].posted).toHaveLength(2);

    await vi.advanceTimersByTimeAsync(60_000);
    await stuckFailed;
    await waitingFailed;
    expect(FakeWorker.made[0].terminated).toBe(true);

    // The next texture starts a new worker and comes back.
    const next = textureSurfaceOffThread(soup(), settings);
    expect(FakeWorker.made).toHaveLength(2);
    expect(FakeWorker.made[1].terminated).toBe(false);
    const request = FakeWorker.made[1].posted[0];
    const positions = new Float64Array(9);
    FakeWorker.made[1].onmessage?.({ data: { requestId: request.requestId, positions, stats: { nothing: false } } });
    await expect(next).resolves.toMatchObject({ positions });
    // The waiting one's own timer went with the worker: nothing fires later.
    await vi.advanceTimersByTimeAsync(200_000);
    expect(FakeWorker.made[1].terminated).toBe(false);
  });
});
