import { describe, expect, it } from "vitest";
import { analyzeTriangleSoup } from "@/lib/svgImport";

type Vec = [number, number, number];

function boxPositions(min: Vec, max: Vec, inverted = false): number[] {
  const [x0, y0, z0] = min;
  const [x1, y1, z1] = max;
  const v: Vec[] = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const quads = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [3, 0, 4, 7]];
  const positions: number[] = [];
  for (const [a, b, c, d] of quads) {
    const tris = inverted ? [[a, c, b], [a, d, c]] : [[a, b, c], [a, c, d]];
    for (const [i, j, k] of tris) positions.push(...v[i], ...v[j], ...v[k]);
  }
  return positions;
}

describe("Audit gp44-07: analyzeTriangleSoup subtracts closed internal cavities", () => {
  it("subtracts single cavity, multiple cavities, and handles nested hollow solids inside cavities", () => {
    const outer = boxPositions([-20, -20, -20], [20, 20, 20]);
    const cav = boxPositions([-12, -12, -12], [12, 12, 12], true);
    const innerSolid = boxPositions([-5, -5, -5], [5, 5, 5]);
    const innerCav = boxPositions([-2, -2, -2], [2, 2, 2], true);

    // 40^3 - 24^3 = 50,176 (before fix: 64,000 + 13,824 = 77,824).
    expect(analyzeTriangleSoup([...outer, ...cav]).volume).toBeCloseTo(50_176, 3);
    // 40^3 - 24^3 + 10^3 - 4^3 = 51,112 (before fix: 78,888).
    expect(analyzeTriangleSoup([...outer, ...cav, ...innerSolid, ...innerCav]).volume).toBeCloseTo(51_112, 3);

    // Disjoint mixed-winding solids still add their positive volumes.
    const left = boxPositions([0, 0, 0], [10, 10, 10]);
    const right = boxPositions([20, 0, 0], [30, 10, 10], true);
    expect(analyzeTriangleSoup([...left, ...right]).volume).toBeCloseTo(2_000, 3);
  });
});
