import manifoldModule from "manifold-3d";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { coloredGroupAsPaintedBody, readyForGroupColors } from "@/components/workplane/groupColorsAsPaint";
import { partColorJobsDone } from "@/components/workplane/partColorJobs";
import { buildPartColoredMeshGeometry, PART_COLOR_TRIANGLE_LIMIT } from "@/components/workplane/viewportShapeObjects";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

// The work itself takes a few seconds, and longer beside other tests.
vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

vi.mock("@/components/workplane/viewportShapeObjects", async (original) => {
  const module = await original<typeof import("@/components/workplane/viewportShapeObjects")>();
  return { ...module, buildPartColoredMeshGeometry: vi.fn(module.buildPartColoredMeshGeometry) };
});

/* gp33-124, A4, with the real jobs and above the real limit; the stand-in worker does the work when the test says so. */
type Request = { requestId: number; payload: unknown; buffers: ArrayBuffer[] };
const tasks = await vi.hoisted(async () => ({ transfer: await import("@/lib/geometryTransfer"), faces: await import("@/lib/partColorFaces") }));
class StandInWorker {
  static all: StandInWorker[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: unknown = null;
  asked: Request[] = [];
  constructor() {
    StandInWorker.all.push(this);
    queueMicrotask(() => this.onmessage?.({ data: { type: "build", build: "" } }));
  }
  postMessage(message: Request) { this.asked.push(message); }
  terminate() {}
  work() {
    const request = this.asked.shift()!;
    const packed = tasks.transfer.packValue(tasks.faces.partColorFaces(tasks.transfer.unpackValue(structuredClone(request.payload), request.buffers) as Parameters<typeof tasks.faces.partColorFaces>[0]));
    this.onmessage?.({ data: { requestId: request.requestId, ok: true, payload: packed.value, buffers: packed.buffers } });
  }
}

const [CELLS, SIZE] = [390, 40];
const part = (id: string, color: string, x: number, more = {}) => ({ id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: SIZE / 2, width: SIZE / 2, depth: SIZE, height: 5, rotation: 0, locked: false, hidden: false, ...more }) as unknown as WorkplaneShape;
const at = (index: number) => (index / CELLS - 0.5) * SIZE;
const positions: number[] = [];
for (let i = 0; i < CELLS; i += 1) for (let j = 0; j < CELLS; j += 1) {
  const [x, X, z, Z] = [at(i), at(i + 1), at(j), at(j + 1)];
  positions.push(x, 5, z, x, 5, Z, X, 5, z, X, 5, z, x, 5, Z, X, 5, Z);
}
/** A cut group of 304,200 triangles in two parts, the first painted on top. */
const group = (id: string, color: string) => ({
  id, name: id, kind: "mesh", color: "#ff0000", x: 0, z: 0, elevation: 0, size: SIZE, width: SIZE, depth: SIZE, height: 5, rotation: 0, locked: false, hidden: false, multicolor: true,
  groupedShapes: [part(`${id}a`, "#ff0000", -SIZE / 4, { paint: [{ mode: "fill", color, size: [SIZE / 2, 5, SIZE], point: [0, 5, 0], normal: [0, 1, 0], angle: 20 }] }), part(`${id}b`, "#0000ff", SIZE / 4)],
  groupedBaseWidth: SIZE, groupedBaseDepth: SIZE, groupedBaseHeight: 5,
  importedMesh: { positions, baseWidth: SIZE, baseDepth: SIZE, baseHeight: 5, triangleCount: positions.length / 9, sourceFormat: "json" },
}) as unknown as WorkplaneShape;
const settled = () => new Promise((resolve) => setTimeout(resolve, 5));
const worker = () => StandInWorker.all.at(-1)!;

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});
beforeEach(() => {
  vi.stubGlobal("Worker", StandInWorker);
  vi.stubGlobal("window", { location: { href: "http://localhost/editor/" }, dispatchEvent: () => true, setTimeout, clearTimeout });
});
afterEach(() => vi.unstubAllGlobals());

describe("the colours of groups over 300,000 triangles (gp33-124)", () => {
  it("are no longer looked for once the step that wanted them is called off", async () => {
    const shape = group("s", "#00ff00");
    expect(shape.importedMesh!.triangleCount).toBeGreaterThan(PART_COLOR_TRIANGLE_LIMIT);
    const abort = new AbortController();
    const ready = readyForGroupColors([shape], { signal: abort.signal });
    await settled();
    expect(partColorJobsDone()).not.toBeNull();
    // An export waits for the same colours: they are found all the same.
    const file = readyForGroupColors([shape]);
    abort.abort();
    expect(partColorJobsDone()).not.toBeNull();
    worker().work();
    await Promise.all([ready, file]);
    const other = group("t", "#ffff00"), alone = new AbortController();
    const waits = readyForGroupColors([other], { signal: alone.signal });
    await settled();
    expect(partColorJobsDone()).not.toBeNull();
    alone.abort();
    expect(partColorJobsDone()).toBeNull();
    await waits;
  });

  it("are found in the worker for each of two, and read without finding them again", async () => {
    const shapes = [group("u", "#00ff00"), group("v", "#ffff00")];
    const ready = readyForGroupColors(shapes);
    for (let done = 0; done < 2;) {
      await settled();
      if (!worker().asked.length) continue;
      worker().work();
      done += 1;
    }
    await ready;
    const colors = shapes.map(coloredGroupAsPaintedBody).map((body) => [body.color, ...body.paint!.map((stroke) => stroke.color)]);
    expect(buildPartColoredMeshGeometry).not.toHaveBeenCalled();
    expect(colors[0]).toContain("#00ff00");
    expect(colors[1]).toContain("#ffff00");
    expect(worker().asked).toHaveLength(0);
  });
});
