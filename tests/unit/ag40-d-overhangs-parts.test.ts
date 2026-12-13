import { describe, expect, it } from "vitest";
import { forEachImportedMeshWorldPoint, meshForShape, quantizedPointKey, type MeshData, type Vec3 } from "@/lib/editorMeshCore";
import { weldOnGrid } from "@/lib/gridWeld";
import { meshFaceComponents, withCavitiesJoined } from "@/lib/meshPartCount";
import { bedOverhangs, shapeBedFootprint, shapeVerticalExtent, type BedOverhang } from "@/lib/printBed";
import { plateOverhangs } from "@/lib/buildPlates";
import { isNonSolidShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * Antigravity round 40, points 5 and 7: the overhang warning keeps what it measured per body and takes a turned
 * import's box from the box kept per turn; the loose pieces and the cavity check number the corners instead of a
 * text per corner and edge. The results must be the same as before to the last bit: the old code is copied here.
 */

let seed = 4021;
function random() {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}

// ---------- point 5: the old bedOverhangs, as it was before round 40 ----------

const BED_EDGE_TOLERANCE = 0.01;
type MeshExtent = { minX: number; maxX: number; minZ: number; maxZ: number; minY: number; maxY: number; reach: number };

function oldMeasuredMeshExtent(shape: WorkplaneShape): MeshExtent | null {
  const extent: MeshExtent = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, minY: Infinity, maxY: -Infinity, reach: 0 };
  let reachSquared = 0;
  const visit = (x: number, y: number, z: number) => {
    if (x < extent.minX) extent.minX = x;
    if (x > extent.maxX) extent.maxX = x;
    if (z < extent.minZ) extent.minZ = z;
    if (z > extent.maxZ) extent.maxZ = z;
    if (y < extent.minY) extent.minY = y;
    if (y > extent.maxY) extent.maxY = y;
    const distance = x * x + z * z;
    if (distance > reachSquared) reachSquared = distance;
  };
  try {
    if (!forEachImportedMeshWorldPoint(shape, visit)) {
      const { vertices } = meshForShape(shape);
      for (const [x, y, z] of vertices) visit(x, y, z);
    }
  } catch {
    return null;
  }
  if (!Number.isFinite(extent.minX)) return null;
  extent.reach = Math.sqrt(reachSquared);
  return extent;
}

function turnedAtASlant(shape: WorkplaneShape) {
  const off = (degrees: number | undefined) => Math.abs((((degrees ?? 0) % 90) + 90) % 90) > 1e-6 && Math.abs((((degrees ?? 0) % 90) + 90) % 90 - 90) > 1e-6;
  return off(shape.rotation) || off(shape.rotationX) || off(shape.rotationZ);
}

function roundBedReach(footprint: { minX: number; maxX: number; minZ: number; maxZ: number }) {
  return Math.max(...[footprint.minX, footprint.maxX].flatMap((x) => [footprint.minZ, footprint.maxZ].map((z) => Math.hypot(x, z))));
}

