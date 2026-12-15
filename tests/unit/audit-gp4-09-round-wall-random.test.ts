import { describe, expect, it } from "vitest";
import { roundWallCenters, type HolePatternSettings, type RoundWallOutline } from "@/lib/holePattern";

function closedCylinderWall(radius: number, height: number, start: number): RoundWallOutline {
  const circumference = Math.PI * 2 * radius;
  const half = circumference / 2;
  const a = { u: -half, v: 0 };
  const b = { u: half, v: 0 };
  const c = { u: half, v: height };
  const d = { u: -half, v: height };
  return {
    radius,
    circumference,
    closed: true,
    start,
    triangles: [[a, b, c], [a, c, d]],
    edges: [[a, b], [c, d]],
  };
}

describe("audit gp4-09: random holes on a closed round wall wrap before fit testing", () => {
  it("produces the same holes when wall.start is near +circumference/2 as when wall.start is 0", () => {
    const radius = 15;
    const circumference = Math.PI * 2 * radius;
    const settings: HolePatternSettings = {
      form: "round",
      size: 6,
      height: 6,
      spacing: 8,
      arrangement: "random",
      randomCount: 80,
      randomSeed: 7,
      margin: 2,
      depth: null,
    };
    const atZero = roundWallCenters(closedCylinderWall(radius, 30, 0), settings);
    const atHalf = roundWallCenters(closedCylinderWall(radius, 30, circumference / 2), settings);
    expect(atHalf.centers.length).toBe(atZero.centers.length);
    // Every hole placed at start = C/2 must match start = 0 shifted by C/2 mod C.
    const wrap = (u: number) => ((((u + circumference / 2) % circumference) + circumference) % circumference) - circumference / 2;
    for (let i = 0; i < atZero.centers.length; i += 1) {
      expect(atHalf.centers[i].u).toBeCloseTo(wrap(atZero.centers[i].u + circumference / 2), 6);
      expect(atHalf.centers[i].v).toBeCloseTo(atZero.centers[i].v, 6);
    }
  });
});
