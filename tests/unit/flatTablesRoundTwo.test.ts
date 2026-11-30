import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { DirectedEdgeTable } from "@/lib/edgeTable";
import { segmentMesh, weldMesh } from "@/lib/meshSurfaceSegments";
import { closeSeams, meshIsClosed } from "@/lib/paintMesh";
import { roundFaceNear } from "@/lib/roundFaceAxis";
import { mergeFlatPoints, surfaceMeshReport } from "@/lib/surfaceTextureMesh";

/*
 * Five places that kept a text, a Map entry or a Set per corner, edge or triangle work on flat lists now. What they
 * answer must not have changed: each is held here against the way it worked before, or against what it must say.
 */

type P = [number, number, number];

function soup(geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  return Array.from(flat.getAttribute("position").array as Float32Array);
}

describe("edges each way round in a flat table", () => {
  it("keeps a to b apart from b to a, and finds only what was taken in", () => {
    const edges = new DirectedEdgeTable(6);
    const there = edges.slot(3, 7);
    expect(edges.added).toBe(true);
    expect(edges.slot(3, 7)).toBe(there);
    expect(edges.added).toBe(false);
    expect(edges.find(3, 7)).toBe(there);
    expect(edges.find(7, 3)).toBe(-1);
    const back = edges.slot(7, 3);
    expect(back).not.toBe(there);
    expect(edges.find(7, 3)).toBe(back);
    expect(edges.find(0, 0)).toBe(-1);
  });
});

describe("welding a mesh for the search for its faces", () => {
  /** weldMesh as it was, with a text per corner. */
  function weldWithTexts(positions: ArrayLike<number>, indices?: ArrayLike<number>) {
    const keyToId = new Map<string, number>();
    const points: P[] = [];
    const idOf = (corner: number) => {
      const p: P = [positions[corner * 3], positions[corner * 3 + 1], positions[corner * 3 + 2]];
      const key = `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)},${Math.round(p[2] * 1e4)}`;
      let id = keyToId.get(key);
      if (id === undefined) {
        id = points.length;
        keyToId.set(key, id);
        points.push(p);
      }
      return id;
    };
    const count = indices ? indices.length : Math.floor(positions.length / 3);
    const triangles: P[] = [];
    for (let k = 0; k + 2 < count; k += 3) {
      const a = idOf(indices ? indices[k] : k), b = idOf(indices ? indices[k + 1] : k + 1), c = idOf(indices ? indices[k + 2] : k + 2);
      if (a !== b && b !== c && a !== c) triangles.push([a, b, c]);
    }
    return { points, triangles };
  }

  it("numbers the corners as the text keys did: -0 as 0, close corners as one, a folded triangle dropped", () => {
    const odd = [0, 0, 0, 1, 0, 0, 0, 1, 0, -0, 0.00004, 0, 1.00004, -0, 0, 0, 1, 1, 2, 2, 2, 2.00001, 2, 2, 5, 5, 5];
    expect(weldMesh(odd)).toEqual(weldWithTexts(odd));
    for (const geometry of [new THREE.TorusGeometry(20, 5, 10, 24), new THREE.BoxGeometry(2, 3, 4, 3, 2, 1), new THREE.SphereGeometry(5, 12, 8)]) {
      const positions = soup(geometry);
      expect(weldMesh(positions)).toEqual(weldWithTexts(positions));
      const own = Array.from(geometry.getAttribute("position").array as Float32Array);
      const indices = Array.from(geometry.index!.array);
      // Only the corners the triangles name are numbered, in the triangles' order.
      expect(weldMesh(own, indices)).toEqual(weldWithTexts(own, indices));
      expect(weldMesh(own, indices.slice(9))).toEqual(weldWithTexts(own, indices.slice(9)));
    }
  });

  it("finds no faces on a mesh with an open edge or with three faces at one edge", () => {
    expect(segmentMesh(weldMesh(soup(new THREE.PlaneGeometry(4, 4, 3, 3))))).toBeNull();
    const box = soup(new THREE.BoxGeometry(2, 2, 2));
    expect(segmentMesh(weldMesh(box))?.regions).toHaveLength(6);
    // A fin on one of the box's edges, both its sides.
    const fin = [...box, 1, 1, 1, 1, -1, 1, 3, 0, 1, 1, -1, 1, 1, 1, 1, 3, 0, 1];
    expect(segmentMesh(weldMesh(fin))).toBeNull();
    expect(segmentMesh(weldMesh(box.slice(9)))).toBeNull();
  });
});

