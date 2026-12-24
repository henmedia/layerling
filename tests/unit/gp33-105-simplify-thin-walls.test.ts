import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { withSlicerPaint } from "@/lib/importedPaint";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { simplifyTrianglePositions } from "@/lib/meshSimplify";
import { paintedWorldMesh } from "@/lib/paintMesh";
import { simplifiedMeshShape } from "@/lib/simplifiedMeshShape";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

type V = [number, number, number];
type Tri = [V, V, V];
type Where = { at: V; facing: V };
const GREEN = "#16A34A";
const RED = "#D41721";
const BLUE = "#2563EB";

const cross = ([a, b, c]: Tri): V => {
  const [u, v] = [b, c].map((corner) => corner.map((value, k) => value - a[k]) as V);
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
};
const area = (tri: Tri) => Math.hypot(...cross(tri)) / 2;
const where = (tri: Tri): Where => {
  const normal = cross(tri);
  const length = Math.hypot(...normal) || 1;
  return { at: [0, 1, 2].map((k) => (tri[0][k] + tri[1][k] + tri[2][k]) / 3) as V, facing: normal.map((value) => value / length) as V };
};
/** Whether a face looks away from the axis of a tube, and whether it is on the wall at all. */
const outward = ({ at, facing }: Where) => at[0] * facing[0] + at[2] * facing[2] > 0;
const onWall = ({ facing }: Where) => Math.abs(facing[1]) < 0.7;

/** A surface of revolution about the y axis from a profile [radius, height] walked once round, solid on its left side. */
function turned(profile: readonly (readonly [number, number])[], around: number, open = false): Tri[] {
  const at = ([r, y]: readonly [number, number], step: number): V => [r * Math.cos((step * 2 * Math.PI) / around), y, r * Math.sin((step * 2 * Math.PI) / around)];
  const tris: Tri[] = [];
  profile.forEach((from, index) => {
    if (open && index === profile.length - 1) return;
    const to = profile[(index + 1) % profile.length];
    for (let step = 0; step < around; step += 1) {
      const [a, b, c, d] = [at(from, step), at(from, step + 1), at(to, step + 1), at(to, step)];
      tris.push([a, c, b], [a, d, c]);
    }
  });
  return tris.filter((tri) => area(tri) > 1e-9);
}
const heights = (from: number, to: number, rows: number) => Array.from({ length: rows + 1 }, (_, row) => from + ((to - from) * row) / rows);
const tube = (outer: number, inner: number, around: number, rows: number) =>
  turned([...heights(0, 40, rows).map((y) => [outer, y] as const), ...heights(40, 0, rows).map((y) => [inner, y] as const)], around);
/** A plate `thick` mm high, each side in n x n cells, `holes` cut square through it. */
function plate(n: number, thick: number, holes: (i: number, j: number) => boolean = () => false): Tri[] {
  const tris: Tri[] = [];
  const quad = (a: V, b: V, c: V, d: V) => { tris.push([a, b, c], [a, c, d]); };
  const p = (i: number, j: number, y: number): V => [-20 + (40 * i) / n, y, -20 + (40 * j) / n];
  const solid = (i: number, j: number) => i >= 0 && j >= 0 && i < n && j < n && !holes(i, j);
  for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) {
    if (!solid(i, j)) continue;
    quad(p(i, j, thick), p(i, j + 1, thick), p(i + 1, j + 1, thick), p(i + 1, j, thick));
    quad(p(i, j, 0), p(i + 1, j, 0), p(i + 1, j + 1, 0), p(i, j + 1, 0));
    if (!solid(i - 1, j)) quad(p(i, j, 0), p(i, j + 1, 0), p(i, j + 1, thick), p(i, j, thick));
    if (!solid(i + 1, j)) quad(p(i + 1, j + 1, 0), p(i + 1, j, 0), p(i + 1, j, thick), p(i + 1, j + 1, thick));
    if (!solid(i, j - 1)) quad(p(i + 1, j, 0), p(i, j, 0), p(i, j, thick), p(i + 1, j, thick));
    if (!solid(i, j + 1)) quad(p(i, j + 1, 0), p(i + 1, j + 1, 0), p(i + 1, j + 1, thick), p(i, j + 1, thick));
  }
  return tris;
}

