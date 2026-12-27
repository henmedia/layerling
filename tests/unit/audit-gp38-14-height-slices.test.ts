import { describe, expect, it } from "vitest";
import { countSlicedFacesForTwist, sliceMeshAtHeights } from "@/lib/heightSlices";

type Vec3 = [number, number, number];
type Face = [number, number, number];

function checkClosed(vertices: readonly Vec3[], faces: readonly Face[]) {
  const key = (v: Vec3) => `${Math.round(v[0] * 1e6)},${Math.round(v[1] * 1e6)},${Math.round(v[2] * 1e6)}`;
  const counts = new Map<string, number>();
  let degenerate = 0;
  for (const [a, b, c] of faces) {
    const ka = key(vertices[a]), kb = key(vertices[b]), kc = key(vertices[c]);
    if (ka === kb || kb === kc || ka === kc) {
      degenerate += 1;
      continue;
    }
    for (const [u, v] of [[ka, kb], [kb, kc], [kc, ka]]) {
      const id = `${u}>${v}`;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  let unpaired = 0;
  for (const [id, cnt] of counts) {
    const [u, v] = id.split(">");
    if (cnt !== 1 || counts.get(`${v}>${u}`) !== 1) unpaired += 1;
  }
  return { degenerate, unpaired };
}

describe("Audit gp38-14: sliceMeshAtHeights avoids T-junctions and zero-area triangles", () => {
  const eps = 5e-10;
  const vertices: Vec3[] = [
    [0, 0, 0], [2000, 0, 0], [2000, 1 + eps, 0], [2000, 2, 0], [0, 2, 0],
    [0, 0, 10], [2000, 0, 10], [2000, 2, 10], [0, 2, 10],
  ];
  const faces: Face[] = [
    [0, 2, 1], [0, 4, 2], [2, 4, 3],
    [5, 6, 7], [5, 7, 8],
    [0, 1, 6], [0, 6, 5],
    [4, 8, 7], [4, 7, 3],
    [0, 5, 8], [0, 8, 4],
    [1, 2, 6], [2, 7, 6], [2, 3, 7],
  ];

  it("keeps manifold edge pairing when a vertex lies between 1e-12 and 1e-9 above a cut level", () => {
    expect(checkClosed(vertices, faces)).toEqual({ degenerate: 0, unpaired: 0 });
    const sliced = sliceMeshAtHeights(vertices, faces, [1.0]);
    expect(checkClosed(sliced.vertices, sliced.faces)).toEqual({ degenerate: 0, unpaired: 0 });
  });

  it("drops zero-area triangles on non-indexed input when a cut snaps onto a duplicate vertex", () => {
    const nonIdxVerts: Vec3[] = [];
    const nonIdxFaces: Face[] = [];
    for (const [a, b, c] of faces) {
      const base = nonIdxVerts.length;
      nonIdxVerts.push(vertices[a], vertices[b], vertices[c]);
      nonIdxFaces.push([base, base + 1, base + 2]);
    }
    const sliced = sliceMeshAtHeights(nonIdxVerts, nonIdxFaces, [1.0 - 1e-8]);
    expect(checkClosed(sliced.vertices, sliced.faces)).toEqual({ degenerate: 0, unpaired: 0 });
  });

  it("matches countSlicedFacesForTwist with sliceMeshAtHeights when a vertex sits near a band height", () => {
    const flat = new Float64Array(faces.length * 9);
    faces.forEach((f, fi) => f.forEach((vi, ci) => flat.set(vertices[vi], fi * 9 + ci * 3)));
    // twist = 5 deg -> 2 bands -> single cut level at y = 1.0 (midpoint of [0, 2]).
    const sliced = sliceMeshAtHeights(vertices, faces, [1.0]);
    expect(countSlicedFacesForTwist(flat, 1, 1, 1, 0, 2, 5)).toBe(sliced.faces.length);
  });
});
