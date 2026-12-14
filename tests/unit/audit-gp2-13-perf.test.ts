import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { overhangArea } from "@/lib/overhang";
import { planeCrossingSegments } from "@/lib/splitCutLine";
import { splitFitPlan } from "@/lib/splitFit";
import { creaseSides, type SurfaceMesh } from "@/lib/surfaceTextureMesh";
import { barkValue } from "@/lib/surfaceTextureWood";

function makeSphereMesh(widthSegments: number, heightSegments: number) {
  const geo = new THREE.SphereGeometry(50, widthSegments, heightSegments);
  const mesh = new THREE.Mesh(geo);
  mesh.position.set(12, -5, 8);
  mesh.rotation.set(0.3, 0.7, -0.2);
  mesh.scale.set(1.2, 0.9, 1.1);
  mesh.updateMatrixWorld(true);
  return mesh;
}

describe("audit gp2-13: perf & identical-result checks", () => {
  it("planeCrossingSegments produces identical crossings after local-space pre-culling", () => {
    const mesh = makeSphereMesh(250, 240);
    const origin: [number, number, number] = [12, -5, 8];
    const normal: [number, number, number] = [0.6, 0.8, 0];
    const pts = planeCrossingSegments([mesh], origin, normal);
    let sum = 0;
    for (let i = 0; i < pts.length; i += 1) sum += pts[i];
    expect(pts.length).toBe(4320);
    expect(sum).toBeCloseTo(7458.798337, 5);
    mesh.geometry.dispose();
  });

  it("splitFitPlan produces identical plan with multi-axis splitFrame cache", () => {
    const points: [number, number, number][] = [];
    for (let i = 0; i < 20_000; i += 1) {
      points.push([(i % 500) * 0.7, ((i / 500) | 0) * 0.6, ((i * 7) % 100) * 0.5]);
    }
    const bed = { width: 250, depth: 210, height: 210, round: false };
    const plan = splitFitPlan(points, bed, 10, 5);
    expect(plan?.status).toBe("ready");
    expect(plan?.total).toBeGreaterThan(1);
  });

  it("overhangArea skips visibleShare on non-overhanging downward faces with identical area and steepest", () => {
    const geo = new THREE.SphereGeometry(20, 100, 100);
    const pos = geo.getAttribute("position");
    const idx = geo.index!;
    const vertices: [number, number, number][] = [];
    for (let i = 0; i < pos.count; i += 1) vertices.push([pos.getX(i), pos.getY(i) + 25, pos.getZ(i)]);
    const faces: [number, number, number][] = [];
    for (let i = 0; i < idx.count; i += 3) faces.push([idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)]);
    let calls = 0;
    const res = overhangArea(vertices, faces, 45, 0, 0, Infinity, () => {
      calls += 1;
      return 1;
    });
    expect(calls).toBeLessThan(5500);
    expect(res.areaMm2).toBeCloseTo(735.6419, 3);
    expect(res.steepestDegrees).toBeCloseTo(89.0996, 3);
    geo.dispose();
  });

  it("creaseSides produces identical crease map with sharp-vertex pre-filter", () => {
    const baseVerts = new Float64Array([
      0, 0, 0, 20, 0, 0, 20, 20, 0, 0, 20, 0,
      0, 0, 20, 20, 0, 20, 20, 20, 20, 0, 20, 20,
    ]);
    const baseIdx = new Uint32Array([
      0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7,
      0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6,
      0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5,
    ]);
    const N = 40;
    const verts: number[] = [];
    const indices: number[] = [];
    const parents: number[] = [];
    for (let i = 0; i <= N; i += 1) verts.push((20 * i) / N, 0, 0);
    const grid1 = (i: number, j: number) => (j === 0 ? i : (N + 1) + (j - 1) * (N + 1) + i);
    for (let j = 1; j <= N; j += 1) for (let i = 0; i <= N; i += 1) verts.push((20 * i) / N, (20 * j) / N, 0);
    for (let j = 0; j < N; j += 1) {
      for (let i = 0; i < N; i += 1) {
        indices.push(grid1(i, j), grid1(i + 1, j + 1), grid1(i + 1, j));
        parents.push(0);
        indices.push(grid1(i, j), grid1(i, j + 1), grid1(i + 1, j + 1));
        parents.push(0);
      }
    }
    const base2 = verts.length / 3;
    const grid2 = (i: number, j: number) => (j === 0 ? i : base2 + (j - 1) * (N + 1) + i);
    for (let j = 1; j <= N; j += 1) for (let i = 0; i <= N; i += 1) verts.push((20 * i) / N, 0, (20 * j) / N);
    for (let j = 0; j < N; j += 1) {
      for (let i = 0; i < N; i += 1) {
        indices.push(grid2(i, j), grid2(i + 1, j), grid2(i + 1, j + 1));
        parents.push(4);
        indices.push(grid2(i, j), grid2(i + 1, j + 1), grid2(i, j + 1));
        parents.push(4);
      }
    }
    const mesh: SurfaceMesh = {
      vertices: new Float64Array(verts),
      indices: new Uint32Array(indices),
      parents: new Int32Array(parents),
    };
    const sides = creaseSides({ vertices: baseVerts, indices: baseIdx }, mesh, 30);
    let sum = 0;
    for (const arr of sides.values()) for (let i = 0; i < arr.length; i += 1) sum += arr[i];
    expect(sides.size).toBe(N + 1);
    expect(sum).toBeCloseTo(-2 * (N + 1), 6);
  });

  it("barkValue('birch') produces bit-identical output when fbm2 is gated by dv < half", () => {
    let sum = 0;
    for (let i = 0; i < 200_000; i += 1) {
      sum += barkValue("birch", (i % 500) * 0.2, ((i / 500) | 0) * 0.2, 6, 100, 17);
    }
    expect(sum).toBeCloseTo(19677.142641, 5);
  });
});