const size = (tris: Tri[], axis: number) => {
  const values = tris.flat().map((corner) => corner[axis]);
  return values.reduce((most, value) => Math.max(most, value)) - values.reduce((least, value) => Math.min(least, value));
};
function painted(tris: Tri[], color: (face: Where) => string | null, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const [width, height, depth] = [0, 1, 2].map((axis) => size(tris, axis));
  const body = {
    id: "part", name: "part", kind: "mesh", color: GREEN, x: 0, z: 0, elevation: 0, size: width, width, depth, height, rotation: 0,
    importedMesh: { positions: tris.flat(2), baseWidth: width, baseDepth: depth, baseHeight: height, triangleCount: tris.length, sourceFormat: "json" }, ...overrides,
  } as unknown as WorkplaneShape;
  return withSlicerPaint(body, tris.map((tri) => color(where(tri)) ?? ""), new Map([RED, BLUE].map((hex) => [hex, { color: hex }])));
}
/** The area of one colour on a body as it is drawn, in mm², on the faces `on` asks for. */
function covered(shape: WorkplaneShape, color: string, on: (face: Where) => boolean = () => true) {
  const world = paintedWorldMesh(shape);
  const mesh = world?.mesh ?? meshForShape(shape);
  return mesh.faces.reduce((sum, face, index) => {
    const tri = face.map((corner) => mesh.vertices[corner]) as Tri;
    return (world?.faceColors[index] ?? shape.color).toUpperCase() === color && on(where(tri)) ? sum + area(tri) : sum;
  }, 0);
}
async function simplified(shape: WorkplaneShape, share: number, keepEdges = false) {
  const mesh = await simplifyTrianglePositions(shape.importedMesh!.positions, shape.importedMesh!.triangleCount * share, { keepEdges });
  return simplifiedMeshShape(shape, mesh.positions)!;
}
/** The paint is where it was, within a tenth of its area, or it is gone; it never grows. */
function keptOrGone(after: number, before: number) {
  if (after > 0) expect(Math.abs(after - before)).toBeLessThan(before * 0.11);
  return after > 0;
}

