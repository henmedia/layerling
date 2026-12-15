import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const WORKER_SOURCE = readFileSync(resolve(process.cwd(), "apps/web/src/workers/cadModifier.worker.ts"), "utf8");

describe("audit gp3-11: cadModifier.worker dispose and recovery guards", () => {
  afterEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
    delete (globalThis as { self?: unknown }).self;
  });

  it("answers dispose without loading the OCCT kernel when no kernel is active", async () => {
    const posted: unknown[] = [];
    const fakeSelf = {
      postMessage: vi.fn((message: unknown) => posted.push(message)),
      onmessage: null as ((event: MessageEvent) => Promise<void> | void) | null,
    };
    (globalThis as { self?: unknown }).self = fakeSelf;

    // Make assertCadKernelRunnable throw if kernel() is accidentally invoked on dispose.
    vi.doMock("@/lib/wasmSupport", () => ({
      assertCadKernelRunnable: vi.fn(() => {
        throw new Error("kernel() must not be called for dispose when no kernel is loaded");
      }),
    }));

    await import("@/workers/cadModifier.worker");
    expect(typeof fakeSelf.onmessage).toBe("function");

    await fakeSelf.onmessage!({ data: { type: "dispose", requestId: 42 } } as MessageEvent);

    expect(posted).toContainEqual({ type: "disposed", requestId: 42 });
    expect(posted.some((msg) => (msg as { type?: string })?.type === "error")).toBe(false);
  });

  it("validates edge count before setting lastPrepare and releases session on recovery failure", () => {
    const recoveryStart = WORKER_SOURCE.indexOf("prepareSession(fresh, prepared);");
    expect(recoveryStart).toBeGreaterThan(-1);
    const recoveryBlock = WORKER_SOURCE.slice(recoveryStart, recoveryStart + 400);
    const checkIdx = recoveryBlock.indexOf("edgeHandles.length !== edgeCount");
    const assignIdx = recoveryBlock.indexOf("lastPrepare = prepared;");
    const releaseIdx = recoveryBlock.indexOf("releaseSession(fresh);");

    expect(checkIdx).toBeGreaterThan(-1);
    expect(assignIdx).toBeGreaterThan(checkIdx);
    expect(releaseIdx).toBeGreaterThan(assignIdx);
  });
});