function oldBedOverhangs(shapes: readonly WorkplaneShape[], width: number, depth: number, height?: number, round = false): BedOverhang[] {
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const printed = shapes.filter((shape) => !shape.hole && !shape.hidden && !isNonSolidShape(shape));
  const vertical = new Map(printed.map((shape) => [shape, shapeVerticalExtent(shape)]));
  const measured = new Map<WorkplaneShape, MeshExtent | null>();
  const meshOf = (shape: WorkplaneShape) => {
    if (!measured.has(shape)) measured.set(shape, oldMeasuredMeshExtent(shape));
    return measured.get(shape) ?? null;
  };
  const boxBase = Math.min(...[...vertical.values()].map((extent) => extent.minY));
  let meshBase: number | null = null;
  const lowestPrinted = () => {
    if (meshBase !== null) return meshBase;
    let lowest = Infinity;
    for (const shape of [...printed].sort((a, b) => (vertical.get(a)?.minY ?? 0) - (vertical.get(b)?.minY ?? 0))) {
      const boxLow = vertical.get(shape)?.minY ?? 0;
      if (boxLow >= lowest) break;
      lowest = Math.min(lowest, turnedAtASlant(shape) ? (meshOf(shape)?.minY ?? boxLow) : boxLow);
    }
    meshBase = Number.isFinite(lowest) ? lowest : boxBase;
    return meshBase;
  };
  const sidesOf = (box: { minX: number; maxX: number; minZ: number; maxZ: number }) => ({
    left: Math.max(0, -halfWidth - box.minX),
    right: Math.max(0, box.maxX - halfWidth),
    back: Math.max(0, -halfDepth - box.minZ),
    front: Math.max(0, box.maxZ - halfDepth),
  });
  const overhangs: BedOverhang[] = [];
  for (const shape of printed) {
    const footprint = shapeBedFootprint(shape);
    let sides = round ? { left: 0, right: 0, back: 0, front: 0 } : sidesOf(footprint);
    let edge = round ? Math.max(0, roundBedReach(footprint) - halfWidth) : 0;
    let top = height ? Math.max(0, (vertical.get(shape)?.maxY ?? 0) - boxBase - height) : 0;
    if (Math.max(sides.left, sides.right, sides.back, sides.front, edge, top) > BED_EDGE_TOLERANCE && (round || turnedAtASlant(shape))) {
      const mesh = meshOf(shape);
      if (mesh) {
        if (!round) {
          const tight = sidesOf(mesh);
          sides = { left: Math.min(sides.left, tight.left), right: Math.min(sides.right, tight.right), back: Math.min(sides.back, tight.back), front: Math.min(sides.front, tight.front) };
        }
        if (round) edge = Math.min(edge, Math.max(0, mesh.reach - halfWidth));
        if (height && top > BED_EDGE_TOLERANCE) top = Math.min(top, Math.max(0, mesh.maxY - lowestPrinted() - height));
      }
    } else if (height && top > BED_EDGE_TOLERANCE) {
      top = Math.min(top, Math.max(0, (vertical.get(shape)?.maxY ?? 0) - lowestPrinted() - height));
    }
    if (Math.max(sides.left, sides.right, sides.back, sides.front, edge, top) > BED_EDGE_TOLERANCE) {
      overhangs.push({ shape, ...sides, edge, top });
    }
  }
  return overhangs;
}

/** An import of random triangles inside a box of `size`, as an STL comes in (positions round the middle, base size). */
function randomImport(id: string, triangles: number, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const positions: number[] = [];
  for (let index = 0; index < triangles * 9; index += 1) positions.push((random() - 0.5) * 2 * (index % 3 === 1 ? 30 : 40));
  return {
    id,
    name: id,
    kind: "mesh",
    color: "#d41721",
    x: 0,
    z: 0,
    elevation: 0,
    size: 80,
    width: 80,
    depth: 80,
    height: 60,
    rotation: 0,
    locked: false,
    hidden: false,
    importedMesh: { positions, baseWidth: 80, baseDepth: 80, baseHeight: 60, triangleCount: triangles, sourceFormat: "stl" },
    ...overrides,
  } as WorkplaneShape;
}

function box(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, locked: false, hidden: false, ...overrides } as WorkplaneShape;
}

