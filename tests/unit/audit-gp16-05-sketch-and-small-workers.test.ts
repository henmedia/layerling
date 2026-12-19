import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PROGRAM_FILE_MISSING_EVENT } from "@/lib/newVersionWatch";

class FakeWorker {
  static instances: FakeWorker[] = [];
  static throwOnConstruct = false;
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
    this.posted.push(message);
  }
  terminate() {
    this.terminated = true;
  }
}

describe("Audit gp16-05: editorSketchCad, designContentOffThread, makeExactOffer fault injection", () => {
  const dispatched: string[] = [];

  beforeEach(() => {
    FakeWorker.instances = [];
    FakeWorker.throwOnConstruct = false;
    dispatched.length = 0;
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("window", {
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      dispatchEvent: (event: Event) => {
        dispatched.push(event.type);
        return true;
      },
      localStorage: { getItem: () => null, setItem: () => undefined },
    });
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    const { setLanguage } = await import("@/lib/i18n");
    await setLanguage("en", false);
    vi.resetModules();
  });

  it("editorSketchCad rejects with translated message and dispatches PROGRAM_FILE_MISSING_EVENT when new Worker throws", async () => {
    FakeWorker.throwOnConstruct = true;
    const { setLanguage, t } = await import("@/lib/i18n");
    await setLanguage("de", false);
    const { remeshCadBrep } = await import("@/lib/editorSketchCad");
    const defl = { linear: 0.1, angular: 0.5 };

    await expect(remeshCadBrep("BREP", defl, defl)).rejects.toThrow(t("edge.errorWorkerFailed"));
    expect(dispatched).toContain(PROGRAM_FILE_MISSING_EVENT);
  });

  it("editorSketchCad calls preventDefault on onerror and rejects with translated timeout error", async () => {
    vi.useFakeTimers();
    const { setLanguage, t } = await import("@/lib/i18n");
    await setLanguage("de", false);
    const { remeshCadBrep } = await import("@/lib/editorSketchCad");
    const defl = { linear: 0.1, angular: 0.5 };

    const p1 = remeshCadBrep("BREP", defl, defl);
    const w1 = FakeWorker.instances[0];
    const preventDefault = vi.fn();
    w1.onerror?.({ preventDefault } as unknown as Event);
    await expect(p1).rejects.toThrow(t("edge.errorWorkerFailed"));
    expect(preventDefault).toHaveBeenCalledTimes(1);

    const p2 = remeshCadBrep("BREP", defl, defl);
    const w2 = FakeWorker.instances[1];
    w2.onmessage?.({ data: { type: "kernel", status: "ready" } } as MessageEvent);
    const expectation = expect(p2).rejects.toThrow(t("sketch.cadTimedOut"));
    await vi.advanceTimersByTimeAsync(30_000);
    await expectation;
    expect(w2.terminated).toBe(true);
  });

  it("designContentOffThread falls back immediately instead of hanging when onmessage receives null data", async () => {
    vi.useFakeTimers();
    const { designContentOffThread } = await import("@/lib/designContentOffThread");
    const raw = new Uint8Array([1, 2, 3, 4]);
    const promise = designContentOffThread(raw);
    const w = FakeWorker.instances[0];

    expect(() => w.onmessage?.({ data: null } as MessageEvent)).not.toThrow();
    const result = await promise;
    expect(w.terminated).toBe(true);
    expect(result).toEqual(raw);
  });

  it("exactOfferFitsOffThread resolves false immediately instead of hanging when onmessage receives null data", async () => {
    vi.useFakeTimers();
    const { exactOfferFitsOffThread } = await import("@/lib/makeExactOffer");
    const promise = exactOfferFitsOffThread([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    const w = FakeWorker.instances[0];

    expect(() => w.onmessage?.({ data: null } as MessageEvent)).not.toThrow();
    await expect(promise).resolves.toBe(false);
    expect(w.terminated).toBe(true);
  });
});
