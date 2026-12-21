import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { computeFlushHatch, intersectTriangles2D, type FlushHatchBodyInput } from "@/lib/flushHatch";

function tri2D(ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
  return {
    ax, ay, bx, by, cx, cy,
    minX: Math.min(ax, bx, cx),
    maxX: Math.max(ax, bx, cx),
    minY: Math.min(ay, by, cy),
    maxY: Math.max(ay, by, cy),
  };
}

function polyArea(poly: readonly number[]) {
  const n = poly.length >> 1;
  if (n < 3) return 0;
  let s = 0;
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    s += poly[i * 2] * poly[j * 2 + 1] - poly[j * 2] * poly[i * 2 + 1];
  }
  return Math.abs(s) * 0.5;
}

describe("audit gp24-01: clipPolygonByHalfPlane out-of-segment extrapolation", () => {
  it("never extrapolates vertices outside the clipped triangle when both endpoints sit slightly negative near -1e-9", () => {
    const bufA: number[] = [];
    const bufB: number[] = [];
    // Edge 3 of b is (0,10)->(0,0), so signed cross product is +10*x (threshold -1e-9 => x >= -1e-10).
    const b = tri2D(0, 0, 10, 0, 0, 10);

    // Case 1: prevIn && !curIn (prevSide = -1.000e-9, curSide = -1.002e-9 -> unclamped t = -500 -> y = +3008).
    const aLeave = tri2D(-1.002e-10, 2, 8, 2, -1.000e-10, 8);
    const polyLeave = intersectTriangles2D(aLeave, b, bufA, bufB);
    expect(polyLeave.length).toBeGreaterThanOrEqual(6);
    for (let i = 0; i < polyLeave.length; i += 2) {
      expect(polyLeave[i]).toBeGreaterThanOrEqual(-1e-6);
      expect(polyLeave[i]).toBeLessThanOrEqual(10 + 1e-6);
      expect(polyLeave[i + 1]).toBeGreaterThanOrEqual(-1e-6);
      expect(polyLeave[i + 1]).toBeLessThanOrEqual(10 + 1e-6);
    }
    // True overlap area of right triangle [0..8] x [2..8] inside b (x+y <= 10): vertices (0,2),(8,2),(0,8) => area 24.
    expect(polyArea(polyLeave)).toBeCloseTo(24, 3);

    // Case 2: !prevIn && curIn (prevSide = -1.002e-9, curSide = -1.000e-9 -> unclamped t = +501 -> y = -2998).
    const aEnter = tri2D(-1.000e-10, 2, 8, 2, -1.002e-10, 8);
    const polyEnter = intersectTriangles2D(aEnter, b, bufA, bufB);
    expect(polyEnter.length).toBeGreaterThanOrEqual(6);
    for (let i = 0; i < polyEnter.length; i += 2) {
      expect(polyEnter[i]).toBeGreaterThanOrEqual(-1e-6);
      expect(polyEnter[i]).toBeLessThanOrEqual(10 + 1e-6);
      expect(polyEnter[i + 1]).toBeGreaterThanOrEqual(-1e-6);
      expect(polyEnter[i + 1]).toBeLessThanOrEqual(10 + 1e-6);
    }
    expect(polyArea(polyEnter)).toBeCloseTo(24, 3);
  });

  it("prevents giant spike triangles in computeFlushHatch when Float64 world transforms place edges within ~1e-10 mm", () => {
    // On plane y = 10, canonical N = (0, 1, 0), U = (0, 0, 1), V = (1, 0, 0) => (u, v) = (z, x).
    // Build triangle B with Edge 3 along u = 0 (z = 0): (u,v) = (0,0), (10,0), (0,10) => (x,y,z) = (0,10,0), (0,10,10), (10,10,0).
    const geoB = new THREE.BufferGeometry();
    geoB.setAttribute("position", new THREE.BufferAttribute(new Float32Array([
      0, 10, 0,
      0, 10, 10,
      10, 10, 0,
    ]), 3));
    const bodyB: FlushHatchBodyInput = { id: "b", meshes: [{ geometry: geoB, matrixWorld: new THREE.Matrix4() }] };

    // Build triangle A locally with u = 0 along edge (0, 2) -> (0, 8), then apply a tiny Float64 Matrix4
    // rotation + translation so u at v=2 is -1.002e-10 and u at v=8 is -1.000e-10.
    const geoA = new THREE.BufferGeometry();
    geoA.setAttribute("position", new THREE.BufferAttribute(new Float32Array([
      2, 10, 0,
      2, 10, 8,
      8, 10, 0,
    ]), 3));
    const angle = (0.002e-10) / 6; // rotates +x toward +z by 0.002e-10 over dx = 6
    const matA = new THREE.Matrix4()
      .makeTranslation(0, 0, -1.002e-10 - 2 * angle)
      .multiply(new THREE.Matrix4().makeRotationY(-angle));
    const bodyA: FlushHatchBodyInput = { id: "a", meshes: [{ geometry: geoA, matrixWorld: matA }] };

    const res = computeFlushHatch([bodyA, bodyB], ["a"]);
    expect(res.triangleCount).toBeGreaterThan(0);
    expect(res.overlapArea).toBeCloseTo(24, 1);
    for (let i = 0; i < res.positions.length; i += 3) {
      expect(res.positions[i]).toBeGreaterThanOrEqual(-1e-4);
      expect(res.positions[i]).toBeLessThanOrEqual(10 + 1e-4);
      expect(res.positions[i + 2]).toBeGreaterThanOrEqual(-1e-4);
      expect(res.positions[i + 2]).toBeLessThanOrEqual(10 + 1e-4);
    }
  });

  it("keeps every clipped vertex inside both triangle bounds across 2,000 random and near-collinear pairs", () => {
    let seed = 90012026;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const makeCCW = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => {
      const cross = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      return cross < 0 ? tri2D(ax, ay, cx, cy, bx, by) : tri2D(ax, ay, bx, by, cx, cy);
    };
    const bufA: number[] = [];
    const bufB: number[] = [];

    for (let k = 0; k < 2000; k += 1) {
      const a = makeCCW(rand() * 20, rand() * 20, rand() * 20, rand() * 20, rand() * 20, rand() * 20);
      const b = makeCCW(rand() * 20, rand() * 20, rand() * 20, rand() * 20, rand() * 20, rand() * 20);
      const poly = intersectTriangles2D(a, b, bufA, bufB);
      if (poly.length < 6) continue;
      const minX = Math.max(a.minX, b.minX) - 1e-5;
      const maxX = Math.min(a.maxX, b.maxX) + 1e-5;
      const minY = Math.max(a.minY, b.minY) - 1e-5;
      const maxY = Math.min(a.maxY, b.maxY) + 1e-5;
      for (let i = 0; i < poly.length; i += 2) {
        expect(poly[i]).toBeGreaterThanOrEqual(minX);
        expect(poly[i]).toBeLessThanOrEqual(maxX);
        expect(poly[i + 1]).toBeGreaterThanOrEqual(minY);
        expect(poly[i + 1]).toBeLessThanOrEqual(maxY);
      }
      const areaA = Math.abs((a.bx - a.ax) * (a.cy - a.ay) - (a.by - a.ay) * (a.cx - a.ax)) * 0.5;
      const areaB = Math.abs((b.bx - b.ax) * (b.cy - b.ay) - (b.by - b.ay) * (b.cx - b.ax)) * 0.5;
      expect(polyArea(poly)).toBeLessThanOrEqual(Math.min(areaA, areaB) + 1e-5);
    }
  });
});
