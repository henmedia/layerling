import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { MeshData } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-45 (follow-up of gp35-28 finding 2): Voronoi open wall on a hollowed text only needs the page's fonts to
 * build the outer text mesh; the seed scatter, Voronoi cell clipping and Manifold boolean can run in the geometry worker
 * once outer is meshed on the page. Only when `hollowed` itself contains text must the whole operation stay on the page.
 */
const spies = vi.hoisted(() => ({
  pageOpenWallCalls: 0,
  meshForShapeCalls: 0,
  sampleMesh: {
    name: "text",
    vertices: [
      [0, 0, 0], [60, 0, 0], [60, 0, 30], [0, 0, 30],
      [0, 40, 0], [60, 40, 0], [60, 40, 30], [0, 40, 30],
    ],
    faces: [
      [0, 2, 1], [0, 3, 2],
      [4, 5, 6], [4, 6, 7],
      [0, 1, 5], [0, 5, 4],
      [2, 3, 7], [2, 7, 6],
      [1, 2, 6], [1, 6, 5],
      [3, 0, 4], [3, 4, 7],
    ],
  } as MeshData,
}));

vi.mock("@/lib/editorBooleans", () => ({}));
vi.mock("@/lib/lidTool", () => ({}));
vi.mock("@/lib/moldTool", () => ({}));
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<object>()),
  meshForShape: () => {
    spies.meshForShapeCalls += 1;
    return spies.sampleMesh;
  },
}));
vi.mock("@/lib/shellOpenWall", async (original) => ({
  ...(await original<object>()),
  openWallPositions: async () => {
    spies.pageOpenWallCalls += 1;
    return { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], cells: 1 };
  },
}));

type Posted = { task: string; payload: Record<string, unknown>; buffers: Float64Array[] };
const posted: Posted[] = [];

class FakeWorker {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  constructor() { setTimeout(() => this.onmessage?.({ data: { type: "build", build: "" } }), 0); }
  postMessage(message: { requestId: number; task: string; payload: Record<string, unknown>; buffers: Float64Array[] }) {
    posted.push({ task: message.task, payload: message.payload, buffers: message.buffers });
    setTimeout(() => this.onmessage?.({
      data: { requestId: message.requestId, ok: true, payload: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], cells: 7 }, buffers: [], displays: [] },
    }), 0);
  }
  terminate() {}
}

const shape = (kind: string, more: object = {}) => ({ id: kind, kind, width: 60, depth: 30, height: 40, x: 0, z: 0, ...more }) as unknown as WorkplaneShape;
const settings = { cell: 12, web: 2.5, seed: 1 };

let offThread: typeof import("@/lib/geometryWorker").openWallPositionsOffThread;

describe("audit gp35-45: Voronoi open wall on hollowed text offloads to geometry worker", () => {
  beforeAll(async () => {
    vi.stubEnv("NEXT_PUBLIC_BUILD_ID", "");
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("window", { location: { href: "http://localhost/editor/" }, dispatchEvent: () => true });
    ({ openWallPositionsOffThread: offThread } = await import("@/lib/geometryWorker"));
  }, 120_000);

  beforeEach(() => {
    posted.length = 0;
    spies.pageOpenWallCalls = 0;
    spies.meshForShapeCalls = 0;
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("pre-meshes outer text on the page and sends openWall to the worker when hollowed is a mesh", async () => {
    const result = await offThread(shape("text", { text: "HELLO" }), shape("mesh"), settings, 2, ["top"]);
    expect(result).toMatchObject({ cells: 7 });
    expect(spies.meshForShapeCalls).toBe(1);
    expect(spies.pageOpenWallCalls).toBe(0);
    expect(posted).toHaveLength(1);
    expect(posted[0].task).toBe("openWall");
    expect(posted[0].payload.outer).toBeNull();
    const outerMesh = posted[0].payload.outerMesh as { vertices: number[]; faces: number[] };
    expect(outerMesh.vertices).toEqual(spies.sampleMesh.vertices.flat());
    expect(outerMesh.faces).toEqual(spies.sampleMesh.faces.flat());
  });

  it("keeps on-page fallback when hollowed itself contains text", async () => {
    const result = await offThread(shape("text", { text: "HELLO" }), shape("text", { text: "HELLO" }), settings, 2, ["top"]);
    expect(result).toMatchObject({ cells: 1 });
    expect(spies.pageOpenWallCalls).toBe(1);
    expect(posted).toHaveLength(0);
  });

  it("sends non-text outer straight to the worker without meshing on the page", async () => {
    const result = await offThread(shape("cylinder"), shape("mesh"), settings, 2, ["top"]);
    expect(result).toMatchObject({ cells: 7 });
    expect(spies.meshForShapeCalls).toBe(0);
    expect(spies.pageOpenWallCalls).toBe(0);
    expect(posted).toHaveLength(1);
    expect(posted[0].payload.outerMesh).toBeUndefined();
  });

  it("pack/unpack preserves MeshData bit-for-bit and produces identical Voronoi seeds and cells", async () => {
    const mod = await import("@/lib/shellOpenWall");
    const packed = mod.packOpenWallMesh(spies.sampleMesh);
    const unpacked = mod.unpackOpenWallMesh(packed);
    expect(unpacked.vertices).toEqual(spies.sampleMesh.vertices);
    expect(unpacked.faces).toEqual(spies.sampleMesh.faces);
    const directSeeds = mod.openWallSeeds(spies.sampleMesh, settings, ["top", "bottom"]);
    const roundTrippedSeeds = mod.openWallSeeds(unpacked, settings, ["top", "bottom"]);
    expect(roundTrippedSeeds).toEqual(directSeeds);
    const box = { min: [0, 0, 0] as [number, number, number], max: [60, 40, 30] as [number, number, number] };
    expect(mod.openWallCells(roundTrippedSeeds, settings, box, 4, ["top", "bottom"])).toEqual(
      mod.openWallCells(directSeeds, settings, box, 4, ["top", "bottom"]),
    );
  });

  it("geometry.worker forwards outerMesh into openWallPositions", () => {
    const workerSource = readFileSync(join(process.cwd(), "apps/web/src/workers/geometry.worker.ts"), "utf8");
    const openWallCase = workerSource.slice(workerSource.indexOf('request.task === "openWall"'), workerSource.indexOf('request.task === "simplifyPainted"'));
    expect(openWallCase).toContain("outerMesh");
    expect(openWallCase).toContain("openWallPositions(outer, hollowed, settings, wall, openSides, undefined, outerMesh)");
  });
});
