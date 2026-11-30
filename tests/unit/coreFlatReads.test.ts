import { describe, expect, it } from "vitest";
import { forEachImportedMeshWorldPoint, forEachShapeWorldPoint, importedMeshWorldPositions, meshAabb, meshForShape } from "@/lib/editorMeshCore";
import { meshPartCount, meshPartCountOfPositions } from "@/lib/meshPartCount";
import { modelSplitPlane, splitPlanePreview, type SplitRotation } from "@/lib/modelSplit";
import { weldMeshVertices } from "@/lib/objExport";
import { translationToWorkplane, translationToWorkplaneOfPoints, type PlacementWorkplane } from "@/lib/placementWorkplane";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The editor's own readings of a large mesh without an array per corner: the box, the drop onto the workplane, the
 * count of separate parts, the split plane while it is dragged, and the welding of an export. Each is held against
 * the plain way it replaced.
 */

type V = [number, number, number];

/** A ball as a triangle soup, `rings` bands from pole to pole, its middle at `at`. */
function ballSoup(rings: number, radius = 10, at: V = [0, 0, 0]) {
  const point = (i: number, j: number) => {
    const theta = Math.PI * i / rings, phi = 2 * Math.PI * (j % (rings * 2)) / (rings * 2);
    return [at[0] + radius * Math.sin(theta) * Math.cos(phi), at[1] + radius + radius * Math.cos(theta), at[2] + radius * Math.sin(theta) * Math.sin(phi)];
  };
  const soup: number[] = [];
  for (let i = 0; i < rings; i += 1) {
    for (let j = 0; j < rings * 2; j += 1) {
      const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1);
      if (i > 0) soup.push(...a, ...d, ...b);
      if (i < rings - 1) soup.push(...d, ...c, ...b);
    }
  }
  return soup;
}

function meshShape(id: string, positions: number[], patch: Partial<WorkplaneShape> = {}) {
  return {
    id, name: id, kind: "mesh", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, size: 20, width: 20, depth: 20, height: 20,
    importedMesh: { positions, baseWidth: 20, baseDepth: 20, baseHeight: 20, triangleCount: positions.length / 9, sourceFormat: "stl" },
    ...patch,
  } as unknown as WorkplaneShape;
}

const placed: Partial<WorkplaneShape> = { x: 12.5, z: -7.25, elevation: 3, rotation: 33, rotationX: 20, rotationZ: -75, width: 31, depth: 17, height: 26 };
const variants: Array<Partial<WorkplaneShape>> = [{}, placed, { ...placed, mirrorX: true }, { ...placed, mirrorY: true, mirrorZ: true }, { taperTopScale: 0.5 }];

/** The box the long way: through every corner of meshForShape. */
function boxOfMesh(shape: WorkplaneShape) {
  const vertices = meshForShape(shape).vertices;
  const of = (axis: number, pick: (...values: number[]) => number) => vertices.reduce((reached, vertex) => pick(reached, vertex[axis]), pick === Math.min ? Infinity : -Infinity);
  return { minX: of(0, Math.min), maxX: of(0, Math.max), minY: of(1, Math.min), maxY: of(1, Math.max), minZ: of(2, Math.min), maxZ: of(2, Math.max) };
}

