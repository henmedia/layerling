import { describe, expect, it } from "vitest";
import { heightDragHasNewHeight } from "@/components/workplane/viewportResize";
import { forEachImportedMeshWorldPoint, meshAabb, meshForShape } from "@/lib/editorMeshCore";
import { litFaceHolds, planarFaceTriangles, type LitFace } from "@/lib/rotationPivot";
import { preservesEdgeTreatmentSize } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Three quick paths of the view. An import's corners are stretched to the body's size one by one as they are read,
 * with no array of all of them in between; a drag on a height handle gives the shapes a height only when it is a new
 * one; and a flat face tells its corners apart by numbers in a hash table, the light under the pointer staying as it
 * is while the pointer crosses the face it lit.
 */

/** A wedge with a tail, x and z about the middle and y from 0 up, as an import keeps its corners. */
function importedWedge(patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const corners = [
    [-3, 0, -2], [3, 0, -2], [3, 0, 2], [-3, 0, 2], [-3, 5, -2], [-3, 5, 2], [1.25, 2.5, 0.75],
  ];
  const faces = [[0, 1, 2], [0, 2, 3], [0, 4, 1], [3, 2, 5], [0, 3, 5], [0, 5, 4], [1, 4, 6], [1, 6, 2], [2, 6, 5], [4, 5, 6]];
  const positions = faces.flatMap((face) => face.flatMap((corner) => corners[corner]));
  return {
    id: "w", name: "Wedge", kind: "mesh", color: "#888888", x: 12.5, z: -7.25, elevation: 3.5,
    size: 9, width: 9, depth: 5, height: 7.5, rotation: 30, rotationX: 40, rotationZ: -25,
    importedMesh: { positions, baseWidth: 6, baseDepth: 4, baseHeight: 5, triangleCount: faces.length, sourceFormat: "stl" },
    ...patch,
  } as WorkplaneShape;
}

function worldPoints(shape: WorkplaneShape) {
  const points: number[] = [];
  expect(forEachImportedMeshWorldPoint(shape, (x, y, z) => points.push(x, y, z))).toBe(true);
  return points;
}

describe("an import's corners in the world, read in place", () => {
  const variants: Array<[string, Partial<WorkplaneShape>]> = [
    ["stretched and tilted", {}],
    ["mirrored", { mirrorX: true, mirrorY: true }],
    ["without a width or depth of its own", { width: undefined, depth: undefined }],
    ["with a base size of nearly nothing", { importedMesh: { ...importedWedge().importedMesh!, baseWidth: 0.0001, baseHeight: 0 } }],
  ];

  it.each(variants)("are meshForShape's to the last bit: %s", (_, patch) => {
    const shape = importedWedge(patch);
    const points = worldPoints(shape);
    const vertices = meshForShape(shape).vertices;
    expect(points.length).toBe(vertices.length * 3);
    vertices.forEach((vertex, index) => {
      for (let axis = 0; axis < 3; axis += 1) expect(Object.is(points[index * 3 + axis], vertex[axis])).toBe(true);
    });
  });

  it("are meshForShape's too where the edges keep their size", () => {
    const shape = importedWedge({ edgeResizeMode: "preserve", edgeTreatments: [{ id: "e", kind: "fillet", amount: 0.8, edgeIds: [] }] } as unknown as Partial<WorkplaneShape>);
    expect(preservesEdgeTreatmentSize(shape)).toBe(true);
    const points = worldPoints(shape);
    const vertices = meshForShape(shape).vertices;
    vertices.forEach((vertex, index) => {
      for (let axis = 0; axis < 3; axis += 1) expect(Object.is(points[index * 3 + axis], vertex[axis])).toBe(true);
    });
    // Not the plain stretch: a corner in the edge's zone keeps its distance from the side.
    expect(points).not.toEqual(worldPoints({ ...shape, edgeResizeMode: undefined }));
  });

  it("leaves the import's own corners as they were, and gives the box around them", () => {
    const shape = importedWedge({ rotation: 0, rotationX: 0, rotationZ: 0 });
    const before = shape.importedMesh!.positions.slice();
    const box = meshAabb(shape);
    expect(shape.importedMesh!.positions).toEqual(before);
    expect(box.minX).toBeCloseTo(12.5 - 4.5, 12);
    expect(box.maxX).toBeCloseTo(12.5 + 4.5, 12);
    expect(box.minY).toBeCloseTo(3.5, 12);
    expect(box.maxY).toBeCloseTo(3.5 + 7.5, 12);
    expect(box.minZ).toBeCloseTo(-7.25 - 2.5, 12);
    expect(box.maxZ).toBeCloseTo(-7.25 + 2.5, 12);
  });

  /** The box as the corners themselves give it, with nothing kept from an earlier look at the same mesh. */
  function boxOfCorners(shape: WorkplaneShape) {
    const box = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, minZ: Infinity, maxZ: -Infinity };
    forEachImportedMeshWorldPoint(shape, (x, y, z) => {
      box.minX = Math.min(box.minX, x); box.maxX = Math.max(box.maxX, x);
      box.minY = Math.min(box.minY, y); box.maxY = Math.max(box.maxY, y);
      box.minZ = Math.min(box.minZ, z); box.maxZ = Math.max(box.maxZ, z);
    });
    return box;
  }

  it("keeps the box of a body that is only moved, to the last bit, and reads it anew once it is turned, stretched or mirrored", () => {
    const start = importedWedge();
    expect(meshAabb(start)).toEqual(boxOfCorners(start));
    // The same mesh every time: moved, lifted, set on -0, without an elevation, recoloured, then changed in shape.
    const steps: Array<Partial<WorkplaneShape>> = [
      { x: -81.3, z: 44.125 }, { elevation: 17.3 }, { x: -0, z: -0 }, { elevation: undefined }, { color: "#00ff00" },
      { rotationX: 95 }, { x: 3 }, { rotation: 211, rotationZ: 0 }, { height: 11 }, { elevation: -4 },
      { width: 2.5, depth: 30 }, { mirrorY: true }, { mirrorY: false, mirrorX: true }, { z: 1e-3 },
    ];
    let shape = start;
    for (const patch of steps) {
      shape = { ...shape, ...patch };
      const box = meshAabb(shape);
      const fresh = boxOfCorners(shape);
      (Object.keys(fresh) as Array<keyof typeof fresh>).forEach((key) => expect(Object.is(box[key], fresh[key])).toBe(true));
    }
    // Back at the start, after the mesh's box was kept for other turns.
    expect(meshAabb(start)).toEqual(boxOfCorners(start));
  });

  it("does not hand one body's kept box to another mesh with the same settings", () => {
    const first = importedWedge();
    const taller = importedWedge({ importedMesh: { ...first.importedMesh!, positions: first.importedMesh!.positions.map((value, index) => (index % 3 === 1 ? value * 0.5 : value)) } });
    expect(meshAabb(first)).toEqual(boxOfCorners(first));
    expect(meshAabb(taller)).toEqual(boxOfCorners(taller));
    expect(meshAabb(taller)).not.toEqual(meshAabb(first));
  });
});

