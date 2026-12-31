import { afterEach, describe, expect, it, vi } from "vitest";
import { buildVaseBody, type VaseBodyWorkerRequest } from "@/lib/vaseBody";
import { normalizeVaseSettings } from "@/lib/vaseSettings";

/*
 * Discussion #2346: after a few changes to a plant pot's drain holes, the vase stopped following its panel, and what
 * was saved had older values. One build at a time goes to the worker; a build that never came back, or an error while
 * the editor took a body in, held every later change back until the page was loaded anew.
 */

type Mode = "answer" | "silent" | "unreadable";

/** A worker that answers as vaseBody.worker.ts does, keeps quiet, or sends an answer that cannot be read. */
class FakeWorker {
  static mode: Mode = "answer";
  static created = 0;
  static requests: VaseBodyWorkerRequest[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  terminated = false;
  constructor() {
    FakeWorker.created += 1;
  }
  postMessage(request: VaseBodyWorkerRequest) {
    FakeWorker.requests.push(request);
    const mode = FakeWorker.mode;
    if (mode === "silent") return;
    setTimeout(() => {
      if (this.terminated) return;
      if (mode === "unreadable") this.onmessageerror?.();
      else this.onmessage?.({ data: { requestId: request.requestId, body: buildVaseBody(request.settings) } });
    }, 0);
  }
  terminate() {
    this.terminated = true;
  }
}

const frame = { id: "pot-1", width: 90, depth: 90, height: 100 };
const pot = (drainHoles: number, drainDiameter: number) => normalizeVaseSettings({ purpose: "topf", body: "hohl", quality: "entwurf", drainHoles, drainDiameter });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
  FakeWorker.mode = "answer";
  FakeWorker.created = 0;
  FakeWorker.requests = [];
});

async function load() {
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("window", globalThis);
  return import("@/lib/vaseShape");
}

// A vase or a texture built on the page takes over five seconds on a busy computer.
vi.setConfig({ testTimeout: 30_000 });

describe("the vase's build queue does not get stuck (Discussion #2346)", () => {
  it("goes on with the next change when the editor fails to take a body in", async () => {
    const { vaseShapePatchOffThread } = await load();
    const failing = vi.fn(() => {
      throw new Error("the editor tripped");
    });
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    vaseShapePatchOffThread(frame, pot(4, 5), failing);
    await vi.waitFor(() => expect(failing).toHaveBeenCalledTimes(1));
    const applied = vi.fn();
    vaseShapePatchOffThread(frame, pot(7, 10), applied);
    await vi.waitFor(() => expect(applied).toHaveBeenCalledTimes(1));
    expect(applied.mock.calls[0][0].vase).toMatchObject({ drainHoles: 7, drainDiameter: 10 });
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
  });

  it("gives a worker that never answers up, builds the change anyway and uses a new worker after", async () => {
    vi.useFakeTimers();
    const { vaseShapePatchOffThread, VASE_WORKER_LIMIT_MS } = await load();
    FakeWorker.mode = "silent";
    const applied = vi.fn();
    vaseShapePatchOffThread(frame, pot(5, 6), applied);
    // A change that comes meanwhile waits for its turn.
    vaseShapePatchOffThread(frame, pot(7, 10), applied);
    expect(applied).not.toHaveBeenCalled();
    FakeWorker.mode = "answer";
    await vi.advanceTimersByTimeAsync(VASE_WORKER_LIMIT_MS + 10);
    expect(FakeWorker.created).toBe(2);
    expect(applied).toHaveBeenCalledTimes(1);
    expect(applied.mock.calls[0][0].vase).toMatchObject({ drainHoles: 7, drainDiameter: 10 });
    // And the queue is free: a further change is built at once.
    vaseShapePatchOffThread(frame, pot(3, 8), applied);
    await vi.advanceTimersByTimeAsync(10);
    expect(applied).toHaveBeenCalledTimes(2);
    expect(applied.mock.calls[1][0].vase).toMatchObject({ drainHoles: 3, drainDiameter: 8 });
  });

  it("builds the change here when the worker's answer cannot be read", async () => {
    const { vaseShapePatchOffThread } = await load();
    FakeWorker.mode = "unreadable";
    const applied = vi.fn();
    vaseShapePatchOffThread(frame, pot(7, 10), applied);
    await vi.waitFor(() => expect(applied).toHaveBeenCalledTimes(1));
    expect(applied.mock.calls[0][0].vase).toMatchObject({ drainHoles: 7, drainDiameter: 10 });
    FakeWorker.mode = "answer";
    vaseShapePatchOffThread(frame, pot(2, 12), applied);
    await vi.waitFor(() => expect(applied).toHaveBeenCalledTimes(2));
    expect(FakeWorker.created).toBe(2);
  });
});
