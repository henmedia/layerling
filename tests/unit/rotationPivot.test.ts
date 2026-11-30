import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { planarFaces } from "@/lib/faceCentre";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { joinedOverEdges, nearestFaceTriangle, pivotAfterJoin, planarFaceCentroid, planarFaceTriangles, snapsToWalls } from "@/lib/rotationPivot";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

type Point = [number, number, number];

beforeAll(async () => {
  const kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});

const asset = (kind: string) => toolbarShapeAssets.find((entry) => entry.kind === kind)!;

function body(kind: string, patch: Partial<WorkplaneShape>): WorkplaneShape {
  const made = makeShapeFromAsset({ ...asset(kind), name: kind }, { x: 0, z: 0, elevation: 0 });
  return { ...made, id: `test-${kind}`, ...patch } as WorkplaneShape;
}

/** Rim of a pipe end: a circle in the plane x = `x`, centred on (x, cy, cz). */
function rim(x: number, cy: number, cz: number, radius: number, segments = 48): Point[] {
  return Array.from({ length: segments }, (_, index) => {
    const angle = (index / segments) * Math.PI * 2;
    return [x, cy + Math.cos(angle) * radius, cz + Math.sin(angle) * radius];
  });
}

/** Fan from the first rim corner - no vertex sits on the centre, like OCCT caps. */
function disc(points: Point[]): number[] {
  const triangles: number[] = [];
  for (let index = 1; index + 1 < points.length; index += 1) {
    triangles.push(...points[0], ...points[index], ...points[index + 1]);
  }
  return triangles;
}

function annulus(outer: Point[], inner: Point[]): number[] {
  const triangles: number[] = [];
  for (let index = 0; index < outer.length; index += 1) {
    const next = (index + 1) % outer.length;
    triangles.push(...outer[index], ...outer[next], ...inner[index]);
    triangles.push(...inner[index], ...outer[next], ...inner[next]);
  }
  return triangles;
}

/** The pipe wall behind the cap: connected to it, but not in its plane. */
function wall(points: Point[], length: number): number[] {
  const triangles: number[] = [];
  for (let index = 0; index < points.length; index += 1) {
    const a = points[index];
    const b = points[(index + 1) % points.length];
    const a2: Point = [a[0] - length, a[1], a[2]];
    const b2: Point = [b[0] - length, b[1], b[2]];
    triangles.push(...a, ...b, ...a2, ...a2, ...b, ...b2);
  }
  return triangles;
}

describe("planarFaceCentroid", () => {
  it("finds the axis of a pipe end from any triangle of its cap", () => {
    const points = rim(40, 12, -7, 5);
    const positions = [...wall(points, 30), ...disc(points)];
    const capStart = wall(points, 30).length / 9;
    [capStart, capStart + 10, capStart + 40].forEach((hit) => {
      const centre = planarFaceCentroid(positions, hit);
      expect(centre?.x).toBeCloseTo(40, 6);
      expect(centre?.y).toBeCloseTo(12, 6);
      expect(centre?.z).toBeCloseTo(-7, 6);
    });
  });

  it("finds the axis of a hollow pipe end", () => {
    const positions = annulus(rim(0, 3, 4, 6), rim(0, 3, 4, 4));
    const centre = planarFaceCentroid(positions, 17);
    expect(centre?.y).toBeCloseTo(3, 6);
    expect(centre?.z).toBeCloseTo(4, 6);
  });

  it("keeps the two ends of a U-bend apart although they share a plane", () => {
    const left = disc(rim(10, 0, 0, 4));
    const right = disc(rim(10, 0, 30, 4));
    const positions = [...left, ...right];
    const rightCentre = planarFaceCentroid(positions, left.length / 9 + 3);
    expect(rightCentre?.z).toBeCloseTo(30, 6);
    const leftCentre = planarFaceCentroid(positions, 3);
    expect(leftCentre?.z).toBeCloseTo(0, 6);
  });

  it("rejects a hit outside the mesh or on a collapsed triangle", () => {
    expect(planarFaceCentroid([0, 0, 0, 1, 0, 0, 0, 1, 0], 1)).toBeNull();
    expect(planarFaceCentroid([0, 0, 0, 1, 0, 0, 2, 0, 0], 0)).toBeNull();
  });
});

