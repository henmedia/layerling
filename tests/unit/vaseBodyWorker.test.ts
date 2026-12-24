import { afterEach, describe, expect, it, vi } from "vitest";
import { buildVaseBody, type VaseBodyWorkerRequest } from "@/lib/vaseBody";
import { normalizeVaseSettings } from "@/lib/vaseSettings";

/** A worker that answers as vaseBody.worker.ts does, a moment later; it counts what it was asked. */
class FakeWorker {
  static requests: VaseBodyWorkerRequest[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  postMessage(request: VaseBodyWorkerRequest) {
    FakeWorker.requests.push(request);
    setTimeout(() => this.onmessage?.({ data: { requestId: request.requestId, body: buildVaseBody(request.settings) } }), 0);
  }
  terminate() {}
}

const frame = { id: "vase-1", width: 70, depth: 70, height: 110 };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  FakeWorker.requests = [];
});

describe("vaseShapePatchOffThread", () => {
  it("hands the patch on at once where no worker runs, the same as vaseShapePatch", async () => {
    const { vaseShapePatch, vaseShapePatchOffThread } = await import("@/lib/vaseShape");
    const vase = normalizeVaseSettings({ section: "vieleck" });
    const applied = vi.fn();
    vaseShapePatchOffThread(frame, vase, applied);
    expect(applied).toHaveBeenCalledTimes(1);
    expect(applied.mock.calls[0][0]).toEqual(vaseShapePatch(frame, vase));
  });

  it("builds on the worker and hands on only the newest change of a shape", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("window", globalThis);
    const { vaseShapePatch, vaseShapePatchOffThread } = await import("@/lib/vaseShape");
    const applied = vi.fn();
    const first = normalizeVaseSettings({ body: "hohl", cutout: "voronoi", quality: "entwurf" });
    const last = normalizeVaseSettings({ body: "hohl", cutout: "voronoi", quality: "entwurf", section: "vieleck" });
    vaseShapePatchOffThread(frame, first, applied);
    vaseShapePatchOffThread(frame, last, applied);
    expect(applied).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(applied).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(applied).toHaveBeenCalledTimes(1);
    expect(FakeWorker.requests).toHaveLength(2);
    expect(applied.mock.calls[0][0]).toEqual(vaseShapePatch(frame, last));
  });

  it("does not ask the worker again for a body it built", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("window", globalThis);
    const { vaseShapePatchOffThread } = await import("@/lib/vaseShape");
    const vase = normalizeVaseSettings({ section: "welle", quality: "entwurf" });
    const applied = vi.fn();
    vaseShapePatchOffThread(frame, vase, applied);
    await vi.waitFor(() => expect(applied).toHaveBeenCalledTimes(1));
    vaseShapePatchOffThread(frame, vase, applied);
    expect(applied).toHaveBeenCalledTimes(2);
    expect(FakeWorker.requests).toHaveLength(1);
  });
});