describe("an import's corners handed over in place", () => {
  it("visits meshForShape's corners in their order, and leaves a tapered mesh alone", () => {
    for (const patch of variants) {
      const shape = meshShape("ball", ballSoup(6), patch);
      const seen: number[] = [];
      const direct = forEachImportedMeshWorldPoint(shape, (x, y, z) => seen.push(x, y, z));
      expect(direct).toBe(!("taperTopScale" in patch));
      if (direct) expect(seen).toEqual(meshForShape(shape).vertices.flat());
      const all: number[] = [];
      forEachShapeWorldPoint(shape, (x, y, z) => all.push(x, y, z));
      expect(all).toEqual(meshForShape(shape).vertices.flat());
    }
    const box = { id: "b", name: "b", kind: "box", color: "#888888", x: 3, z: 4, elevation: 0, rotation: 30, size: 20, width: 20, depth: 10, height: 5 } as unknown as WorkplaneShape;
    const corners: number[] = [];
    forEachShapeWorldPoint(box, (x, y, z) => corners.push(x, y, z));
    expect(corners).toEqual(meshForShape(box).vertices.flat());
  });

  it("gives the same box as every corner of the mesh", () => {
    for (const patch of variants) {
      const shape = meshShape("ball", ballSoup(8), patch);
      expect(meshAabb(shape)).toEqual(boxOfMesh(shape));
    }
  });

  it("drops onto a workplane as a list of points does, base and top", () => {
    const workplane = { origin: { x: 1, y: 2.5, z: -3 }, normal: { x: 0.36, y: 0.8, z: 0.48 } } as unknown as PlacementWorkplane;
    for (const patch of variants) {
      const shape = meshShape("ball", ballSoup(8), patch);
      const points = meshForShape(shape).vertices.map(([x, y, z]) => ({ x, y, z }));
      for (const top of [false, true]) {
        expect(translationToWorkplaneOfPoints(workplane, (visit) => forEachShapeWorldPoint(shape, visit), top)).toEqual(translationToWorkplane(workplane, points, top));
      }
    }
    expect(translationToWorkplaneOfPoints(workplane, () => {})).toEqual({ x: 0, y: 0, z: 0 });
  });

  it("counts the separate parts as the mesh of corners does", () => {
    const three = [...ballSoup(8, 5), ...ballSoup(6, 3, [40, 0, 0]), ...ballSoup(5, 2, [0, 0, 30])];
    for (const patch of [{}, placed, { ...placed, mirrorX: true }] as Array<Partial<WorkplaneShape>>) {
      const shape = meshShape("three", three, patch);
      const flat = importedMeshWorldPositions(shape)!;
      expect(meshPartCountOfPositions(flat, 0.0005)).toBe(3);
      expect(meshPartCountOfPositions(flat, 0.0005)).toBe(meshPartCount(meshForShape(shape), 0.0005));
    }
    expect(meshPartCountOfPositions([], 0.0005)).toBe(0);
  });
});

describe("the split plane of the same points, asked again", () => {
  const points = meshForShape(meshShape("ball", ballSoup(10), placed)).vertices as V[];
  const rotations: SplitRotation[] = [[0, 0], [25, 0], [10, -40]];

  it("is the plane the points give when read anew, at every position and direction", () => {
    for (const axis of ["x", "y", "z"] as const) {
      for (const rotation of rotations) {
        const middle = modelSplitPlane(points, axis, undefined, rotation)!;
        for (const position of [undefined, middle.min, middle.min + 0.1, middle.position + 3.7, middle.max, middle.max + 50]) {
          // The same list again finds what it kept; a copy of the list is read anew.
          const kept = modelSplitPlane(points, axis, position, rotation)!;
          const fresh = modelSplitPlane([...points], axis, position, rotation)!;
          expect(kept).toEqual(fresh);
          // The rectangle is the one the points give around the plane's own origin.
          const plain = splitPlanePreview(points, kept.normal, kept.origin);
          expect(kept.preview.u).toEqual(plain.u);
          expect(kept.preview.v).toEqual(plain.v);
          expect(kept.preview.width).toBeCloseTo(plain.width, 9);
          expect(kept.preview.height).toBeCloseTo(plain.height, 9);
          kept.preview.center.forEach((value, index) => expect(value).toBeCloseTo(plain.center[index], 9));
        }
      }
    }
  });

  it("does not hand out what it keeps", () => {
    const first = modelSplitPlane(points, "y", 5)!;
    first.normal[0] = 99;
    first.origin[1] = 99;
    const second = modelSplitPlane(points, "y", 5)!;
    expect(second.normal).toEqual([0, 1, 0]);
    expect(second.origin[1]).toBe(5);
  });

  it("answers null for points without a number, each time", () => {
    const none = [[Number.NaN, 0, 0]] as V[];
    expect(modelSplitPlane(none, "x")).toBeNull();
    expect(modelSplitPlane(none, "x")).toBeNull();
    expect(modelSplitPlane([], "x")).toBeNull();
  });
});