/**
 * A 200 mm square plate of 2 x 40 x 40 triangles whose first cell is a fan round a tiny triangle at its corner, joined to
 * the rest over edges; turned and stored as float32, so the tiny triangle's normal is off by about a ten-thousandth.
 */
function turnedPlate() {
  const points: number[] = [];
  const size = 5;
  const triangle = (a: number[], b: number[], c: number[]) => {
    const [p, q] = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0 ? [b, c] : [c, b];
    points.push(a[0], 0, a[1], p[0], 0, p[1], q[0], 0, q[1]);
  };
  let tiny = -1;
  for (let i = 0; i < 40; i += 1) {
    for (let j = 0; j < 40; j += 1) {
      const a = [-100 + i * size, -100 + j * size];
      const b = [a[0] + size, a[1]];
      const c = [a[0] + size, a[1] + size];
      const d = [a[0], a[1] + size];
      if (i > 0 || j > 0) {
        triangle(a, d, b);
        triangle(b, d, c);
        continue;
      }
      const p = [a[0] + 0.02, a[1]];
      const q = [a[0], a[1] + 0.02];
      tiny = points.length / 9;
      triangle(a, p, q);
      triangle(q, p, b);
      triangle(q, b, c);
      triangle(q, c, d);
    }
  }
  const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.4, 0.3, 0.29));
  const point = new THREE.Vector3();
  const positions = new Float32Array(points.length);
  for (let index = 0; index < points.length; index += 3) {
    point.set(points[index], points[index + 1], points[index + 2]).applyMatrix4(turn);
    positions.set([point.x, point.y, point.z], index);
  }
  return { positions, tiny, count: points.length / 9 };
}

describe("a turned plate", () => {
  it("is one face from a tiny triangle of it, its plane fitted to the triangles round it", () => {
    const { positions, tiny, count } = turnedPlate();
    expect(planarFaceTriangles(positions, tiny)?.triangles.length).toBe(count);
    expect(planarFaces(positions, null)?.faceOf(tiny)?.area).toBeCloseTo(40_000, 0);
  });
});

