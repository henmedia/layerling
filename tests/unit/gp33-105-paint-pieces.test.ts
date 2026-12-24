import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, groupedShape, splitShapeIfCrossed, splitShapesByPlane, type RebuildStretchedGroup } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { withSlicerPaint } from "@/lib/importedPaint";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { paintedWorldMesh } from "@/lib/paintMesh";
import { meshIsClosed } from "@/lib/punchTool";
import { separateMeshParts } from "@/lib/separatedParts";
import { simplifyTrianglePositions } from "@/lib/meshSimplify";
import { simplifiedMeshShape, simplifiedWithoutItsPaint } from "@/lib/simplifiedMeshShape";
import { SPLIT_CONNECTOR_DEFAULTS } from "@/lib/splitConnectors";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

type V = [number, number, number];
const GREEN = "#16A34A";
const RED = "#d41721";

/** A box of 20 x 10 x 20 mm at `at`, each side in n x n cells of two triangles. */
function cells(n: number, at = 0): V[][] {
  const tris: V[][] = [];
  const side = (o: V, u: V, v: V) => {
    for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) {
      const p = (a: number, b: number) => [0, 1, 2].map((k) => o[k] + (u[k] * a) / n + (v[k] * b) / n + (k === 0 ? at : 0)) as V;
      tris.push([p(i, j), p(i + 1, j), p(i + 1, j + 1)], [p(i, j), p(i + 1, j + 1), p(i, j + 1)]);
    }
  };
  side([-10, 10, 10], [20, 0, 0], [0, 0, -20]);
  side([-10, 0, -10], [20, 0, 0], [0, 0, 20]);
  side([-10, 0, 10], [20, 0, 0], [0, 10, 0]);
  side([10, 0, -10], [-20, 0, 0], [0, 10, 0]);
  side([10, 0, 10], [0, 0, -20], [0, 10, 0]);
  side([-10, 0, -10], [0, 0, 20], [0, 10, 0]);
  return tris;
}

const middle = (tri: V[]) => [0, 1, 2].map((k) => (tri[0][k] + tri[1][k] + tri[2][k]) / 3) as V;
/** A stripe 10 mm wide over the front half: 100 mm² of the top, the bottom and the front. */
const stripe = (tri: V[]) => middle(tri)[0] > -4 && middle(tri)[0] < 6 && middle(tri)[2] > 0;

/** A body as a coloured 3MF brings it: a mesh with paint on some of its faces. */
function painted(tris: V[][], red: (tri: V[]) => boolean, width = 20): WorkplaneShape {
  const body = {
    id: "part", name: "part", kind: "mesh", color: GREEN, x: 0, z: 0, elevation: 0, size: width, width, depth: 20, height: 10, rotation: 0,
    importedMesh: { positions: tris.flat(2), baseWidth: width, baseDepth: 20, baseHeight: 10, triangleCount: tris.length, sourceFormat: "json" },
  } as unknown as WorkplaneShape;
  return withSlicerPaint(body, tris.map((tri) => (red(tri) ? "red" : "")), new Map([["red", { color: RED }]]));
}

/** The area each colour covers on a body as it is drawn and exported, in mm². */
function areas(shape: WorkplaneShape): Record<string, number> {
  const world = paintedWorldMesh(shape);
  const mesh = world?.mesh ?? meshForShape(shape);
  const out: Record<string, number> = {};
  mesh.faces.forEach((face, index) => {
    const [a, b, c] = face.map((corner) => mesh.vertices[corner]);
    const u = [0, 1, 2].map((k) => b[k] - a[k]);
    const v = [0, 1, 2].map((k) => c[k] - a[k]);
    const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
    const color = (world?.faceColors[index] ?? shape.color).toUpperCase();
    out[color] = (out[color] ?? 0) + area;
  });
  return out;
}
const red = (shape: WorkplaneShape) => areas(shape)[RED.toUpperCase()] ?? 0;
const total = (shape: WorkplaneShape) => Object.values(areas(shape)).reduce((sum, area) => sum + area, 0);
const closed = (shape: WorkplaneShape) => meshIsClosed(meshForShape(shape));

const atX = (position: number) => ({ axis: "x" as const, normal: [1, 0, 0] as V, position });
const atY = (position: number) => ({ axis: "y" as const, normal: [0, 1, 0] as V, position });
const rebuild: RebuildStretchedGroup = async (original, parts) => {
  const built = await buildGroupedShapeFromSelection(parts, 200_000);
  return built.group ? { ...built.group, id: original.id, multicolor: original.multicolor } : { error: "not built" };
};
async function cut(shape: WorkplaneShape, plane: ReturnType<typeof atX> | ReturnType<typeof atY>, stretch?: number, connectors?: Parameters<typeof splitShapesByPlane>[4], options?: Parameters<typeof splitShapesByPlane>[7]) {
  const outcome = await splitShapesByPlane([shape], plane, () => true, splitShapeIfCrossed, connectors, stretch, rebuild, options);
  if (outcome.status !== "done") throw new Error(outcome.status === "failed" ? outcome.error : outcome.status);
  return outcome.replacements.get(shape.id)!;
}

