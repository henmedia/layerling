import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { coloredGroupAsPaintedBody, meshExportFileInColors, readyForGroupColors, splitShapesByPlaneInColors, withGroupColorsAsPaint } from "@/components/workplane/groupColorsAsPaint";
import { callOffPartColorJob, type PartColorJob } from "@/components/workplane/partColorJobs";
import { buildPartColoredMeshGeometry, partColorsOffThread } from "@/components/workplane/viewportShapeObjects";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { modelSplitPlane } from "@/lib/modelSplit";
import { SPLIT_CONNECTOR_DEFAULTS } from "@/lib/splitConnectors";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * gp33-124, A4: the colours of large cut groups with a painted part are found in the geometry worker, those of every group
 * an operation reads and of no other, and are still there when it reads them. In place of the worker here: the same
 * colours a moment later. A group is large from fewer triangles on, to be quick.
 */
const LIMIT = vi.hoisted(() => 100);
const held = vi.hoisted(() => ({ jobs: [] as unknown[], answer: true }));
vi.mock("@/components/workplane/partColorJobs", async (original) => ({ ...(await original<typeof import("@/components/workplane/partColorJobs")>()), callOffPartColorJob: vi.fn(() => true), partColorJobOf: (mesh: object, key: unknown) => held.jobs.find((job) => (job as PartColorJob).mesh === mesh && (job as PartColorJob).key === key) ?? null }));
vi.mock("@/components/workplane/viewportShapeObjects", async (original) => {
  const module = await original<typeof import("@/components/workplane/viewportShapeObjects")>();
  const { manifoldRevision } = await import("@/lib/manifoldHandle");
  const build = vi.fn((...args: Parameters<typeof module.buildPartColoredMeshGeometry>) => module.buildPartColoredMeshGeometry(...args));
  return {
    ...module, PART_COLOR_TRIANGLE_LIMIT: LIMIT, buildPartColoredMeshGeometry: build,
    partColorsOffThread: vi.fn(async (mesh: Parameters<typeof module.partColorsOffThread>[0], parts: WorkplaneShape[], keepLarge?: (geometry: THREE.BufferGeometry) => void) => {
      if (!keepLarge) return;
      let finish = () => {};
      const job = { mesh, key: `${module.partsResourceKey(parts)}:${manifoldRevision()}`, waiting: 1, done: new Promise<void>((resolve) => { finish = resolve; }), finish: () => finish() };
      held.jobs.push(job);
      await new Promise((resolve) => setTimeout(resolve, 1));
      if (held.answer) keepLarge(module.buildPartColoredMeshGeometry(mesh, parts)!);
      else await job.done;
    }),
  };
});

const [CELLS, SIZE] = [8, 40];
const part = (id: string, color: string, x: number, more: object = {}) => ({ id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: SIZE / 2, width: SIZE / 2, depth: SIZE, height: 5, rotation: 0, locked: false, hidden: false, ...more }) as WorkplaneShape;
/** A cut group of a painted and a plain part, a box with its top and bottom in cells. */
function group(id: string, more: object = {}, inside: WorkplaneShape[] = []): WorkplaneShape {
  const positions: number[] = [];
  const at = (index: number) => (index / CELLS - 0.5) * SIZE;
  const quad = (a: number[], b: number[], c: number[], d: number[]) => positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < CELLS; i += 1) {
    for (let j = 0; j < CELLS; j += 1) {
      const [x, X, z, Z] = [at(i), at(i + 1), at(j), at(j + 1)];
      quad([x, 5, z], [x, 5, Z], [X, 5, Z], [X, 5, z]);
      quad([x, 0, z], [X, 0, z], [X, 0, Z], [x, 0, Z]);
    }
    const [a, b, h] = [at(i), at(i + 1), SIZE / 2];
    quad([a, 0, h], [b, 0, h], [b, 5, h], [a, 5, h]);
    quad([b, 0, -h], [a, 0, -h], [a, 5, -h], [b, 5, -h]);
    quad([h, 0, b], [h, 0, a], [h, 5, a], [h, 5, b]);
    quad([-h, 0, a], [-h, 0, b], [-h, 5, b], [-h, 5, a]);
  }
  const paint = [{ mode: "fill", color: "#00ff00", size: [SIZE / 2, 5, SIZE], point: [0, 5, 0], normal: [0, 1, 0], angle: 20 }];
  return {
    id, name: id, kind: "mesh", color: "#ff0000", x: 0, z: 0, elevation: 0, size: SIZE, width: SIZE, depth: SIZE, height: 5, rotation: 0, locked: false, hidden: false, multicolor: true,
    groupedShapes: [part(`${id}a`, "#ff0000", -SIZE / 4, { paint }), part(`${id}b`, "#0000ff", SIZE / 4), ...inside], groupedBaseWidth: SIZE, groupedBaseDepth: SIZE, groupedBaseHeight: 5,
    importedMesh: { positions, baseWidth: SIZE, baseDepth: SIZE, baseHeight: 5, triangleCount: positions.length / 9, sourceFormat: "json" }, ...more,
  } as unknown as WorkplaneShape;
}
const bundle = (id: string, inside: WorkplaneShape[], more: object = {}) => ({ ...group(id), importedMesh: undefined, multicolor: undefined, groupOperation: "bundle", groupedShapes: inside, ...more }) as unknown as WorkplaneShape;

