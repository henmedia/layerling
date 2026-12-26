import { describe, expect, it } from "vitest";
import { stencilBridges } from "@/lib/stencilBridges";

describe("Audit gp35-25: stencilBridges handles concave multi-prong islands", () => {
  const plate: Array<[number, number]> = [[-40, -40], [40, -40], [40, 40], [-40, 40]];
  const narrowHole: Array<[number, number]> = [[-12, -20], [12, -20], [12, 20], [-12, 20]];
  const leftBlock: Array<[number, number]> = [[-30, -20], [-12.04, -20], [-12.04, 20], [-30, 20]];
  const rightBlock: Array<[number, number]> = [[12.04, -20], [30, -20], [30, 20], [12.04, 20]];
  const bottomBlock: Array<[number, number]> = [[-20, -30], [20, -30], [20, -20.04], [-20, -20.04]];

  it("bridges an H-shaped island whose left and right sides are blocked", () => {
    const hIsland: Array<[number, number]> = [
      [-10, -10], [-6, -10], [-6, -2], [6, -2], [6, -10], [10, -10],
      [10, 10], [6, 10], [6, 2], [-6, 2], [-6, 10], [-10, 10],
    ];
    const result = stencilBridges([plate, narrowHole, leftBlock, rightBlock, hIsland], { width: 2, count: 2 });
    expect(result.parts).toBe(1);
    expect(result.unheld).toBe(0);
    expect(result.rects).toHaveLength(2);
  });

  it("bridges a U-shaped island whose only open side has two equal prongs", () => {
    const uIsland: Array<[number, number]> = [
      [-10, -10], [10, -10], [10, 10], [6, 10], [6, -6], [-6, -6], [-6, 10], [-10, 10],
    ];
    const result = stencilBridges([plate, narrowHole, leftBlock, rightBlock, bottomBlock, uIsland], { width: 2, count: 1 });
    expect(result.parts).toBe(1);
    expect(result.unheld).toBe(0);
    expect(result.rects).toHaveLength(1);
    // Bridge connects a prong top (y = 10) straight up to the hole's top edge (y = 20)
    const ys = result.rects[0].map((p) => p[1]);
    expect(Math.min(...ys)).toBeLessThan(10);
    expect(Math.max(...ys)).toBeGreaterThan(20);
  });
});
