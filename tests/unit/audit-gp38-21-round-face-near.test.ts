import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { roundFaceNear } from "@/lib/roundFaceAxis";

/*
 * Audit gp38-21: roundFaceNear's axial-span check let any round face spanning the query point's height override a closer
 * round face whose shaft ended below the query point (such as a countersunk hole in a solid round boss, flange, or pocket).
 */

function cylinderWall(cx: number, cz: number, y0: number, y1: number, r: number, sides = 32, inward = false) {
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i < sides; i += 1) {
    const a = (i / sides) * Math.PI * 2;
    vertices.push([cx + r * Math.cos(a), y0, cz + r * Math.sin(a)]);
    vertices.push([cx + r * Math.cos(a), y1, cz + r * Math.sin(a)]);
  }
  for (let i = 0; i < sides; i += 1) {
    const n = (i + 1) % sides;
    const b0 = i * 2, t0 = i * 2 + 1, b1 = n * 2, t1 = n * 2 + 1;
    if (!inward) {
      faces.push([b0, b1, t1], [b0, t1, t0]);
    } else {
      faces.push([b0, t1, b1], [b0, t0, t1]);
    }
  }
  return { vertices, faces };
}

function frustumWall(cx: number, cz: number, y0: number, y1: number, r0: number, r1: number, sides = 32, inward = false) {
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i < sides; i += 1) {
    const a = (i / sides) * Math.PI * 2;
    vertices.push([cx + r0 * Math.cos(a), y0, cz + r0 * Math.sin(a)]);
    vertices.push([cx + r1 * Math.cos(a), y1, cz + r1 * Math.sin(a)]);
  }
  for (let i = 0; i < sides; i += 1) {
    const n = (i + 1) % sides;
    const b0 = i * 2, t0 = i * 2 + 1, b1 = n * 2, t1 = n * 2 + 1;
    if (!inward) {
      faces.push([b0, b1, t1], [b0, t1, t0]);
    } else {
      faces.push([b0, t1, b1], [b0, t0, t1]);
    }
  }
  return { vertices, faces };
}

function merge(...parts: Array<{ vertices: [number, number, number][]; faces: [number, number, number][] }>) {
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (const part of parts) {
    const off = vertices.length;
    vertices.push(...part.vertices);
    for (const [a, b, c] of part.faces) faces.push([a + off, b + off, c + off]);
  }
  return { vertices, faces };
}

function latheMesh(profile: [number, number][], sides = 48, matrix = new THREE.Matrix4()) {
  const vertices: number[][] = [];
  const faces: number[][] = [];
  const p = (r: number, y: number, step: number) => {
    const a = (step / sides) * Math.PI * 2;
    const v = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).applyMatrix4(matrix);
    return [v.x, v.y, v.z];
  };
  for (let i = 0; i + 1 < profile.length; i += 1) {
    const [r0, y0] = profile[i];
    const [r1, y1] = profile[i + 1];
    for (let s = 0; s < sides; s += 1) {
      const a = p(r0, y0, s), b = p(r0, y0, s + 1), c = p(r1, y1, s + 1), d = p(r1, y1, s);
      const base = vertices.length;
      vertices.push(a, b, c, d);
      faces.push([base, base + 1, base + 2], [base, base + 2, base + 3]);
    }
  }
  return { vertices, faces };
}

describe("roundFaceNear keeps countersunk holes in round parts (audit gp38-21)", () => {
  it("finds a centered countersunk hole inside a closed round boss instead of the outer cylinder wall", () => {
    // Closed solid cylinder r=20 from y=0..10 with a centered countersunk bore r=1.5 (y=0..6) and cone (y=6..10).
    const closedBoss = latheMesh([[20, 0], [1.5, 0], [1.5, 6], [5, 10], [20, 10], [20, 0]]);
    const found = roundFaceNear(closedBoss, { x: 0, y: 10, z: 0 });
    expect(found).not.toBeNull();
    expect(found!.radius).toBeCloseTo(1.5, 3);
    expect(Math.hypot(found!.point.x, found!.point.z)).toBeLessThan(1e-3);

    // Querying directly on the outer wall still finds the outer wall.
    const outer = roundFaceNear(closedBoss, { x: 20, y: 9.5, z: 0 });
    expect(outer).not.toBeNull();
    expect(outer!.radius).toBeCloseTo(20, 3);
  });

  it("finds an off-center countersunk hole in a round flange instead of the flange's outer wall", () => {
    const flange = merge(
      cylinderWall(0, 0, 0, 20, 12, 32, false),
      cylinderWall(5, 0, 0, 16, 2, 24, true),
      frustumWall(5, 0, 16, 20, 2, 4, 24, true),
    );
    const found = roundFaceNear(flange, { x: 5, y: 20, z: 0 });
    expect(found).not.toBeNull();
    expect(found!.radius).toBeCloseTo(2, 3);
    expect(found!.point.x).toBeCloseTo(5, 3);
    expect(found!.point.z).toBeCloseTo(0, 3);
  });

  it("finds an off-center countersunk hole inside a larger round pocket instead of the pocket wall", () => {
    const pocket = merge(
      cylinderWall(0, 0, 0, 20, 12, 32, true),
      cylinderWall(5, 0, 0, 16, 2, 24, true),
      frustumWall(5, 0, 16, 20, 2, 4, 24, true),
    );
    const found = roundFaceNear(pocket, { x: 5, y: 20, z: 0 });
    expect(found).not.toBeNull();
    expect(found!.radius).toBeCloseTo(2, 3);
    expect(found!.point.x).toBeCloseTo(5, 3);
  });

  it("still picks the coaxial counterbore head and stepped-shaft flange at their heights", () => {
    const counterbore = latheMesh([[22, 0], [3, 0], [3, 7], [10, 7], [10, 10], [22, 10], [22, 0]]);
    expect(roundFaceNear(counterbore, { x: 0, y: 8.5, z: 0 })?.radius).toBeCloseTo(10, 3);
    expect(roundFaceNear(counterbore, { x: 0, y: 3.5, z: 0 })?.radius).toBeCloseTo(3, 3);

    const stepped = latheMesh([[0, 0], [20, 0], [20, 10], [4, 10], [4, 20], [0, 20]]);
    expect(roundFaceNear(stepped, { x: 0, y: 4, z: 0 })?.radius).toBeCloseTo(20, 3);
    expect(roundFaceNear(stepped, { x: 0, y: 15, z: 0 })?.radius).toBeCloseTo(4, 3);
  });
});