/** Whose colours were asked of the worker, by the first part's name, and how many were found on the page. */
const asked = () => vi.mocked(partColorsOffThread).mock.calls.map(([, parts]) => parts[0].id.slice(0, -1)).sort();
const onPage = () => vi.mocked(buildPartColoredMeshGeometry).mock.calls.length;
const settled = () => new Promise((resolve) => setTimeout(resolve, 5));

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});
beforeEach(() => {
  vi.clearAllMocks();
  held.jobs = [];
  held.answer = true;
});
afterEach(settled);

describe("the colours of large cut groups (gp33-124)", () => {
  it("are all still there for an export of several, and one alone stays after it", async () => {
    const shapes = [group("a"), group("b", { x: 60 }), bundle("t", [group("c", { x: 120 })])];
    const before = shapes.slice(0, 2).map((shape) => JSON.stringify(coloredGroupAsPaintedBody({ ...shape }).paint));
    vi.clearAllMocks();
    // Other lists of parts: nothing is known of them.
    const fresh = shapes.map((shape) => ({ ...shape, groupedShapes: [...shape.groupedShapes!] }));
    const file = await meshExportFileInColors(fresh, "3mf", "t");
    expect(file.bodies).toBe(3);
    expect(asked()).toEqual(["a", "b", "c"]);
    expect(onPage()).toBe(0);
    expect(fresh.slice(0, 2).map((shape) => JSON.stringify(coloredGroupAsPaintedBody(shape).paint))).toEqual(before);
    await settled();
    // Read anew without what a step kept of them: the last one is known, the others are not held on to.
    withGroupColorsAsPaint({ ...fresh[2].groupedShapes![0] }, { ...group("made") });
    expect(onPage()).toBe(0);
    withGroupColorsAsPaint({ ...fresh[0] }, { ...group("made") });
    withGroupColorsAsPaint({ ...fresh[1] }, { ...group("made") });
    expect(onPage()).toBe(2);
  });

  it("are each copy's own where two share a mesh", async () => {
    const one = group("a");
    const copy = { ...one, id: "k", groupedShapes: [{ ...one.groupedShapes![0], paint: [{ ...one.groupedShapes![0].paint![0], color: "#ffff00" }] }, one.groupedShapes![1]] } as WorkplaneShape;
    await readyForGroupColors([one, copy]);
    const colors = [one, copy].map((shape) => coloredGroupAsPaintedBody(shape)).map((body) => [body.color, ...body.paint!.map((stroke) => stroke.color)]);
    expect(onPage()).toBe(0);
    expect(colors[0]).toContain("#00ff00");
    expect(colors[1]).toContain("#ffff00");
    expect(colors[1]).not.toContain("#00ff00");
  });

  it("are not looked for where the file does not ask them", async () => {
    const shapes = [
      group("hidden", { hidden: true }), group("hole", { hole: true }), bundle("away", [group("in")], { hidden: true }),
      group("plain", { multicolor: false }, [group("inPlain")]), group("cut", {}, [group("inCut")]),
      bundle("tag", [group("seen", { x: 60 }), group("unseen", { hidden: true }), group("bore", { hole: true })]),
    ];
    await meshExportFileInColors(shapes, "3mf", "t");
    expect(asked()).toEqual(["cut", "seen"]);
    expect(onPage()).toBe(0);
  });

  it("are looked for in all a step takes, hidden and in a hidden bundle too", async () => {
    const shape = group("h", { hidden: true });
    await readyForGroupColors([shape, bundle("away", [group("in")], { hidden: true })]);
    expect(asked()).toEqual(["h", "in"]);
    expect(coloredGroupAsPaintedBody(shape).paint?.length).toBeGreaterThan(0);
    expect(onPage()).toBe(0);
  });

  it("are there for a split that takes a group part by part, a cut and a hidden one in it as well", async () => {
    vi.stubGlobal("window", { setTimeout, clearTimeout, location: { href: "http://localhost/" }, dispatchEvent: () => true });
    try {
      const target = canonicalizeShape({ ...group("o"), importedMesh: undefined, width: 100, depth: SIZE, groupedBaseWidth: 100, groupedBaseDepth: SIZE, groupedShapes: [group("l", { x: -30 }), group("r", { x: 30 }), group("u", { x: 30, hidden: true })] } as unknown as WorkplaneShape);
      const rebuild = async (from: WorkplaneShape, parts: WorkplaneShape[]) => ({ ...from, groupedShapes: parts }) as WorkplaneShape;
      const outcome = await splitShapesByPlaneInColors([target], modelSplitPlane(meshForShape(target).vertices, "z", 1)!, () => true, undefined, undefined, undefined, rebuild);
      expect(outcome.status).toBe("done");
      expect(asked()).toEqual(["l", "r", "u"]);
      expect(onPage()).toBe(0);
      // With connectors each is cut as one body: the first is read after the last was found.
      const pair = [group("a"), group("b", { x: 60 })];
      const joined = await splitShapesByPlaneInColors(pair, modelSplitPlane(meshForShape(pair[0]).vertices, "z", 1)!, () => true, undefined, { ...SPLIT_CONNECTOR_DEFAULTS, kind: "lip" });
      expect(onPage()).toBe(0);
      if (joined.status !== "done") throw new Error(joined.status);
      for (const { id } of pair) for (const half of joined.replacements.get(id)!) expect(half.paint?.length).toBeGreaterThan(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("are let go when a split is called off, though it never answers", async () => {
    const abort = new AbortController();
    const shapes = [group("a"), group("b", { x: 60 })];
    const never = splitShapesByPlaneInColors(shapes, modelSplitPlane(meshForShape(shapes[0]).vertices, "z", 1)!, () => true, abort.signal);
    void Promise.resolve(never).catch(() => null);
    abort.abort();
    await settled();
    await settled();
    vi.mocked(buildPartColoredMeshGeometry).mockClear();
    for (const shape of shapes) withGroupColorsAsPaint({ ...shape }, group("made"));
    expect(onPage()).toBe(2);
  });

  it("are called off with the step, unless another one waits for them", async () => {
    held.answer = false;
    for (const [others, calls] of [[0, 1], [1, 0]]) {
      vi.mocked(callOffPartColorJob).mockClear();
      held.jobs = [];
      const abort = new AbortController();
      const ready = readyForGroupColors([group("s")], { signal: abort.signal });
      await settled();
      const job = held.jobs[0] as PartColorJob & { finish: () => void };
      job.waiting += others;
      abort.abort();
      expect(vi.mocked(callOffPartColorJob).mock.calls).toEqual(calls ? [[job.mesh, job.key]] : []);
      job.finish();
      await ready;
    }
    // Called off before it began, nothing is looked for.
    vi.mocked(partColorsOffThread).mockClear();
    await readyForGroupColors([group("s")], { signal: AbortSignal.abort() });
    expect(partColorsOffThread).not.toHaveBeenCalled();
  });
});
