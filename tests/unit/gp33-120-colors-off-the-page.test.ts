import { createHash } from "node:crypto";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { coloredGroupAsPaintedBody, readyForGroupColors } from "@/components/workplane/groupColorsAsPaint";
import { partColorJobsDone } from "@/components/workplane/partColorJobs";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { buildPartColoredMeshGeometry, flushGroupDisplayMerges, forgetGroupDisplayMeshes, getPartColoredMeshGeometry, MAX_PART_COLORINGS_PER_MESH, onGroupDisplayReady, partColoredGeometryCache, partColorsDrawn, rebuildShapes } from "@/components/workplane/viewportShapeObjects";
import { EXPORT_PICTURE_DEADLINE_MS, exportThumbnail } from "@/lib/backupDownload";
import { forgetManifoldRuntime, loadedManifoldRuntime, rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The colours of a large cut group with a painted part are found in the geometry worker: the view shows the group
 * without them, or in those it had, until they are there, and a step that needs them waits. The stand-in worker does
 * the work when the test says so.
 */

type Request = { requestId: number; task: string; payload: unknown; buffers: ArrayBuffer[] };
const tasks = await vi.hoisted(async () => ({ transfer: await import("@/lib/geometryTransfer"), faces: await import("@/lib/partColorFaces") }));

class StandInWorker {
  static all: StandInWorker[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: { preventDefault: () => void }) => void) | null = null;
  asked: Request[] = [];
  terminated = false;
  constructor() {
    StandInWorker.all.push(this);
    queueMicrotask(() => this.onmessage?.({ data: { type: "build", build: "" } }));
  }
  postMessage(message: Request) { this.asked.push(message); }
  terminate() { this.terminated = true; }
  /** Does the next piece of work as the real one does. */
  work() {
    const request = this.asked.shift()!;
    expect(request.task).toBe("partColors");
    const args = tasks.transfer.unpackValue(structuredClone(request.payload), request.buffers) as Parameters<typeof tasks.faces.partColorFaces>[0];
    const packed = tasks.transfer.packValue(tasks.faces.partColorFaces(args));
    this.onmessage?.({ data: { requestId: request.requestId, ok: true, payload: packed.value, buffers: packed.buffers } });
  }
}

const CELLS = 36, SIZE = 40;
const stroke = (color: string) => ({ mode: "fill", color, size: [SIZE / 2, 5, SIZE], point: [0, 5, 0], normal: [0, 1, 0], angle: 20 });
const part = (id: string, color: string, x: number, more = {}) => ({ id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: SIZE / 2, width: SIZE / 2, depth: SIZE, height: 5, rotation: 0, locked: false, hidden: false, ...more }) as unknown as WorkplaneShape;

/** A cut group of 2,593 triangles in two parts, the first painted on top. */
function group(id = "g", paint: unknown[] | undefined = [stroke("#00ff00")]): WorkplaneShape {
  const positions: number[] = [];
  const at = (index: number) => (index / CELLS - 0.5) * SIZE;
  for (let i = 0; i < CELLS; i += 1) for (let j = 0; j < CELLS; j += 1) {
    const [x, X, z, Z] = [at(i), at(i + 1), at(j), at(j + 1)];
    positions.push(x, 5, z, x, 5, Z, X, 5, z, X, 5, z, x, 5, Z, X, 5, Z);
  }
  positions.push(-SIZE / 2, 0, -SIZE / 2, SIZE / 2, 0, -SIZE / 2, -SIZE / 2, 0, SIZE / 2);
  return {
    id, name: id, kind: "mesh", color: "#ff0000", x: 0, z: 0, elevation: 0, size: SIZE, width: SIZE, depth: SIZE, height: 5, rotation: 0, locked: false, hidden: false, multicolor: true,
    groupedShapes: [part("a", "#ff0000", -SIZE / 4, { paint }), part("b", "#0000ff", SIZE / 4)], groupedBaseWidth: SIZE, groupedBaseDepth: SIZE, groupedBaseHeight: 5,
    importedMesh: { positions, baseWidth: SIZE, baseDepth: SIZE, baseHeight: 5, triangleCount: positions.length / 9, sourceFormat: "json" },
  } as unknown as WorkplaneShape;
}
const repainted = (shape: WorkplaneShape, color: string): WorkplaneShape => ({ ...shape, groupedShapes: [{ ...shape.groupedShapes![0], paint: [stroke(color)] as WorkplaneShape["paint"] }, shape.groupedShapes![1]] });

