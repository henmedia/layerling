import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { OcctKernel, type ShapeHandle, type Vec3 } from "occt-wasm";
import { cadTreatmentFoldsSkin } from "@/lib/cadFoldedSkin";
import { cadModifierSizeRefusal } from "@/lib/cadModifierRuntime";
import { chamferDistAngleFromSharedFaces } from "@/lib/cadChamferReference";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * Chamfers and fillets the kernel gives back as "valid" bodies with their skin folded over itself or turned inside out, up
 * to 32 mm2 of it. No flat face tells it (cadInvertedFace3017), but the skin winds round some place twice, or the wrong way.
 * Refused as too large now, so the edge tool offers the search for the largest size. Right bodies stay accepted.
 */

const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => {
  const { dirname } = await import("node:path");
  const { fileURLToPath, pathToFileURL } = await import("node:url");
  return {
    ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
    CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(dirname(fileURLToPath(import.meta.resolve("occt-wasm")))).href,
  };
});
vi.mock("occt-wasm", async (importOriginal) => {
  const { dirname, join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm })) as typeof original.OcctKernel.init;
  return original;
});

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;

let requestId = 0;
async function ask(request: Omit<CadModifierWorkerRequest, "requestId"> & { type: string }) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  return reply;
}

type Place = [number, number, number];
const near = (one: number, other: number) => Math.abs(one - other) < 1e-4;
const at = ([x, y, z]: Place): Vec3 => ({ x, y, z });

let cad: OcctKernel;
beforeAll(async () => {
  vi.stubGlobal("WebAssembly", WebAssembly);
  cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
});

const box = (width: number, depth: number, height: number, x = -width / 2, y = -depth / 2, z = 0) => cad.translate(cad.makeBox(width, depth, height), x, y, z);
const solidOf = (shape: ShapeHandle) => cad.getSubShapes(shape, "solid")[0];
const joined = (one: ShapeHandle, other: ShapeHandle) => solidOf(cad.unifySameDomain(cad.fuse(one, other)));

/** The edges between these pairs of corners. */
function edgesBetween(body: ShapeHandle, pairs: [Place, Place][]) {
  const edges = cad.getSubShapes(body, "edge");
  return pairs.map(([from, to]) => {
    const found = edges.find((edge) => {
      const { first, last } = cad.curveParameters(edge);
      const ends = [cad.curvePointAtParam(edge, first), cad.curvePointAtParam(edge, last)];
      const is = (point: Vec3, place: Place) => near(point.x, place[0]) && near(point.y, place[1]) && near(point.z, place[2]);
      return (is(ends[0], from) && is(ends[1], to)) || (is(ends[0], to) && is(ends[1], from));
    });
    if (!found) throw new Error(`no edge ${from} - ${to}`);
    return found;
  });
}

/** The rim of a flat face standing across x or y: the edges with all of it at that place. */
const rimAt = (body: ShapeHandle, axis: "x" | "y" | "z", place: number, inside: (point: Vec3) => boolean = () => true) => cad.getSubShapes(body, "edge").filter((edge) => {
  const { first, last } = cad.curveParameters(edge);
  return [first, (first + last) / 2, last].every((param) => {
    const point = cad.curvePointAtParam(edge, param);
    return near(point[axis], place) && inside(point);
  });
});

/** Two bars across each other. */
const cross = (height: number, x: number, y: number) => joined(box(24, 8, height), box(8, 24, height, x, y));
const crossEdges: [Place, Place][] = [
  [[-12, 4, 6.7], [-0.3, 4, 6.7]], [[-0.3, -10.3, 6.7], [7.7, -10.3, 6.7]], [[7.7, -4, 6.7], [12, -4, 6.7]], [[7.7, 4, 6.7], [7.7, 13.7, 6.7]],
  [[-0.3, 13.7, 6.7], [7.7, 13.7, 6.7]], [[-12, 4, 0], [-0.3, 4, 0]], [[-0.3, 4, 6.7], [-0.3, 4, 0]], [[-0.3, -10.3, 0], [-0.3, -4, 0]],
];
/** A box 19.5 x 29.2 mm at the foot, 23.4 x 14.6 mm at the top. */
function tapered() {
  const outline = (z: number, x: number, y: number) => {
    const corners: Place[] = [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]];
    return cad.makeWire(corners.map((corner, index) => cad.makeLineEdge(at(corner), at(corners[(index + 1) % 4]))));
  };
  return solidOf(cad.loft([outline(0, 9.75, 14.6), outline(7.2, 11.7, 7.3)], true, true));
}