describe("the report of an indexed mesh", () => {
  /** surfaceMeshReport's edge count as it was, with a Map entry per edge. */
  function edgesWithMap(indices: Uint32Array) {
    const count = new Map<string, number>();
    for (let t = 0; t < indices.length; t += 3) {
      for (let k = 0; k < 3; k += 1) {
        const a = indices[t + k], b = indices[t + ((k + 1) % 3)];
        const key = a < b ? `${a}/${b}` : `${b}/${a}`;
        count.set(key, (count.get(key) ?? 0) + 1);
      }
    }
    let openEdges = 0, nonManifoldEdges = 0;
    count.forEach((c) => {
      if (c === 1) openEdges += 1;
      else if (c > 2) nonManifoldEdges += 1;
    });
    return { openEdges, nonManifoldEdges };
  }

  it("counts open edges, edges with more than two faces and bodies as before", () => {
    const cases: Array<[Uint32Array, number, number]> = [
      [Uint32Array.from([0, 1, 2, 0, 2, 3]), 4, 1],
      // Two triangles apart, one of them doubled, and an edge with four faces.
      [Uint32Array.from([0, 1, 2, 3, 4, 5, 3, 4, 5, 0, 1, 6, 1, 0, 7, 0, 1, 8]), 9, 2],
      [Uint32Array.from([]), 3, 0],
    ];
    const box = new THREE.BoxGeometry(2, 2, 2);
    const welded = weldMesh(soup(box));
    cases.push([Uint32Array.from(welded.triangles.flat()), welded.points.length, 1]);
    for (const [indices, vertexCount, shells] of cases) {
      const report = surfaceMeshReport(indices, vertexCount);
      expect({ openEdges: report.openEdges, nonManifoldEdges: report.nonManifoldEdges }).toEqual(edgesWithMap(indices));
      expect(report.shells).toBe(shells);
      // The print check asks for the edges alone.
      expect(surfaceMeshReport(indices, vertexCount, false)).toEqual({ ...edgesWithMap(indices), shells: 0 });
    }
  });

  it("merges the points inside a box's flat faces and along its edges, and leaves a sphere as it is", () => {
    const fine = weldMesh(soup(new THREE.BoxGeometry(6, 4, 8, 6, 4, 8)));
    const vertices = Float64Array.from(fine.points.flat());
    const merged = mergeFlatPoints(vertices, Uint32Array.from(fine.triangles.flat()));
    // Only the eight corners are left: twelve triangles, closed.
    expect(merged.indices.length / 3).toBe(12);
    expect(merged.merged).toBe(fine.points.length - 8);
    expect(surfaceMeshReport(merged.indices, fine.points.length)).toEqual({ shells: 1, openEdges: 0, nonManifoldEdges: 0 });
    const ball = weldMesh(soup(new THREE.SphereGeometry(5, 16, 12)));
    const ballIndices = Uint32Array.from(ball.triangles.flat());
    const kept = mergeFlatPoints(Float64Array.from(ball.points.flat()), ballIndices);
    expect(kept.merged).toBe(0);
    expect(kept.indices).toBe(ballIndices);
  });
});

describe("a mesh that is closed, each edge once each way", () => {
  it("says so for a tetrahedron, and not for one turned wrongly, doubled, open or empty", () => {
    const tetra = [[0, 1, 2], [0, 3, 1], [1, 3, 2], [2, 3, 0]];
    expect(meshIsClosed(tetra)).toBe(true);
    expect(meshIsClosed(tetra.flat())).toBe(true);
    expect(meshIsClosed([[0, 2, 1], ...tetra.slice(1)])).toBe(false);
    expect(meshIsClosed([...tetra, tetra[0]])).toBe(false);
    expect(meshIsClosed(tetra.slice(1))).toBe(false);
    expect(meshIsClosed([])).toBe(false);
    expect(meshIsClosed([[0, 1, 2], [0, 2, 1]])).toBe(true);
    expect(meshIsClosed([[0, 1, 2], [0, 1, 2]])).toBe(false);
  });

  it("closes a seam whose corners lie a rounding apart and splits the face along it, among loose corners far away", () => {
    const positions: number[] = [];
    const quad = (a: P, b: P, c: P, d: P) => positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    // Left of the seam three quads, their seam corners 0.08 µm-grid steps off; right of it one quad over the whole seam.
    const seam = 0.00008;
    for (let k = 0; k < 3; k += 1) quad([-1, 0, k], [seam, 0, k], [seam, 0, k + 1], [-1, 0, k + 1]);
    quad([0, 0, 0], [1, 0, 0], [1, 0, 3], [0, 0, 3]);
    // And a loose triangle far off, whose corners are near nothing.
    positions.push(50, 0, 50, 51, 0, 50, 50, 0, 51);
    const faces = Array.from({ length: positions.length / 3 }, (_, index) => index);
    const result = closeSeams(positions, faces);
    // The right quad's triangle along the seam is split at the two corners the left side has on it.
    expect(result.faces.length / 3).toBe(6 + 2 + 2 + 1);
    expect(result.positions.length / 3).toBe(8 + 2 + 3);
    expect(result.source).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 7, 7, 8]);
    expect(result.closed).toBe(false);
    // The seam itself is closed: every edge along it has its partner. Open are only the rims (the left strip's three
    // sides 3 + 1 + 1, the right quad's 1 + 1 + 1) and the loose triangle's three edges.
    const edges = new DirectedEdgeTable(result.faces.length);
    for (let at = 0; at < result.faces.length; at += 3) for (let k = 0; k < 3; k += 1) edges.slot(result.faces[at + k], result.faces[at + ((k + 1) % 3)]);
    let open = 0;
    for (let at = 0; at < result.faces.length; at += 3) for (let k = 0; k < 3; k += 1) if (edges.find(result.faces[at + ((k + 1) % 3)], result.faces[at + k]) < 0) open += 1;
    expect(open).toBe(3 + 1 + 1 + 1 + 1 + 1 + 3);
  });
});