const view = () => ({ scene: new THREE.Scene(), shapeLayer: new THREE.Group(), helperLayer: new THREE.Group(), shapeRecords: new Map(), sectionPlane: null, officialShapeLayerActive: false, needsRender: false }) as unknown as ThreeState;
/** A geometry's colours, short enough to be told apart in a message. */
const colorsOf = (geometry: THREE.BufferGeometry) => createHash("md5").update(Array.from(geometry.getAttribute("color").array).join()).digest("hex");
/** The colours a body is drawn in, null for its own one alone. */
function drawn(state: ThreeState, id: string): string | null {
  let colors: string | null = null;
  state.shapeRecords.get(id)?.object.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry.getAttribute("color")) colors = colorsOf(mesh.geometry);
  });
  return colors;
}
const truth = (shape: WorkplaneShape) => colorsOf(buildPartColoredMeshGeometry(shape.importedMesh!, shape.groupedShapes!)!);
/** The colours of all that is drawn, with the edge tools open too. */
function allDrawn(state: ThreeState): string[] {
  const colors: string[] = [];
  state.shapeLayer.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry.getAttribute("color")) colors.push(colorsOf(mesh.geometry));
  });
  return colors.sort();
}
const COLORS = ["#00ff00", "#ffff00", "#00ffff", "#ff00ff", "#ffffff", "#101010", "#808080", "#ff8800", "#0088ff", "#88ff00", "#8800ff", "#ff0088"];
/** Copies of one group in different paint, which share its mesh. */
const copiesOf = (one: WorkplaneShape, count: number, first = 0) => COLORS.slice(0, count).map((color, index) => ({ ...repainted(one, color), id: `${one.id}-c${first + index}`, name: `c${index}` }));
const bundleOf = (id: string, inside: WorkplaneShape[]) => ({ ...group(id), importedMesh: undefined, multicolor: undefined, groupOperation: "bundle", groupedShapes: [...inside, part("beside", "#123456", 60)], width: 80, groupedBaseWidth: 80 }) as unknown as WorkplaneShape;
const settled = () => new Promise((resolve) => setTimeout(resolve, 5));
const worker = () => StandInWorker.all.at(-1)!;