describe("round 40 point 5: bed overhangs measured once per body", () => {
  it("gives the old warnings to the last bit for turned, stretched, mirrored and moved imports on square and round plates", () => {
    for (let trial = 0; trial < 60; trial += 1) {
      const shapes: WorkplaneShape[] = [];
      for (let index = 0; index < 4; index += 1) {
        shapes.push(randomImport(`m${trial}-${index}`, 40, {
          x: (random() - 0.5) * 240,
          z: (random() - 0.5) * 240,
          elevation: (random() - 0.5) * 20,
          width: 40 + random() * 120,
          depth: 40 + random() * 120,
          height: 20 + random() * 200,
          rotation: random() < 0.7 ? random() * 360 : 90,
          rotationX: random() < 0.5 ? random() * 90 - 45 : 0,
          rotationZ: random() < 0.4 ? random() * 60 - 30 : 0,
          mirrorX: random() < 0.3,
          mirrorY: random() < 0.2,
        }));
      }
      shapes.push(box(`b${trial}`, { x: (random() - 0.5) * 260, height: 100 + random() * 200, rotation: random() * 90 }));
      for (const round of [false, true]) {
        const expected = oldBedOverhangs(shapes, 220, 220, 250, round);
        // Twice: the second time from what was kept.
        expect(bedOverhangs(shapes, 220, 220, 250, round)).toEqual(expected);
        expect(bedOverhangs(shapes, 220, 220, 250, round)).toEqual(expected);
      }
    }
  });

  it("measures a moved import again from its kept turn, with the same numbers", () => {
    const base = randomImport("moved", 200, { rotation: 33, rotationX: 17, width: 200, height: 120 });
    for (let step = 0; step < 20; step += 1) {
      const moved = { ...base, x: step * 7.3 - 50, z: -step * 3.1, elevation: step * 0.7 };
      expect(bedOverhangs([moved], 180, 180, 100)).toEqual(oldBedOverhangs([moved], 180, 180, 100));
    }
  });

  it("puts each body on its plate as before when there are several plates", () => {
    const shapes = Array.from({ length: 30 }, (_, index) => box(`p${index}`, { x: index * 40 - 200, width: 30 + (index % 5) * 30, height: 50 + index * 9 }));
    const workspace = { width: 200, depth: 200, plates: ["", "", ""], platesPerRow: 3 };
    const result = plateOverhangs(shapes, workspace, { width: 180, depth: 180, height: 250 });
    expect(result.length).toBeGreaterThan(0);
    for (const overhang of result) expect(shapes).toContain(overhang.shape);
  });
});

// ---------- point 7: the old pieces and cavity check, as they were before round 40 ----------

function oldFaceComponents(mesh: MeshData, tolerance: number) {
  if (mesh.faces.length === 0) return [];
  const keysByFace = mesh.faces.map((face) => face.map((vertexIndex) => quantizedPointKey(mesh.vertices[vertexIndex], tolerance)));
  const facesByVertex = new Map<string, number[]>();
  keysByFace.forEach((keys, faceIndex) => {
    keys.forEach((key) => {
      const current = facesByVertex.get(key);
      if (current) current.push(faceIndex);
      else facesByVertex.set(key, [faceIndex]);
    });
  });
  const visited = new Uint8Array(mesh.faces.length);
  const components: number[][] = [];
  for (let faceIndex = 0; faceIndex < mesh.faces.length; faceIndex += 1) {
    if (visited[faceIndex]) continue;
    const component: number[] = [];
    const queue = [faceIndex];
    visited[faceIndex] = 1;
    while (queue.length > 0) {
      const current = queue.pop() as number;
      component.push(current);
      keysByFace[current].forEach((key) => {
        const neighbors = facesByVertex.get(key);
        if (!neighbors) return;
        facesByVertex.delete(key);
        neighbors.forEach((neighbor) => {
          if (visited[neighbor]) return;
          visited[neighbor] = 1;
          queue.push(neighbor);
        });
      });
    }
    components.push(component);
  }
  return components;
}

/** Whether each piece is closed (every edge used twice), with the old text keys. */
function oldClosed(mesh: MeshData, components: number[][], tolerance: number) {
  const { ids } = weldOnGrid(mesh.vertices, tolerance);
  return components.map((component) => {
    const edges = new Map<string, number>();
    for (const index of component) {
      const face = mesh.faces[index];
      for (let corner = 0; corner < 3; corner += 1) {
        const p = ids[face[corner]];
        const q = ids[face[(corner + 1) % 3]];
        if (p === q) continue;
        const key = p < q ? `${p},${q}` : `${q},${p}`;
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
    return edges.size > 0 && [...edges.values()].every((uses) => uses === 2);
  });
}

function soup(triangles: Vec3[][]): MeshData {
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  for (const triangle of triangles) {
    faces.push([vertices.length, vertices.length + 1, vertices.length + 2]);
    vertices.push(...triangle);
  }
  return { name: "test", vertices, faces };
}

/** A closed cube of 12 triangles, wound outward (or inward, for the wall of a cavity). */
function cube(origin: Vec3, size: number, inward = false): Vec3[][] {
  const [x, y, z] = origin;
  const p = (i: number, j: number, k: number): Vec3 => [x + i * size, y + j * size, z + k * size];
  const quads: Vec3[][] = [
    [p(0, 0, 0), p(0, 1, 0), p(1, 1, 0), p(1, 0, 0)],
    [p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)],
    [p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)],
    [p(0, 1, 0), p(0, 1, 1), p(1, 1, 1), p(1, 1, 0)],
    [p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)],
    [p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1)],
  ];
  const triangles = quads.flatMap(([a, b, c, d]) => [[a, b, c], [a, c, d]] as Vec3[][]);
  return inward ? triangles.map(([a, b, c]) => [a, c, b]) : triangles;
}

