import { afterEach, describe, expect, it, vi } from "vitest";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

// The geometry worker has no fonts: a tyre with writing on its sidewall is worked out on the page, or its STEP file,
// its STL and the group it is cut from come back without the letters (Discussion #2875).
const sent: string[] = [];
class RecordingWorker {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  constructor() { setTimeout(() => this.onmessage?.({ data: { type: "build", build: "" } }), 0); }
  postMessage(message: { task: string; requestId: number }) {
    sent.push(message.task);
    setTimeout(() => this.onmessage?.({ data: { requestId: message.requestId, ok: true, payload: { text: "", exportedCount: 1, skipped: [], meshes: [] }, buffers: [], displays: [] } }), 0);
  }
  terminate() {}
}
const make = (kind: string, settings: Partial<WorkplaneShape> = {}) =>
  ({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === kind)!, { x: 0, z: 0, elevation: 0 }, settings), id: kind }) as WorkplaneShape;
const settled = (work: Promise<unknown>) => Promise.race([work.then(() => undefined, () => undefined), new Promise((done) => setTimeout(done, 1500))]);

afterEach(() => { vi.unstubAllGlobals(); });

describe("a tyre with writing on its sidewall", () => {
  it("is not sent to the worker for STEP, STL or a group; a tyre without writing and a rim are", async () => {
    vi.stubGlobal("Worker", RecordingWorker);
    vi.stubGlobal("window", { location: { href: "http://localhost/editor/" }, dispatchEvent: () => true, addEventListener() {}, removeEventListener() {} });
    const bridge = await import("@/lib/geometryWorker");
    const plate = { ...make("box"), width: 80, depth: 80, height: 3 };
    const tasks = async (shape: WorkplaneShape) => {
      sent.length = 0;
      await settled(bridge.exportShapesToStepOffThread([shape]));
      await settled(bridge.meshExportFileOffThread([shape], "stl", "x"));
      await settled(bridge.buildGroupedShapeOffThread([plate, { ...shape, hole: true }], 100_000));
      return sent.filter((task) => task !== "warm");
    };
    expect(await tasks(make("tyre"))).toEqual([]);
    expect(await tasks({ ...make("tyre"), groupedShapes: [make("tyre")] })).toEqual([]);
    // A tyre that names no writing carries the one every tyre starts with.
    expect(await tasks({ ...make("tyre"), tyreText: undefined })).toEqual([]);
    expect((await tasks(make("tyre", { tyreText: "" }))).length).toBe(3);
    expect((await tasks(make("tyre", { tyreText: "   " }))).length).toBe(3);
    expect((await tasks(make("rim"))).length).toBe(3);
  }, 30_000);
});
