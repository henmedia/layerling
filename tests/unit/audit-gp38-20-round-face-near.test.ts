import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { roundFaceNear } from "@/lib/roundFaceAxis";

/*
 * Audit gp38-20: roundFaceNear checked only radial distance to the infinite cylinder axis, ignoring the round
 * face's axial span. On counterbores and stepped shafts a point on the wider cylinder's axis matched the narrower
 * coaxial cylinder instead.
 */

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

describe("roundFaceNear respects axial span on coaxial cylinders (audit gp38-20)", () => {
  it("picks the counterbore head rather than the narrower shaft underneath when queried at the head's height", () => {
    // Plate with a counterbore: shaft r=3 from y=0..7, head r=10 from y=7..10, outer rim r=22.
    const mesh = latheMesh([[22, 0], [3, 0], [3, 7], [10, 7], [10, 10], [22, 10], [22, 0]]);
    const head = roundFaceNear(mesh, { x: 0, y: 8.5, z: 0 });
    expect(head).not.toBeNull();
    expect(head!.radius).toBeCloseTo(10, 4);
    expect(head!.point.y).toBeCloseTo(8.5, 4);

    const shaft = roundFaceNear(mesh, { x: 0, y: 3.5, z: 0 });
    expect(shaft).not.toBeNull();
    expect(shaft!.radius).toBeCloseTo(3, 4);
    expect(shaft!.point.y).toBeCloseTo(3.5, 4);
  });

  it("picks the wide flange rather than a narrow coaxial pin on a rotated and translated stepped shaft", () => {
    const matrix = new THREE.Matrix4()
      .makeTranslation(25, 10, -15)
      .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.6, -0.4, 0.3)));
    // Flange r=20 from y=0..10, coaxial pin r=4 from y=10..20.
    const mesh = latheMesh([[0, 0], [20, 0], [20, 10], [4, 10], [4, 20], [0, 20]], 48, matrix);
    const localToWorld = (x: number, y: number, z: number) => {
      const v = new THREE.Vector3(x, y, z).applyMatrix4(matrix);
      return { x: v.x, y: v.y, z: v.z };
    };
    const flange = roundFaceNear(mesh, localToWorld(0, 4, 0));
    expect(flange).not.toBeNull();
    expect(flange!.radius).toBeCloseTo(20, 3);

    const pin = roundFaceNear(mesh, localToWorld(0, 15, 0));
    expect(pin).not.toBeNull();
    expect(pin!.radius).toBeCloseTo(4, 3);
  });

  it("finds a countersunk hole from its middle at the top, above the round part of it", () => {
    // Bore r=1.5 up to y=6, countersink out to r=5 at y=10.
    const mesh = latheMesh([[20, 0], [1.5, 0], [1.5, 6], [5, 10], [20, 10]]);
    const found = roundFaceNear(mesh, { x: 0, y: 10, z: 0 });
    expect(found).not.toBeNull();
    expect(found!.radius).toBeCloseTo(1.5, 4);
  });

  it("still finds a hole from a point slightly above its opening rim", () => {
    const mesh = latheMesh([[20, 0], [6, 0], [6, 10], [20, 10], [20, 0]]);
    const found = roundFaceNear(mesh, { x: 0, y: 10.5, z: 0 });
    expect(found).not.toBeNull();
    expect(found!.radius).toBeCloseTo(6, 4);
  });
});