describe("a drag on a height handle gives a height only once", () => {
  it("tells the first height and every new one, not the same again", () => {
    const transform: { lastFrameHeight?: number } = {};
    // The pointer's moves within the steps of a grid of 1 mm: 20, 20, 20, 21, 21, 20.
    const told = [20, 20, 20, 21, 21, 20].map((height) => heightDragHasNewHeight(transform, height));
    expect(told).toEqual([true, false, false, true, false, true]);
    expect(transform.lastFrameHeight).toBe(20);
  });

  it("tells the height the body already has once, as a drag's first move did before", () => {
    const transform: { lastFrameHeight?: number } = {};
    expect(heightDragHasNewHeight(transform, 12)).toBe(true);
    expect(heightDragHasNewHeight(transform, 12)).toBe(false);
  });

  it("tells a negative height apart from the positive one, and never holds back what is not a number", () => {
    const transform: { lastFrameHeight?: number } = {};
    expect(heightDragHasNewHeight(transform, 5)).toBe(true);
    expect(heightDragHasNewHeight(transform, -5)).toBe(true);
    expect(heightDragHasNewHeight(transform, Number.NaN)).toBe(true);
    expect(heightDragHasNewHeight(transform, Number.NaN)).toBe(true);
  });
});

/** A plate of n by n squares in the plane y = level, from (ox, oz), each square two triangles. */
function plate(n: number, size: number, level: number, ox: number, oz: number) {
  const out: number[] = [];
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const x0 = ox + (i / n) * size;
      const x1 = ox + ((i + 1) / n) * size;
      const z0 = oz + (j / n) * size;
      const z1 = oz + ((j + 1) / n) * size;
      out.push(x0, level, z0, x0, level, z1, x1, level, z1, x0, level, z0, x1, level, z1, x1, level, z0);
    }
  }
  return out;
}