describe("planarFaceTriangles", () => {
  // A square lying in y = 0 (two triangles) next to a square standing in x = 1 (two triangles).
  const floor = [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1];
  const wall = [1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1];
  const positions = [...floor, ...wall];

  it("returns both triangles of the flat face that was hit and nothing of the wall", () => {
    const face = planarFaceTriangles(positions, 0);
    expect(face?.triangles.sort()).toEqual([0, 1]);
    expect(planarFaceTriangles(positions, 3)?.triangles.sort()).toEqual([2, 3]);
  });

  it("gives nothing for a triangle that is not in the mesh", () => {
    expect(planarFaceTriangles(positions, 9)).toBeNull();
  });

  // Issue #2173: on the body in the report, two triangles of the top lie in one plane and meet at one corner.
  it("keeps two triangles in one plane that touch only at a corner apart", () => {
    const bowTie = [0, 0, 0, 0, 0, 10, 10, 0, 0, 0, 0, 0, 0, 0, -10, -10, 0, 0];
    expect(planarFaceTriangles(bowTie, 0)?.triangles).toEqual([0]);
    expect(planarFaceTriangles(bowTie, 1)?.triangles).toEqual([1]);
    // A corner of one resting on the middle of the other's edge is no more than a touch either.
    const touching = [0, 0, 0, 0, 0, 10, 10, 0, 0, 5, 0, 0, 10, 0, -10, 0, 0, -10];
    expect(planarFaceTriangles(touching, 0)?.triangles).toEqual([0]);
    // Two whose lower edges lie on one line and meet end to end are two as well; the second is short, so its far corner
    // lies just past the end of the first one's edge.
    const inLine = [0, 0, 0, 5, 0, 5, 10, 0, 0, 10, 0, 0, 10.15, 0, 0.15, 10.3, 0, 0];
    expect(planarFaceTriangles(inLine, 0)?.triangles).toEqual([0]);
  });

  it("keeps two triangles apart that touch at a corner whose two copies the weld leaves apart", () => {
    // The plane tolerance here is 0.0002: copies half of that apart, and copies a hair either side of a weld cell's border.
    for (const [a, b] of [[0, 1e-4], [3e-5 - 1e-12, 3e-5 + 1e-12]]) {
      const bowTie = [a, 0, 0, 0, 0, 10, 10, 0, 0, b, 0, 0, 0, 0, -10, -10, 0, 0];
      expect(planarFaceTriangles(bowTie, 0)?.triangles).toEqual([0]);
      expect(planarFaceTriangles(bowTie, 1)?.triangles).toEqual([1]);
    }
  });

  it("keeps two triangles apart that touch at a corner when the second is in the mesh twice", () => {
    const second = [0, 0, 0, 0, 0, -10, -10, 0, 0];
    expect(planarFaceTriangles([0, 0, 0, 0, 0, 10, 10, 0, 0, ...second, ...second], 0)?.triangles).toEqual([0]);
  });

  it("takes in a sliver that lies along an edge two triangles share, touching them only at a corner", () => {
    // Two triangles share the edge from the origin to x 10; a sliver from the origin to x 4 lies along it, as a cut leaves.
    const mesh = [0, 0, 0, 0, 0, 10, 10, 0, 0, 0, 0, 0, 10, 0, 0, 5, 0, -5, 0, 0, 0, 4, 0, 0, 2, 0, -0.5];
    expect(planarFaceTriangles(mesh, 0)?.triangles).toEqual([0, 1, 2]);
    expect(planarFaceTriangles(mesh, 2)?.triangles).toEqual([0, 1, 2]);
    // So also when a triangle touching the corner from the other side has the whole plane sorted.
    const touched = [...mesh, 0, 0, 0, -10, 0, -1, -10, 0, 1];
    expect(planarFaceTriangles(touched, 0)?.triangles).toEqual([0, 1, 2]);
    expect(planarFaceTriangles(touched, 3)?.triangles).toEqual([3]);
  });

  it("joins a face over an edge its neighbour's corners split, with no corner in common", () => {
    // The upper triangle's edge runs from x 0 to 10; the lower one's lies along it from 2 to 8.
    const split = [0, 0, 0, 5, 0, 10, 10, 0, 0, 2, 0, 0, 8, 0, 0, 5, 0, -5];
    expect(planarFaceTriangles(split, 0)?.triangles).toEqual([0, 1]);
    expect(planarFaceTriangles(split, 1)?.triangles).toEqual([0, 1]);
    // 0.001 mm below the edge, nearly seven times the plane tolerance on a part this size, it is a gap and not a split.
    const apart = [0, 0, 0, 5, 0, 10, 10, 0, 0, 2, 0, -0.001, 8, 0, -0.001, 5, 0, -5];
    expect(planarFaceTriangles(apart, 0)?.triangles).toEqual([0]);
    // The same gap beside the slanted edge, within the box round the triangle.
    const beside = [0, 0, 0, 5, 0, 10, 10, 0, 0, 8.500894, 0, 3.000447, 6.500894, 0, 7.000447, 10.183, 0, 6.342];
    expect(planarFaceTriangles(beside, 0)?.triangles).toEqual([0]);
  });

  it("joins over an edge split at many corners, in any order and each a hair off the edge", () => {
    // 18 corners along z = 0 from x 0 to 10, half a plane tolerance above and below it in turn, and under each piece a
    // triangle of its own. Over the stretch from the 5th corner to the 15th lies one triangle, listed first, and the
    // triangles under it are listed out of their order along the edge. The corners lie a hair either side of the edge,
    // across a border between two rows of cells as the grid is sized here.
    const along = Array.from({ length: 18 }, (_, step) => [step * (10 / 17), 0, step % 2 ? 5e-5 : -5e-5]);
    const under = (step: number) => [...along[step], ...along[step + 1], (step + 0.5) * (10 / 17), 0, -5];
    const order = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 0, 1, 2, 3];
    const positions = [...along[4], 5, 0, 5, ...along[14], ...order.flatMap(under)];
    // The triangle over the stretch and the ten under it; the others only meet it at a corner or end to end. The same
    // with x and z swapped, so the edge runs the grid's other way.
    const face = Array.from({ length: 11 }, (_, triangle) => triangle);
    expect(planarFaceTriangles(positions, 0)?.triangles).toEqual(face);
    const swapped = positions.map((_, index) => positions[index + 2 - 2 * (index % 3)]);
    expect(planarFaceTriangles(swapped, 0)?.triangles).toEqual(face);
  });

  it("keeps a triangle lying on a top apart when its edge runs along the top's own diagonal", () => {
    // A square top of two triangles and, in its plane, a part bundled with it whose edge lies along the diagonal the two
    // share: only an edge one triangle uses can be split, so the part's corners on the diagonal join it to nothing.
    const top = [0, 0, 0, 0, 0, 10, 10, 0, 10, 0, 0, 0, 10, 0, 10, 10, 0, 0];
    const part = [3, 0, 3, 7, 0, 7, 6, 0, 2];
    expect(planarFaceTriangles([...top, ...part], 0)?.triangles).toEqual([0, 1]);
    expect(planarFaceTriangles([...top, ...part], 2)?.triangles).toEqual([2]);
  });

  // Cut as grouping cuts it here, the top round a bore has corners lying on the edges of other triangles: over shared
  // edges alone it falls apart into pieces.
  it("takes the whole top of a box with a bore cut through it", async () => {
    const box = body("box", { width: 40, depth: 30, height: 20 });
    const bore = body("cylinder", { width: 8, depth: 8, height: 30, x: 5, elevation: -5, hole: true, sides: 48 });
    const positions = (await buildGroupedShapeFromSelection([box, bore], 400_000)).group!.importedMesh!.positions;
    const top = Array.from({ length: positions.length / 9 }, (_, triangle) => triangle).filter((triangle) => [1, 4, 7].every((y) => positions[triangle * 9 + y] > 19.999));
    const face = planarFaceTriangles(positions, top[0]);
    expect(face?.triangles.sort((a, b) => a - b)).toEqual(top);
  });
});