let redraws = 0;
let stopListening = () => {};
beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});
beforeEach(() => {
  redraws = 0;
  stopListening = onGroupDisplayReady(() => { redraws += 1; });
  vi.stubGlobal("Worker", StandInWorker);
  vi.stubGlobal("window", { location: { href: "http://localhost/editor/" }, dispatchEvent: () => true, setTimeout, clearTimeout });
});
afterEach(() => {
  stopListening();
  forgetGroupDisplayMeshes();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the colours of a large cut group with a painted part", () => {
  it("come from the worker, the same, and the group is drawn again with them", async () => {
    const [state, shape] = [view(), group()];
    rebuildShapes(state, [shape], []);
    expect(drawn(state, "g")).toBeNull();
    await settled();
    // Drawn again meanwhile: not asked for twice.
    rebuildShapes(state, [{ ...shape, x: 3 }], []);
    await settled();
    expect(worker().asked).toHaveLength(1);
    const picture = partColorsDrawn(state)!;
    expect(picture).not.toBeNull();
    worker().work();
    await settled();
    expect(redraws).toBe(1);
    rebuildShapes(state, [{ ...shape, x: 3 }], []);
    expect(drawn(state, "g")).toEqual(truth(shape));
    await picture;
    expect(partColorsDrawn(state)).toBeNull();
    expect(worker().asked).toHaveLength(0);
  });

  it("leave the group in those it had until they are there", async () => {
    const [state, shape] = [view(), group()];
    const before = colorsOf(getPartColoredMeshGeometry(shape)!);
    rebuildShapes(state, [shape], []);
    const other = repainted(shape, "#ffff00");
    rebuildShapes(state, [other], []);
    expect(drawn(state, "g")).toEqual(before);
    await settled();
    worker().work();
    await settled();
    rebuildShapes(state, [other], []);
    expect(drawn(state, "g")).toEqual(truth(other));
    expect(truth(other)).not.toEqual(before);
  });

  it("are waited for by a step that needs them, which does not find them again", async () => {
    const [state, shape] = [view(), group()];
    rebuildShapes(state, [shape], []);
    let ready = false;
    const step = readyForGroupColors([shape]).then(() => { ready = true; });
    await settled();
    expect(ready).toBe(false);
    worker().work();
    await step;
    expect(partColoredGeometryCache.get(shape.importedMesh!)?.size).toBe(1);
    const body = coloredGroupAsPaintedBody(shape);
    expect([body.color, ...body.paint!.map((entry) => entry.color)].map((color) => color.toLowerCase())).toEqual(expect.arrayContaining(["#00ff00", "#0000ff"]));
    // One not drawn yet is found for the step as well.
    const inside = readyForGroupColors([{ ...group("outer"), importedMesh: undefined, multicolor: undefined, groupedShapes: [group("inner")] } as unknown as WorkplaneShape]);
    await settled();
    expect(worker().asked).toHaveLength(1);
    worker().work();
    await inside;
  });

  it("are the true ones at once for a step that asks without waiting", async () => {
    const [state, shape] = [view(), group()];
    rebuildShapes(state, [shape], []);
    await settled();
    const at = worker();
    expect(colorsOf(getPartColoredMeshGeometry(shape)!)).toEqual(truth(shape));
    await settled();
    // The worker need not go on, and the view draws them.
    expect(at.terminated).toBe(true);
    expect(redraws).toBe(1);
    rebuildShapes(state, [shape], []);
    expect(drawn(state, "g")).toEqual(truth(shape));
  });

  it("are called off when the group is gone, has others now, or the design is closed", async () => {
    const [state, shape] = [view(), group()];
    rebuildShapes(state, [shape], []);
    await settled();
    const first = worker();
    rebuildShapes(state, [], []);
    expect(first.terminated).toBe(true);

    // Undone and painted anew: the colours of before never come, those of now do.
    const other = repainted(shape, "#ffff00");
    rebuildShapes(state, [shape], []);
    await settled();
    const second = worker();
    expect(second).not.toBe(first);
    rebuildShapes(state, [other], []);
    expect(second.terminated).toBe(true);
    await settled();
    expect(worker()).not.toBe(second);
    expect(worker().asked).toHaveLength(1);
    worker().work();
    await settled();
    expect(redraws).toBe(1);
    rebuildShapes(state, [other], []);
    expect(drawn(state, "g")).toEqual(truth(other));

    const third = group("h");
    rebuildShapes(state, [other, third], []);
    await settled();
    let ready = false;
    void readyForGroupColors([third]).then(() => { ready = true; });
    const closing = worker();
    // A step still waits for it: its answer comes.
    rebuildShapes(state, [other], []);
    forgetGroupDisplayMeshes();
    expect(closing.terminated).toBe(false);
    closing.work();
    await settled();
    expect(ready).toBe(true);

    // Only the view wants these: closing the design calls them off, and the same group opened again gets its colours.
    const fourth = group("k");
    rebuildShapes(state, [fourth], []);
    await settled();
    const told = redraws;
    forgetGroupDisplayMeshes();
    // The view hears of it, should it draw that group still.
    expect(redraws).toBe(told + 1);
    expect(closing.terminated).toBe(true);
    rebuildShapes(state, [fourth], []);
    await settled();
    expect(worker()).not.toBe(closing);
    worker().work();
    await settled();
    rebuildShapes(state, [fourth], []);
    expect(drawn(state, "k")).toEqual(truth(fourth));
  });

  it("are found on the page where the worker fails, once, and without one", async () => {
    const [state, shape] = [view(), group()];
    rebuildShapes(state, [shape], []);
    await settled();
    const request = worker().asked.shift()!;
    worker().onmessage?.({ data: { requestId: request.requestId, ok: false, error: "no", buffers: [] } });
    await settled();
    rebuildShapes(state, [shape], []);
    expect(drawn(state, "g")).toEqual(truth(shape));

    vi.unstubAllGlobals();
    const [plain, alone] = [view(), group("p")];
    rebuildShapes(plain, [alone], []);
    expect(drawn(plain, "p")).toEqual(truth(alone));
  });

  it("leave a group that is not cut in its separate parts until they are there", async () => {
    const state = view();
    const ball = (id: string, color: string, x: number, more = {}) => part(id, color, x, { kind: "sphere", size: 20, width: 20, depth: 20, height: 20, steps: 64, ...more });
    const pair = { ...group("u"), importedMesh: undefined, width: 32, depth: 20, height: 20, groupedBaseWidth: 32, groupedBaseDepth: 20, groupedBaseHeight: 20, groupedShapes: [ball("a", "#ff0000", -6, { paint: [{ ...stroke("#00ff00"), size: [20, 20, 20], point: [0, 20, 0] }] }), ball("b", "#0000ff", 6)] } as unknown as WorkplaneShape;
    rebuildShapes(state, [pair], []);
    flushGroupDisplayMerges();
    rebuildShapes(state, [pair], []);
    const meshes = () => { let count = 0; state.shapeRecords.get("u")!.object.traverse((object) => { if ((object as THREE.Mesh).isMesh) count += 1; }); return count; };
    const apart = meshes();
    await settled();
    expect(worker().asked).toHaveLength(1);
    worker().work();
    await settled();
    rebuildShapes(state, [pair], []);
    expect(drawn(state, "u")).not.toBeNull();
    expect(meshes()).toBeLessThan(apart);
  });

  it("are each copy's own where copies share their mesh, however many there are", async () => {
    const state = view();
    const one = group("c0");
    const colors = ["#00ff00", "#ffff00", "#00ffff", "#ff00ff", "#ffffff", "#101010", "#808080", "#ff8800", "#0088ff", "#88ff00"];
    expect(colors.length).toBeGreaterThan(MAX_PART_COLORINGS_PER_MESH);
    const copies = colors.map((color, index) => ({ ...repainted(one, color), id: `c${index}`, name: `c${index}` }));
    rebuildShapes(state, copies, []);
    await settled();
    let done = 0;
    for (; worker().asked.length && done < 30; done += 1) {
      worker().work();
      await settled();
      rebuildShapes(state, copies, []);
      await settled();
      // Each is in its own colours or in none yet.
      for (const copy of copies) expect([null, truth(copy)], `${copy.id} after ${done}`).toContain(drawn(state, copy.id));
    }
    expect(done).toBe(colors.length);
    for (const copy of copies) expect(drawn(state, copy.id), copy.id).toBe(truth(copy));
  });

  it("are not those of a copy painted anew just before", async () => {
    const state = view();
    const [a, b] = [group("ca"), { ...group("cb") }];
    const copy = { ...b, importedMesh: a.importedMesh };
    const was = truth(copy);
    const workOff = async (shapes: WorkplaneShape[]) => {
      await settled();
      while (worker().asked.length) { worker().work(); await settled(); }
      rebuildShapes(state, shapes, []);
    };
    rebuildShapes(state, [a, copy], []);
    await workOff([a, copy]);
    const red = repainted(a, "#ffff00");
    rebuildShapes(state, [red, copy], []);
    await workOff([red, copy]);
    expect(drawn(state, "ca")).toBe(truth(red));
    expect(drawn(state, "cb")).toBe(was);
    const blue = repainted(copy, "#00ffff");
    rebuildShapes(state, [red, blue], []);
    expect(drawn(state, "cb")).toBe(was);
    await workOff([red, blue]);
    expect(drawn(state, "cb")).toBe(truth(blue));
  });

  it("come to a group inside a bundle as well", async () => {
    const [state, inner] = [view(), group("in")];
    const bundle = { ...group("out"), kind: "mesh", importedMesh: undefined, multicolor: undefined, groupOperation: "bundle", groupedShapes: [inner, part("beside", "#123456", 60)], width: 80, groupedBaseWidth: 80 } as unknown as WorkplaneShape;
    rebuildShapes(state, [bundle], []);
    expect(drawn(state, "out")).toBeNull();
    await settled();
    expect(worker().asked).toHaveLength(1);
    // Drawn again for something else, it is still wanted.
    rebuildShapes(state, [{ ...bundle, x: 5 }], []);
    const picture = partColorsDrawn(state)!;
    worker().work();
    await settled();
    // The colours are there and not drawn yet: a picture waits for that too.
    expect(partColorsDrawn(state)).not.toBeNull();
    rebuildShapes(state, [{ ...bundle, x: 5 }], []);
    expect(drawn(state, "out")).toBe(truth(inner));
    await picture;
    expect(partColorsDrawn(state)).toBeNull();
  });

  it("come all the same when the kernel is there only while they are being found", async () => {
    const [state, shape] = [view(), group("late")];
    const kernel = loadedManifoldRuntime()!;
    forgetManifoldRuntime();
    rebuildShapes(state, [shape], []);
    await settled();
    expect(worker().asked).toHaveLength(1);
    rememberManifoldRuntime(kernel);
    rebuildShapes(state, [shape], []);
    await settled();
    expect(worker().asked).toHaveLength(1);
    worker().work();
    await settled();
    rebuildShapes(state, [shape], []);
    expect(drawn(state, "late")).toBe(truth(shape));
  });

  it("hold a picture up for a second at the most once they are found, by the clock", async () => {
    const [state, shape] = [view(), group("slow")];
    rebuildShapes(state, [shape], []);
    await settled();
    worker().work();
    await settled();
    // Never drawn again, in a hidden tab, where a timer takes a second or more.
    const [timer, clock] = [setTimeout, Date.now()];
    let [late, waits] = [0, 0];
    vi.spyOn(Date, "now").mockImplementation(() => clock + late);
    vi.stubGlobal("setTimeout", (run: () => void) => timer(() => { late += 1000; waits += 1; run(); }, 0));
    await partColorsDrawn(state);
    expect(waits).toBeLessThan(3);
  });

  it("are found while the group is drawn where that is quick, or it has no painted part", () => {
    const [state, shape] = [view(), group("q", [])];
    rebuildShapes(state, [shape], []);
    expect(drawn(state, "q")).toEqual(truth(shape));
  });

  it("come while the edge tools draw every body anew as well", async () => {
    const [state, shape] = [view(), group("edges")];
    const shown = () => {
      let colors: string | null = null;
      state.shapeLayer.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.isMesh && mesh.geometry.getAttribute("color")) colors = colorsOf(mesh.geometry);
      });
      return colors;
    };
    rebuildShapes(state, [shape], [], true);
    rebuildShapes(state, [shape], [], true);
    await settled();
    expect(worker().asked).toHaveLength(1);
    const told = redraws;
    worker().work();
    await settled();
    expect(redraws).toBeGreaterThan(told);
    rebuildShapes(state, [shape], [], true);
    expect(shown()).toBe(truth(shape));
  });

  it("do not hold an export up for longer than its picture may take", async () => {
    const never = () => new Promise<never>(() => undefined);
    vi.stubGlobal("window", { layerlingColorsDrawn: never, layerlingCaptureCanvasAsync: never });
    vi.useFakeTimers();
    try {
      let done = false;
      void exportThumbnail("3mf", [{ id: "a" }]).then(() => { done = true; });
      await vi.advanceTimersByTimeAsync(EXPORT_PICTURE_DEADLINE_MS);
      expect(done).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([["in one bundle", 9, false], ["in one bundle", 12, false], ["with the edge tools open", 9, true], ["with the edge tools open", 12, true]] as const)("are found once each for copies %s, %i of them, and let go of with them", async (where, count, edges) => {
    const state = view();
    const copies = copiesOf(group("m"), count);
    const shapes = where === "in one bundle" ? [bundleOf("b", copies)] : copies;
    const draw = () => rebuildShapes(state, shapes, [], edges);
    draw();
    await settled();
    let done = 0;
    for (; worker().asked.length && done < 40; done += 1) {
      worker().work();
      await settled();
      draw();
      await settled();
    }
    expect(done).toBe(count);
    expect(allDrawn(state)).toEqual(copies.map(truth).sort());
    expect(partColorsDrawn(state)).toBeNull();
    // Nothing is looked for again by a drawing that needs nothing new, the edge tools opened or closed.
    for (const other of [!edges, edges]) rebuildShapes(state, shapes, [], other);
    await settled();
    expect(worker().asked).toHaveLength(0);
    // Nor when a step finds others on the same mesh meanwhile.
    for (const color of ["#111111", "#222222", "#333333"]) getPartColoredMeshGeometry(repainted(copies[0], color));
    draw();
    await settled();
    expect(worker().asked).toHaveLength(0);
    const kept = partColoredGeometryCache.get(copies[0].importedMesh!)!;
    expect(kept.size).toBeGreaterThanOrEqual(count);
    rebuildShapes(state, [], [], edges);
    expect(kept.size).toBeLessThanOrEqual(MAX_PART_COLORINGS_PER_MESH);
  });

  it.each([false, true])("are found once each after a drawing that broke off too (edge tools open: %s)", async (edges) => {
    const state = view();
    const copies = copiesOf(group("half"), 9);
    const broken = { ...copies[0], id: "broken", importedMesh: undefined, get name(): never { throw new Error("broken"); } } as unknown as WorkplaneShape;
    expect(() => rebuildShapes(state, [...copies, broken], [], edges)).toThrow("broken");
    await settled();
    let done = 0;
    for (; worker().asked.length && done < 40; done += 1) {
      worker().work();
      await settled();
      rebuildShapes(state, copies, [], edges);
      await settled();
    }
    expect(done).toBe(9);
    expect(allDrawn(state)).toEqual(copies.map(truth).sort());
  });

  it("hold a picture up until they are drawn with the edge tools open as well", async () => {
    const [state, shape] = [view(), group("tools")];
    rebuildShapes(state, [shape], [], true);
    await settled();
    let taken = false;
    const picture = partColorsDrawn(state)!.then(() => { taken = true; });
    worker().work();
    await settled();
    await settled();
    expect(taken).toBe(false);
    expect(partColorsDrawn(state)).not.toBeNull();
    rebuildShapes(state, [shape], [], true);
    await picture;
    expect(partColorsDrawn(state)).toBeNull();
  });

  it.each([["with the edge tools open", true], ["without them", false]])("are let go again of a bundle that could not be drawn, %s", async (_name, edges) => {
    const [state, one] = [view(), group("whole")];
    const broken = { ...one, id: "broken", multicolor: undefined, groupedShapes: undefined, importedMesh: { ...one.importedMesh!, get positions(): never { throw new Error("cannot be drawn"); } } } as unknown as WorkplaneShape;
    const inside = copiesOf(one, 10);
    const bundle = { ...group("bundle"), importedMesh: undefined, multicolor: undefined, groupOperation: "bundle", groupedShapes: [...inside, broken] } as unknown as WorkplaneShape;
    inside.slice(0, 8).forEach((shape) => getPartColoredMeshGeometry(shape));
    // It stands there as a red wire box, and the drawing goes on (gp45-04).
    const reported = vi.spyOn(console, "error").mockImplementation(() => {});
    rebuildShapes(state, [bundle], [], edges);
    expect(reported.mock.calls.map((call) => String(call[1]))).toEqual(["Error: cannot be drawn"]);
    reported.mockRestore();
    await settled();
    expect(state.shapeLayer.children.map((child) => Boolean(child.userData.brokenFallback))).toEqual([true]);
    expect(partColorJobsDone()).toBeNull();
    expect(partColorsDrawn(state)).toBeNull();
    rebuildShapes(state, [], [], edges);
    inside.forEach((shape) => getPartColoredMeshGeometry(shape));
    expect(partColoredGeometryCache.get(one.importedMesh!)!.size).toBeLessThanOrEqual(MAX_PART_COLORINGS_PER_MESH);
  });

  // Run once with 150 seeds; these are enough to go red without the rules (colorsNoLongerSought, colorsInUse).
  const SEEDS = 6;
  it("come to every group drawn, whatever happens meanwhile", async () => {
    const kernel = loadedManifoldRuntime()!;
    let worked = 0;
    const palette = ["#00ff00", "#ffff00", "#00ffff", "#ff00ff"];
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      let now = seed * 7919;
      const random = (below: number) => { now = (now * 1103515245 + 12345) % 2147483648; return Math.floor((now / 2147483648) * below); };
      const state = view();
      const first = group(`r${seed}-0`);
      const copy = (index: number): WorkplaneShape => ({ ...first, id: `r${seed}-${index}` });
// Nine to twelve copies in one bundle, on the mesh of two more beside it.
      const bundled = bundleOf(`r${seed}-9`, copiesOf(first, 9 + (seed % 4), 10));
      let edges = false;
      let steps = 0;
      const ball = (id: string, color: string, x: number, more = {}) => part(id, color, x, { kind: "sphere", size: 20, width: 20, depth: 20, height: 20, steps: 48, ...more });
      const uncut = { ...group(`r${seed}-4`), importedMesh: undefined, width: 32, depth: 20, height: 20, groupedBaseWidth: 32, groupedBaseDepth: 20, groupedBaseHeight: 20, groupedShapes: [ball("a", "#ff0000", -6, { paint: [{ ...stroke("#00ff00"), size: [20, 20, 20], point: [0, 20, 0] }] }), ball("b", "#0000ff", 6)] } as unknown as WorkplaneShape;
      let shapes = [first, copy(1), group(`r${seed}-2`), uncut, bundled];
      const before: WorkplaneShape[][] = [];
      const draw = () => rebuildShapes(state, shapes, [], edges);
      const undoable = (next: WorkplaneShape[]) => { before.push(shapes); shapes = next; };
      const log: string[] = [];
      const events: Record<string, () => unknown> = {
        kernelLost: () => forgetManifoldRuntime(),
        kernelReady: () => rememberManifoldRuntime(kernel),
        repaint: () => { const at = random(4); undoable(shapes.map((shape, index) => (index === at && shape.groupOperation !== "bundle" ? repainted(shape, palette[random(4)]) : shape))); },
        repaintInside: () => { const at = random(9); undoable(shapes.map((shape) => (shape.groupOperation === "bundle" ? { ...shape, groupedShapes: shape.groupedShapes!.map((entry, index) => (index === at ? repainted(entry, palette[random(4)]) : entry)) } : shape))); },
        edgeTools: () => { edges = !edges; },
        unpaint: () => { const at = random(3); undoable(shapes.map((shape, index) => (index === at && shape.importedMesh ? { ...shape, groupedShapes: shape.groupedShapes!.map((entry) => ({ ...entry, paint: undefined })) } : shape))); },
        smaller: () => { const at = random(3); undoable(shapes.map((shape, index) => (index === at && shape.importedMesh ? { ...shape, importedMesh: { ...shape.importedMesh, positions: shape.importedMesh.positions.slice(0, 9 * 1500), triangleCount: 1500 } } : shape))); },
        hide: () => { const at = random(shapes.length); undoable(shapes.map((shape, index) => (index === at ? { ...shape, hidden: !shape.hidden } : shape))); },
        remove: () => undoable(shapes.filter((_, index) => index !== random(shapes.length))),
        undo: () => { shapes = before.pop() ?? shapes; },
        move: () => { shapes = shapes.map((shape) => ({ ...shape, x: random(50) })); },
        forget: () => forgetGroupDisplayMeshes(shapes),
        find: () => { const one = shapes.find((shape) => shape.importedMesh); if (one) getPartColoredMeshGeometry(one); },
        wait: () => { steps += 1; void Promise.resolve(readyForGroupColors(shapes.slice(0, 1))).finally(() => { steps -= 1; }); },
        work: async () => { await settled(); if (!worker().terminated && worker().asked.length) { worker().work(); worked += 1; } },
        fail: async () => { await settled(); const request = worker().terminated ? undefined : worker().asked.shift(); if (request) worker().onmessage?.({ data: { requestId: request.requestId, ok: false, error: "no", buffers: [] } }); },
        // After a few crashes the page does without a worker for good: only in the last rounds.
        crash: async () => { await settled(); if (seed > SEEDS - 2 && !worker().terminated && worker().asked.length) { worker().asked = []; worker().onerror?.({ preventDefault: () => undefined }); } },
        merge: () => { flushGroupDisplayMerges(); redraws += 1; },
        draw,
      };
      const names = Object.keys(events);
      draw();
      for (let step = 0; step < 25; step += 1) {
        const name = names[random(names.length)];
        log.push(name);
        await events[name]();
        if (random(3)) draw();
        if (!random(3)) await settled();
      }
      // The view draws when the kernel comes, when it is told, and when the design changed; then the worker works all off.
      rememberManifoldRuntime(kernel);
      draw();
      const message = `seed ${seed}: ${log.join(" ")}`;
      const workAll = async () => {
        await settled();
        for (; !worker().terminated && worker().asked.length; worked += 1) {
          worker().work();
          await settled();
        }
      };
      const shown = shapes.filter((entry) => !entry.hidden);
      const colored = shown.filter((shape) => shape.id !== uncut.id).flatMap((shape) => (shape.importedMesh ? [shape] : shape.groupedShapes!.filter((entry) => entry.importedMesh)));
      let round = 0;
      // What steps wait for first, which can be for bodies that are gone.
      for (let more = 0; more < 100; more += 1) {
        await workAll();
        if (!steps) break;
      }
      expect(steps, message).toBe(0);
      // The view was told meanwhile, of a merge that is done.
      draw();
      const workedBefore = worked;
      for (let told = -1; round < 20 && told !== redraws; round += 1) {
        told = redraws;
        // Until the merge of a group not cut has run, which tells the view as well.
        await new Promise((resolve) => setTimeout(resolve, 270));
        // Told, the view draws long before a job is done: one for a group merged after it was removed is called off.
        if (redraws !== told) draw();
        await workAll();
        if (redraws !== told) draw();
      }
      // It comes to an end, and each body's colours are found once at the most.
      expect(round, message).toBeLessThan(20);
      expect(worked - workedBefore, message).toBeLessThanOrEqual(colored.length + shown.filter((shape) => shape.id === uncut.id).length);
      const all = colored.map(truth);
      // One not cut has the mesh of its parts merged for the view: as a view shows it that has only just come to it.
      const last = shown.find((shape) => shape.id === uncut.id);
      if (last) {
        const [other, same] = [view(), { ...last, id: `${last.id}-again` }];
        for (let more = 0; more < 3; more += 1) {
          rebuildShapes(other, [same], []);
          flushGroupDisplayMerges();
          await workAll();
        }
        rebuildShapes(other, [same], []);
        expect(drawn(other, same.id)).not.toBeNull();
        all.push(drawn(other, same.id)!);
      }
      // The same with the edge tools open and closed, with nothing left to find.
      const after = worked;
      for (const tools of [edges, !edges, edges]) {
        edges = tools;
        draw();
        await workAll();
        expect(allDrawn(state), message).toEqual([...all].sort());
        if (!edges) for (const shape of shown.filter((entry) => entry.importedMesh)) expect(drawn(state, shape.id), message).toBe(truth(shape));
      }
      expect(worked, message).toBe(after);
      expect(partColorsDrawn(state)).toBeNull();
      rebuildShapes(state, [], []);
      forgetGroupDisplayMeshes();
      await settled();
    }
    expect(worked).toBeGreaterThan(8);
  }, 60_000);
});
