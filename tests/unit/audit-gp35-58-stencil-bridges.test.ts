import { describe, expect, it } from "vitest";
import { stencilBridges } from "@/lib/stencilBridges";

type Rect = Array<[number, number]>;

function middleOf(rect: Rect): [number, number] {
  const xs = rect.map((p) => p[0]);
  const ys = rect.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

describe("Audit gp35-58: stencilBridges keeps 1.214.0 bridges on islands already held without prongs", () => {
  const plate: Rect = [[-25, -25], [25, -25], [25, 25], [-25, 25]];
  const hole: Rect = [[-15, -15], [15, -15], [15, 15], [-15, 15]];
  const hIsland: Rect = [
    [-10, -10], [-6, -10], [-6, -2], [6, -2], [6, -10], [10, -10],
    [10, 10], [6, 10], [6, 2], [-6, 2], [-6, 10], [-10, 10],
  ];
  const uIsland: Rect = [
    [-10, -10], [10, -10], [10, 10], [6, 10], [6, -6], [-6, -6], [-6, 10], [-10, 10],
  ];

  it("keeps the symmetric side bridges of an open H island for counts 1 and 2", () => {
    const one = stencilBridges([plate, hole, hIsland], { width: 1, count: 1 });
    expect(one.unheld).toBe(0);
    expect(one.rects).toHaveLength(1);
    const m1 = middleOf(one.rects[0]);
    expect(m1[0]).toBeCloseTo(-12.5, 3);
    expect(m1[1]).toBeCloseTo(0, 3);

    const two = stencilBridges([plate, hole, hIsland], { width: 1, count: 2 });
    expect(two.unheld).toBe(0);
    expect(two.rects).toHaveLength(2);
    const m2 = two.rects.map(middleOf).sort((a, b) => a[0] - b[0]);
    expect(m2[0][0]).toBeCloseTo(-12.5, 3);
    expect(m2[0][1]).toBeCloseTo(0, 3);
    expect(m2[1][0]).toBeCloseTo(12.5, 3);
    expect(m2[1][1]).toBeCloseTo(0, 3);
  });

  it("keeps the symmetric side bridges of an open U island for count 2", () => {
    const two = stencilBridges([plate, hole, uIsland], { width: 1, count: 2 });
    expect(two.unheld).toBe(0);
    expect(two.rects).toHaveLength(2);
    const m2 = two.rects.map(middleOf).sort((a, b) => a[0] - b[0]);
    expect(m2[0][0]).toBeCloseTo(-12.5, 3);
    expect(m2[0][1]).toBeCloseTo(0, 3);
    expect(m2[1][0]).toBeCloseTo(12.5, 3);
    expect(m2[1][1]).toBeCloseTo(0, 3);
  });

  it("centers a prong bridge on the maximal flat run even when the flat has extra collinear vertices", () => {
    const bigPlate: Rect = [[-40, -40], [40, -40], [40, 40], [-40, 40]];
    const narrowHole: Rect = [[-12, -20], [12, -20], [12, 20], [-12, 20]];
    const leftBlock: Rect = [[-30, -20], [-12.04, -20], [-12.04, 20], [-30, 20]];
    const rightBlock: Rect = [[12.04, -20], [30, -20], [30, 20], [12.04, 20]];
    const bottomBlock: Rect = [[-20, -30], [20, -30], [20, -20.04], [-20, -20.04]];
    // U island whose two prong tops each have an extra off-centre collinear point along y = 10.
    const subdividedU: Rect = [
      [-10, -10], [10, -10], [10, 10], [6.5, 10], [6, 10], [6, -6],
      [-6, -6], [-6, 10], [-9.5, 10], [-10, 10],
    ];
    const result = stencilBridges([bigPlate, narrowHole, leftBlock, rightBlock, bottomBlock, subdividedU], { width: 2, count: 1 });
    expect(result.unheld).toBe(0);
    expect(result.rects).toHaveLength(1);
    const mid = middleOf(result.rects[0]);
    expect(Math.abs(mid[0])).toBeCloseTo(8, 3);
  });

  it("adds no prong bridges to an island a neighbour's bridge already holds", () => {
    const big: Rect = [[-40, -40], [40, -40], [40, 40], [-40, 40]];
    const narrow: Rect = [[-12, -20], [12, -20], [12, 20], [-12, 20]];
    const left: Rect = [[-30, -20], [-12.04, -20], [-12.04, 20], [-30, 20]];
    const right: Rect = [[12.04, -20], [30, -20], [30, 20], [12.04, 20]];
    const small: Rect = [[-3, 11], [3, 11], [3, 15], [-3, 15]];
    const counts = [2, 3, 4].map((count) => {
      const made = stencilBridges([big, narrow, left, right, hIsland, small], { width: 2, count });
      expect(made.unheld).toBe(0);
      return made.rects.length;
    });
    // As in 1.214.0.
    expect(counts).toEqual([2, 3, 2]);
  });
});
