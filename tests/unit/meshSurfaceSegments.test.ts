import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { freeformShare, segmentMesh, summarizeSegmentation, weldMesh } from "@/lib/meshSurfaceSegments";

/** A three.js geometry as the triangle soup an STL import holds. */
function soup(geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  return Array.from(flat.getAttribute("position").array as ArrayLike<number>);
}

function segmented(geometry: THREE.BufferGeometry) {
  const seg = segmentMesh(weldMesh(soup(geometry)));
  expect(seg).not.toBeNull();
  return seg!;
}

describe("finding the faces of a mesh", () => {
  it("finds a box's six planes", () => {
    const summary = summarizeSegmentation(segmented(new THREE.BoxGeometry(30, 20, 10, 4, 3, 2)));
    expect(summary).toMatchObject({ plane: 6, cylinder: 0, cone: 0, sphere: 0, torus: 0, facets: 0 });
  });

  it("finds a cylinder's mantle and its two caps", () => {
    const summary = summarizeSegmentation(segmented(new THREE.CylinderGeometry(10, 10, 20, 48, 3)));
    expect(summary).toMatchObject({ plane: 2, cylinder: 1, cone: 0, facets: 0 });
  });

  it("finds a cone's mantle and its base", () => {
    const summary = summarizeSegmentation(segmented(new THREE.CylinderGeometry(4, 10, 20, 48, 3)));
    expect(summary).toMatchObject({ plane: 2, cone: 1, cylinder: 0, facets: 0 });
  });

  it("finds a sphere as one sphere", () => {
    const summary = summarizeSegmentation(segmented(new THREE.SphereGeometry(10, 48, 24)));
    expect(summary).toMatchObject({ sphere: 1, plane: 0, facets: 0 });
  });

  it("finds a ring as one torus", () => {
    const summary = summarizeSegmentation(segmented(new THREE.TorusGeometry(20, 5, 24, 64)));
    expect(summary).toMatchObject({ torus: 1, sphere: 0, cylinder: 0, facets: 0 });
  });

  it("puts a knot down as free-form and a cylinder not", () => {
    expect(freeformShare(segmented(new THREE.TorusKnotGeometry(10, 3, 96, 12)))).toBeGreaterThan(0.5);
    expect(freeformShare(segmented(new THREE.CylinderGeometry(10, 10, 20, 48, 3)))).toBeLessThan(0.05);
  });

  it("gives up on a mesh that is not closed", () => {
    expect(segmentMesh(weldMesh(soup(new THREE.CylinderGeometry(10, 10, 20, 48, 3, true))))).toBeNull();
  });

  it("absorbs horizontal chord-sliver islands inside a cylinder wall (Discussion #2709)", () => {
    // Lower half has N sides, upper half has 2N sides (midpoint inserted on each arc), bridged at mid-height by N
    // horizontal chord-sliver triangles whose corners all lie on the cylinder but whose normals are perpendicular to it.
    const radius = 32, height = 20, sides = 48;
    const positions: number[] = [];
    const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
      positions.push(...a, ...b, ...c);
    };
    const pt = (y: number, angle: number): [number, number, number] => [radius * Math.cos(angle), y, -radius * Math.sin(angle)];
    const botCenter: [number, number, number] = [0, 0, 0];
    const topCenter: [number, number, number] = [0, height, 0];
    for (let i = 0; i < sides; i += 1) {
      const a0 = (i / sides) * Math.PI * 2;
      const am = ((i + 0.5) / sides) * Math.PI * 2;
      const a1 = ((i + 1) / sides) * Math.PI * 2;
      const b0 = pt(0, a0), b1 = pt(0, a1);
      const m0 = pt(height / 2, a0), mm = pt(height / 2, am), m1 = pt(height / 2, a1);
      const t0 = pt(height, a0), tm = pt(height, am), t1 = pt(height, a1);
      // Lower wall quad
      pushTri(b0, b1, m1);
      pushTri(b0, m1, m0);
      // Upper wall two quads
      pushTri(m0, mm, tm);
      pushTri(m0, tm, t0);
      pushTri(mm, m1, t1);
      pushTri(mm, t1, tm);
      // Horizontal chord-sliver bridge triangle in the y = height/2 plane
      pushTri(m0, m1, mm);
      // Bottom and top caps
      pushTri(botCenter, b1, b0);
      pushTri(topCenter, t0, tm);
      pushTri(topCenter, tm, t1);
    }
    const seg = segmentMesh(weldMesh(positions));
    expect(seg).not.toBeNull();
    expect(summarizeSegmentation(seg!)).toMatchObject({ plane: 2, cylinder: 1, cone: 0, sphere: 0, torus: 0, facets: 0 });
  });

  it("keeps real flat chord-triangulated end caps on a thin cylinder", () => {
    // A thin cylinder (radius 0.4 mm, height 20 mm) whose caps are fan-triangulated from a rim vertex (no center
    // vertex): every cap corner lies on the cylinder and each cap only touches the cylinder, yet it is a real cap.
    const radius = 0.4, height = 20, sides = 32;
    const positions: number[] = [];
    const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
      positions.push(...a, ...b, ...c);
    };
    const pt = (y: number, i: number): [number, number, number] => {
      const a = (i / sides) * Math.PI * 2;
      return [radius * Math.cos(a), y, -radius * Math.sin(a)];
    };
    for (let i = 0; i < sides; i += 1) {
      const next = (i + 1) % sides;
      const b0 = pt(0, i), b1 = pt(0, next);
      const t0 = pt(height, i), t1 = pt(height, next);
      pushTri(b0, b1, t1);
      pushTri(b0, t1, t0);
    }
    for (let i = 1; i + 1 < sides; i += 1) {
      pushTri(pt(0, 0), pt(0, i + 1), pt(0, i));
      pushTri(pt(height, 0), pt(height, i), pt(height, i + 1));
    }
    const seg = segmentMesh(weldMesh(positions));
    expect(seg).not.toBeNull();
    expect(summarizeSegmentation(seg!)).toMatchObject({ plane: 2, cylinder: 1, facets: 0 });
  });
});
