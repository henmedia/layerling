import { promises as fs } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

vi.mock("@/lib/stepExport", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/stepExport")>()),
  exportShapesToStep: async () => ({ blob: new Blob(["ISO-10303-21;"]), exportedCount: 1, skipped: [] }),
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
  answer(requestId: number, payload: unknown) { this.onmessage?.({ data: { requestId, ok: true, payload, buffers: [] } }); }
}

const flush = () => new Promise((resolve) => setImmediate(resolve));
const box = { id: "box-1", kind: "box", width: 20, depth: 20, height: 20 } as unknown as WorkplaneShape;

beforeEach(() => {
  FakeWorker.instances = [];
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("window", { location: { href: "http://localhost/editor/" }, dispatchEvent: () => true });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("STEP export worker abort on editor leave (audit gp20-08)", { timeout: 30_000 }, () => {
  it("terminates the worker and never settles when aborted mid-STEP export", async () => {
    vi.resetModules();
    const { exportShapesToStepOffThread } = await import("@/lib/geometryWorker");
    const controller = new AbortController();
    let settled = false;
    void exportShapesToStepOffThread([box], controller.signal).then(() => { settled = true; }, () => { settled = true; });
    const worker = FakeWorker.instances[0];
    worker.hello();
    await flush();
    expect(worker.posted[0]?.task).toBe("stepExport");

    controller.abort();
    await flush();
    expect(worker.terminated).toBe(true);
    worker.answer(worker.posted[0].requestId, { text: "ISO-10303-21;", exportedCount: 1, skipped: [] });
    await flush();
    expect(settled).toBe(false);
  });

  it("still resolves normally when not aborted", async () => {
    vi.resetModules();
    const { exportShapesToStepOffThread } = await import("@/lib/geometryWorker");
    const promise = exportShapesToStepOffThread([box]);
    const worker = FakeWorker.instances[0];
    worker.hello();
    await flush();
    worker.answer(worker.posted[0].requestId, { text: "ISO-10303-21;", exportedCount: 1, skipped: [] });
    const result = await promise;
    expect(result.exportedCount).toBe(1);
    expect(await result.blob.text()).toBe("ISO-10303-21;");
  });

  it("rejects with what was left out and why when nothing was written (gp33-110)", async () => {
    vi.resetModules();
    const { exportShapesToStepOffThread } = await import("@/lib/geometryWorker");
    const { stepNothingMessage } = await import("@/lib/stepSkipNote");
    const promise = exportShapesToStepOffThread([box]).then(() => null, (error: unknown) => error);
    const worker = FakeWorker.instances[0];
    worker.hello();
    await flush();
    worker.answer(worker.posted[0].requestId, { text: "", exportedCount: 0, skipped: [{ name: "Bolt", kind: "mesh", reason: "mostly free-form mesh", code: "freeform" }] });
    const error = await promise;
    expect(error).toMatchObject({ name: "StepExportEmptyError", skipped: [{ name: "Bolt", code: "freeform" }] });
    expect(stepNothingMessage(error, [box])).toBe("Nothing here can be written as STEP — use STL instead · not in the STEP: \"Bolt\" (a mostly free-form mesh, nothing flat or round to make exact)");
    expect(stepNothingMessage(new Error("other"), [box])).toBeNull();
  });

  it("passes geometryAbortRef signal from exportStepDesign in LayerlingEditor", async () => {
    const source = await fs.readFile(path.join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(source).toContain("exportShapesToStepOffThread(sourceShapes, geometryAbortRef.current?.signal)");
  });
});
