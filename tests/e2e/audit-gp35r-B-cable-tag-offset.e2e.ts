import { beforeAll, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { OcctKernel as Kernel } from "occt-wasm";
import { cadBrepTransformForShape } from "@/lib/cadBakeMetadata";
import { buildGroupedShapeFromSelection, shapeToManifoldSolid } from "@/lib/editorBooleans";
import type { CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { cableTagWallParts, offsetThroughOutlines, type JoinParts } from "@/lib/outlineOffset";
import type { ShellOpenings } from "@/lib/shellLimits";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_TEXT_LAYERS, textLayerShapes } from "@/lib/textLayers";
import type { ShellEdges, WorkplaneShape } from "@/types/layerling";

/*
 * The Offset of a name tag with a cable channel: the CAD kernel's own stands still on most of them until the time is up.
 * Through the outline and the channel's section the body comes out exact and at once. The distance is measured between
 * the old tag as it is drawn and the new exact body, all over both.
 */
const { runtimeBase, wasm } = vi.hoisted(() => {
  const dist = `${process.cwd().replace(/\\/g, "/")}/node_modules/occt-wasm/dist`;
  return { runtimeBase: `file:///${dist.replace(/^\//, "")}`, wasm: `${dist}/occt-wasm.wasm` };
});
vi.mock("@/lib/cadModifierRuntime", async (original) => ({ ...(await original<typeof import("@/lib/cadModifierRuntime")>()), CAD_MODIFIER_RUNTIME_BASE: runtimeBase }));
vi.mock("occt-wasm", async (original) => {
  const real = await original<typeof import("occt-wasm")>();
  const init = real.OcctKernel.init.bind(real.OcctKernel);
  real.OcctKernel.init = ((options: object) => init({ ...options, wasm })) as typeof real.OcctKernel.init;
  return real;
});

let runtime: Awaited<ReturnType<typeof getManifoldRuntime>>;
let cad: Kernel;

type Handler = (event: { data: unknown }) => void;
let askSketch: Handler;
let askCad: Handler;
let toSketch: (message: unknown) => void = () => undefined;
/** The CAD worker's requests are numbered from here, so that its answers are told from the sketch worker's. */
let cadRequest = 1_000_000;
const cadAnswers = new Map<number, (message: CadModifierWorkerResponse) => void>();

/** The page's Worker, answered by the real sketch worker in this process. */
class SketchWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  constructor() {
    toSketch = (message) => this.onmessage?.({ data: message } as MessageEvent);
    queueMicrotask(() => this.onmessage?.({ data: { type: "kernel-ready" } } as MessageEvent));
  }
  postMessage(request: unknown) {
    askSketch({ data: request });
  }
  terminate() {}
}

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(resolve("apps/web/public") + "/").href);
  runtime = await getManifoldRuntime();
  await loadTextFonts();
  const scope = {
    onmessage: null as Handler | null,
    postMessage: (message: CadModifierWorkerResponse & { requestId?: number }) => {
      const waiting = cadAnswers.get(message.requestId ?? 0);
      if (waiting) waiting(message);
      else toSketch(message);
    },
  };
  (globalThis as unknown as { self: unknown }).self = scope;
  await import("@/workers/sketchCad.worker");
  askSketch = scope.onmessage!;
  await import("@/workers/cadModifier.worker");
  askCad = scope.onmessage!;
  (globalThis as unknown as { Worker: unknown }).Worker = SketchWorker;
  cad = await (await import("occt-wasm")).OcctKernel.init({} as never);
}, 60_000);

const joinParts: JoinParts = async (parts) => (await buildGroupedShapeFromSelection(parts, 500_000)).group ?? null;

const letters = (text: string, extra: Partial<WorkplaneShape> = {}) => ({ id: "tag", name: text, kind: "text", text, color: "#2266cc", x: 7, z: -4, elevation: 1, rotation: 0, width: 12 * text.length, size: 60, depth: 14, height: 1.2, textCable: { diameter: 4, grip: 1, play: 0.2 }, ...extra }) as WorkplaneShape;
const layers = (text: string, extra?: Partial<WorkplaneShape>) => textLayerShapes(letters(text, extra), [...DEFAULT_TEXT_LAYERS]);
/** The bottom layer, the one with the channel. */
const tag = (text: string, extra?: Partial<WorkplaneShape>, pose: Partial<WorkplaneShape> = {}): WorkplaneShape => ({ ...layers(text, extra).find((shape) => shape.textCable)!, ...pose });

