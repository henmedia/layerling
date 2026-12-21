import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { computeFlushHatch, type FlushHatchBodyInput } from "@/lib/flushHatch";

/** Creates a single-mesh body from raw world-space triangle coordinates. */
function rawTrianglesBody(id: string, coords: number[]): FlushHatchBodyInput {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(coords), 3));
  return { id, meshes: [{ geometry, matrixWorld: new THREE.Matrix4() }] };
}

/** Builds a 2D rectangle [uMin,uMax] x [vMin,vMax] embedded on the plane n . p = d. */
function quadCoordsOnPlane(
  nx: number, ny: number, nz: number, d: number,
  uMin: number, uMax: number, vMin: number, vMax: number,
): number[] {
  const n = new THREE.Vector3(nx, ny, nz).normalize();
  const ref = Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(ref, n).normalize();
  const v = new THREE.Vector3().crossVectors(n, u);
  const pt = (uu: number, vv: number) => [
    n.x * d + u.x * uu + v.x * vv,
    n.y * d + u.y * uu + v.y * vv,
    n.z * d + u.z * uu + v.z * vv,
  ];
  const p00 = pt(uMin, vMin);
  const p10 = pt(uMax, vMin);
  const p11 = pt(uMax, vMax);
  const p01 = pt(uMin, vMax);
  return [...p00, ...p10, ...p11, ...p00, ...p11, ...p01];
}

function boxBody(id: string, width: number, height: number, depth: number, pos: [number, number, number]): FlushHatchBodyInput {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const matrixWorld = new THREE.Matrix4().makeTranslation(...pos);
  return { id, meshes: [{ geometry, matrixWorld }] };
}