describe("the triangles of a flat face, corners told apart by numbers", () => {
  it("takes a whole plate of more corners than the table starts with", () => {
    // 41 x 41 = 1681 corners: the table of 1024 places doubles twice on the way.
    const positions = plate(40, 80, 2, -40, -40);
    const face = planarFaceTriangles(positions, 1234);
    expect(face?.triangles.length).toBe(3200);
    expect(face?.triangles[0]).toBe(0);
    expect(face?.triangles[3199]).toBe(3199);
  });

  it("joins a corner written as -0 to the same corner written as 0", () => {
    // Two triangles sharing the edge from (0, 0, 0) to (0, 0, 1); one writes its zeros as -0.
    const positions = [-1, 0, 0, 0, 0, 1, 0, 0, 0, -0, -0, -0, -0, -0, 1, 1, -0, -0];
    expect(planarFaceTriangles(positions, 0)?.triangles).toEqual([0, 1]);
    expect(planarFaceTriangles(positions, 1)?.triangles).toEqual([0, 1]);
  });

  it("keeps corners with negative numbers apart from their mirror images", () => {
    // Two plates in one plane, mirror images about the origin and a gap apart: (-x, -z) is not (x, z).
    const positions = [...plate(3, 3, 0, -4, -4), ...plate(3, 3, 0, 1, 1)];
    expect(planarFaceTriangles(positions, 0)?.triangles).toEqual(Array.from({ length: 18 }, (_, index) => index));
    expect(planarFaceTriangles(positions, 20)?.triangles).toEqual(Array.from({ length: 18 }, (_, index) => index + 18));
  });

  it("still parts two faces that touch only at a corner (#2173)", () => {
    const positions = [...plate(2, 2, 0, -2, -2), ...plate(2, 2, 0, 0, 0)];
    expect(planarFaceTriangles(positions, 0)?.triangles.length).toBe(8);
    expect(planarFaceTriangles(positions, 8)?.triangles).toEqual([8, 9, 10, 11, 12, 13, 14, 15]);
  });

  it("is the same for numbers far from zero and for a typed array", () => {
    const near = plate(6, 12, 5, -6, -6);
    const far = near.map((value, index) => value + (index % 3 === 0 ? -4.0e6 : index % 3 === 1 ? 7.5e5 : 2.5e6));
    const expected = Array.from({ length: 72 }, (_, index) => index);
    expect(planarFaceTriangles(near, 17)?.triangles).toEqual(expected);
    expect(planarFaceTriangles(far, 17)?.triangles).toEqual(expected);
    expect(planarFaceTriangles(new Float64Array(far), 17)?.triangles).toEqual(expected);
  });
});

describe("the face lit under the pointer is kept while the pointer crosses it", () => {
  const position = { name: "position" };
  const index = { name: "index" };
  const matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 5, 6, 7, 1];
  const lit: LitFace = { context: "mesh:light:false:none", position, version: 3, index, matrix: matrix.slice(), inFace: Uint8Array.from([0, 1, 1, 0, 1]) };

  it("holds for another triangle of the face, the mesh as it was", () => {
    expect(litFaceHolds(lit, "mesh:light:false:none", position, 3, index, matrix, 1)).toBe(true);
    expect(litFaceHolds(lit, "mesh:light:false:none", position, 3, index, matrix.slice(), 4)).toBe(true);
  });

  it("does not hold for a triangle outside the face, or for none", () => {
    expect(litFaceHolds(lit, "mesh:light:false:none", position, 3, index, matrix, 0)).toBe(false);
    expect(litFaceHolds(lit, "mesh:light:false:none", position, 3, index, matrix, 3)).toBe(false);
    expect(litFaceHolds(lit, "mesh:light:false:none", position, 3, index, matrix, 5)).toBe(false);
    expect(litFaceHolds(lit, "mesh:light:false:none", position, 3, index, matrix, -1)).toBe(false);
    expect(litFaceHolds(lit, "mesh:light:false:none", position, 3, index, matrix, 1.5)).toBe(false);
    expect(litFaceHolds(undefined, "mesh:light:false:none", position, 3, index, matrix, 1)).toBe(false);
    expect(litFaceHolds(null, "mesh:light:false:none", position, 3, index, matrix, 1)).toBe(false);
  });

  it("does not hold once the mesh, where it stands or what is asked has changed", () => {
    // Another body's mesh, another theme, a round face or the hole pattern's "either", another joined body.
    expect(litFaceHolds(lit, "other:light:false:none", position, 3, index, matrix, 1)).toBe(false);
    expect(litFaceHolds(lit, "mesh:dark:false:none", position, 3, index, matrix, 1)).toBe(false);
    expect(litFaceHolds(lit, "mesh:light:either:none", position, 3, index, matrix, 1)).toBe(false);
    expect(litFaceHolds(lit, "mesh:light:false:7", position, 3, index, matrix, 1)).toBe(false);
    // New corners: another attribute, the same one written anew, another index.
    expect(litFaceHolds(lit, "mesh:light:false:none", { name: "position" }, 3, index, matrix, 1)).toBe(false);
    expect(litFaceHolds(lit, "mesh:light:false:none", position, 4, index, matrix, 1)).toBe(false);
    expect(litFaceHolds(lit, "mesh:light:false:none", position, 3, null, matrix, 1)).toBe(false);
    // The body moved or turned.
    const moved = matrix.slice();
    moved[13] = 6.5;
    expect(litFaceHolds(lit, "mesh:light:false:none", position, 3, index, moved, 1)).toBe(false);
    expect(litFaceHolds(lit, "mesh:light:false:none", position, 3, index, matrix.slice(0, 12), 1)).toBe(false);
  });
});