const chamfer = (body: ShapeHandle, edges: ShapeHandle[], amount: number, angle = 45) => (angle === 45 ? cad.chamfer(body, edges, amount) : chamferDistAngleFromSharedFaces(cad, body, edges, amount, angle));
const folds = (before: ShapeHandle, after: ShapeHandle) => {
  expect(cad.isValid(after)).toBe(true);
  return cadTreatmentFoldsSkin(cad, before, after);
};

describe("a chamfer or fillet whose skin folds over itself", () => {
  it("is found on the body, and the sizes beside it that come out right are taken", () => {
    const bars = cross(6.7, -0.3, -10.3);
    const picked = edgesBetween(bars, crossEdges);
    expect([1.072, 1.876, 2.144, 2.68, 2.948, 3.216].map((size) => folds(bars, chamfer(bars, picked, size)))).toEqual([false, false, true, true, false, true]);

    const wedge = tapered();
    const two = edgesBetween(wedge, [[[-9.75, -14.6, 0], [-11.7, -7.3, 7.2]], [[9.75, -14.6, 0], [9.75, 14.6, 0]]]);
    expect([0.576, 2.88, 5.184, 5.76, 6.336].map((size) => folds(wedge, chamfer(wedge, two, size)))).toEqual([false, false, false, true, false]);

    // Small ones, 1 mm2: round an end face beside an inner corner.
    const low = cross(3.3, -4.8, -7.1);
    const end = rimAt(low, "y", 4, ({ x }) => x < -4.79);
    expect(end.length).toBe(4);
    expect([0.2, 0.5, 1].map((size) => folds(low, chamfer(low, end, size, 70)))).toEqual([false, true, false]);
    const step = joined(box(20, 20, 8.9), box(9.3, 8.3, 3.7, -0.5, -3.8, 8.4));
    const side = rimAt(step, "x", -0.5);
    expect(side.length).toBe(4);
    // The kernel goes by the order: with the edge on the step first it refuses these itself.
    const order = [...side].sort((one, other) => cad.getBoundingBox(one).zmax - cad.getBoundingBox(other).zmax).reverse();
    expect([0.4, 0.44, 0.48, 0.5, 0.6].map((size) => folds(step, chamfer(step, order, size)))).toEqual([false, true, true, false, true]);
  }, 110_000);

  it("is refused as too large in the edge tool, and the search gives a size that goes through", async () => {
    await import("@/workers/cadModifier.worker");
    const bars = cross(6.7, -0.3, -10.3);
    const ready = await ask({ type: "prepare", parts: [{ brep: cad.toBREP(bars) }], sharpAngle: 25 });
    if (ready.type !== "ready") throw new Error(`not ready: ${JSON.stringify(ready).slice(0, 200)}`);
    const edgeIds = crossEdges.map(([from, to]) => {
      const found = ready.edges.find(({ points }) => {
        const is = (index: number, place: Place) => place.every((value, axis) => near(points[index + axis], value));
        const end = points.length - 3;
        return (is(0, from) && is(end, to)) || (is(0, to) && is(end, from));
      });
      if (!found) throw new Error(`no edge ${from} - ${to}`);
      return found.id;
    });
    const refused = await ask({ type: "preview", kind: "chamfer", edgeIds, amount: 2.68, quality: "draft", chamferAngle: 45 });
    if (refused.type !== "error") throw new Error("the folded body was taken");
    expect(cadModifierSizeRefusal(refused.message)).toBe(true);
    const found = await ask({ type: "largest", kind: "chamfer", edgeIds, amount: 2.68, chamferAngle: 45 });
    if (found.type !== "largest") throw new Error(`no size: ${JSON.stringify(found).slice(0, 200)}`);
    expect(found.amount).toBeGreaterThan(1);
    expect(found.amount).toBeLessThan(2.68);
    expect((await ask({ type: "preview", kind: "chamfer", edgeIds, amount: found.amount!, quality: "draft", chamferAngle: 45 })).type).toBe("preview");
  }, 110_000);

  it("leaves right bodies alone, and one that was folded before the treatment", () => {
    const top = (body: ShapeHandle, height: number) => rimAt(body, "z", height);
    // Walls and webs thinner than the coarse mesh is exact, parts that only touch, and round faces all over.
    const tube = solidOf(cad.cut(cad.makeCylinder(12, 6), cad.translate(cad.makeCylinder(11.97, 8), 0, 0, -1)));
    expect(folds(tube, cad.chamfer(tube, top(tube, 6), 0.01))).toBe(false);
    const web = solidOf(cad.cut(cad.cut(box(26, 14, 5), cad.translate(cad.makeCylinder(5, 7), -5.01, 0, -1)), cad.translate(cad.makeCylinder(5, 7), 5.01, 0, -1)));
    expect(folds(web, cad.fillet(web, top(web, 5).filter((edge) => cad.curveType(edge) === "circle"), 0.009))).toBe(false);
    const cube = solidOf(cad.fuse(box(8, 8, 5, 0, 0), box(8, 8, 5, 8, 8)));
    expect(folds(cube, cad.fillet(cube, top(cube, 5), 1))).toBe(false);
    const ball = solidOf(cad.cut(cad.makeSphere(9), box(30, 30, 30, -15, -15, 2)));
    expect(folds(ball, cad.fillet(ball, top(ball, 2), 1.5))).toBe(false);

    // A design saved with such a body: a chamfer far from the fold is taken as before, mirrored and turned as well.
    const bars = cross(6.7, -0.3, -10.3);
    const folded = solidOf(cad.chamfer(bars, edgesBetween(bars, crossEdges), 2.68));
    const far = edgesBetween(folded, [[[12, -4, 0], [12, 4, 0]]]);
    expect(folds(folded, cad.chamfer(folded, far, 0.5))).toBe(false);
    expect(folds(bars, folded)).toBe(true);
    const turned = (shape: ShapeHandle) => cad.rotate(cad.mirror(shape, { x: 0, y: 0, z: 0 }, { x: 0.6, y: 0.8, z: 0 }), { point: { x: 0, y: 0, z: 0 }, direction: { x: 0.6, y: 0, z: 0.8 } } as never, 1.1);
    expect(folds(turned(bars), turned(folded))).toBe(true);
  }, 110_000);

  it("leaves no handle behind and hands a broken kernel memory on", () => {
    const bars = cross(6.7, -0.3, -10.3);
    const after = cad.chamfer(bars, edgesBetween(bars, crossEdges), 2.68);
    const count = () => cad.shapeCount;
    const before = count();
    expect(before).toBeGreaterThan(0);
    expect(folds(bars, after)).toBe(true);
    expect(count()).toBe(before);
    for (const method of ["copy", "meshShape", "subShapesIndexed", "subShapeCount"] as const) {
      const failing = (error: Error) => new Proxy(cad, {
        get(target, key) {
          if (key === method) return () => { throw error; };
          const value = Reflect.get(target, key, target) as unknown;
          return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
        },
      });
      expect(cadTreatmentFoldsSkin(failing(new Error("no mesh")), bars, after)).toBe(false);
      expect(() => cadTreatmentFoldsSkin(failing(new WebAssembly.RuntimeError("memory access out of bounds")), bars, after)).toThrow("memory access");
      expect(count()).toBe(before);
    }
  }, 110_000);
});
