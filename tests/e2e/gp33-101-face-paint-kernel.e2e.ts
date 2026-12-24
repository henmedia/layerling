import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { CadModifierEdge, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { meshForShape } from "@/lib/editorMeshCore";
import { shapeFromCadMesh } from "@/lib/editorSketchCad";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { closeSeams } from "@/lib/meshSeams";
import type { PaintStroke } from "@/lib/paint";
import { paintedWorldMesh, withRebasedPaint } from "@/lib/paintMesh";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { paintFaceRuns } from "@/lib/slicerPaint";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Paint of a 3MF or OBJ file (whole faces of its mesh) on a body the kernel builds anew: rounded, chamfered, hollowed,
 * hollowed at another size. Its flat sides come back as a few large triangles, and a small patch on them was lost.
 */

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
  const dir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(dir, "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});
beforeAll(async () => {
  const kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;
let requestId = 0;
async function ask(request: object) {
  requestId += 1;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId } as CadModifierWorkerRequest });
  return replies.find((entry) => (entry as { requestId?: number }).requestId === requestId)!;
}

const RED = "#ff0000", GREEN = "#00ff00";
type Point = [number, number, number];
/** A body of its own mesh, standing on y = 0, each triangle in the colour at its middle. */
function meshBody(triangles: Point[][], size: Point, colour: (middle: THREE.Vector3) => string | null): WorkplaneShape {
  const faces = new Map<string, number[]>();
  const normals: number[] = [];
  triangles.forEach((corners, face) => {
    const triangle = new THREE.Triangle(...corners.map((corner) => new THREE.Vector3(...corner)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]);
    const normal = triangle.getNormal(new THREE.Vector3()).toArray();
    normals.push(...normal, ...normal, ...normal);
    const own = colour(triangle.getMidpoint(new THREE.Vector3()));
    if (own) faces.set(own, [...(faces.get(own) ?? []), face]);
  });
  return {
    ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "box")!, { x: 0, z: 0 }),
    id: "body", name: "Body", kind: "mesh", hole: false, color: "#3366cc", elevation: 0, width: size[0], height: size[1], depth: size[2], size: Math.max(size[0], size[2]),
    importedMesh: { positions: triangles.flat(2), normals, baseWidth: size[0], baseHeight: size[1], baseDepth: size[2], triangleCount: triangles.length, sourceFormat: "json" },
    paint: [...faces].map(([color, list]): PaintStroke => ({ mode: "faces", color, size, faces: paintFaceRuns(list), faceCount: triangles.length })),
  } as WorkplaneShape;
}
/** A 20 mm box in cells of 2 mm: a 4 mm patch on its top, another on its front. */
function patchedBox() {
  const triangles: Point[][] = [];
  const sides: ((u: number, v: number) => Point)[] = [
    (u, v) => [u, 20, -v], (u, v) => [u, 0, v], (u, v) => [u, v + 10, 10], (u, v) => [-u, v + 10, -10], (u, v) => [10, v + 10, -u], (u, v) => [-10, v + 10, u],
  ];
  for (const at of sides) for (let u = -10; u < 10; u += 2) for (let v = -10; v < 10; v += 2) {
    triangles.push([at(u, v), at(u + 2, v), at(u + 2, v + 2)], [at(u, v), at(u + 2, v + 2), at(u, v + 2)]);
  }
  return meshBody(triangles, [20, 20, 20], ({ x, y, z }) => {
    if (y > 19.99 && Math.abs(x) < 2 && Math.abs(z) < 2) return RED;
    return z > 9.99 && Math.abs(x + 4) < 2 && Math.abs(y - 10) < 2 ? GREEN : null;
  });
}
/** A cylinder 20 mm across of 48 facets, its wall in 2 mm rows: a patch of 6 facets and 4 mm. */
function patchedCylinder() {
  const triangles: Point[][] = [];
  const at = (i: number, y: number): Point => [10 * Math.cos((i * Math.PI) / 24), y, -10 * Math.sin((i * Math.PI) / 24)];
  for (let i = 0; i < 48; i += 1) {
    for (let y = 0; y < 20; y += 2) triangles.push([at(i, y), at(i + 1, y), at(i + 1, y + 2)], [at(i, y), at(i + 1, y + 2), at(i, y + 2)]);
    triangles.push([[0, 20, 0], at(i, 20), at(i + 1, 20)], [[0, 0, 0], at(i + 1, 0), at(i, 0)]);
  }
  return meshBody(triangles, [20, 20, 20], ({ x, y, z }) => (Math.hypot(x, z) > 9.8 && x > 0 && Math.abs(Math.atan2(-z, x)) < Math.PI / 8 && Math.abs(y - 10) < 2 ? RED : null));
}