describe("vaseDrawingPatchOffThread", () => {
  // A twisted hexagon's box is narrower on both sides than its widest diameter: the frame's body and the drawn one differ.
  const shape = { id: "vase-1", vase: normalizeVaseSettings({ section: "vieleck", twist: 30, quality: "entwurf" }) };

  it("hands the patch on at once where no worker runs, the same as vaseDrawingPatch", async () => {
    const { vaseDrawingPatch, vaseDrawingPatchOffThread, vaseDrawingSettings } = await import("@/lib/vaseShape");
    const drawing = { ...vaseDrawingSettings({ width: 70, depth: 70, height: 110, vase: shape.vase }), diameter: 80 };
    const applied = vi.fn();
    vaseDrawingPatchOffThread(shape, drawing, applied);
    expect(applied).toHaveBeenCalledTimes(1);
    expect(applied.mock.calls[0][0]).toEqual(vaseDrawingPatch(shape, drawing));
  });

  it("builds the frame's body and the drawn body on the worker before it hands the patch on (Discussion #2232)", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("window", globalThis);
    const { vaseDrawingPatch, vaseDrawingPatchOffThread, vaseShapePatchOffThread } = await import("@/lib/vaseShape");
    const { vaseSettingsInFrame } = await import("@/lib/vaseSettings");
    const drawing = { ...normalizeVaseSettings(shape.vase), height: 100, diameter: 80 };
    const applied = vi.fn();
    vaseDrawingPatchOffThread(shape, drawing, applied);
    expect(applied).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(applied).toHaveBeenCalledTimes(1));
    expect(FakeWorker.requests).toHaveLength(2);
    const patch = applied.mock.calls[0][0] as ReturnType<typeof vaseDrawingPatch>;
    // The first body at the drawn diameter, the second as wide as the frame's larger side.
    expect(FakeWorker.requests[0].settings.diameter).toBe(80);
    expect(FakeWorker.requests[1].settings).toEqual(vaseSettingsInFrame(patch.vase, patch.width, patch.depth, patch.height));
    expect(Math.max(patch.width, patch.depth)).toBeLessThan(80);
    // Taking the patch in, the editor builds nothing on its own thread: both bodies are known, and asked for again
    // they come at once, without the worker.
    const again = vi.fn();
    vaseShapePatchOffThread({ id: shape.id, width: patch.width, depth: patch.depth, height: patch.height }, patch.vase, again, { full: true });
    expect(again).toHaveBeenCalledTimes(1);
    expect(vaseDrawingPatch(shape, drawing)).toEqual(patch);
    expect(FakeWorker.requests).toHaveLength(2);
  });

  it("asks the worker once where the frame's larger side is the widest diameter (a round vase)", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("window", globalThis);
    const { vaseDrawingPatch, vaseDrawingPatchOffThread } = await import("@/lib/vaseShape");
    const round = { id: "vase-2", vase: normalizeVaseSettings({ quality: "entwurf" }) };
    const drawing = { ...normalizeVaseSettings(round.vase), height: 100, diameter: 80 };
    const applied = vi.fn();
    vaseDrawingPatchOffThread(round, drawing, applied);
    await vi.waitFor(() => expect(applied).toHaveBeenCalledTimes(1));
    expect(FakeWorker.requests).toHaveLength(1);
    expect(applied.mock.calls[0][0]).toEqual(vaseDrawingPatch(round, drawing));
  });

  it("is not handed on after 8 s when a newer change of the vase took its place", async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal("Worker", FakeWorker);
      vi.stubGlobal("window", globalThis);
      const { vaseDrawingPatchOffThread, vaseShapePatchOffThread } = await import("@/lib/vaseShape");
      const drawing = { ...normalizeVaseSettings(shape.vase), height: 90, diameter: 60 };
      const applied = vi.fn();
      vaseDrawingPatchOffThread(shape, drawing, applied);
      // The vase's panel changes it before the worker answered.
      vaseShapePatchOffThread({ id: shape.id, width: 50, depth: 50, height: 90 }, normalizeVaseSettings({ quality: "entwurf" }), () => {});
      await vi.advanceTimersByTimeAsync(16000);
      expect(applied).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("still hands the patch on after 8 s when the worker stalls without a newer change", async () => {
    vi.useFakeTimers();
    try {
      class SilentWorker {
        onmessage: ((event: { data: unknown }) => void) | null = null;
        onerror: (() => void) | null = null;
        postMessage() {}
        terminate() {}
      }
      vi.stubGlobal("Worker", SilentWorker);
      vi.stubGlobal("window", globalThis);
      const { vaseDrawingPatch, vaseDrawingPatchOffThread } = await import("@/lib/vaseShape");
      const drawing = { ...normalizeVaseSettings(shape.vase), height: 90, diameter: 60 };
      const applied = vi.fn();
      vaseDrawingPatchOffThread(shape, drawing, applied);
      await vi.advanceTimersByTimeAsync(100);
      expect(applied).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(8000);
      expect(applied).toHaveBeenCalledTimes(1);
      expect(applied.mock.calls[0][0]).toEqual(vaseDrawingPatch(shape, drawing));
      await vi.advanceTimersByTimeAsync(8000);
      expect(applied).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