type Triangle = [THREE.Vector3, THREE.Vector3, THREE.Vector3];
const drawn = (shape: WorkplaneShape): Triangle[] => {
  const mesh = meshForShape(shape);
  return mesh.faces.map((face) => face.map((index) => new THREE.Vector3(...mesh.vertices[index])) as Triangle);
};

/** How far a point lies from the nearest of these triangles. */
function distanceTo(triangles: Triangle[]) {
  const boxes = triangles.map((corners) => new THREE.Box3().setFromPoints(corners));
  const shapes = triangles.map(([a, b, c]) => new THREE.Triangle(a, b, c));
  const on = new THREE.Vector3();
  return (point: THREE.Vector3) => {
    let best = Infinity;
    for (let index = 0; index < shapes.length; index += 1) {
      if (boxes[index].distanceToPoint(point) >= best) continue;
      best = Math.min(best, shapes[index].closestPointToPoint(point, on).distanceTo(point));
    }
    return best;
  };
}
const middles = (triangles: Triangle[]) => triangles.map(([a, b, c]) => a.clone().add(b).add(c).divideScalar(3));

/** The exact body behind a shape where it stands: sound, one solid, and its surface as fine triangles. */
function exactBody(shape: WorkplaneShape) {
  expect(shape.cadBrep).toBeTruthy();
  try {
    const raw = cad.fromBREP(shape.cadBrep!);
    const transform = cadBrepTransformForShape(shape);
    const body = transform ? cad.transform(raw, transform) : raw;
    expect(cad.isValid(body)).toBe(true);
    const mesh = cad.tessellate(body, { linearDeflection: 0.002, angularDeflection: 0.05 });
    const corner = (index: number) => new THREE.Vector3(mesh.positions[index * 3], mesh.positions[index * 3 + 1], mesh.positions[index * 3 + 2]);
    const triangles = Array.from({ length: mesh.triangleCount }, (_, at) => [0, 1, 2].map((k) => corner(mesh.indices[at * 3 + k])) as Triangle);
    return { solids: cad.isSolid(body) ? 1 : cad.subShapeCount(body, "solid"), volume: cad.getVolume(body), triangles };
  } finally {
    cad.releaseAll();
  }
}

/** The way up through a tag's layers where it stands. */
let upright: "y" | "z" = "y";

/** Sends one request to the real CAD worker. */
const ask = (request: object) => new Promise<CadModifierWorkerResponse>((done) => {
  const requestId = cadRequest += 1;
  cadAnswers.set(requestId, (message) => { cadAnswers.delete(requestId); done(message); });
  askCad({ data: { ...request, requestId } });
});