const asPart = (shape: WorkplaneShape) => {
  if (shape.cadBrep) return { brep: shape.cadBrep };
  const mesh = meshForShape(shape);
  return { positions: new Float32Array(mesh.vertices.flat()), indices: new Uint32Array(mesh.faces.flat()) };
};
/** What the kernel makes of the body, laid in as the editor does (cadModifiedShape), without its paint. */
async function worked(shape: WorkplaneShape, kind: string, amount: number, pick: (edge: CadModifierEdge) => boolean, over: object = {}, prepare: object = {}) {
  await import("@/workers/cadModifier.worker");
  const ready = await ask({ type: "prepare", parts: [asPart(shape)], sharpAngle: 25, ...prepare });
  if (ready.type !== "ready") throw new Error(JSON.stringify(ready));
  const edgeIds = ready.edges.filter((edge) => edge.selectable && pick(edge)).map((edge) => edge.id);
  const made = await ask({ type: "preview", kind, edgeIds, amount, quality: "draft", chamferAngle: 45, ...over });
  if (made.type !== "preview") throw new Error(JSON.stringify(made));
  return shapeFromCadMesh(shape, made.positions, made.normals, made.indices, made.brep, made.deflection)!;
}
const topEdges = (edge: CadModifierEdge) => edge.points.every((value, at) => at % 3 !== 1 || value > 19.9);

/** Area of each colour, and whether the painted mesh is closed. */
function look(shape: WorkplaneShape) {
  const painted = paintedWorldMesh(shape);
  const area: Record<string, number> = {};
  painted?.mesh.faces.forEach((face, index) => {
    const colour = painted.faceColors[index];
    if (!colour) return;
    const triangle = new THREE.Triangle(...face.map((corner) => new THREE.Vector3(...painted.mesh.vertices[corner])) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]);
    area[colour] = (area[colour] ?? 0) + triangle.getArea();
  });
  const mesh = meshForShape(shape);
  return { red: area[RED] ?? 0, green: area[GREEN] ?? 0, closed: closeSeams(mesh.vertices.flat(), mesh.faces.flat(), 1e-6).closed, triangles: mesh.faces.length };
}

/** A body turned about its axis from a profile of [radius, height], in `sides` sides. */
function turnedBody(profile: [number, number][], sides: number, colour: (middle: THREE.Vector3) => string | null) {
  const at = (index: number, [radius, y]: [number, number]): Point => [radius * Math.cos((index * 2 * Math.PI) / sides), y, -radius * Math.sin((index * 2 * Math.PI) / sides)];
  const triangles: Point[][] = [];
  for (let index = 0; index < sides; index += 1) {
    for (let step = 0; step + 1 < profile.length; step += 1) {
      const [low, high] = [profile[step], profile[step + 1]];
      if (low[0] > 0) triangles.push([at(index, low), at(index + 1, low), at(high[0] > 0 ? index + 1 : index, high)]);
      if (high[0] > 0) triangles.push([at(index, low), at(index + 1, high), at(index, high)]);
    }
  }
  return meshBody(triangles, [20, 20, 20], colour);
}
const onSide = (middle: THREE.Vector3) => (middle.y > 0.001 && middle.y < 19.999 ? RED : null);
const cylinder = (sides: number) => turnedBody([[0, 0], [10, 0], [10, 20], [0, 20]], sides, onSide);
const cone = (sides: number) => turnedBody([[0, 0], [10, 0], [6, 20], [0, 20]], sides, onSide);

/** The red area up to a height and above it, and the area of the body's own round or slanted side up to there. */
function redAbout(shape: WorkplaneShape, height: number, lean: number) {
  const world = paintedWorldMesh(shape)!;
  const area = { below: 0, above: 0, side: 0 };
  world.mesh.faces.forEach((face, index) => {
    const triangle = new THREE.Triangle(...(face.map((corner) => new THREE.Vector3(...world.mesh.vertices[corner])) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]));
    const below = Math.max(triangle.a.y, triangle.b.y, triangle.c.y) < height + 0.01;
    if (below && Math.abs(triangle.getNormal(new THREE.Vector3()).y - lean) < 0.05) area.side += triangle.getArea();
    if (world.faceColors[index] === RED) area[below ? "below" : "above"] += triangle.getArea();
  });
  return area;
}

