import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { simplifyTrianglePositions, forgetSimplifySources } from "@/lib/meshSimplify";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import { meshForShape } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";

function geometrySoup(geometry: THREE.BufferGeometry): number[] {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const positions = Array.from(flat.getAttribute("position").array as Float32Array);
  if (flat !== geometry) flat.dispose();
  geometry.dispose();
  return positions;
}

function shapeSoup(assetId: string): number[] {
  const asset = toolbarShapeAssets.find((entry) => entry.id === assetId)!;
  const mesh = meshForShape(makeShapeFromAsset(asset));
  const out: number[] = [];
  for (const [a, b, c] of mesh.faces) {
    out.push(...mesh.vertices[a], ...mesh.vertices[b], ...mesh.vertices[c]);
  }
  return out;
}

describe("meshSimplify keeps closed meshes with floating-point seam jitter closed (GP44-08)", () => {
  it.each([
    ["Layerling sphere", () => shapeSoup("sphere"), false],
    ["Layerling sphere (keepEdges)", () => shapeSoup("sphere"), true],
    ["UV sphere", () => geometrySoup(new THREE.SphereGeometry(15, 32, 24)), false],
    ["Torus", () => geometrySoup(new THREE.TorusGeometry(15, 4, 24, 48)), false],
    ["Cylinder", () => geometrySoup(new THREE.CylinderGeometry(10, 10, 20, 32, 8)), false],
    ["Cylinder (keepEdges)", () => geometrySoup(new THREE.CylinderGeometry(10, 10, 20, 32, 8)), true],
  ])("%s stays watertight after simplification", async (_label, buildSource, keepEdges) => {
    const source = buildSource();
    const before = analyzeTriangleSoup(source);
    expect(before.boundaryEdges).toBe(0);
    expect(before.nonManifoldEdges).toBe(0);

    const target = Math.max(20, Math.floor((source.length / 9) * 0.3));
    const result = await simplifyTrianglePositions(source, target, { keepEdges });
    forgetSimplifySources();

    expect(result.triangleCount).toBe(result.positions.length / 9);
    expect(result.triangleCount).toBeLessThan(source.length / 9);
    const after = analyzeTriangleSoup(result.positions);
    expect(after.boundaryEdges).toBe(0);
    expect(after.nonManifoldEdges).toBe(0);
  });

  it("drops triangles with non-finite coordinates instead of emitting NaN", async () => {
    const source = geometrySoup(new THREE.IcosahedronGeometry(10, 2));
    // Include a non-finite triangle before valid triangles (and at the origin) so its index can never be reused.
    const corrupted = [
      NaN, 0, 0, 0, 0, 0, 0, 1, 0,
      ...source,
      Infinity, 0, 0, 1, 0, 0, 0, 1, 0,
    ];
    for (const keepEdges of [false, true]) {
      const result = await simplifyTrianglePositions(corrupted, 60, { keepEdges });
      expect(result.triangleCount).toBeGreaterThan(0);
      expect(result.positions.every(Number.isFinite)).toBe(true);
    }
    forgetSimplifySources();
  });
});