describe("package 105, cross-read 2: paint on a simplified body does not run", () => {
  it("over the edge of a band, on faces too small to be looked at before", async () => {
    for (const wall of [1, 0.5, 0.3]) {
      const body = painted(tube(20, 20 - wall, 64, 16), (face) => (onWall(face) && !outward(face) && face.at[1] > 10 && face.at[1] < 30 ? RED : null));
      const before = covered(body, RED);
      expect(before).toBeGreaterThan(2300);
      for (const share of [0.3, 0.1]) {
        const shape = await simplified(body, share);
        keptOrGone(covered(shape, RED), before);
        expect(covered(shape, RED, outward)).toBeLessThan(before * 0.02);
      }
    }
  });

  it("through a thin wall", () => {
    const inside = (face: Where) => onWall(face) && !outward(face);
    const body = painted(tube(20, 19.6, 96, 8), (face) => (inside(face) ? RED : null));
    const coarse = simplifiedMeshShape(body, tube(20, 19.6, 14, 1).flat(2))!;
    expect(keptOrGone(covered(coarse, RED), covered(body, RED))).toBe(true);
    expect(covered(coarse, RED, (face) => !inside(face))).toBe(0);
    // Two colours back to back: each stays on its side.
    const both = painted(tube(20, 19.6, 96, 8), (face) => (onWall(face) ? (outward(face) ? BLUE : RED) : null));
    const two = simplifiedMeshShape(both, tube(20, 19.6, 14, 1).flat(2))!;
    expect(keptOrGone(covered(two, RED, inside), covered(both, RED))).toBe(true);
    expect(covered(two, RED, (face) => !inside(face))).toBe(0);
    expect(covered(two, BLUE, inside)).toBe(0);
    expect(keptOrGone(covered(two, BLUE), covered(both, BLUE))).toBe(true);
    // Mirrored the mesh is the same body, its faces turned the other way round together.
    const mirrored = simplifiedMeshShape({ ...both, mirrorX: true } as WorkplaneShape, tube(20, 19.6, 14, 1).flat(2))!;
    expect(covered(mirrored, RED)).toBeCloseTo(covered(two, RED), 0);
    expect(covered(mirrored, BLUE)).toBeCloseTo(covered(two, BLUE), 0);
  });

  it("over the body's own colour", async () => {
    const wall = turned(heights(0, 40, 17).map((y) => [20, y] as const), 48, true);
    const body = painted(wall, (face) => (face.at[1] > 13 && face.at[1] < 27 ? RED : null));
    const before = covered(body, RED);
    for (const share of [0.3, 0.2, 0.1]) keptOrGone(covered(await simplified(body, share), RED), before);
  });

  it("over another colour, on a body painted all over and where many small patches lie in a large one", async () => {
    const wall = turned(heights(0, 40, 17).map((y) => [20, y] as const), 48, true);
    const body = painted(wall, (face) => (face.at[1] < 19 ? RED : BLUE));
    for (const share of [0.3, 0.2, 0.1]) {
      const shape = await simplified(body, share);
      for (const color of [RED, BLUE]) keptOrGone(covered(shape, color), covered(body, color));
    }
    const open = (n: number) => plate(n, 5).filter((tri) => where(tri).facing[1] > -0.9);
    const dots = (every: number) => painted(open(24), (face) => (face.facing[1] < 0.9 ? null
      : Math.floor((face.at[0] + 20) * 0.6) % every === 1 && Math.floor((face.at[2] + 20) * 0.6) % every === 1 ? RED : BLUE));
    for (const [every, stays] of [[4, true], [2, false]] as const) {
      const side = dots(every);
      expect(keptOrGone(covered(simplifiedMeshShape(side, open(2).flat(2))!, BLUE), covered(side, BLUE))).toBe(stays);
    }
  });

  it("from one shell to another close beside it that looks the same way", async () => {
    // A closed tube within a closed tube, 0.3 mm apart, the inner one red all over.
    const shells = (around: number, rows: number) => [...tube(20, 19.5, around, rows), ...tube(19.2, 18.7, around, rows)];
    const radius = ({ at }: Where) => Math.hypot(at[0], at[2]);
    const body = painted(shells(96, 8), (face) => (radius(face) < 19.3 ? RED : null));
    const before = covered(body, RED);
    for (const around of [48, 24, 14, 10]) {
      const coarse = simplifiedMeshShape(body, shells(around, 1).flat(2))!;
      const kept = keptOrGone(covered(coarse, RED), before);
      if (around === 48) expect(kept).toBe(true);
    }
    // The other way round, the outer one red.
    const other = painted(shells(96, 8), (face) => (radius(face) < 19.3 ? null : RED));
    for (const around of [48, 24, 14, 10]) keptOrGone(covered(simplifiedMeshShape(other, shells(around, 1).flat(2))!, RED), covered(other, RED));
    // And only one wall of each: a patch with the body's own colour beside it.
    for (const wall of [(face: Where) => outward(face) && radius(face) < 19.3, (face: Where) => !outward(face) && radius(face) > 19.3]) {
      const side = painted(shells(96, 8), (face) => (onWall(face) && wall(face) ? RED : null));
      for (const around of [48, 24, 14, 10]) keptOrGone(covered(simplifiedMeshShape(side, shells(around, 1).flat(2))!, RED), covered(side, RED));
    }
  });

  it("over the holes through a painted side, nor over many small places left unpainted", async () => {
    const holes = (i: number, j: number) => i % 4 === 2 && j % 4 === 2;
    const body = painted(plate(24, 0.4, holes), (face) => (face.facing[1] > 0.9 ? RED : null));
    const before = covered(body, RED);
    const shape = await simplified(body, 0.5, true);
    expect(covered(shape, RED)).toBeCloseTo(before, 0);
    expect(covered(shape, RED, (face) => face.facing[1] < 0.9)).toBe(0);
    const windows = painted(plate(24, 0.4), (face) => (face.facing[1] > 0.9 && !holes(Math.floor((face.at[0] + 20) * 0.6), Math.floor((face.at[2] + 20) * 0.6)) ? RED : null));
    for (const n of [1, 6, 11]) {
      const after = simplifiedMeshShape(windows, plate(n, 0.4).flat(2))!;
      keptOrGone(covered(after, RED), covered(windows, RED));
      expect(covered(after, RED, (face) => face.facing[1] < 0.9)).toBe(0);
    }
  });

  it("over places left unpainted where the mesh cannot be divided, and not on a mesh with faces the wrong way round", () => {
    const open = (n: number, holes?: (i: number, j: number) => boolean) => plate(n, 5, holes).filter((tri) => where(tri).facing[1] > -0.9);
    const window = (every: number) => (face: Where) => face.facing[1] > 0.9 && !(Math.floor((face.at[0] + 20) * 0.6) % every === 1 && Math.floor((face.at[2] + 20) * 0.6) % every === 1);
    // One place in sixteen is less than the paint may grow by, one in four is not.
    for (const [every, stays] of [[4, true], [2, false]] as const) {
      const body = painted(open(24), (face) => (window(every)(face) ? RED : null));
      const after = simplifiedMeshShape(body, open(2).flat(2))!;
      expect(keptOrGone(covered(after, RED), covered(body, RED))).toBe(stays);
    }
    // Places the new faces show in part, each too ragged to stay: together they would be more than the paint may grow by.
    const small = (face: Where) => face.facing[1] > 0.9 && !(Math.floor((face.at[0] + 20) * 0.6) % 6 < 2 && Math.floor((face.at[2] + 20) * 0.6) % 6 < 2);
    const many = painted(open(24), (face) => (small(face) ? RED : null));
    for (let n = 2; n < 24; n += 1) keptOrGone(covered(simplifiedMeshShape(many, open(n).flat(2))!, RED), covered(many, RED));
    const turnedRound = painted(plate(24, 5).map((tri, index) => (index % 7 === 0 ? [tri[0], tri[2], tri[1]] as Tri : tri)), (face) => (face.at[1] > 4.99 ? RED : null));
    expect(covered(simplifiedMeshShape(turnedRound, plate(4, 5).flat(2))!, RED)).toBeCloseTo(1600, 0);
  });

  it("and a painted shell of its own keeps its colour though it loses area", () => {
    const ball = (n: number, x: number) => turned(heights(-90, 90, n).map((deg) => [10 * Math.cos((deg * Math.PI) / 180), 10 + 10 * Math.sin((deg * Math.PI) / 180)] as const), 2 * n, true)
      .map((tri) => tri.map(([a, y, b]) => [a + x, y, b]) as Tri);
    const body = painted([...ball(24, -15), ...ball(24, 15)], (face) => (face.at[0] > 0 ? RED : null));
    const coarse = simplifiedMeshShape(body, [...ball(5, -15), ...ball(5, 15)].flat(2))!;
    expect(covered(coarse, RED, (face) => face.at[0] > 0)).toBeGreaterThan(900);
    expect(covered(coarse, RED, (face) => face.at[0] < 0)).toBe(0);
    expect(covered(coarse, GREEN, (face) => face.at[0] > 0)).toBe(0);
  });
});