describe("paint of a file on a body the kernel builds anew (gp33-101)", () => {
  it.each([["fillet", 1.5, topEdges, {}], ["chamfer", 1.5, topEdges, {}], ["shell", 1.5, () => false, { shellOpenings: "bottom" }]] as const)("keeps two small patches through a %s", async (kind, amount, pick, over) => {
    const box = patchedBox();
    const made = await worked(box, kind, amount, pick, over);
    const plain = look(made);
    expect(plain.triangles).toBeLessThan(box.importedMesh!.triangleCount);
    const kept = look(withRebasedPaint(box, made));
    expect(kept.red).toBeCloseTo(16, 2);
    expect(kept.green).toBeCloseTo(16, 2);
    expect(kept.closed).toBe(true);
    // Taken back, the body has its own mesh again, not a triangle more.
    const back = withRebasedPaint(withRebasedPaint(box, made), { ...box, paint: undefined });
    expect(look(back)).toMatchObject({ triangles: box.importedMesh!.triangleCount, closed: true });
    expect(look(back).red).toBeCloseTo(16, 2);
  });

  it("keeps them where a hollowed body is made larger and hollowed again", async () => {
    const box = patchedBox();
    const hollow = withRebasedPaint(box, await worked(box, "shell", 1.5, () => false, { shellOpenings: "bottom" }));
    const wide = { ...hollow, width: 30 };
    const larger = { ...box, width: 30 };
    const again = withRebasedPaint(wide, await worked(larger, "shell", 1.5, () => false, { shellOpenings: "bottom" }));
    const kept = look(again);
    expect(again.importedMesh!.baseWidth).toBeCloseTo(30, 3);
    expect(kept.red).toBeCloseTo(24, 2);
    expect(kept.green).toBeCloseTo(24, 2);
    expect(kept.closed).toBe(true);
  });

  it.each([["rounded", "fillet", 1.5, topEdges, {}], ["made exact", "exact", 1, () => false, { exact: true }]] as const)("keeps a patch on a round wall when the body is %s, and when that is taken back", async (_, kind, amount, pick, prepare) => {
    const cylinder = patchedCylinder();
    const before = look(cylinder);
    const painted = withRebasedPaint(cylinder, await worked(cylinder, kind, amount, pick, {}, prepare));
    const back = withRebasedPaint(painted, { ...cylinder, paint: undefined });
    for (const kept of [look(painted), look(back)]) {
      expect(kept.red / before.red).toBeGreaterThan(0.95);
      expect(kept.red / before.red).toBeLessThan(1.05);
      expect(kept.closed).toBe(true);
    }
  });

  it("keeps it on a round body worked on twice", async () => {
    const bottomEdges = (edge: CadModifierEdge) => edge.points.every((value, at) => at % 3 !== 1 || value < 0.1);
    const cylinder = patchedCylinder();
    const once = withRebasedPaint(cylinder, await worked(cylinder, "fillet", 1.5, topEdges));
    const twice = look(withRebasedPaint(once, await worked(once, "chamfer", 1, bottomEdges)));
    expect(twice.red / look(cylinder).red).toBeGreaterThan(0.95);
    expect(twice.red / look(cylinder).red).toBeLessThan(1.05);
    expect(twice.closed).toBe(true);
  });

  it("gives none to a new fillet beside a painted side", async () => {
    // A box all red on top: with the edge at the right rounded, then the one at the left, what is left of the flat top.
    const box = patchedBox();
    const middles = Array.from({ length: box.importedMesh!.triangleCount }, (_, face) => face).filter((face) => [1, 4, 7].every((at) => box.importedMesh!.positions[face * 9 + at] > 19.99));
    box.paint = [{ ...box.paint![0], mode: "faces", color: RED, faces: paintFaceRuns(middles) } as PaintStroke];
    const topAt = (x: number) => (edge: CadModifierEdge) => topEdges(edge) && edge.points.every((value, at) => at % 3 !== 0 || Math.abs(value - x) < 0.1);
    const right = withRebasedPaint(box, await worked(box, "fillet", 3, topAt(10)));
    const both = withRebasedPaint(right, await worked(right, "fillet", 3, topAt(-10)));
    // The first strip of a fillet, 0.52 mm wide, lies within the 0.02 mm the paint reaches at half its triangles, as ever.
    expect(look(right).red - 17 * 20).toBeLessThan(0.53 * 10);
    expect(look(both).red - 14 * 20).toBeLessThan(0.53 * 20 + 0.1);
    expect(look(both).red).toBeGreaterThan(14 * 20 - 0.01);
  });

  // The rim of the cylinder, 63 mm long, times the first 0.35 mm of a 3 mm fillet, which lie within 0.02 mm of the wall.
  it.each([24, 48, 96].flatMap((sides) => [[sides, "fillet", 22], [sides, "chamfer", 0.01]] as const))("keeps the paint of a cylinder of %i sides on its wall and off a new %s", async (sides, kind, most) => {
    const body = cylinder(sides);
    const made = withRebasedPaint(body, await worked(body, kind, 3, topEdges));
    const red = redAbout(made, 17, 0);
    expect(red.side).toBeGreaterThan(1060);
    expect(red.below).toBeCloseTo(red.side, 1);
    expect(red.above).toBeLessThan(most);
    expect(look(made).closed).toBe(true);
  });

  it.each([24, 48, 96])("keeps the paint of a cone of %i sides on its wall and off a new fillet", async (sides) => {
    const body = cone(sides);
    const made = withRebasedPaint(body, await worked(body, "fillet", 2, topEdges));
    const red = redAbout(made, 18.4, 0.196);
    expect(red.side).toBeGreaterThan(955);
    expect(red.below).toBeCloseTo(red.side, 1);
    expect(red.above).toBeLessThan(15);
    expect(look(made).closed).toBe(true);
  });
});