/** The tag hollowed outward by the real CAD worker from its outlines, as the editor asks for it. */
async function walled(part: WorkplaneShape, wall: number, openings: ShellOpenings = "none", edges: ShellEdges = "round") {
  const shellTag = await cableTagWallParts(part, wall, edges);
  expect(shellTag).not.toBeNull();
  const ready = await ask({ type: "prepare", parts: shellTag!.tag, sharpAngle: 25 });
  expect(ready.type).toBe("ready");
  const answer = await ask({ type: "preview", kind: "shell", edgeIds: [], amount: wall, quality: "standard", chamferAngle: 45, shellOpenings: openings, shellEdges: edges, shellOutward: true, shellTag, sessionId: cadRequest });
  if (answer.type !== "preview") throw new Error("message" in answer ? answer.message : answer.type);
  expect(answer.brep).toBeTruthy();
  const count = new Map<string, number>();
  const spot = (index: number) => [0, 1, 2].map((axis) => Math.round(answer.positions[index * 3 + axis] * 1e4)).join(",");
  for (let at = 0; at < answer.indices.length; at += 3) {
    const corners = [0, 1, 2].map((k) => spot(answer.indices[at + k]));
    for (let k = 0; k < 3; k += 1) {
      const [from, to] = [corners[k], corners[(k + 1) % 3]];
      if (from === to) continue;
      const [key, way] = from < to ? [`${from}|${to}`, 1] : [`${to}|${from}`, -1];
      count.set(key, (count.get(key) ?? 0) + way);
    }
  }
  expect([...count.values()].filter(Boolean)).toHaveLength(0);
  try {
    const body = cad.fromBREP(answer.brep!);
    expect(cad.isValid(body)).toBe(true);
    expect(cad.isSolid(body) ? 1 : cad.subShapeCount(body, "solid")).toBe(1);
    const mesh = cad.tessellate(body, { linearDeflection: 0.002, angularDeflection: 0.05 });
    const corner = (index: number) => new THREE.Vector3(mesh.positions[index * 3], mesh.positions[index * 3 + 1], mesh.positions[index * 3 + 2]);
    const triangles = Array.from({ length: mesh.triangleCount }, (_, at) => [0, 1, 2].map((k) => corner(mesh.indices[at * 3 + k])) as Triangle);
    return { volume: cad.getVolume(body), triangles, bounds: new THREE.Box3().setFromPoints(triangles.flat()) };
  } finally {
    cad.releaseAll();
  }
}

/** The new body lies `distance` from the old one all over, further only round its corners; returns how many holes it has. */
async function expectOffset(part: WorkplaneShape, distance: number, edges: ShellEdges = "round", shrink = false, sideways = false) {
  const moved = await offsetThroughOutlines(part, distance, shrink, edges, joinParts, { sideways, cable: true });
  expect(moved).not.toBeNull();
  const exact = exactBody(moved!);
  expect(exact.solids).toBe(1);
  const solid = shapeToManifoldSolid(runtime, moved!, [])!;
  expect(solid.status()).toBe("NoError");
  const [volume, genus] = [solid.volume(), solid.genus()];
  solid.delete();
  expect(Math.abs(exact.volume - volume)).toBeLessThan(0.002 * volume);
  // Sides only: the ends stay where they are, the walls and the channel are what moves.
  const ends = new THREE.Box3().setFromPoints(drawn(part).flat());
  const isEnd = (triangle: Triangle) => sideways && (["min", "max"] as const).some((end) => triangle.every((corner) => Math.abs(corner[upright] - ends[end][upright]) < 1e-3));
  const before = drawn(part).filter((triangle) => !isEnd(triangle));
  const toOld = distanceTo(before);
  const toNew = distanceTo(exact.triangles.filter((triangle) => !isEnd(triangle)));
  // The outline's arcs run up to 0.025 mm inside the drawn corners at 1.4 mm, with a channel or without.
  const off = 0.03;
  // From the smaller body's skin outwards nothing is nearer than the distance, and most of it is just that far.
  const inner = middles((shrink ? exact.triangles : before).filter((triangle) => !isEnd(triangle)));
  const gaps = inner.map(shrink ? toOld : toNew);
  expect(Math.min(...gaps)).toBeGreaterThan(distance - off);
  expect(gaps.filter((gap) => gap < distance + off).length / gaps.length).toBeGreaterThan(0.6);
  if (!shrink) {
    const corners = exact.triangles.flat().map(toOld);
    expect(Math.min(...corners)).toBeGreaterThan(distance - off);
    expect(Math.max(...corners)).toBeLessThan((edges === "sharp" ? Math.hypot(4, 1) : 2.5) * distance + 0.01);
  }
  return { moved: moved!, genus };
}

