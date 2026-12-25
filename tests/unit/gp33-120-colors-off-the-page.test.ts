import { createHash } from "node:crypto";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { coloredGroupAsPaintedBody, readyForGroupColors } from "@/components/workplane/groupColorsAsPaint";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { buildPartColoredMeshGeometry, flushGroupDisplayMerges, forgetGroupDisplayMeshes, getPartColoredMeshGeometry, MAX_PART_COLORINGS_PER_MESH, onGroupDisplayReady, partColoredGeometryCache, partColorsDrawn, rebuildShapes } from "@/components/workplane/viewportShapeObjects";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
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
    forgetGroupDisplayMeshes();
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

  it("are found while the group is drawn where that is quick, or it has no painted part", () => {
    const [state, shape] = [view(), group("q", [])];
    rebuildShapes(state, [shape], []);
    expect(drawn(state, "q")).toEqual(truth(shape));
  });
});
