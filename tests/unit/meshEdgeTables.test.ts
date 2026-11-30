import { describe, expect, it } from "vitest";
import { positionsBoundaryEdges, quantizedPointKey, type Vec3 } from "@/lib/editorMeshCore";
import { closeFlatMeshGaps, type IndexedMesh } from "@/lib/meshHoleFill";

/*
 * Two questions about a mesh's edges are answered on flat lists since 1.185, without a text per corner and an entry per
 * edge: which edges only one triangle uses (positionsBoundaryEdges), and whether a kernel mesh is whole, so that
 * closeFlatMeshGaps gives it back at once. The first is held here against the way it worked before; the second must
 * say "whole" exactly when every edge is used twice, and leave every other mesh to the capping as before.
 */

/** positionsBoundaryEdges as it was, with text keys. */
function boundaryEdgesWithTexts(positions: number[], tolerance = 0.0005) {
  const edges = new Map<string, { count: number; midpoint: Vec3 }>();
  const add = (a: Vec3, b: Vec3) => {
    const ak = quantizedPointKey(a, tolerance);
    const bk = quantizedPointKey(b, tolerance);
    const key = ak < bk ? `${ak}|${bk}` : `${bk}|${ak}`;
    const existing = edges.get(key);
    if (existing) existing.count += 1;
    else edges.set(key, { count: 1, midpoint: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] });
  };
  for (let i = 0; i + 8 < positions.length; i += 9) {
    const a: Vec3 = [positions[i], positions[i + 1], positions[i + 2]];
    const b: Vec3 = [positions[i + 3], positions[i + 4], positions[i + 5]];
    const c: Vec3 = [positions[i + 6], positions[i + 7], positions[i + 8]];
    const ak = quantizedPointKey(a, tolerance);
    const bk = quantizedPointKey(b, tolerance);
    const ck = quantizedPointKey(c, tolerance);
    if (ak === bk || bk === ck || ck === ak) continue;
    add(a, b);
    add(b, c);
    add(c, a);
  }
  return Array.from(edges.values()).filter((edge) => edge.count === 1);
}

/** The same numbers every run. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** A closed torus with shared corners, as the kernel gives a whole body. */
function torus(around: number, along: number): IndexedMesh {
  const positions = new Float32Array(around * along * 3);
  const normals = new Float32Array(around * along * 3);
  const indices = new Uint32Array(around * along * 6);
  for (let i = 0; i < around; i += 1) {
    for (let j = 0; j < along; j += 1) {
      const u = (i / around) * Math.PI * 2, v = (j / along) * Math.PI * 2;
      const p = (i * along + j) * 3;
      positions.set([(10 + 3 * Math.cos(v)) * Math.cos(u), 3 * Math.sin(v), (10 + 3 * Math.cos(v)) * Math.sin(u)], p);
      normals.set([Math.cos(v) * Math.cos(u), Math.sin(v), Math.cos(v) * Math.sin(u)], p);
      const a = i * along + j, b = ((i + 1) % around) * along + j, c = ((i + 1) % around) * along + ((j + 1) % along), d = i * along + ((j + 1) % along);
      indices.set([a, b, c, a, c, d], (i * along + j) * 6);
    }
  }
  return { positions, normals, indices, vertexCount: around * along, triangleCount: around * along * 2 };
}

function soup(mesh: IndexedMesh, from = 0) {
  const out: number[] = [];
  for (let corner = from * 3; corner < mesh.triangleCount * 3; corner += 1) {
    const p = mesh.indices[corner] * 3;
    out.push(mesh.positions[p], mesh.positions[p + 1], mesh.positions[p + 2]);
  }
  return out;
}

/** A box with corners of its own on every face (24 corners), open at the top when asked. */
function box(open: boolean): IndexedMesh {
  const sides: Array<{ normal: Vec3; corners: Vec3[] }> = [
    { normal: [0, -1, 0], corners: [[0, 0, 0], [2, 0, 0], [2, 0, 3], [0, 0, 3]] },
    { normal: [0, 1, 0], corners: [[0, 1, 0], [0, 1, 3], [2, 1, 3], [2, 1, 0]] },
    { normal: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 3], [0, 1, 3], [0, 1, 0]] },
    { normal: [1, 0, 0], corners: [[2, 0, 0], [2, 1, 0], [2, 1, 3], [2, 0, 3]] },
    { normal: [0, 0, -1], corners: [[0, 0, 0], [0, 1, 0], [2, 1, 0], [2, 0, 0]] },
    { normal: [0, 0, 1], corners: [[0, 0, 3], [2, 0, 3], [2, 1, 3], [0, 1, 3]] },
  ].slice(0, open ? 5 : 6);
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  sides.forEach((side, index) => {
    side.corners.forEach((corner) => {
      positions.push(...corner);
      normals.push(...side.normal);
    });
    indices.push(index * 4, index * 4 + 1, index * 4 + 2, index * 4, index * 4 + 2, index * 4 + 3);
  });
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), indices: Uint32Array.from(indices), vertexCount: sides.length * 4, triangleCount: sides.length * 2 };
}