describe("Audit gp35r-B: the offset of a name tag with a cable channel", () => {
  it("grows it round and sharp, its channel narrower by the distance on both sides", async () => {
    const part = tag("Anna");
    const { moved, genus } = await expectOffset(part, 0.5);
    expect(genus).toBe(0);
    expect(moved.height).toBeCloseTo(part.height + 1, 3);
    expect(moved.elevation).toBeCloseTo((part.elevation ?? 0) - 0.5, 3);
    await expectOffset(part, 0.2, "sharp");
  }, 60_000);

  it("closes the channel to a tunnel where its lips meet, and altogether past its radius", async () => {
    expect((await expectOffset(tag("Anna"), 1.6)).genus).toBe(1);
    expect((await expectOffset(tag("Anna"), 2.3)).genus).toBe(0);
  }, 60_000);

  it("shrinks it, its channel wider by the distance", async () => {
    await expectOffset(tag("Anna"), 0.5, "round", true);
  }, 60_000);

  it.each<[string, Partial<WorkplaneShape>]>([
    ["turned", { rotation: 33 }],
    ["lying on its letters", { mirrorY: true }],
    ["standing, turned and mirrored", { mirrorZ: true, rotationX: 90, rotation: 20 }],
  ])("finds the channel of a tag %s", async (_name, pose) => {
    await expectOffset(tag("Tom", { font: "Sans", textCable: { diameter: 8, grip: 1.5, play: 0.2 } }, pose), 0.5);
  }, 60_000);

  it("grows a whole tag layer by layer", async () => {
    const group = (await joinParts(layers("Anna")))!;
    const grown = await offsetThroughOutlines(group, 0.5, false, "round", joinParts, { cable: true });
    expect(grown).not.toBeNull();
    // Exact as a group is, by its parts: letters stay a text, the layer with the channel is a body of its own.
    const parts = grown!.groupedShapes!;
    expect(parts).toHaveLength(3);
    expect(parts.filter((part) => part.kind !== "text")).toHaveLength(1);
    expect(exactBody(parts.find((part) => part.kind !== "text")!).solids).toBe(1);
    const toOld = distanceTo(drawn(group));
    const gaps = drawn(grown!).flat().map(toOld);
    expect(Math.min(...gaps)).toBeGreaterThan(0.48);
    expect(Math.max(...gaps)).toBeLessThan(1.26);
  }, 60_000);

  it.each<[string, number, ShellEdges, boolean]>([["grown", 0.5, "round", false], ["grown sharp", 0.5, "sharp", false], ["grown to a tunnel", 1.6, "round", false], ["shrunk", 0.3, "round", true]])("sides only, %s: every wall that far, the height as it was", async (_name, distance, edges, shrink) => {
    const part = tag("Anna");
    const { moved } = await expectOffset(part, distance, edges, shrink, true);
    expect(moved.height).toBeCloseTo(part.height, 3);
    expect(moved.elevation).toBeCloseTo(part.elevation ?? 0, 3);
  }, 60_000);

  it("sides only on a standing tag, turned and mirrored: its thickness stays", async () => {
    const part = tag("Tom", { font: "Sans", textCable: { diameter: 8, grip: 1.5, play: 0.2 } }, { mirrorZ: true, rotationX: 90 });
    upright = "z";
    try {
      const { moved } = await expectOffset(part, 0.5, "round", false, true);
      const [before, after] = [part, moved].map((shape) => new THREE.Box3().setFromPoints(drawn(shape).flat()));
      for (const end of ["min", "max"] as const) expect(after[end].z).toBeCloseTo(before[end].z, 3);
    } finally {
      upright = "y";
    }
  }, 60_000);

  it.each<[ShellEdges]>([["round"], ["sharp"]])("hollows it outward, %s: a wall as thick as asked all round the tag as it is", async (edges) => {
    const part = tag("Anna");
    const { triangles, volume, bounds } = await walled(part, 1, "none", edges);
    const old = drawn(part);
    const before = new THREE.Box3().setFromPoints(old.flat());
    for (const axis of ["x", "y", "z"] as const) {
      expect(bounds.min[axis]).toBeCloseTo(before.min[axis] - 1, 1);
      expect(bounds.max[axis]).toBeCloseTo(before.max[axis] + 1, 1);
    }
    // One skin lies on the old tag, the other the wall away from it.
    const gaps = triangles.flat().map(distanceTo(old));
    const outer = gaps.filter((gap) => gap > 0.05);
    expect(Math.min(...outer)).toBeGreaterThan(0.97);
    expect(Math.max(...outer)).toBeLessThan(2.5);
    const outside = triangles.filter((triangle) => distanceTo(old)(middles([triangle])[0]) > 0.5);
    const walls = middles(old).map(distanceTo(outside));
    expect(Math.min(...walls)).toBeGreaterThan(0.97);
    // Its volume is the grown body's less the tag's.
    const grown = exactBody((await offsetThroughOutlines(part, 1, false, edges, joinParts, { cable: true }))!).volume;
    const solid = shapeToManifoldSolid(runtime, part, [])!;
    const own = solid.volume();
    solid.delete();
    expect(Math.abs(volume - (grown - own))).toBeLessThan(0.002 * grown);
  }, 60_000);

  it.each<["top" | "bottom", number]>([["top", 1], ["bottom", 1], ["bottom", 2.3]])("hollows it outward open at the %s, %f mm thick: that side stays where it was and open", async (side, wall) => {
    const part = tag("Anna");
    const { triangles, bounds } = await walled(part, wall, side);
    const before = new THREE.Box3().setFromPoints(drawn(part).flat());
    const [open, closed] = side === "top" ? ["max", "min"] as const : ["min", "max"] as const;
    expect(bounds[open].y).toBeCloseTo(before[open].y, 3);
    expect(Math.abs(bounds[closed].y - before[closed].y)).toBeCloseTo(wall, 2);
    // Nothing of the old end is covered: over the tag's own area there no triangle lies in that plane.
    const level = triangles.filter((triangle) => triangle.every((corner) => Math.abs(corner.y - before[open].y) < 1e-3));
    const covered = drawn(part).filter((triangle) => triangle.every((corner) => Math.abs(corner.y - before[open].y) < 1e-3));
    expect(level.length).toBeGreaterThan(0);
    const inPlane = distanceTo(covered);
    expect(middles(level).filter((middle) => inPlane(middle) < 1e-4)).toHaveLength(0);
  }, 60_000);

  it("hollows a whole tag outward in one piece", async () => {
    const group = (await joinParts(layers("Anna")))!;
    const { triangles } = await walled(group, 1);
    const gaps = triangles.flat().map(distanceTo(drawn(group)));
    expect(Math.min(...gaps.filter((gap) => gap > 0.05))).toBeGreaterThan(0.97);
  }, 60_000);

  it("moves only the sides of a whole tag, layer by layer", async () => {
    const group = (await joinParts(layers("Anna")))!;
    const grown = await offsetThroughOutlines(group, 0.5, false, "round", joinParts, { sideways: true, cable: true });
    expect(grown).not.toBeNull();
    expect(grown!.height).toBeCloseTo(group.height, 3);
    expect(grown!.elevation).toBeCloseTo(group.elevation ?? 0, 3);
    expect(grown!.width).toBeCloseTo(group.width! + 1, 1);
    expect(exactBody(grown!.groupedShapes!.find((part) => part.kind !== "text")!).solids).toBe(1);
  }, 60_000);

  it("leaves a tag to the kernel unless it is asked for, and one the channel passes by as it was", async () => {
    expect(await offsetThroughOutlines(tag("Tom"), 0.5, false, "round", joinParts)).toBeNull();
    expect(await offsetThroughOutlines((await joinParts(layers("Tom")))!, 0.5, false, "round", joinParts)).toBeNull();
    const past = letters("=", { font: "Sans", height: 8, depth: 30, textCable: { diameter: 2, grip: 0.6, play: 0 } });
    const [without, along] = [await offsetThroughOutlines(past, 0.5, false, "round", joinParts), await offsetThroughOutlines(past, 0.5, false, "round", joinParts, { cable: true })];
    expect(without?.cadBrep).toBeTruthy();
    expect(along?.height).toBe(without!.height);
  }, 60_000);

  it("leaves bare letters to the kernel whose bars run along inside the channel", async () => {
    const bare = letters("eBz", { font: "Sans", height: 8 });
    expect(await offsetThroughOutlines(bare, 0.5, false, "round", joinParts, { cable: true })).toBeNull();
  }, 60_000);
});
