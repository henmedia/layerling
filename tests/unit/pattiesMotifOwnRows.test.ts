import { describe, expect, it } from "vitest";
import { DEFAULT_PATTIES, PATTIES_PRESETS, normalizePatties, pattiesPlan, type PattiesLoop, type PattiesPoint } from "@/lib/pattiesPattern";
import { pattiesMotifFromRings } from "@/lib/pattiesMotifShapes";

/**
 * #2506: with one's own figure the rows stood a fixed step apart, so a hexagon that is wider than tall kept the bar
 * beside it but far more above and below, and the bar width only seemed to act in one direction. The rows now follow
 * the figure.
 */

/** The reporter's "hex grid Part": a corner at the top, upright sides, 10.466 x 8.337 mm. */
const SQUAT_HEXAGON = [[19.233, -7.317251], [19.233, -3.148751], [14, -1.0645], [8.767, -3.148751], [8.767, -7.317251], [14, -9.4015]];
/** The same stood tall. */
const TALL_HEXAGON = [[10, 0], [4, 9], [-4, 9], [-10, 0], [-4, -9], [4, -9]].map(([x, y]) => [y * 0.6, x * 1.4]);

function pointToEdge(p: PattiesPoint, a: PattiesPoint, b: PattiesPoint) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

function loopDistance(first: PattiesLoop, second: PattiesLoop) {
  let least = Infinity;
  for (let i = 0; i < first.length; i += 1) {
    const a = first[i], b = first[(i + 1) % first.length];
    for (let j = 0; j < second.length; j += 1) {
      const c = second[j], d = second[(j + 1) % second.length];
      least = Math.min(least, pointToEdge(a, c, d), pointToEdge(c, a, b));
    }
  }
  return least;
}

const middle = (loop: PattiesLoop) => ({
  x: (Math.min(...loop.map((p) => p.x)) + Math.max(...loop.map((p) => p.x))) / 2,
  y: (Math.min(...loop.map((p) => p.y)) + Math.max(...loop.map((p) => p.y))) / 2,
});

/** For every figure the bar to the nearest one beside it and to the nearest one in another row. */
function bars(outline: number[][], gap: number, change: Record<string, unknown> = {}) {
  const motifLoops = pattiesMotifFromRings([outline.map(([x, y]) => ({ x, y }))], true)!;
  const settings = normalizePatties({ ...DEFAULT_PATTIES, ...PATTIES_PRESETS.motif, pattern: "motif", motif: "custom", motifLoops, mode: "pieces", count: 8, gap, ...change });
  const figures = pattiesPlan(settings, 100, 73).figures as PattiesLoop[];
  const beside: number[] = [], across: number[] = [];
  for (const figure of figures) {
    const at = middle(figure);
    let row = Infinity, other = Infinity;
    for (const next of figures) {
      if (next === figure) continue;
      const distance = loopDistance(figure, next);
      if (Math.abs(middle(next).y - at.y) < 0.01) row = Math.min(row, distance);
      else other = Math.min(other, distance);
    }
    if (Number.isFinite(row)) beside.push(row);
    if (Number.isFinite(other)) across.push(other);
  }
  return { figures: figures.length, beside, across };
}

describe("Patties: the rows of one's own figure keep the bar too (#2506)", () => {
  for (const [name, outline] of [["a hexagon wider than tall", SQUAT_HEXAGON], ["a hexagon taller than wide", TALL_HEXAGON]] as const) {
    for (const gap of [0.7, 1.7]) {
      for (const alternate of ["none", "turn", "mirror"]) {
        it(`${name}, bar ${gap}, every second row ${alternate}`, () => {
          const { figures, beside, across } = bars(outline, gap, { alternate });
          expect(figures).toBeGreaterThan(10);
          for (const distance of [...beside, ...across]) expect(distance).toBeGreaterThanOrEqual(gap - 1e-6);
          expect(Math.min(...beside)).toBeCloseTo(gap, 2);
          expect(Math.min(...across)).toBeCloseTo(gap, 2);
        });
      }
    }
  }
});
