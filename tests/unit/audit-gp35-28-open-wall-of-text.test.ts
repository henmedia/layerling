import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-28 + gp35-45: "Voronoi cells" on a hollowed text. The outside the cells are laid over is the text itself,
 * whose fonts live on the page: outer is meshed on the page and sent to the worker when hollowed is a mesh, and only
 * stays on the page when hollowed itself contains text.
 */
const page = vi.hoisted(() => ({ calls: 0, meshed: 0 }));
// The other tools' geometry is not needed, only who answers.
vi.mock("@/lib/editorBooleans", () => ({}));
vi.mock("@/lib/lidTool", () => ({}));
vi.mock("@/lib/moldTool", () => ({}));
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<object>()),
  meshForShape: () => { page.meshed += 1; return { name: "t", vertices: [[0, 0, 0], [1, 0, 0], [0, 1, 0]], faces: [[0, 1, 2]] }; },
}));
vi.mock("@/lib/shellOpenWall", async (original) => ({
  ...(await original<object>()),
  openWallPositions: async () => { page.calls += 1; return { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], cells: 1 }; },
}));

const posted: Array<{ task: string; payload: Record<string, unknown> }> = [];
class FakeWorker {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  constructor() { setTimeout(() => this.onmessage?.({ data: { type: "build", build: "" } }), 0); }
  postMessage(message: { requestId: number; task: string; payload: Record<string, unknown> }) {
    posted.push({ task: message.task, payload: message.payload });
    setTimeout(() => this.onmessage?.({ data: { requestId: message.requestId, ok: true, payload: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], cells: 1 }, buffers: [], displays: [] } }), 0);
  }
  terminate() {}
}

const shape = (kind: string, more: object = {}) => ({ id: kind, kind, width: 30, depth: 60, height: 40, x: 0, z: 0, ...more }) as unknown as WorkplaneShape;
const settings = { cell: 12, web: 2.5, seed: 1 };

let offThread: typeof import("@/lib/geometryWorker").openWallPositionsOffThread;

describe("audit gp35-28: the open wall of a text", () => {
  beforeAll(async () => {
    vi.stubEnv("NEXT_PUBLIC_BUILD_ID", "");
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("window", { location: { href: "http://localhost/editor/" }, dispatchEvent: () => true });
    ({ openWallPositionsOffThread: offThread } = await import("@/lib/geometryWorker"));
  }, 120_000);
  beforeEach(() => {
    posted.length = 0;
    page.calls = 0;
    page.meshed = 0;
  });
  afterAll(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("meshes the outer text on the page where the fonts are, then cuts in the worker", async () => {
    expect(await offThread(shape("text", { text: "I" }), shape("mesh"), settings, 2, ["top"])).toMatchObject({ cells: 1 });
    expect(page.meshed).toBe(1);
    expect(page.calls).toBe(0);
    expect(posted.map((entry) => entry.task)).toContain("openWall");
    expect(posted[0].payload.outer).toBeNull();
    expect(posted[0].payload.outerMesh).toBeDefined();
  });

  it("of any other body still goes to the worker", async () => {
    await offThread(shape("cylinder"), shape("mesh"), settings, 2, ["top"]);
    expect(posted.map((entry) => entry.task)).toContain("openWall");
    expect(page.meshed).toBe(0);
    expect(page.calls).toBe(0);
  });
});