describe("joinedOverEdges", () => {
  // An edge running at a slant across the grid, split at 39 corners that lie almost a tolerance off it, in turn either
  // side: some of them sit across a border between two rows of cells from where the edge passes, and still split it.
  it("joins over a slanted edge split at corners almost a tolerance off it", () => {
    for (const degrees of [37, 53]) {
      const angle = (degrees * Math.PI) / 180;
      const [ex, ez] = [Math.cos(angle), Math.sin(angle)];
      // A corner `along` the edge and `off` it, numbered in turn.
      const coords: number[] = [];
      const corner = (along: number, off: number) => {
        coords.push(along * ex - off * ez, 0, along * ez + off * ex);
        return coords.length / 3 - 1;
      };
      // The triangle over the edge from corner 0 to corner 1, then under each of its 40 pieces a triangle of its own.
      const corners = [corner(0, 0), corner(1, 0), corner(0.5, 0.1)];
      const split = [0, ...Array.from({ length: 39 }, (_, step) => corner((step + 1) / 40, (step % 2 ? -0.95 : 0.95) * 0.02)), 1];
      for (let step = 0; step < 40; step += 1) corners.push(split[step], corner((step + 0.5) / 40, -0.05), split[step + 1]);
      const faces = joinedOverEdges(corners, coords, [0, 1, 0], 0.02);
      expect(new Set(faces)).toEqual(new Set([faces[0]]));
    }
  });
});

describe("nearestFaceTriangle", () => {
  // A floor square, a wall on its right edge, and a second floor square two units along, not touching the first.
  const floor = [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1];
  const wall = [1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1];
  const farFloor = floor.map((value, index) => (index % 3 === 0 ? value + 2 : value));
  const positions = [...floor, ...wall, ...farFloor];

  it("takes the nearest triangle facing the click, whichever way round the normal points", () => {
    expect(nearestFaceTriangle(positions, { x: 2.8, y: 0, z: 0.5 }, { x: 0, y: 1, z: 0 })).toBe(4);
    expect(nearestFaceTriangle(positions, { x: 0.8, y: 0, z: 0.2 }, { x: 0, y: -1, z: 0 })).toBe(0);
  });

  it("finds nothing for a normal no triangle faces, no normal, or no triangle within reach", () => {
    expect(nearestFaceTriangle(positions, { x: 0.5, y: 0, z: 0.5 }, { x: 0, y: 0, z: 1 })).toBe(-1);
    expect(nearestFaceTriangle(positions, { x: 0.5, y: 0, z: 0.5 }, { x: 0, y: 0, z: 0 })).toBe(-1);
    expect(nearestFaceTriangle(positions, { x: 0.5, y: 0.02, z: 0.5 }, { x: 0, y: 1, z: 0 }, 0.01)).toBe(-1);
    expect(nearestFaceTriangle(positions, { x: 0.8, y: 0.005, z: 0.2 }, { x: 0, y: 1, z: 0 }, 0.01)).toBe(0);
  });
});