describe("audit gp24-01: flushHatch plane bucket and sign-boundary grouping", () => {
  it("merges coplanar triangles that straddle a d-bucket boundary (10.0249 vs 10.0251 mm)", () => {
    // distBucketSize = 0.05 -> boundary at 10.025 (200.5 * 0.05). Difference 0.0002 mm << distTol (0.01 mm).
    const halfLeft = quadCoordsOnPlane(0, 1, 0, 10.0249, -10, 0, -10, 10);
    const halfRight = quadCoordsOnPlane(0, 1, 0, 10.0251, 0, 10, -10, 10);
    const a = rawTrianglesBody("a", [...halfLeft, ...halfRight]);
    const b = rawTrianglesBody("b", quadCoordsOnPlane(0, 1, 0, 10.025, -10, 10, -10, 10));

    const res = computeFlushHatch([a, b], ["a"]);
    expect(res.flushPlanePairCount).toBe(1);
    expect(res.overlapArea).toBeCloseTo(400, 1);
  });

  it("merges coplanar triangles that straddle a normal-bucket boundary (nx = 0.0249 vs 0.0251)", () => {
    // normalBucketScale = 20 -> boundary at nx = 0.025 (0.5 / 20). Angle ~0.011 deg << 1.15 deg.
    const n1x = 0.0249;
    const n1y = Math.sqrt(1 - n1x * n1x);
    const n2x = 0.0251;
    const n2y = Math.sqrt(1 - n2x * n2x);
    const nx = 0.025;
    const ny = Math.sqrt(1 - nx * nx);
    // All pass through origin (d = 0) so plane offset stays well within distTol across [-5, 5].
    const a = rawTrianglesBody("a", [
      ...quadCoordsOnPlane(n1x, n1y, 0, 0, -5, 0, -5, 5),
      ...quadCoordsOnPlane(n2x, n2y, 0, 0, 0, 5, -5, 5),
    ]);
    const b = rawTrianglesBody("b", quadCoordsOnPlane(nx, ny, 0, 0, -5, 5, -5, 5));

    const res = computeFlushHatch([a, b], ["a"]);
    expect(res.flushPlanePairCount).toBe(1);
    expect(res.overlapArea).toBeCloseTo(100, 1);
  });

  it("merges horizontal coplanar triangles wobbling across nx = +-1.5e-4 without splitting or flipping hatch UV direction", () => {
    // Two halves of a horizontal top face at y = 10 with tiny +-1.5e-4 tilt in nx (0.017 deg apart).
    const eps = 1.5e-4;
    const ny = Math.sqrt(1 - eps * eps);
    // Anchor both planes through (0, 10, 0): d = ny * 10.
    const d = ny * 10;
    const left = quadCoordsOnPlane(eps, ny, 0, d, 0, 10, -10, 0);
    const right = quadCoordsOnPlane(-eps, ny, 0, d, 0, 10, 0, 10);
    const a = rawTrianglesBody("a", [...left, ...right]);
    const b = boxBody("b", 20, 10, 20, [0, 5, 0]);

    const res = computeFlushHatch([a, b], ["a"]);
    expect(res.flushPlanePairCount).toBe(1);
    expect(res.overlapArea).toBeCloseTo(200, 1);

    // Every emitted triangle must have consistent hatch diagonal orientation (du/dz > 0 on horizontal y=10 face).
    // For N = (0, +1, 0), U = (0, 0, +1) so u === z; a flipped N = (0, -1, 0) yields u === -z (90-deg crossed stripes).
    for (let i = 0; i < res.triangleCount * 3; i += 1) {
      const z = res.positions[i * 3 + 2];
      const u = res.uvs[i * 2];
      if (Math.abs(z) > 1) {
        expect(Math.sign(u)).toBe(Math.sign(z));
      }
    }
  });

  it("merges coplanar triangles across a 45-degree diagonal seam with non-zero d (|nx| ~= |ny| with opposite signs)", () => {
    const a1 = Math.PI / 4 + 3e-4;
    const a2 = Math.PI / 4 - 3e-4;
    const n1x = Math.cos(a1), n1y = -Math.sin(a1);
    const n2x = Math.cos(a2), n2y = -Math.sin(a2);
    const nx = Math.SQRT1_2, ny = -Math.SQRT1_2;
    const center = new THREE.Vector3(nx * 10, ny * 10, 0);
    const d1 = n1x * center.x + n1y * center.y;
    const d2 = n2x * center.x + n2y * center.y;
    const a = rawTrianglesBody("a", [
      ...quadCoordsOnPlane(n1x, n1y, 0, d1, -5, 0, -5, 5),
      ...quadCoordsOnPlane(n2x, n2y, 0, d2, 0, 5, -5, 5),
    ]);
    const b = rawTrianglesBody("b", quadCoordsOnPlane(nx, ny, 0, 10, -5, 5, -5, 5));

    const res = computeFlushHatch([a, b], ["a"]);
    expect(res.flushPlanePairCount).toBe(1);
    expect(res.overlapArea).toBeCloseTo(100, 1);
  });

  it("merges 100 random oblique coplanar split quads with small normal/d perturbations into a single plane pair and preserves standard boxes", () => {
    let seed = 24012026;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };

    for (let k = 0; k < 100; k += 1) {
      const n = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize();
      const d = (rand() * 2 - 1) * 40;
      const perturb = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize();
      const n1 = n.clone().addScaledVector(perturb, 1.5e-4).normalize();
      const n2 = n.clone().addScaledVector(perturb, -1.5e-4).normalize();
      // Anchor perturbations through the face center n*d so d variation stays <= 0.002 mm << distTol.
      const center = n.clone().multiplyScalar(d);
      const d1 = n1.dot(center) - 0.001;
      const d2 = n2.dot(center) + 0.001;

      const bodyA = rawTrianglesBody("a", [
        ...quadCoordsOnPlane(n1.x, n1.y, n1.z, d1, -4, 0, -4, 4),
        ...quadCoordsOnPlane(n2.x, n2.y, n2.z, d2, 0, 4, -4, 4),
      ]);
      const bodyB = rawTrianglesBody("b", quadCoordsOnPlane(n.x, n.y, n.z, d, -4, 4, -4, 4));
      const res = computeFlushHatch([bodyA, bodyB], ["a"]);
      expect(res.flushPlanePairCount).toBe(1);
      expect(res.overlapArea).toBeCloseTo(64, 0);
    }

    // Standard axis-aligned case that the old code handled still produces identical results.
    const boxA = boxBody("a", 20, 10, 20, [0, 5, 0]);
    const boxB = boxBody("b", 10, 10, 10, [0, 5, 0]);
    const std = computeFlushHatch([boxA, boxB], ["a"]);
    expect(std.flushPlanePairCount).toBe(2);
    expect(std.overlapArea).toBeCloseTo(200, 1);
  });
});
