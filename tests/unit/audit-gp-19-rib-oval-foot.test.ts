import { describe, expect, it } from "vitest";
import { RIB_OVAL_FOOT_SEGMENTS, ribMesh, ribOvalFootStretch } from "@/lib/rib";

function pointInsideOvalNgon(x: number, z: number, a: number, b: number, n = RIB_OVAL_FOOT_SEGMENTS) {
  const u = x / a;
  const v = z / b;
  const step = (2 * Math.PI) / n;
  const apothem = Math.cos(Math.PI / n);
  for (let k = 0; k < n; k += 1) {
    const mid = (k + 0.5) * step;
    const proj = u * Math.cos(mid) + v * Math.sin(mid);
    if (proj >= apothem) return false;
  }
  return true;
}

function ovalPolygonArea(a: number, b: number, half = false) {
  const pieces = half ? RIB_OVAL_FOOT_SEGMENTS / 2 : RIB_OVAL_FOOT_SEGMENTS;
  return (pieces / 2) * a * b * Math.sin((half ? Math.PI : 2 * Math.PI) / pieces);
}

describe("audit gp-19: rib oval foot keeps rib corners inside 64-gon", () => {
  it("keeps all four rib corners strictly inside the 64-gon at ribThickness >= 332 and extreme aspect ratios", () => {
    const cases: Array<[number, number]> = [
      [332, 332.8],
      [400, 400.8],
      [670, 670.8],
      [1000, 1000.8],
      [0.2, 200],
      [1.6, 500],
    ];
    for (const [thickness, footWidth] of cases) {
      const stretch = ribOvalFootStretch(thickness, footWidth);
      const a = 500;
      const b = footWidth / 2;
      const halfRibLen = a / stretch;
      const halfRibThick = thickness / 2;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          expect(
            pointInsideOvalNgon(sx * halfRibLen, sz * halfRibThick, a, b),
            `t=${thickness} footW=${footWidth} sx=${sx} sz=${sz}`,
          ).toBe(true);
        }
      }
    }
  });

  it("produces exact positive mesh volume for straight and gusset oval ribs at ribThickness >= 332", () => {
    for (const thickness of [332, 500]) {
      const depth = thickness + 0.8;
      const width = 2000;
      const height = 20;
      const footThickness = 2;
      const straight = ribMesh({
        width,
        height,
        depth,
        ribFoot: true,
        ribThickness: thickness,
        ribFootThickness: footThickness,
        ribFootShape: "oval",
      });
      const expectedStraight =
        (width / ribOvalFootStretch(thickness, depth)) * thickness * (height - footThickness)
        + ovalPolygonArea(width / 2, depth / 2) * footThickness;
      expect(straight.orient().volume()).toBeCloseTo(expectedStraight, 3);

      const gusset = ribMesh({
        ribStyle: "gusset",
        width,
        height,
        depth,
        ribFoot: true,
        ribThickness: thickness,
        ribFootThickness: footThickness,
        ribFootShape: "oval",
      });
      expect(gusset.orient().volume()).toBeGreaterThan(ovalPolygonArea(width, depth / 2, true) * footThickness);
    }
  });

  it("leaves normal oval rib stretch values unchanged", () => {
    expect(ribOvalFootStretch(1.6, 4.8)).toBe(1 / Math.sqrt(1 - (1.6 / 2.4) ** 2));
    expect(ribOvalFootStretch(1.6, 6.4)).toBe(1 / Math.sqrt(1 - 0.5 ** 2));
    expect(ribOvalFootStretch(1.6, 4)).toBe(1.5);
    expect(ribOvalFootStretch(1.6, 2.4)).toBe(1 / Math.sqrt(1 - (1 / 1.2) ** 2));
  });
});