describe("package 105: the pieces of a painted body keep its paint", () => {
  it("a split gives each half the paint that lies on it, to the edge of the colour, and none on the cut face", async () => {
    const body = painted(cells(10), stripe);
    const [right, left] = await cut(body, atX(1));
    expect(red(right)).toBeCloseTo(150, 1);
    expect(red(left)).toBeCloseTo(150, 1);
    expect(total(right)).toBeCloseTo(940, 1);
    expect(closed(right) && closed(left)).toBe(true);
    // The paint fits the mesh, so it can be painted on and saved like any.
    for (const half of [right, left]) for (const stroke of half.paint!) expect(stroke.faceCount).toBe(half.importedMesh!.triangleCount);
    const [upper, lower] = await cut(body, atY(5));
    expect([red(upper), red(lower)].map(Math.round)).toEqual([150, 150]);
    // Large faces: the edge of the colour runs along two triangles only.
    const front = painted(cells(1), (tri) => middle(tri)[2] > 9.99);
    const halves = await cut(front, atX(3));
    expect(halves.map((half) => Math.round(red(half)))).toEqual([70, 130]);
  });

  it("a body painted in layerling too, though the point a fill started at lies on one half only", async () => {
    const box = { id: "box", name: "box", kind: "box", color: GREEN, x: 5, z: 3, elevation: 2, size: 20, width: 20, depth: 20, height: 10, rotation: 0,
      paint: [
        { mode: "fill", size: [20, 10, 20], point: [7, 10, 0], normal: [0, 1, 0], angle: 30, color: RED },
        { mode: "circle", size: [20, 10, 20], point: [0, 5, 10], normal: [0, 0, 1], diameter: 6, color: "#2563eb" },
      ] } as unknown as WorkplaneShape;
    const halves = await cut(box, atX(5));
    expect(halves.map((half) => Math.round(red(half)))).toEqual([200, 200]);
    const blue = areas(box)["#2563EB"];
    for (const half of halves) expect(areas(half)["#2563EB"]).toBeCloseTo(blue / 2, 1);
  });

  it("with dowels, and the dowels stay without paint", async () => {
    const [right, left, dowels] = await cut(painted(cells(10), stripe), atX(1), undefined, { ...SPLIT_CONNECTOR_DEFAULTS, kind: "dowels", diameter: 3, depth: 4 });
    expect(dowels).toBeTruthy();
    expect(dowels.paint).toBeUndefined();
    expect(Math.round(red(right))).toBe(150);
    expect(Math.round(red(left))).toBe(150);
  });

  it("a stretch keeps the paint and draws a stripe across the plane out with the body", async () => {
    const body = painted(cells(10), stripe);
    const [longer] = await cut(body, atX(1), 8);
    expect(red(longer)).toBeCloseTo(300 + 8 * 30, 0);
    expect(total(longer)).toBeCloseTo(1600 + 8 * 60, 0);
    const [shorter] = await cut(body, atX(1), -3);
    expect(red(shorter)).toBeCloseTo(300 - 3 * 30, 0);
    const [higher] = await cut(body, atY(5), 8);
    expect(red(higher)).toBeCloseTo(300 + 8 * 10, 0);
    const [replaced] = await cut(body, atX(1), 3, undefined, { fill: "replace" });
    expect(red(replaced)).toBeCloseTo(300, 0);
  });

  it("a mesh of bodies lying in one another, which the kernel joins first, keeps its paint as well", async () => {
    const tris = [...cells(4), ...cells(4, 7.3)].map((tri) => tri.map(([x, y, z]) => [x - 3.65, y, z] as V));
    const body = painted(tris, (tri) => middle(tri)[1] > 9.99, 27.3);
    const halves = await cut(body, atX(2));
    for (const half of halves) expect(red(half)).toBeCloseTo((half.width ?? 0) * 20, 0);
  });

  it("a body without paint is split and stretched as before", async () => {
    const plain = { ...painted(cells(3), stripe), paint: undefined };
    const halves = await cut(plain, atX(1));
    for (const half of halves) expect(half.paint).toBeUndefined();
    expect((await cut(plain, atX(1), 8))[0].paint).toBeUndefined();
  });

  it("a half that is one part of a group keeps its paint where the group showed it", async () => {
    const part = { ...painted(cells(4), stripe), id: "p", x: -30 };
    const block = { id: "b", name: "b", kind: "box", color: "#2563eb", x: 30, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0 } as unknown as WorkplaneShape;
    const plain = groupedShape([part, block])!;
    const whole = red(part);
    const shown = async (group: WorkplaneShape) => (await cut(group, atX(0))).find((half) => half.x < 0)!;
    expect(red(await shown({ ...plain, multicolor: true }))).toBeCloseTo(whole, 0);
    expect(red(await shown({ ...plain, groupOperation: "bundle" } as WorkplaneShape))).toBeCloseTo(whole, 0);
    // In one colour, or in a group saved without the choice, the part was drawn without it.
    expect((await shown({ ...plain, multicolor: false })).paint).toBeUndefined();
    expect((await shown(plain)).paint).toBeUndefined();
  });
});