/** weldMeshVertices as it was: a copy of every corner, the cells to look in as lists, a list of points per cell. */
function weldPlainly(mesh: { vertices: V[]; faces: V[] }) {
  const tolerance = 0.00001, cell = tolerance * 16;
  const hash = (x: number, y: number, z: number) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) | 0;
  const offsets = (value: number, at: number) => {
    const inside = value - at * cell;
    const list: number[] = [];
    if (inside <= tolerance * 2) list.push(-1);
    list.push(0);
    if (cell - inside <= tolerance * 2) list.push(1);
    return list;
  };
  const vertices: V[] = [];
  const buckets = new Map<number, number[]>();
  const remapped: number[] = [];
  mesh.vertices.forEach((vertex) => {
    const cx = Math.floor(vertex[0] / cell), cy = Math.floor(vertex[1] / cell), cz = Math.floor(vertex[2] / cell);
    const ox = offsets(vertex[0], cx), oy = offsets(vertex[1], cy), oz = offsets(vertex[2], cz);
    let welded: number | undefined;
    for (let x = 0; x < ox.length && welded === undefined; x += 1) {
      for (let y = 0; y < oy.length && welded === undefined; y += 1) {
        for (let z = 0; z < oz.length && welded === undefined; z += 1) {
          welded = buckets.get(hash(cx + ox[x], cy + oy[y], cz + oz[z]))?.find((index) => vertices[index].every((value, axis) => Math.abs(value - vertex[axis]) <= tolerance));
        }
      }
    }
    if (welded === undefined) {
      welded = vertices.length;
      vertices.push([vertex[0], vertex[1], vertex[2]]);
      const key = hash(cx, cy, cz);
      buckets.set(key, [...(buckets.get(key) ?? []), welded]);
    }
    remapped.push(welded);
  });
  const faces: V[] = [];
  const kept: number[] = [];
  mesh.faces.forEach(([a, b, c], index) => {
    const face: V = [remapped[a], remapped[b], remapped[c]];
    if (face[0] === face[1] || face[1] === face[2] || face[2] === face[0]) return;
    faces.push(face);
    kept.push(index);
  });
  return { vertices, faces, kept };
}

describe("welding an export's corners", () => {
  it("gives the points, faces and kept faces of the plain way, also for corners a hair apart and across cells", () => {
    // A repeatable scatter: corners on a coarse grid, nudged by up to three tolerances so that some weld, some lie
    // just apart, and many sit on the edge of a cell.
    let seed = 12345;
    const random = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
    const vertices: V[] = [];
    for (let index = 0; index < 6000; index += 1) {
      const base: V = [Math.floor(random() * 12) * 4e-5 - 2e-4, Math.floor(random() * 12) * 4e-5, Math.floor(random() * 6) * 4e-5 - 1e-4];
      vertices.push(base.map((value) => value + (random() - 0.5) * 6e-5) as V);
    }
    const faces: V[] = [];
    for (let index = 0; index + 2 < vertices.length; index += 3) faces.push([index, index + 1, index + 2]);
    const mesh = { name: "scatter", vertices, faces };
    const welded = weldMeshVertices(mesh);
    expect(welded).toEqual(weldPlainly(mesh));
    expect(welded.vertices.length).toBeLessThan(vertices.length);

    const ball = meshForShape(meshShape("ball", ballSoup(20), placed));
    expect(weldMeshVertices(ball)).toEqual(weldPlainly(ball as { vertices: V[]; faces: V[] }));
  });
});
