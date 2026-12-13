import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { fitCircle3D, symmetricEigen, type V3 } from "@/lib/meshSurfaceFit";
import { freeformShare, segmentMesh, summarizeSegmentation, weldMesh } from "@/lib/meshSurfaceSegments";

function soup(geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  return Array.from(flat.getAttribute("position").array as ArrayLike<number>);
}

describe("meshSurfaceFit and meshSurfaceSegments equivalence (audit gp-14)", () => {
  it("computes accurate symmetric 3x3 eigenpairs without mutating input", () => {
    const m = [
      [4, 1, -2],
      [1, 3, 0],
      [-2, 0, 5],
    ];
    const snapshot = m.map((r) => r.slice());
    const { values, vectors } = symmetricEigen(m);
    expect(m).toEqual(snapshot);
    expect(values[0]).toBeLessThanOrEqual(values[1]);
    expect(values[1]).toBeLessThanOrEqual(values[2]);
    for (let i = 0; i < 3; i += 1) {
      const v = vectors[i];
      const mv: V3 = [
        m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
        m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
        m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
      ];
      expect(mv[0]).toBeCloseTo(values[i] * v[0], 10);
      expect(mv[1]).toBeCloseTo(values[i] * v[1], 10);
      expect(mv[2]).toBeCloseTo(values[i] * v[2], 10);
    }
  });

  it("fits a tilted 3D circle accurately", () => {
    const pts: V3[] = [];
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      const x = Math.cos(a) * 12;
      const y = Math.sin(a) * 12;
      // Tilt 45 deg around X and shift by (3, -2, 5)
      pts.push([3 + x, -2 + y * Math.SQRT1_2, 5 + y * Math.SQRT1_2]);
    }
    const fit = fitCircle3D(pts);
    expect(fit).not.toBeNull();
    expect(fit!.radius).toBeCloseTo(12, 8);
    expect(fit!.center[0]).toBeCloseTo(3, 8);
    expect(fit!.center[1]).toBeCloseTo(-2, 8);
    expect(fit!.center[2]).toBeCloseTo(5, 8);
    expect(fit!.error).toBeLessThan(1e-8);
  });

  it("preserves exact segmentMesh results on TorusKnot and Torus", () => {
    const knotSeg = segmentMesh(weldMesh(soup(new THREE.TorusKnotGeometry(10, 3, 96, 12))))!;
    const torusSeg = segmentMesh(weldMesh(soup(new THREE.TorusGeometry(20, 5, 24, 64))))!;

    const knotSummary = summarizeSegmentation(knotSeg);
    expect(knotSummary.plane).toBe(0);
    expect(knotSummary.cylinder).toBe(107);
    expect(knotSummary.cone).toBe(0);
    expect(knotSummary.sphere).toBe(0);
    expect(knotSummary.torus).toBe(0);
    expect(knotSummary.facets).toBe(1323);
    expect(knotSummary.facetArea).toBeCloseTo(1557.5411380496387, 10);
    expect(knotSummary.area).toBeCloseTo(2962.9544419582317, 10);
    expect(freeformShare(knotSeg)).toBeCloseTo(0.5269886336188738, 12);

    const torusSummary = summarizeSegmentation(torusSeg);
    expect(torusSummary).toMatchObject({ plane: 0, cylinder: 0, cone: 0, sphere: 0, torus: 1, facets: 0 });
    expect(torusSummary.area).toBeCloseTo(3932.6269155770633, 10);
  });
});