describe("the round face nearest a point, on a body with large flat faces", () => {
  /** A flat top of `cells` by `cells` quads at height 0, 100 mm wide. */
  function top(cells: number) {
    const out: number[] = [];
    const s = 100 / cells;
    for (let i = 0; i < cells; i += 1) for (let k = 0; k < cells; k += 1) {
      const a: P = [i * s, 0, k * s], b: P = [(i + 1) * s, 0, k * s], c: P = [(i + 1) * s, 0, (k + 1) * s], d: P = [i * s, 0, (k + 1) * s];
      out.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
    return out;
  }
  /** Rows of quads hanging from one edge of the top: `profile` is how far out and how far down each row ends. */
  function skirt(cells: number, side: "right" | "left" | "back" | "front", profile: [number, number][]) {
    const s = 100 / cells;
    const edge: P[] = Array.from({ length: cells + 1 }, (_, k) => (side === "right" ? [100, 0, k * s] : side === "left" ? [0, 0, k * s] : side === "back" ? [k * s, 0, 100] : [k * s, 0, 0]) as P);
    const outward: P = side === "right" ? [1, 0, 0] : side === "left" ? [-1, 0, 0] : side === "back" ? [0, 0, 1] : [0, 0, -1];
    const out: number[] = [];
    let before: [number, number] = [0, 0];
    for (const step of profile) {
      const at = (p: P, [o, d]: [number, number]): P => [p[0] + outward[0] * o, p[1] - d, p[2] + outward[2] * o];
      for (let k = 0; k + 1 < edge.length; k += 1) {
        const a = at(edge[k], before), b = at(edge[k + 1], before), c = at(edge[k + 1], step), d = at(edge[k], step);
        out.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
      before = step;
    }
    return out;
  }
  const chamfer: [number, number][] = [[2, 2], [2, 10]];
  const mesh = (positions: number[]) => ({
    vertices: Array.from({ length: positions.length / 3 }, (_, i) => [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]]),
    faces: Array.from({ length: positions.length / 9 }, (_, i) => [i * 3, i * 3 + 1, i * 3 + 2]),
  });

  it("finds none on a flat top with a chamfer on every side, from the middle or beside a chamfer", () => {
    const plate = mesh([...top(40), ...skirt(40, "right", chamfer), ...skirt(40, "left", chamfer), ...skirt(40, "back", chamfer), ...skirt(40, "front", chamfer)]);
    expect(roundFaceNear(plate, { x: 50, y: 0, z: 50 })).toBeNull();
    expect(roundFaceNear(plate, { x: 99, y: 0, z: 50 })).toBeNull();
  });

  it("finds the bore in a flat face from a point on that face, the face given up as one", () => {
    // A flat ring of 240 triangles round a bore of radius 6, with the bore's wall 3 mm deep.
    const positions: number[] = [];
    const sides = 120;
    const at = (radius: number, y: number, step: number): P => [50 + Math.cos((step / sides) * Math.PI * 2) * radius, y, 50 + Math.sin((step / sides) * Math.PI * 2) * radius];
    for (const [[r0, y0], [r1, y1]] of [[[20, 0], [6, 0]], [[6, 0], [6, -3]]] as const) {
      for (let step = 0; step < sides; step += 1) {
        const p00 = at(r0, y0, step), p01 = at(r0, y0, step + 1), p10 = at(r1, y1, step), p11 = at(r1, y1, step + 1);
        positions.push(...p00, ...p01, ...p11, ...p00, ...p11, ...p10);
      }
    }
    const round = roundFaceNear(mesh(positions), { x: 58, y: 0, z: 50 });
    expect(round).not.toBeNull();
    expect(round!.radius).toBeCloseTo(6, 6);
    expect(round!.point.x).toBeCloseTo(50, 6);
    expect(round!.point.z).toBeCloseTo(50, 6);
    // Out on the ring, further from the bore than half its radius again: none.
    expect(roundFaceNear(mesh(positions), { x: 68, y: 0, z: 50 })).toBeNull();
  });
});
