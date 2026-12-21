import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  fitCircle3D,
  fitCone,
  fitCylinder,
  fitPlane,
  fitSphere,
  fitTorus,
  refine,
  surfaceDistance,
  symmetricEigen,
  unit,
  type V3,
} from "@/lib/meshSurfaceFit";
import { freeformShare, segmentMesh, summarizeSegmentation, weldMesh } from "@/lib/meshSurfaceSegments";

function soup(geometry: THREE.BufferGeometry, scaleVec?: [number, number, number]) {
  if (scaleVec) {
    geometry.scale(scaleVec[0], scaleVec[1], scaleVec[2]);
    if (scaleVec[0] * scaleVec[1] * scaleVec[2] < 0 && geometry.index) {
      const idx = geometry.index.array as Uint16Array | Uint32Array;
      for (let i = 0; i < idx.length; i += 3) {
        const tmp = idx[i + 1];
        idx[i + 1] = idx[i + 2];
        idx[i + 2] = tmp;
      }
    }
  }
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const out = Float32Array.from(flat.getAttribute("position").array as ArrayLike<number>);
  if (flat !== geometry) flat.dispose();
  geometry.dispose();
  return out;
}

describe("audit gp24-10: meshSurfaceFit and meshSurfaceSegments bit-identical speedups", () => {
  it("recovers plane, sphere, cylinder, cone, and torus parameters and exact surfaceDistance", () => {
    const planePts: V3[] = [[0, 0, 5], [10, 0, 5], [0, 10, 5], [10, 10, 5], [5, 5, 5], [2, 8, 5]];
    const plane = fitPlane(planePts);
    expect(Math.abs(plane.normal[2])).toBeCloseTo(1, 12);
    for (const p of planePts) expect(Math.abs(surfaceDistance(plane, p))).toBeLessThan(1e-12);

    const spherePts: V3[] = [];
    for (let i = 0; i < 18; i += 1) {
      const u = (i * 1.1) % (Math.PI * 2);
      const v = 0.3 + ((i * 0.43) % 2.4);
      spherePts.push([3 + 9 * Math.sin(v) * Math.cos(u), -4 + 9 * Math.sin(v) * Math.sin(u), 2 + 9 * Math.cos(v)]);
    }
    const sphere = fitSphere(spherePts, { gate: 0.5, iterations: 15 })!;
    expect(sphere).not.toBeNull();
    expect(sphere.radius).toBeCloseTo(9, 8);
    expect(sphere.center[0]).toBeCloseTo(3, 8);
    expect(sphere.center[1]).toBeCloseTo(-4, 8);
    expect(sphere.center[2]).toBeCloseTo(2, 8);

    const cylPts: V3[] = [], cylNorms: V3[] = [];
    for (let i = 0; i < 20; i += 1) {
      const a = (i / 20) * Math.PI * 1.5;
      const z = (i % 5) * 3 - 6;
      cylPts.push([2 + 7 * Math.cos(a), -1 + 7 * Math.sin(a), z]);
      cylNorms.push([Math.cos(a), Math.sin(a), 0]);
    }
    const cyl = fitCylinder(cylPts, cylNorms, { gate: 0.5, iterations: 15 })!;
    expect(cyl).not.toBeNull();
    expect(cyl.radius).toBeCloseTo(7, 8);
    expect(Math.abs(cyl.axis[2])).toBeCloseTo(1, 8);

    const conePts: V3[] = [], coneNorms: V3[] = [];
    const halfAngle = Math.atan(0.5);
    for (let i = 0; i < 20; i += 1) {
      const a = (i / 20) * Math.PI * 1.6;
      const z = 4 + (i % 5) * 3;
      const r = z * 0.5;
      conePts.push([r * Math.cos(a), r * Math.sin(a), z]);
      coneNorms.push(unit([Math.cos(a), Math.sin(a), -0.5]));
    }
    const cone = fitCone(conePts, coneNorms, { gate: 0.5, iterations: 15 })!;
    expect(cone).not.toBeNull();
    expect(cone.halfAngle).toBeCloseTo(halfAngle, 7);

    const torusPts: V3[] = [], torusNorms: V3[] = [];
    for (let i = 0; i < 24; i += 1) {
      const u = ((i % 6) / 6) * Math.PI * 1.1;
      const v = (Math.floor(i / 6) / 4) * Math.PI * 1.2 + 0.2;
      const rr = 18 + 4 * Math.cos(v);
      torusPts.push([rr * Math.cos(u), rr * Math.sin(u), 4 * Math.sin(v)]);
      torusNorms.push([Math.cos(v) * Math.cos(u), Math.cos(v) * Math.sin(u), Math.sin(v)]);
    }
    const torus = fitTorus(torusPts, torusNorms, { gate: 0.5, iterations: 15 })!;
    expect(torus).not.toBeNull();
    expect(torus.major).toBeCloseTo(18, 6);
    expect(torus.minor).toBeCloseTo(4, 6);

    // Refine preserves cached radial/axial invariance on perturbed starts.
    const refinedTorus = refine({ ...torus, major: 18.08, minor: 3.92 }, torusPts, 20);
    expect(refinedTorus.major).toBeCloseTo(18, 6);
    expect(refinedTorus.minor).toBeCloseTo(4, 6);

    const { values } = symmetricEigen([[4, 1, 0], [1, 3, 0], [0, 0, 2]]);
    expect(values[0]).toBeCloseTo(2, 12);
    expect(fitCircle3D(torusPts.slice(0, 6))).not.toBeNull();
  });

  it("preserves segmentation on small meshes (<=10 tris) and negatively scaled mirrored meshes", () => {
    const tet = segmentMesh(weldMesh(soup(new THREE.TetrahedronGeometry(10))))!;
    expect(summarizeSegmentation(tet)).toMatchObject({ plane: 4, cylinder: 0, cone: 0, sphere: 0, torus: 0, facets: 0 });

    const oct = segmentMesh(weldMesh(soup(new THREE.OctahedronGeometry(10))))!;
    expect(summarizeSegmentation(oct)).toMatchObject({ plane: 8, cylinder: 0, cone: 0, sphere: 0, torus: 0, facets: 0 });

    const mirroredCyl = segmentMesh(weldMesh(soup(new THREE.CylinderGeometry(10, 10, 25, 32), [-1, -1, -1])))!;
    expect(summarizeSegmentation(mirroredCyl)).toMatchObject({ plane: 2, cylinder: 1, cone: 0, sphere: 0, torus: 0, facets: 0 });

    const mirroredTorus = segmentMesh(weldMesh(soup(new THREE.TorusGeometry(20, 5, 20, 48), [-1, 1, 1])))!;
    expect(summarizeSegmentation(mirroredTorus)).toMatchObject({ plane: 0, cylinder: 0, cone: 0, sphere: 0, torus: 1, facets: 0 });
    expect(freeformShare(mirroredTorus)).toBe(0);
  });
});
