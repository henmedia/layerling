import { describe, expect, it } from "vitest";
import { pivotSnapCentre } from "@/lib/pivotSnap";
import { facetOfCurvedSurface } from "@/lib/protractor";
import { planarFaceTriangles } from "@/lib/rotationPivot";

/*
 * Round 35, 8: the flat-face search, the pivot's tip search and the curved-facet test read the graph kept for the same
 * world corners (a Float64Array) instead of working out every triangle's normal, area and corners again on each hover;
 * float32 corners take the old way. The answers are the same either way.
 */

type V = [number, number, number];

function soup(tris: V[][]) {
  const out = new Float64Array(tris.length * 9);
  tris.forEach((t, i) => t.forEach((p, c) => out.set(p, i * 9 + c * 3)));
  return out;
}

function cone(r: number, h: number, segs: number): V[][] {
  const out: V[][] = [];
  const p = (j: number): V => [r * Math.cos((2 * Math.PI * j) / segs), 0, r * Math.sin((2 * Math.PI * j) / segs)];
  for (let j = 0; j < segs; j += 1) out.push([p(j), [0, h, 0], p(j + 1)], [[0, 0, 0], p(j + 1), p(j)]);
  return out;
}

function cylinderSide(r: number, h: number, segs: number): V[][] {
  const out: V[][] = [];
  const p = (j: number, y: number): V => [r * Math.cos((2 * Math.PI * j) / segs), y, r * Math.sin((2 * Math.PI * j) / segs)];
  for (let j = 0; j < segs; j += 1) out.push([p(j, 0), p(j + 1, h), p(j + 1, 0)], [p(j, 0), p(j, h), p(j + 1, h)]);
  return out;
}

const box: V[][] = [
  [[0, 0, 0], [10, 0, 0], [10, 0, 10]], [[0, 0, 0], [10, 0, 10], [0, 0, 10]],
  [[0, 5, 0], [10, 5, 10], [10, 5, 0]], [[0, 5, 0], [0, 5, 10], [10, 5, 10]],
];

describe("round 35, 8: pivot and face tests on a kept graph", () => {
  it("a cone's side snaps to its tip, asked twice on the same corners", () => {
    const positions = soup(cone(10, 20, 24));
    expect(pivotSnapCentre(positions, 0)).toEqual({ x: 0, y: 20, z: 0 });
    expect(pivotSnapCentre(positions, 2)).toEqual({ x: 0, y: 20, z: 0 });
  });

  it("a facet of a cylinder's side is curved, a box's top is not; float32 corners answer the same", () => {
    const side = soup(cylinderSide(10, 5, 32));
    const face = planarFaceTriangles(side, 0)!;
    expect(facetOfCurvedSurface(side, face.triangles)).toBe(true);
    expect(facetOfCurvedSurface(new Float32Array(side), face.triangles)).toBe(true);
    const flat = soup(box);
    const top = planarFaceTriangles(flat, 0)!;
    expect(top.triangles).toEqual([0, 1]);
    expect(facetOfCurvedSurface(flat, top.triangles)).toBe(false);
    expect(facetOfCurvedSurface(new Float32Array(flat), top.triangles)).toBe(false);
  });
});