const TOLERANCE = 0.0005;

describe("round 40 point 7: pieces and cavities without a text per corner", () => {
  it("finds the same pieces, in the same order and with the same faces, as the text keys did", () => {
    const meshes: MeshData[] = [
      soup([...cube([0, 0, 0], 10), ...cube([20, 0, 0], 5)]),
      // Touching at a corner and at an edge: one piece each.
      soup([...cube([0, 0, 0], 10), ...cube([10, 10, 10], 4), ...cube([0, 10, 0], 3)]),
      // A hollow body: outer shell and an inward cavity.
      soup([...cube([0, 0, 0], 10), ...cube([3, 3, 3], 4, true), ...cube([30, 0, 0], 2)]),
      // Corners a hair apart, on both sides of the grid's rounding.
      soup([[[0, 0, 0], [1, 0, 0], [0, 1, 0]], [[1.0002, 0, 0], [2, 0, 0], [1, 1, 0]], [[2.0003, 0, 0], [3, 0, 0], [2, 1, 0]]]),
      { name: "repeat", vertices: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [5, 5, 5], [6, 5, 5]], faces: [[0, 0, 1], [1, 2, 2], [3, 4, 3]] },
      { name: "empty", vertices: [], faces: [] },
    ];
    for (let trial = 0; trial < 30; trial += 1) {
      const triangles: Vec3[][] = [];
      const points: Vec3[] = Array.from({ length: 40 }, () => [Math.round(random() * 40) * 0.25, Math.round(random() * 40) * 0.25, Math.round(random() * 4) * 0.0003]);
      for (let index = 0; index < 60; index += 1) triangles.push([0, 1, 2].map(() => points[Math.floor(random() * points.length)]) as Vec3[]);
      meshes.push(soup(triangles));
    }
    for (const mesh of meshes) {
      const expected = oldFaceComponents(mesh, TOLERANCE);
      expect(meshFaceComponents(mesh, TOLERANCE)).toEqual(expected);
      expect(meshFaceComponents(mesh, TOLERANCE, weldOnGrid(mesh.vertices, TOLERANCE))).toEqual(expected);
    }
  });

  it("joins a cavity to its shell as before, with or without the corners numbered by the caller", () => {
    const mesh = soup([...cube([0, 0, 0], 10), ...cube([3, 3, 3], 4, true), ...cube([30, 0, 0], 2), ...cube([32, 0, 0], 2), ...cube([40, 0, 0], 2)]);
    const components = oldFaceComponents(mesh, TOLERANCE);
    expect(components.length).toBe(4);
    // The two cubes sharing a face are one piece whose shared edges are used four times: not closed.
    expect(oldClosed(mesh, components, TOLERANCE)).toEqual([true, true, false, true]);
    const joined = withCavitiesJoined(mesh, components, TOLERANCE);
    expect(joined.length).toBe(3);
    expect(joined[0].length).toBe(24);
    expect(withCavitiesJoined(mesh, components, TOLERANCE, weldOnGrid(mesh.vertices, TOLERANCE))).toEqual(joined);
    // An open cavity wall (one face missing) is not a cavity: it stays a part of its own.
    const open = soup([...cube([0, 0, 0], 10), ...cube([3, 3, 3], 4, true).slice(1)]);
    expect(withCavitiesJoined(open, oldFaceComponents(open, TOLERANCE), TOLERANCE).length).toBe(2);
  });
});
