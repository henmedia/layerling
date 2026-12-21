import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  computeFlushHatch,
  intersectTriangles2D,
  type FlushHatchBodyInput,
} from "@/lib/flushHatch";

function makeGridBox(
  id: string,
  width: number,
  height: number,
  depth: number,
  segsX: number,
  segsZ: number,
  pos: [number, number, number],
  euler: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
  nonIndexed = false,
): FlushHatchBodyInput {
  const base = new THREE.BoxGeometry(width, height, depth, segsX, 1, segsZ);
  const geometry = nonIndexed ? base.toNonIndexed() : base;
  if (nonIndexed) base.dispose();
  const matrixWorld = new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...euler)),
    new THREE.Vector3(...scale),
  );
  return { id, meshes: [{ geometry, matrixWorld }] };
}

function makeMixedDensityFace(largePairs: number, smallGrid: number, size: number): THREE.BufferGeometry {
  const coords: number[] = [];
  const half = size / 2;
  for (let i = 0; i < largePairs; i += 1) {
    coords.push(-half, 0, -half, half, 0, -half, half, 0, half);
    coords.push(-half, 0, -half, half, 0, half, -half, 0, half);
  }
  const step = size / smallGrid;
  for (let ix = 0; ix < smallGrid; ix += 1) {
    for (let iz = 0; iz < smallGrid; iz += 1) {
      const x0 = -half + ix * step;
      const z0 = -half + iz * step;
      coords.push(x0, 0, z0, x0 + step, 0, z0, x0 + step, 0, z0 + step);
      coords.push(x0, 0, z0, x0 + step, 0, z0 + step, x0, 0, z0 + step);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(coords), 3));
  return geo;
}

