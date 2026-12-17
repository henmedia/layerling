import { describe, expect, it } from "vitest";
import { closedMeshFaceOrientation } from "@/lib/cadProfileExtrusion";
import { weldOnGrid } from "@/lib/gridWeld";

/*
 * closedMeshFaceOrientation keeps the faces at each edge in a flat table since 1.185 (a list per edge took 400 MB for a
 * million triangles). This is the way it worked before, kept here to hold the table against: the walk from face to face
 * depends on the order the faces at an edge come in, so every face must turn out the same way and every piece's volume
 * must be the same number, to the last digit.
 */

type Vec3 = [number, number, number];
type Face = [number, number, number];

function orientationWithLists(vertices: Vec3[], faces: Face[]) {
  let extent = 0;
  vertices.forEach(([x, y, z]) => {
    extent = Math.max(extent, Math.abs(x), Math.abs(y), Math.abs(z));
  });
  const { ids, count } = weldOnGrid(vertices, Math.max(1e-9, extent * 1e-7));
  const weldedCount = Math.max(1, count);
  const edgeFaces = new Map<number, number[]>();
  const edgeKey = (a: number, b: number) => (a < b ? a * weldedCount + b : b * weldedCount + a);
  faces.forEach((face, index) => {
    for (let corner = 0; corner < 3; corner += 1) {
      const key = edgeKey(ids[face[corner]], ids[face[(corner + 1) % 3]]);
      const list = edgeFaces.get(key);
      if (list) list.push(index);
      else edgeFaces.set(key, [index]);
    }
  });
  const runs = (faceIndex: number, a: number, b: number) => {
    const face = faces[faceIndex];
    for (let corner = 0; corner < 3; corner += 1) {
      const from = ids[face[corner]];
      const to = ids[face[(corner + 1) % 3]];
      if (from === a && to === b) return 1;
      if (from === b && to === a) return -1;
    }
    return 0;
  };
  const signedVolume = (faceIndex: number) => {
    const [ax, ay, az] = vertices[faces[faceIndex][0]];
    const [bx, by, bz] = vertices[faces[faceIndex][1]];
    const [cx, cy, cz] = vertices[faces[faceIndex][2]];
    return (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  };
  const orientation = new Array<number>(faces.length).fill(0);
  const pieceOf = new Array<number>(faces.length).fill(-1);
  const pieceVolume: number[] = [];
  for (let seed = 0; seed < faces.length; seed += 1) {
    if (orientation[seed] !== 0) continue;
    const pieceIndex = pieceVolume.length;
    orientation[seed] = 1;
    pieceOf[seed] = pieceIndex;
    const queue = [seed];
    let piece = 0;
    while (queue.length) {
      const current = queue.pop() as number;
      piece += orientation[current] * signedVolume(current);
      const face = faces[current];
      for (let corner = 0; corner < 3; corner += 1) {
        const a = ids[face[corner]];
        const b = ids[face[(corner + 1) % 3]];
        if (a === b) continue;
        const around = edgeFaces.get(edgeKey(a, b)) ?? [];
        if (around.length !== 2) continue;
        around.forEach((neighbour) => {
          if (orientation[neighbour] !== 0) return;
          const direction = runs(neighbour, a, b);
          if (direction === 0) return;
          orientation[neighbour] = -direction * orientation[current];
          pieceOf[neighbour] = pieceIndex;
          queue.push(neighbour);
        });
      }
    }
    pieceVolume.push(piece);
  }
  const flip = orientation.map((value, index) => (pieceVolume[pieceOf[index]] < 0 ? -value : value));
  return { flip, pieceVolume: pieceVolume.map(Math.abs) };
}

function expectSame(name: string, vertices: Vec3[], faces: Face[]) {
  const before = orientationWithLists(vertices, faces);
  const now = closedMeshFaceOrientation(vertices, faces);
  expect(Array.from(now.flip), name).toEqual(before.flip);
  expect(now.pieceVolume, name).toEqual(before.pieceVolume);
  return now;
}

/** A box of its own corners, wound outwards. */
function box(x: number, y: number, z: number, w = 1, h = 1, d = 1): { vertices: Vec3[]; faces: Face[] } {
  const vertices: Vec3[] = [];
  for (const dz of [0, d]) for (const dy of [0, h]) for (const dx of [0, w]) vertices.push([x + dx, y + dy, z + dz]);
  const faces: Face[] = [
    [0, 2, 1], [1, 2, 3], [4, 5, 6], [5, 7, 6],
    [0, 1, 4], [1, 5, 4], [2, 6, 3], [3, 6, 7],
    [0, 4, 2], [2, 4, 6], [1, 3, 5], [3, 7, 5],
  ];
  return { vertices, faces };
}

function joined(...parts: Array<{ vertices: Vec3[]; faces: Face[] }>) {
  const vertices: Vec3[] = [];
  const faces: Face[] = [];
  parts.forEach((part) => {
    const offset = vertices.length;
    vertices.push(...part.vertices);
    part.faces.forEach(([a, b, c]) => faces.push([a + offset, b + offset, c + offset]));
  });
  return { vertices, faces };
}

/** A torus of `around` x `along` quads, each corner written out again per triangle as an import has them. */
function torus(around: number, along: number) {
  const vertices: Vec3[] = [];
  const faces: Face[] = [];
  const at = (i: number, j: number): Vec3 => {
    const u = (i / around) * Math.PI * 2;
    const v = (j / along) * Math.PI * 2;
    return [(10 + 3 * Math.cos(v)) * Math.cos(u), 3 * Math.sin(v), (10 + 3 * Math.cos(v)) * Math.sin(u)];
  };
  for (let i = 0; i < around; i += 1) {
    for (let j = 0; j < along; j += 1) {
      const start = vertices.length;
      vertices.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
      faces.push([start, start + 1, start + 2], [start + 3, start + 4, start + 5]);
    }
  }
  return { vertices, faces };
}

/** The same numbers every run. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe("the faces at each edge in a flat table", () => {
  it("turns a closed box and a torus the way the lists did", () => {
    const one = box(0, 0, 0, 2, 3, 4);
    const now = expectSame("box", one.vertices, one.faces);
    expect(now.pieceVolume[0]).toBeCloseTo(24, 9);
    const ring = torus(48, 24);
    expectSame("torus", ring.vertices, ring.faces);
  });

  it("turns faces that were wound the wrong way round", () => {
    const one = box(0, 0, 0);
    const mixed = one.faces.map((face, index): Face => (index % 3 === 0 ? [face[0], face[2], face[1]] : face));
    const now = expectSame("some faces turned", one.vertices, mixed);
    expect(Array.from(now.flip).filter((value) => value === -1).length).toBe(4);
    expectSame("all faces turned", one.vertices, one.faces.map(([a, b, c]): Face => [a, c, b]));
  });

  it("keeps several bodies apart", () => {
    const three = joined(box(0, 0, 0), box(5, 0, 0, 2, 2, 2), box(0, 9, 0, 1, 1, 3));
    const now = expectSame("three boxes", three.vertices, three.faces);
    expect(now.pieceVolume.length).toBe(3);
  });

  it("does not cross an edge with more than two faces", () => {
    // Two boxes that touch along one edge: four faces meet there.
    const touching = joined(box(0, 0, 0), box(1, 1, 0));
    expectSame("boxes touching along an edge", touching.vertices, touching.faces);
    // The same with the second box inside out, and with a third at the same edge.
    const second = box(1, 1, 0);
    expectSame("one of them inside out", ...Object.values(joined(box(0, 0, 0), { vertices: second.vertices, faces: second.faces.map(([a, b, c]): Face => [a, c, b]) })) as [Vec3[], Face[]]);
    const three = joined(box(0, 0, 0), box(1, 1, 0), box(1, -1, 0));
    expectSame("three boxes at shared edges", three.vertices, three.faces);
    // A fin: one triangle more on an edge of a closed box.
    const one = box(0, 0, 0);
    expectSame("a fin on a box", [...one.vertices, [0.5, 3, 0.5]], [...one.faces, [2, 3, 8]]);
  });

  it("takes open meshes, faces without area and a soup of triangles", () => {
    const one = box(0, 0, 0);
    expectSame("open box", one.vertices, one.faces.slice(0, 9));
    expectSame("a face on one corner twice", one.vertices, [...one.faces, [0, 0, 1], [3, 3, 3]]);
    expectSame("nothing", [], []);
    const next = random(7);
    for (let round = 0; round < 20; round += 1) {
      // Few corners and many faces: most edges carry several faces.
      const vertices: Vec3[] = Array.from({ length: 12 }, () => [Math.round(next() * 4), Math.round(next() * 4), Math.round(next() * 4)]);
      const faces: Face[] = Array.from({ length: 60 }, () => [Math.floor(next() * 12), Math.floor(next() * 12), Math.floor(next() * 12)]);
      expectSame(`soup ${round}`, vertices, faces);
    }
  });
});
