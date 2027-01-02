import { promises as fs } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

vi.mock("@/lib/meshExportFile", () => ({
  meshExportFile: async () => ({ bytes: new Uint8Array([1, 2, 3]), bodies: 1, triangles: 12, merged: 0, failed: 0, splinters: 0 }),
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
const box = { id: "box-1", kind: "box", name: "Box", color: "#e03131", width: 20, depth: 20, height: 20 } as unknown as WorkplaneShape;

beforeEach(() => {
  FakeWorker.instances = [];
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("window", { location: { href: "http://localhost/editor/" }, dispatchEvent: () => true });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("audit gp57-07: mesh, SVG, DXF and drawing export abort on editor leave", { timeout: 30_000 }, () => {
  it("terminates the worker and never settles when aborted mid-mesh export", async () => {
    vi.resetModules();
    const { meshExportFileOffThread } = await import("@/lib/geometryWorker");
    const controller = new AbortController();
    let settled = false;
    void meshExportFileOffThread([box], "3mf", "Design", undefined, {}, controller.signal).then(() => { settled = true; }, () => { settled = true; });
    const worker = FakeWorker.instances[0];
    worker.hello();
    await flush();
    expect(worker.posted[0]?.task).toBe("meshExport");

    controller.abort();
    await flush();
    expect(worker.terminated).toBe(true);
    worker.answer(worker.posted[0].requestId, { bytes: new Uint8Array([1, 2, 3]), bodies: 1, triangles: 12, merged: 0, failed: 0, splinters: 0 });
    await flush();
    expect(settled).toBe(false);
  });

  it("never starts a worker when already aborted before meshExportFileOffThread", async () => {
    vi.resetModules();
    const { meshExportFileOffThread } = await import("@/lib/geometryWorker");
    const controller = new AbortController();
    controller.abort();
    let settled = false;
    void meshExportFileOffThread([box], "stl", "Design", undefined, {}, controller.signal).then(() => { settled = true; }, () => { settled = true; });
    await flush();
    expect(FakeWorker.instances).toHaveLength(0);
    expect(settled).toBe(false);
  });

  it("still resolves normally when not aborted", async () => {
    vi.resetModules();
    const { meshExportFileOffThread } = await import("@/lib/geometryWorker");
    const promise = meshExportFileOffThread([box], "stl", "Design");
    const worker = FakeWorker.instances[0];
    worker.hello();
    await flush();
    worker.answer(worker.posted[0].requestId, { bytes: new Uint8Array([9, 8, 7]), bodies: 1, triangles: 12, merged: 0, failed: 0, splinters: 0 });
    const result = await promise;
    expect(result.triangles).toBe(12);
    expect(Array.from(result.bytes)).toEqual([9, 8, 7]);
  });

  it("passes geometryAbortRef signal and guards file delivery in LayerlingEditor", async () => {
    const source = await fs.readFile(path.join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(source).toContain("filaments: workspaceSettingsRef.current.filaments }, geometryAbortRef.current?.signal)");
    expect(source).toContain("exportShapesToStepOffThread(visible, geometryAbortRef.current?.signal)");
    expect(source).toContain("keepOverlaps: params.keepOverlaps === true, filaments }, geometryAbortRef.current?.signal)");
  });
});