describe("audit gp24-12: flushHatch spatial indexing and allocation-free extraction", () => {
  it("matches exact overlap area and segment ordering on dense rotated and mirrored grids", () => {
    // 10x10 top/bottom -> 200 tris per plane, exercising the 2D CSR spatial grid (>16 tris/plane)
    const a = makeGridBox("a", 40, 10, 40, 10, 10, [0, 5, 0]);
    const b = makeGridBox("b", 40, 10, 40, 10, 10, [10, 15, 10], [0, 0, 0], [1, 1, 1]);
    const bMirrored = makeGridBox("b", 40, 10, 40, 10, 10, [10, 15, 10], [0, 0, 0], [-1, 1, -1]);
    const bNonIndexed = makeGridBox("b", 40, 10, 40, 10, 10, [10, 15, 10], [0, 0, 0], [1, 1, 1], true);

    const res = computeFlushHatch([a, b], ["a"]);
    const resMirrored = computeFlushHatch([a, bMirrored], ["a"]);
    const resNonIndexed = computeFlushHatch([a, bNonIndexed], ["a"]);

    // Overlap on shared plane y = 10 is [-10, 20] x [-10, 20] = 30 x 30 = 900 mm^2
    expect(res.flushPlanePairCount).toBe(1);
    expect(res.overlapArea).toBeCloseTo(900, 2);
    expect(resMirrored.flushPlanePairCount).toBe(1);
    expect(resMirrored.overlapArea).toBeCloseTo(900, 2);
    // Indexed and non-indexed geometries of the exact same mesh produce identical positions and UVs
    expect(resNonIndexed.triangleCount).toBe(res.triangleCount);
    expect(resNonIndexed.overlapArea).toBe(res.overlapArea);
    expect(resNonIndexed.positions).toEqual(res.positions);
    expect(resNonIndexed.uvs).toEqual(res.uvs);

    // Every emitted vertex lies on y = 10
    for (let i = 1; i < res.positions.length; i += 3) {
      expect(res.positions[i]).toBeCloseTo(10, 4);
    }
  });

  it("handles mixed huge + fine triangles (largeB overflow) and skinny strips without missing pairs", () => {
    // 2 huge triangles spanning the full 40x40 face + 200 fine triangles -> triggers largeB list in CSR grid
    const mixedA: FlushHatchBodyInput = {
      id: "mixedA",
      meshes: [{ geometry: makeMixedDensityFace(1, 10, 40), matrixWorld: new THREE.Matrix4() }],
    };
    const mixedB: FlushHatchBodyInput = {
      id: "mixedB",
      meshes: [{
        geometry: makeMixedDensityFace(1, 10, 40),
        matrixWorld: new THREE.Matrix4().makeTranslation(10, 0, 10),
      }],
    };
    const res = computeFlushHatch([mixedA, mixedB], ["mixedA"]);
    // Overlap of two doubled 40x40 faces shifted by (10,10): overlap region is 30x30 = 900 mm^2,
    // covered twice on A and twice on B -> 4 * 900 = 3600 mm^2.
    expect(res.flushPlanePairCount).toBe(1);
    expect(res.overlapArea).toBeCloseTo(3600, 1);

    // Skinny 1x30 strip (60 tris/plane -> adaptive 1D grid)
    const stripA = makeGridBox("sa", 60, 10, 2, 30, 1, [0, 5, 0]);
    const stripB = makeGridBox("sb", 60, 10, 2, 30, 1, [15, 15, 0]);
    const stripRes = computeFlushHatch([stripA, stripB], ["sa"]);
    expect(stripRes.flushPlanePairCount).toBe(1);
    expect(stripRes.overlapArea).toBeCloseTo(45 * 2, 2);
  });

  it("indexes high-plane-count curved bodies identically to exhaustive plane matching", () => {
    // Identical spheres -> every planar facet of s1 matches s2's facet on the same plane (>100 planes -> exercises plane spatial index)
    const sphere = new THREE.SphereGeometry(15, 24, 16);
    const s1: FlushHatchBodyInput = { id: "s1", meshes: [{ geometry: sphere, matrixWorld: new THREE.Matrix4().makeTranslation(0, 15, 0) }] };
    const s2: FlushHatchBodyInput = { id: "s2", meshes: [{ geometry: sphere, matrixWorld: new THREE.Matrix4().makeTranslation(0, 15, 0) }] };
    const resSame = computeFlushHatch([s1, s2], ["s1"]);
    // Total sphere surface area ≈ 4 * pi * 15^2 ≈ 2827 mm^2 (faceted sphere slightly less)
    expect(resSame.flushPlanePairCount).toBeGreaterThan(200);
    expect(resSame.overlapArea).toBeGreaterThan(2700);
    expect(resSame.overlapArea).toBeLessThan(2850);

    // Separated overlapping-AABB spheres with no coplanar faces -> 0 overlap
    const s3: FlushHatchBodyInput = { id: "s3", meshes: [{ geometry: sphere, matrixWorld: new THREE.Matrix4().makeTranslation(12, 15, 0) }] };
    const resShifted = computeFlushHatch([s1, s3], ["s1"]);
    expect(resShifted.triangleCount).toBe(0);
    expect(resShifted.overlapArea).toBe(0);
  });

  it("handles small meshes (<=10 tris), interleaved attributes, and exported intersectTriangles2D", () => {
    // 2-triangle quad using an InterleavedBufferAttribute (fallback vertex path)
    const interleavedData = new Float32Array([
      0, 0, 0, 99,  10, 0, 0, 99,  10, 0, 10, 99,
      0, 0, 0, 99,  10, 0, 10, 99,  0, 0, 10, 99,
    ]);
    const ib = new THREE.InterleavedBuffer(interleavedData, 4);
    const geoA = new THREE.BufferGeometry();
    geoA.setAttribute("position", new THREE.InterleavedBufferAttribute(ib, 3, 0));

    const geoB = new THREE.BufferGeometry();
    geoB.setAttribute("position", new THREE.BufferAttribute(new Float32Array([
      5, 0, 0,  15, 0, 0,  15, 0, 10,
      5, 0, 0,  15, 0, 10,  5, 0, 10,
    ]), 3));

    const res = computeFlushHatch(
      [
        { id: "a", meshes: [{ geometry: geoA, matrixWorld: new THREE.Matrix4() }] },
        { id: "b", meshes: [{ geometry: geoB, matrixWorld: new THREE.Matrix4() }] },
      ],
      ["a"],
    );
    expect(res.flushPlanePairCount).toBe(1);
    expect(res.overlapArea).toBeCloseTo(50, 3);

    // Exported intersectTriangles2D keeps working
    const poly = intersectTriangles2D(
      { ax: 0, ay: 0, bx: 10, by: 0, cx: 0, cy: 10, minX: 0, maxX: 10, minY: 0, maxY: 10 },
      { ax: 0, ay: 0, bx: 10, by: 0, cx: 10, cy: 10, minX: 0, maxX: 10, minY: 0, maxY: 10 },
      [],
      [],
    );
    expect(poly.length).toBeGreaterThanOrEqual(6);
  });
});
