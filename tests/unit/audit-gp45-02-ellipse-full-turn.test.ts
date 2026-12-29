import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ellipsePieces } from "@/lib/svgSketch";

describe("ellipsePieces full-turn floating-point boundaries", () => {
  it("keeps all four quarter-circle pieces for every integer-degree full turn in both directions", () => {
    for (let deg = -360; deg <= 360; deg += 1) {
      const start = (deg * Math.PI) / 180;
      const end = ((deg + 360) * Math.PI) / 180;
      const ccw = ellipsePieces(new THREE.EllipseCurve(0, 0, 10, 10, start, end, false, 0));
      expect(ccw, `ccw deg=${deg}`).toHaveLength(4);
      const cw = ellipsePieces(new THREE.EllipseCurve(0, 0, 10, 10, end, start, true, 0));
      expect(cw, `cw deg=${deg}`).toHaveLength(4);
    }
  });

  it("handles 1-ULP overshoot and underflow around ±2π without dropping full circles", () => {
    const twoPi = Math.PI * 2;
    const ulp = 8.881784197001252e-16;
    expect(ellipsePieces(new THREE.EllipseCurve(0, 0, 20, 10, 0, twoPi + ulp, false, 0))).toHaveLength(4);
    expect(ellipsePieces(new THREE.EllipseCurve(0, 0, 20, 10, 0, twoPi - ulp, true, 0))).toHaveLength(4);
    expect(ellipsePieces(new THREE.EllipseCurve(0, 0, 20, 10, 0, -twoPi - ulp, true, 0))).toHaveLength(4);
    expect(ellipsePieces(new THREE.EllipseCurve(0, 0, 20, 10, 0, -twoPi + ulp, false, 0))).toHaveLength(4);
    // Exact 0..2π still produces 4 pieces in both directions
    expect(ellipsePieces(new THREE.EllipseCurve(0, 0, 20, 10, 0, twoPi, false, 0))).toHaveLength(4);
    expect(ellipsePieces(new THREE.EllipseCurve(0, 0, 20, 10, 0, twoPi, true, 0))).toHaveLength(4);
    expect(ellipsePieces(new THREE.EllipseCurve(0, 0, 20, 10, 0, 5 * twoPi + ulp, false, 0))).toHaveLength(4);
  });

  it("still drops zero-sweep and genuinely tiny non-full-turn arcs", () => {
    expect(ellipsePieces(new THREE.EllipseCurve(0, 0, 10, 10, 1, 1, false, 0))).toEqual([]);
    expect(ellipsePieces(new THREE.EllipseCurve(0, 0, 10, 10, 1, 1, true, 0))).toEqual([]);
    expect(ellipsePieces(new THREE.EllipseCurve(0, 0, 10, 10, 0, 1e-13, false, 0))).toEqual([]);
    expect(ellipsePieces(new THREE.EllipseCurve(0, 0, 10, 10, 0, -1e-13, true, 0))).toEqual([]);
  });

  it("keeps ordinary partial arcs unchanged", () => {
    const quarter = ellipsePieces(new THREE.EllipseCurve(5, -3, 12, 8, 0, Math.PI / 2, false, 0));
    expect(quarter).toHaveLength(1);
    expect(quarter[0]!.start.x).toBeCloseTo(17, 9);
    expect(quarter[0]!.end.y).toBeCloseTo(5, 9);
    const almostFull = ellipsePieces(new THREE.EllipseCurve(0, 0, 10, 10, 0, -1e-13, false, 0));
    expect(almostFull).toHaveLength(4);
  });
});