describe("package 105: loose parts and a coarser mesh", () => {
  it("Separate parts gives each piece its own colours", () => {
    const tris = [...cells(5, -15), ...cells(5, 15)];
    const body = painted(tris, (tri) => middle(tri)[0] < 0 || middle(tri)[1] > 9.99, 50);
    const [left, right] = separateMeshParts(body).sort((a, b) => a.x - b.x);
    // All of one colour: that colour is the piece's own, without paint.
    expect(left.color.toUpperCase()).toBe(RED.toUpperCase());
    expect(left.paint).toBeUndefined();
    expect(right.color).toBe(GREEN);
    expect(red(right)).toBeCloseTo(400, 0);
  });

  it("Simplify takes the paint of a file along, or leaves it out where the new faces cannot show it", () => {
    const body = painted(cells(10), (tri) => middle(tri)[1] > 9.99);
    const simple = simplifiedMeshShape(body, cells(2).flat(2))!;
    expect(simple.paint).toHaveLength(1);
    expect(simple.paint![0].faceCount).toBe(simple.importedMesh!.triangleCount);
    expect(red(simple)).toBeCloseTo(400, 1);
    // A patch in the middle of a side that is two triangles now: the side is divided round it.
    const patch = painted(cells(10), (tri) => middle(tri)[1] > 9.99 && Math.hypot(middle(tri)[0], middle(tri)[2]) < 5);
    const divided = simplifiedMeshShape(patch, cells(1).flat(2))!;
    expect(red(divided)).toBeCloseTo(red(patch), 1);
    expect(total(divided)).toBeCloseTo(1600, 1);
    expect(closed(divided)).toBe(true);
    expect(divided.importedMesh!.triangleCount).toBeLessThan(200);
    expect(divided.paint![0].faceCount).toBe(divided.importedMesh!.triangleCount);
    // An open mesh is not divided: no paint instead of a red side.
    const open = painted(cells(10).filter((tri) => middle(tri)[1] > 0.01), (tri) => middle(tri)[1] > 9.99 && Math.hypot(middle(tri)[0], middle(tri)[2]) < 5);
    const bare = simplifiedMeshShape(open, cells(1).filter((tri) => middle(tri)[1] > 0.01).flat(2))!;
    expect(bare.paint).toBeUndefined();
    // Then the message says so; not where paint stays, and not for a body that had none.
    expect(simplifiedWithoutItsPaint(open, bare)).toBe(true);
    expect(simplifiedWithoutItsPaint(body, simple)).toBe(false);
    expect(simplifiedWithoutItsPaint({ ...open, paint: undefined }, bare)).toBe(false);
  });

  /** A painted shape of the library as it comes back from a 3MF: its paint cut into its mesh. */
  const YELLOW = "#FACC15";
  const asImported = (shape: WorkplaneShape) => {
    const world = paintedWorldMesh(shape)!;
    const positions = world.mesh.faces.flatMap((face) => face.flatMap((corner) => world.mesh.vertices[corner]));
    const kinds = world.faceColors.map((color) => color.toUpperCase());
    return withSlicerPaint({ ...shape, kind: "mesh", paint: undefined, importedMesh: { positions, baseWidth: 40, baseDepth: 40, baseHeight: 40, triangleCount: kinds.length, sourceFormat: "json" } } as WorkplaneShape,
      kinds.map((color) => (color === GREEN.toUpperCase() ? "" : color)), new Map([[YELLOW, { color: YELLOW }], [RED.toUpperCase(), { color: RED }]]));
  };
  const library = (kind: string, paint: unknown[]) => ({ id: kind, name: kind, kind, color: GREEN, x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 40, height: 40, rotation: 0, paint }) as unknown as WorkplaneShape;
  const laid = (mode: string, point: V, normal: V, color: string) => ({ mode, size: [40, 40, 40], point, normal, angle: 30, diameter: 9, color });
  const simplified = async (body: WorkplaneShape, share: number) => {
    const mesh = await simplifyTrianglePositions(body.importedMesh!.positions, body.importedMesh!.triangleCount * share, { keepEdges: true });
    return { fromKernel: mesh.triangleCount, shape: simplifiedMeshShape(body, mesh.positions)! };
  };

  it("Simplify keeps a small circle on a flat side whole, beside a large patch and within it", async () => {
    const body = asImported(library("box", [laid("fill", [0, 40, 0], [0, 1, 0], YELLOW), laid("circle", [3, 18, 20], [0, 0, 1], RED), laid("circle", [5, 40, 3], [0, 1, 0], RED)]));
    const circle = red(body) / 2;
    expect(circle).toBeGreaterThan(60);
    for (const share of [0.8, 0.5, 0.2]) {
      const { shape } = await simplified(body, share);
      const result = areas(shape);
      expect(Math.abs(result[RED.toUpperCase()] - 2 * circle)).toBeLessThan(circle * 0.1);
      expect(Math.abs(result[YELLOW] - (1600 - circle))).toBeLessThan(circle * 0.1);
      expect(Math.abs(result[GREEN.toUpperCase()] - (8000 - circle))).toBeLessThan(circle * 0.1);
      expect(closed(shape)).toBe(true);
      // The count it carries is that of the divided mesh, and still a reduction.
      expect(shape.importedMesh!.positions.length).toBe(shape.importedMesh!.triangleCount * 9);
      expect(shape.importedMesh!.triangleCount).toBeLessThan(body.importedMesh!.triangleCount);
    }
  });

  it("Simplify keeps a circle on the round wall of a cylinder and its painted top", async () => {
    const body = asImported(library("cylinder", [laid("fill", [0, 40, 0], [0, 1, 0], YELLOW), laid("circle", [0, 20, 20], [0, 0, 1], RED)]));
    const before = areas(body);
    expect(before[RED.toUpperCase()]).toBeGreaterThan(60);
    for (const share of [0.8, 0.6, 0.5, 0.3]) {
      const { shape } = await simplified(body, share);
      const result = areas(shape);
      expect(Math.abs((result[RED.toUpperCase()] ?? 0) - before[RED.toUpperCase()])).toBeLessThan(before[RED.toUpperCase()] * 0.1);
      expect(Math.abs((result[YELLOW] ?? 0) - before[YELLOW])).toBeLessThan(before[YELLOW] * 0.05);
      expect(closed(shape)).toBe(true);
      expect(shape.importedMesh!.triangleCount).toBeLessThan(body.importedMesh!.triangleCount);
    }
  });

  it("Simplify drops only the patch that cannot be laid on, where the mesh is not divided", () => {
    const small = (tri: V[]) => { const [x, y, z] = middle(tri); return y > 9.99 && x > 0 && z > 0; };
    const torn = (tri: V[]) => { const [x, y, z] = middle(tri); return y < 0.01 && Math.hypot(x, z) < 4; };
    // Open at the front, so the kernel cannot divide it.
    const open = (tris: V[][]) => tris.filter((tri) => middle(tri)[2] < 9.99);
    const body = painted(open(cells(20)), (tri) => small(tri) || torn(tri));
    expect(red(body)).toBeGreaterThan(130);
    expect(red(simplifiedMeshShape(body, open(cells(2)).flat(2))!)).toBeCloseTo(100, 1);
  });

  it("Simplify keeps strokes made in layerling and does not bring paint to light that a group did not show", () => {
    const stroke = { mode: "fill", size: [20, 10, 20], point: [0, 10, 0], normal: [0, 1, 0], angle: 30, color: RED };
    const body = { ...painted(cells(4), stripe), paint: [stroke] } as unknown as WorkplaneShape;
    expect(red(simplifiedMeshShape(body, cells(2).flat(2))!)).toBeCloseTo(400, 1);
    const both = { ...body, paint: [...painted(cells(4), (tri) => middle(tri)[2] > 9.99).paint!, stroke] } as unknown as WorkplaneShape;
    expect(red(simplifiedMeshShape(both, cells(2).flat(2))!)).toBeCloseTo(600, 1);
    const group = canonicalizeShape({ ...body, multicolor: true, groupedShapes: [{ ...body, id: "a", paint: undefined }, { ...body, id: "b", paint: undefined, hole: true }] } as WorkplaneShape);
    expect(simplifiedMeshShape(group, cells(2).flat(2))!.paint).toBeUndefined();
  });
});
