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

  it("keeps rows far apart off each other where a figure of thin parts could slot into itself", () => {
    const line = (y: number) => [{ x: -100, y }, { x: 100, y }, { x: 100, y: y + 1 }, { x: -100, y: y + 1 }];
    const motifLoops = pattiesMotifFromRings([line(-100), line(99)], false)!;
    for (const [width, depth, count] of [[80, 160, 1], [160, 320, 2]]) {
      const settings = normalizePatties({ ...DEFAULT_PATTIES, ...PATTIES_PRESETS.motif, pattern: "motif", motif: "custom", motifLoops, mode: "pieces", count, gap: 0.4, frame: 3 });
      const figures = pattiesPlan(settings, width, depth).figures as PattiesLoop[];
      expect(figures.length).toBeGreaterThan(1);
      let closest = Infinity;
      for (let i = 0; i < figures.length; i += 1) {
        for (let j = i + 1; j < figures.length; j += 1) closest = Math.min(closest, loopDistance(figures[i], figures[j]));
      }
      expect(closest).toBeGreaterThan(0.4 - 1e-4);
    }
  });
});

/**
 * #2715: the squat hexagon turned a quarter, so its corners point left and right, kept its full width in the row. The
 * next row then found no room between two figures and stood a whole figure higher, so the rows no longer reached into
 * each other. A smaller figure now lets them, as in a honeycomb of hexagons on their flat side.
 */
describe("Patties: one's own figure turned on its flat side still makes a honeycomb (#2715)", () => {
  const box = (loop: PattiesLoop) => ({
    width: Math.max(...loop.map((p) => p.x)) - Math.min(...loop.map((p) => p.x)),
    height: Math.max(...loop.map((p) => p.y)) - Math.min(...loop.map((p) => p.y)),
  });
  const plan = (outline: number[][], turn: number) => {
    const motifLoops = pattiesMotifFromRings([outline.map(([x, y]) => ({ x, y }))], true)!;
    const settings = normalizePatties({ ...DEFAULT_PATTIES, ...PATTIES_PRESETS.motif, pattern: "motif", motif: "custom", motifLoops, mode: "pieces", count: 6, gap: 1, bulge: 0, turn });
    return pattiesPlan(settings, 100, 100).figures as PattiesLoop[];
  };
  /** The hexagon as drawn already turned, as the reporter tried too. */
  const TURNED_HEXAGON = SQUAT_HEXAGON.map(([x, y]) => [-y, x]);

  for (const [name, figures] of [["turned in the settings", () => plan(SQUAT_HEXAGON, 90)], ["drawn turned", () => plan(TURNED_HEXAGON, 0)]] as const) {
    it(`lets the rows reach into each other, ${name}`, () => {
      const all = figures();
      const rows = [...new Set(all.map((figure) => Math.round(middle(figure).y * 100)))].sort((a, b) => a - b);
      const size = box(all[0]);
      // Turned, the figure is taller than wide, as drawn: it keeps its shape.
      expect(size.height / size.width).toBeCloseTo(10.466 / 8.337, 2);
      // Rows of a honeycomb on the flat side stand about half a figure apart, not a whole one.
      const step = (rows[1] - rows[0]) / 100;
      expect(step).toBeLessThan(size.height * 0.6);
      // Still six figures in a row across, and each one keeps the bar to every other.
      expect(all.filter((figure) => Math.abs(middle(figure).y - rows[0] / 100) < 0.01).length).toBeGreaterThanOrEqual(5);
      for (let i = 0; i < all.length; i += 1) {
        for (let j = i + 1; j < all.length; j += 1) expect(loopDistance(all[i], all[j])).toBeGreaterThan(1 - 1e-6);
      }
      // The plate is covered much as with the figure upright.
      const area = (list: PattiesLoop[]) => list.reduce((sum, loop) => sum + box(loop).width * box(loop).height, 0);
      expect(area(all)).toBeGreaterThan(area(plan(SQUAT_HEXAGON, 0)) * 0.8);
    });
  }

  it("keeps the upright hexagon at its full size in the row", () => {
    const all = plan(SQUAT_HEXAGON, 0);
    const rows = [...new Set(all.map((figure) => Math.round(middle(figure).y * 100)))].sort((a, b) => a - b);
    const firstRow = all.filter((figure) => Math.abs(middle(figure).y - rows[0] / 100) < 0.01).sort((a, b) => middle(a).x - middle(b).x);
    expect(loopDistance(firstRow[0], firstRow[1])).toBeCloseTo(1, 2);
  });
});

describe("Patties: a fine plate of one's own turned figure keeps its figures (#2715)", () => {
  it("does not shrink the figures below the smallest the plate keeps", () => {
    const motifLoops = pattiesMotifFromRings([SQUAT_HEXAGON.map(([x, y]) => ({ x, y }))], true)!;
    const settings = normalizePatties({ ...DEFAULT_PATTIES, ...PATTIES_PRESETS.motif, pattern: "motif", motif: "custom", motifLoops, mode: "pieces", count: 22, gap: 0.4, bulge: 0, turn: 90 });
    const figures = pattiesPlan(settings, 40, 40).figures as PattiesLoop[];
    expect(figures.length).toBeGreaterThan(22);
    for (let i = 0; i < figures.length; i += 1) {
      for (let j = i + 1; j < figures.length; j += 1) expect(loopDistance(figures[i], figures[j])).toBeGreaterThan(0.4 - 1e-6);
    }
  });
});