describe("the open edges of a triangle list", () => {
  it("are none on a closed body, and the same as with text keys", () => {
    const whole = soup(torus(24, 12));
    expect(positionsBoundaryEdges(whole)).toEqual([]);
    expect(boundaryEdgesWithTexts(whole)).toEqual([]);
  });

  it("are the same edges in the same order, with the same middles, for open, doubled and broken lists", () => {
    const next = random(5);
    for (let round = 0; round < 300; round += 1) {
      const base = torus(5 + Math.floor(next() * 6), 4 + Math.floor(next() * 5));
      const list = soup(base, round % 3 === 0 ? 0 : Math.floor(next() * 6));
      // A triangle with two corners on one point (#2195), a fin on an edge, corners a hair apart, a list cut short.
      if (round % 5 === 0) list.push(list[0], list[1], list[2], list[0], list[1], list[2], list[3], list[4], list[5]);
      if (round % 7 === 0) list.push(list[0], list[1], list[2], list[3], list[4], list[5], next() * 50, next() * 50, next() * 50);
      if (round % 11 === 0) for (let i = 0; i < 9; i += 1) list[i] += (next() - 0.5) * 0.0006;
      if (round % 13 === 0) list.push(1, 2);
      if (round % 17 === 0) list[0] = -0;
      expect(positionsBoundaryEdges(list), `round ${round}`).toEqual(boundaryEdgesWithTexts(list));
    }
  });

  it("takes a typed list as well as a plain one", () => {
    const list = soup(torus(8, 6), 3);
    expect(positionsBoundaryEdges(Float64Array.from(list))).toEqual(boundaryEdgesWithTexts(list));
  });
});

describe("a kernel mesh that is whole", () => {
  it("comes back as it is: a torus of shared corners and a box with corners of its own on every face", () => {
    const ring = torus(24, 12);
    expect(closeFlatMeshGaps(ring)).toBe(ring);
    const closed = box(false);
    expect(closeFlatMeshGaps(closed)).toBe(closed);
  });

  it("still gets its flat opening capped", () => {
    const open = box(true);
    const capped = closeFlatMeshGaps(open);
    expect(capped).not.toBe(open);
    expect(capped.triangleCount).toBeGreaterThan(open.triangleCount);
    // The cap closes it: no edge is left to one triangle alone.
    expect(positionsBoundaryEdges(soup(capped))).toEqual([]);
  });

  it("is not taken for whole with a triangle missing or a fin on an edge, and stays whole with a triangle without area", () => {
    const ring = torus(12, 8);
    // A triangle missing: its rim is flat, so it is capped, which it would not be if the mesh counted as whole.
    const missing = { ...ring, indices: ring.indices.slice(3), triangleCount: ring.triangleCount - 1 };
    expect(positionsBoundaryEdges(soup(missing)).length).toBe(3);
    const mended = closeFlatMeshGaps(missing);
    expect(mended).not.toBe(missing);
    expect(positionsBoundaryEdges(soup(mended))).toEqual([]);
    // A third triangle on an edge: left alone, as before.
    const fin = { ...ring, positions: Float32Array.from([...ring.positions, 30, 30, 30]), normals: Float32Array.from([...ring.normals, 0, 1, 0]), indices: Uint32Array.from([...ring.indices, ring.indices[0], ring.indices[1], ring.vertexCount]), vertexCount: ring.vertexCount + 1, triangleCount: ring.triangleCount + 1 };
    expect(closeFlatMeshGaps(fin).triangleCount).toBe(fin.triangleCount);
    // A triangle with two corners on one point added to a whole mesh changes nothing about it being whole.
    const dot = { ...ring, indices: Uint32Array.from([...ring.indices, 0, 0, 1]), triangleCount: ring.triangleCount + 1 };
    expect(closeFlatMeshGaps(dot)).toBe(dot);
  });
});
