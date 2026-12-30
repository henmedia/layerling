import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isProgramLoadError, isProgramLoadErrorMessage } from "@/lib/programLoadError";
import { PROGRAM_FILE_MISSING_EVENT } from "@/lib/newVersionWatch";
import { localizedError, localizedThrownError } from "@/lib/userErrors";
import { setLanguage, t } from "@/lib/i18n";
import type { WorkplaneShape } from "@/types/layerling";

const stepMock = vi.hoisted(() => ({
  failMeshSimplify: false,
}));

vi.mock("@/lib/meshSimplify", () => ({
  simplifyTrianglePositions: async () => {
    if (stepMock.failMeshSimplify) {
      const err = new Error("Loading chunk 9269 failed.\n(error: http://localhost/_next/static/chunks/9269.js)");
      err.name = "ChunkLoadError";
      throw err;
    }
    return { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], triangleCount: 1 };
  },
}));

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: { preventDefault: () => void }) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  posted: Array<{ requestId: number; task: string }> = [];
  terminated = false;
  constructor() { FakeWorker.instances.push(this); }
  postMessage(message: { requestId: number; task: string }) { this.posted.push(message); }
  terminate() { this.terminated = true; }
  hello() { this.onmessage?.({ data: { type: "build", build: "" } }); }
  fail(requestId: number, name: string, message: string) {
    this.onmessage?.({ data: { requestId, ok: false, name, message } });
  }
  crash() { this.onerror?.({ preventDefault: () => undefined }); }
}

const flush = () => new Promise((resolve) => setImmediate(resolve));
const box = { id: "box-1", kind: "box", width: 20, depth: 20, height: 20 } as unknown as WorkplaneShape;

describe("Audit gp48-14: worker importScripts detection, worker stepExport retry, and missing-file events", { timeout: 30_000 }, () => {
  const dispatched: Array<{ type: string; detail: unknown }> = [];

  beforeEach(() => {
    dispatched.length = 0;
    stepMock.failMeshSimplify = false;
    FakeWorker.instances = [];
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("window", {
      location: { href: "http://localhost/editor/", origin: "http://localhost" },
      dispatchEvent: (event: Event) => {
        dispatched.push({ type: event.type, detail: (event as CustomEvent).detail });
        return true;
      },
    });
  });

  afterEach(async () => {
    await setLanguage("en", false);
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("classifies Chromium/Firefox worker importScripts failures as program load errors and localizes them", async () => {
    const chromiumMsg = "Failed to execute 'importScripts' on 'WorkerGlobalScope': The script at 'http://127.0.0.1:41415/_next/static/chunks/6259.1017fc03f9b045e6.js' failed to load.";
    const firefoxMsg = "Failed to load worker script at http://127.0.0.1:41415/_next/static/chunks/6259.js";
    expect(isProgramLoadErrorMessage(chromiumMsg)).toBe(true);
    expect(isProgramLoadErrorMessage(firefoxMsg)).toBe(true);
    const err = new Error(chromiumMsg);
    err.name = "NetworkError";
    expect(isProgramLoadError(err)).toBe(true);

    await setLanguage("de", false);
    expect(localizedError(chromiumMsg)).toBe(t("error.programPartLoadFailed"));
    expect(localizedThrownError(err)).toBe(t("error.programPartLoadFailed"));
  });

  it("wraps stepExport dynamic import in geometry.worker.ts with loadRepairing", () => {
    const src = readFileSync(path.join(process.cwd(), "apps/web/src/workers/geometry.worker.ts"), "utf8");
    expect(src).toContain('loadRepairing(() => import("@/lib/stepExport"))');
  });

  it("dispatches PROGRAM_FILE_MISSING_EVENT when geometry worker fails to start or returns a program load error", async () => {
    vi.resetModules();
    const { exportShapesToStepOffThread } = await import("@/lib/geometryWorker");
    const stepPromise = exportShapesToStepOffThread([box]);
    const w1 = FakeWorker.instances[0];
    w1.hello();
    await flush();
    expect(w1.posted[0]?.task).toBe("stepExport");

    const workerMsg = "Failed to execute 'importScripts' on 'WorkerGlobalScope': The script at 'http://localhost/_next/static/chunks/6259.js' failed to load.";
    w1.fail(w1.posted[0].requestId, "NetworkError", workerMsg);
    await expect(stepPromise).rejects.toThrow(workerMsg);
    expect(dispatched.some((e) => e.type === PROGRAM_FILE_MISSING_EVENT && String(e.detail).includes("importScripts"))).toBe(true);
  });

  it("dispatches PROGRAM_FILE_MISSING_EVENT on geometry worker startup failure and fallback chunk failure", async () => {
    vi.resetModules();
    stepMock.failMeshSimplify = true;
    const { simplifyTrianglePositionsOffThread } = await import("@/lib/geometryWorker");
    const promise = simplifyTrianglePositionsOffThread([0, 0, 0, 1, 0, 0, 0, 1, 0], 1);
    const w1 = FakeWorker.instances[0];
    w1.crash();
    await expect(promise).rejects.toThrow(/Loading chunk 9269/);
    expect(dispatched.some((e) => e.type === PROGRAM_FILE_MISSING_EVENT && e.detail === "geometry worker failed to start")).toBe(true);
    expect(dispatched.some((e) => e.type === PROGRAM_FILE_MISSING_EVENT && String(e.detail).includes("Loading chunk 9269"))).toBe(true);
  });
});
