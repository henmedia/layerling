import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { computeFlushHatch, type FlushHatchBodyInput } from "@/lib/flushHatch";

function rawTrianglesBody(id: string, coords: number[]): FlushHatchBodyInput {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(coords), 3));
  return { id, meshes: [{ geometry, matrixWorld: new THREE.Matrix4() }] };
}

function horizontalQuad(y: number, xMin: number, xMax: number, zMin: number, zMax: number): number[] {
  return [
    xMin, y, zMin, xMax, y, zMin, xMax, y, zMax,
    xMin, y, zMin, xMax, y, zMax, xMin, y, zMax,
  ];
}

function boxBody(id: string, width: number, height: number, depth: number, pos: [number, number, number]): FlushHatchBodyInput {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const matrixWorld = new THREE.Matrix4().makeTranslation(...pos);
  return { id, meshes: [{ geometry, matrixWorld }] };
}

describe("audit gp24-01: flushHatch per-body plane extraction tolerance", () => {
  it("does not miss a true flush face or depend on body order when a large body shares the scene", () => {
    // Small stepped body S near origin (own distTol = 0.01 mm):
    // lower step at y=10.00 (x in [-10, 0]) and upper step at y=10.15 (x in [0, 10]), 0.15 mm apart.
    const smallStepped = rawTrianglesBody("S", [
      ...horizontalQuad(10.0, -10, 0, -10, 10),
      ...horizontalQuad(10.15, 0, 10, -10, 10),
      ...horizontalQuad(0.0, -10, 10, -10, 10),
    ]);
    // Huge non-flush body L overlapping S's AABB (y in [1, 5], maxCoord = 2000 -> pair distTol(S, L) = 0.20 mm).
    const largeNonFlush = boxBody("L", 2010, 4, 24, [995, 3, 0]);
    // Small partner C whose top face is exactly flush with S's upper step at y=10.15 (area = 10x20 = 200 mm^2).
    const smallPartner = boxBody("C", 10, 8.15, 20, [5, 6.075, 0]);

    const largeFirst = computeFlushHatch([smallStepped, largeNonFlush, smallPartner], ["S"]);
    const smallFirst = computeFlushHatch([smallStepped, smallPartner, largeNonFlush], ["S"]);

    expect(smallFirst.flushPlanePairCount).toBe(1);
    expect(smallFirst.overlapArea).toBeCloseTo(200, 1);
    // Order [S, L, C] must produce the exact same flush detection as [S, C, L].
    expect(largeFirst.flushPlanePairCount).toBe(1);
    expect(largeFirst.overlapArea).toBeCloseTo(200, 1);
    expect(largeFirst.triangleCount).toBe(smallFirst.triangleCount);
  });

  it("does not falsely hatch a 0.15 mm raised step against a small partner when a large body is paired first", () => {
    const smallStepped = rawTrianglesBody("S", [
      ...horizontalQuad(10.0, -10, 0, -10, 10),
      ...horizontalQuad(10.15, 0, 10, -10, 10),
      ...horizontalQuad(0.0, -10, 10, -10, 10),
    ]);
    const largeNonFlush = boxBody("L", 2010, 4, 24, [995, 3, 0]);
    // Small partner C2 has top face at y=10.00 spanning [-10, 10] x [-10, 10]:
    // only the left half [-10, 0] (200 mm^2) is flush; the right half is 0.15 mm higher (> 0.01 mm tol).
    const smallPartner = boxBody("C2", 20, 8, 20, [0, 6, 0]);

    const largeFirst = computeFlushHatch([smallStepped, largeNonFlush, smallPartner], ["S"]);
    const smallFirst = computeFlushHatch([smallStepped, smallPartner, largeNonFlush], ["S"]);

    expect(smallFirst.overlapArea).toBeCloseTo(200, 1);
    expect(largeFirst.overlapArea).toBeCloseTo(200, 1);
  });

  it("still uses the pair tolerance when comparing a small body against a large body", () => {
    // Large body L spanning x in [-10, 2000], z in [-20, 20], top face at y=10.00 (pair distTol = 0.20 mm).
    // Small body S spanning x in [0, 20], z in [-10, 10], top face at y=10.05 (within pairTol 0.20 mm, outside S's own 0.01 mm).
    const largeBody = boxBody("L", 2010, 10, 40, [995, 5, 0]);
    const smallBody = boxBody("S", 20, 8.05, 20, [10, 6.025, 0]);

    const res = computeFlushHatch([smallBody, largeBody], ["S"]);
    expect(res.flushPlanePairCount).toBe(1);
    expect(res.overlapArea).toBeCloseTo(400, 1);
  });
});
