import { afterEach, describe, expect, it, vi } from "vitest";
import { BUILD_MISMATCH_EVENT } from "@/lib/buildStamp";
import { normalizeVaseSettings } from "@/lib/vaseSettings";
import type { VaseBodyWorkerRequest } from "@/lib/vaseBody";

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  posted: VaseBodyWorkerRequest[] = [];
  terminated = false;

  constructor() {
    FakeWorker.instances.push(this);
  }
  postMessage(request: VaseBodyWorkerRequest) {
    this.posted.push(request);
  }
  terminate() {
    this.terminated = true;
  }
}

const frame = { id: "vase-skew-1", width: 80, depth: 80, height: 100 };
const pot = (drainHoles: number) => normalizeVaseSettings({ purpose: "topf", body: "hohl", quality: "entwurf", drainHoles, drainDiameter: 6 });

describe("Audit gp16-05: vaseShape build-id skew fault injection", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
    FakeWorker.instances = [];
  });

  it("drops a build-mismatched vase worker, falls back once to the page, and stops spawning mismatched workers", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_BUILD_ID", "build-new");
    const dispatched: string[] = [];
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("window", {
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      dispatchEvent: (event: { type: string }) => {
        dispatched.push(event.type);
        return true;
      },
    });

    const { vaseShapePatchOffThread } = await import("@/lib/vaseShape");
    const applied = vi.fn();

    vaseShapePatchOffThread(frame, pot(4), applied);
    expect(FakeWorker.instances).toHaveLength(1);
    const w1 = FakeWorker.instances[0];
    expect(w1.posted).toHaveLength(1);

    // Worker announces a different build id.
    w1.onmessage?.({ data: { type: "build", build: "build-old" } });

    expect(dispatched).toContain(BUILD_MISMATCH_EVENT);
    expect(w1.terminated).toBe(true);
    expect(applied).toHaveBeenCalledTimes(1);
    expect(applied.mock.calls[0][0].vase).toMatchObject({ drainHoles: 4 });

    // Next change must run on the page directly without spawning another mismatched worker.
    vaseShapePatchOffThread(frame, pot(6), applied);
    expect(FakeWorker.instances).toHaveLength(1);
    expect(applied).toHaveBeenCalledTimes(2);
    expect(applied.mock.calls[1][0].vase).toMatchObject({ drainHoles: 6 });
  });
});
