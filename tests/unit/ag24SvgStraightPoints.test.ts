import { describe, expect, it } from "vitest";
import { tidyLoop } from "@/lib/sectionSvg";
import { withoutStraightPoints } from "@/lib/svgExport";

/** Points of an arc of radius r, with steps of `step` mm, over `length` mm, starting at the origin and bulging up. */
function gentleArc(r: number, step: number, length: number) {
  const points: Array<[number, number]> = [];
  const count = Math.round(length / step);
  for (let index = 0; index <= count; index += 1) {
    const angle = (index * step) / r - length / (2 * r);
    points.push([r * Math.sin(angle) + length / 2, r * Math.cos(angle) - r * Math.cos(length / (2 * r))]);
  }
  return points;
}

/** Farthest any input point lies from the kept polyline. */
function worstGap(input: ReadonlyArray<readonly [number, number]>, kept: ReadonlyArray<readonly [number, number]>, closed: boolean) {
  const segments = kept.slice(closed ? 0 : 1).map((point, index) => closed ? [point, kept[(index + 1) % kept.length]!] : [kept[index]!, point]);
  let worst = 0;
  for (const [x, y] of input) {
    let best = Infinity;
    for (const [a, b] of segments) {
      const dx = b![0] - a![0];
      const dy = b![1] - a![1];
      const t = Math.max(0, Math.min(1, ((x - a![0]) * dx + (y - a![1]) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(x - a![0] - t * dx, y - a![1] - t * dy));
    }
    worst = Math.max(worst, best);
  }
  return worst;
}

describe("dropping straight points from SVG lines (review round 24)", () => {
  // Radius 2 m, a point every 0.04 mm: each point lies about 4e-7 mm off the line through its first neighbours.
  const arc = gentleArc(2000, 0.04, 20);

  it("keeps the bulge of a finely meshed gentle arc in a section", () => {
    const loop = [...arc.map(([u, v]) => ({ u, v }))];
    const kept = tidyLoop(loop, false);
    expect(kept.length).toBeGreaterThan(2);
    expect(worstGap(arc, kept.map((point) => [point.u, point.v] as [number, number]), false)).toBeLessThan(1e-4);
  });

  it("keeps a closed section loop of a gentle arc and its chord, with at least three points", () => {
    const loop = arc.map(([u, v]) => ({ u, v }));
    const kept = tidyLoop(loop, true);
    expect(kept.length).toBeGreaterThanOrEqual(3);
    expect(worstGap(arc, kept.map((point) => [point.u, point.v] as [number, number]), true)).toBeLessThan(1e-4);
  });

  it("keeps the bulge of a finely meshed gentle arc in a drawing line", () => {
    const kept = withoutStraightPoints({ points: arc, closed: false }).points;
    expect(kept.length).toBeGreaterThan(2);
    expect(worstGap(arc, kept, false)).toBeLessThan(1e-4);
    const loop = withoutStraightPoints({ points: arc, closed: true }).points;
    expect(loop.length).toBeGreaterThanOrEqual(3);
    expect(worstGap(arc, loop, true)).toBeLessThan(1e-4);
  });

  it("keeps the tip where a drawing line turns back", () => {
    expect(withoutStraightPoints({ points: [[0, 0], [10, 0], [5, 0]], closed: false }).points).toEqual([[0, 0], [10, 0], [5, 0]]);
    expect(withoutStraightPoints({ points: [[0, 0], [10, 0], [0, 0]], closed: false }).points).toEqual([[0, 0], [10, 0], [0, 0]]);
  });

  it("still drops the points a split left on a straight side", () => {
    const square: Array<[number, number]> = [[0, 0], [5, 0], [10, 0], [10, 5], [10, 10], [5, 10], [0, 10], [0, 5]];
    expect(withoutStraightPoints({ points: square, closed: true }).points).toEqual([[0, 0], [10, 0], [10, 10], [0, 10]]);
    expect(tidyLoop(square.map(([u, v]) => ({ u, v })), true).map(({ u, v }) => [u, v])).toEqual([[0, 0], [10, 0], [10, 10], [0, 10]]);
    expect(withoutStraightPoints({ points: [[0, 0], [5, 0], [10, 0], [10, 5]], closed: false }).points).toEqual([[0, 0], [10, 0], [10, 5]]);
  });
});