describe("pivotAfterJoin", () => {
  // The top of two 20 mm cubes grouped with their middles 7 and 8 mm apart, joined: a 27 x 28 outline
  // less two opposite 7 x 8 corners, laid as six rectangles of two triangles at y = 20.
  const rectangle = (x0: number, z0: number, x1: number, z1: number) => [
    x0, 20, z0, x1, 20, z0, x1, 20, z1,
    x0, 20, z0, x1, 20, z1, x0, 20, z1,
  ];
  const top = [
    ...rectangle(-10, -10, 10, -2), ...rectangle(-10, -2, -3, 10), ...rectangle(-3, -2, 10, 10),
    ...rectangle(10, -2, 17, 10), ...rectangle(-3, 10, 10, 18), ...rectangle(10, 10, 17, 18),
  ];
  const up = { x: 0, y: 1, z: 0 };
  const drawn = { x: 0, y: 20, z: 0 };

  it("takes the middle of the whole joined face, wherever on it the click lands", () => {
    for (const point of [{ x: -8, y: 20, z: -8 }, { x: 15, y: 20, z: 16 }]) {
      const pivot = pivotAfterJoin(drawn, { point, normal: up }, top);
      expect(pivot?.x).toBeCloseTo(3.5, 6);
      expect(pivot?.y).toBeCloseTo(20, 6);
      expect(pivot?.z).toBeCloseTo(4, 6);
    }
  });

  it("keeps the drawn face's middle when the click lies off the joined face", () => {
    expect(pivotAfterJoin(drawn, { point: { x: 3, y: 20.5, z: 3 }, normal: up }, top)).toEqual(drawn);
  });
});

describe("which parts snap to walls", () => {
  const part = (extra: Partial<WorkplaneShape>) => ({ id: "p", name: "Box", kind: "box", color: "#d41721", x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...extra }) as WorkplaneShape;

  it("snaps parts standing upright or upside down and turned by whole quarter turns or not at all, tapered too", () => {
    for (const rotation of [0, 90, 180, 270, -90, -0, 1e-14, 360, -1e-9, 90 - 1e-9]) expect(snapsToWalls(part({ rotation }))).toBe(true);
    expect(snapsToWalls(part({ rotation: 90, rotationX: 0, rotationZ: -0 }))).toBe(true);
    expect(snapsToWalls(part({ rotationX: 180 }))).toBe(true);
    expect(snapsToWalls(part({ rotationZ: -180, rotation: 270 }))).toBe(true);
    // A taper stays inside the box the part is measured by.
    expect(snapsToWalls(part({ taperTopWidth: 6 }))).toBe(true);
  });

  it("leaves out a part turned part of the way, tipped, twisted or leaning, whose box is not where a wall would meet it", () => {
    for (const rotation of [45, 0.01, 89.99]) expect(snapsToWalls(part({ rotation }))).toBe(false);
    expect(snapsToWalls(part({ rotationX: 90 }))).toBe(false);
    expect(snapsToWalls(part({ rotationX: 179.5 }))).toBe(false);
    expect(snapsToWalls(part({ rotationZ: 0.5 }))).toBe(false);
    expect(snapsToWalls(part({ rotationZ: 90 }))).toBe(false);
    expect(snapsToWalls(part({ extrudeTwist: 30 }))).toBe(false);
    expect(snapsToWalls(part({ extrudeTopOffsetX: 4 }))).toBe(false);
  });
});
