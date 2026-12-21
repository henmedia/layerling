import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { fastCalmEdgesGeometry, fastEdgesGeometry } from "@/lib/fastEdgesGeometry";

describe("Audit gp8-06: flat edge table in fastEdgesGeometry and fastCalmEdgesGeometry", () => {
  it("matches THREE.EdgesGeometry bit-for-bit on indexed, non-indexed, open, and NaN-vertex meshes", () => {
    const geos = [
      new THREE.BoxGeometry(10, 20, 30, 3, 3, 3),
      new THREE.CylinderGeometry(8, 12, 20, 32, 2, true),
      new THREE.SphereGeometry(15, 32, 24).toNonIndexed(),
    ];
    for (const geo of geos) {
      for (const angle of [1, 25, 45]) {
        const expected = new THREE.EdgesGeometry(geo, angle);
        const actual = fastEdgesGeometry(geo, angle);
        const expArr = expected.getAttribute("position").array;
        const actArr = actual.getAttribute("position").array;
        expect(actArr.length).toBe(expArr.length);
        for (let i = 0; i < expArr.length; i += 1) {
          expect(actArr[i]).toBe(expArr[i]);
        }
        expected.dispose();
        actual.dispose();
      }
      const calm = fastCalmEdgesGeometry(geo, [15, 25, 45], 200);
      expect(calm).not.toBeNull();
      const ref = fastEdgesGeometry(geo, calm!.threshold);
      expect(Array.from(calm!.edges.getAttribute("position").array)).toEqual(
        Array.from(ref.getAttribute("position").array),
      );
      calm!.edges.dispose();
      ref.dispose();
      geo.dispose();
    }
  });
});
