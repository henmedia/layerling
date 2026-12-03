import { describe, expect, it } from "vitest";
import {
  DEFAULT_PATTIES,
  PATTIES_LAYOUTS,
  PATTIES_OUTLINES,
  PATTIES_PATTERNS,
  PATTIES_PRESETS,
  normalizePatties,
  pattiesNaturalSize,
  pattiesPatternUses,
  pattiesPlan,
  pattiesSettingsProblem,
  pattiesSpoke,
  type PattiesLoop,
  type PattiesPoint,
  type PattiesSettings,
} from "@/lib/pattiesPattern";

// Shake (Discussion #1975): figures moved, turned and resized at random, and still never closer than the bar.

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

function crosses(first: PattiesLoop, second: PattiesLoop) {
  const side = (p: PattiesPoint, q: PattiesPoint, r: PattiesPoint) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  for (let i = 0; i < first.length; i += 1) {
    const a = first[i], b = first[(i + 1) % first.length];
    for (let j = 0; j < second.length; j += 1) {
      const c = second[j], d = second[(j + 1) % second.length];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
    }
  }
  return false;
}

function centre(loop: PattiesLoop) {
  return { x: loop.reduce((sum, p) => sum + p.x, 0) / loop.length, y: loop.reduce((sum, p) => sum + p.y, 0) / loop.length };
}

function inside(p: PattiesPoint, loop: PattiesLoop) {
  let result = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i, i += 1) {
    const a = loop[i], b = loop[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) result = !result;
  }
  return result;
}

/** The thinnest bar between two figures and to the edge, and whether any two figures cross or lie in one another. */
function bars(outline: PattiesLoop, figures: PattiesLoop[], reach: number) {
  const boxes = figures.map((loop) => ({
    minX: Math.min(...loop.map((p) => p.x)), maxX: Math.max(...loop.map((p) => p.x)),
    minY: Math.min(...loop.map((p) => p.y)), maxY: Math.max(...loop.map((p) => p.y)),
  }));
  let between = Infinity, edge = Infinity, overlap = false;
  for (let i = 0; i < figures.length; i += 1) {
    for (let j = i + 1; j < figures.length; j += 1) {
      const a = boxes[i], b = boxes[j];
      if (a.minX - reach > b.maxX || b.minX - reach > a.maxX || a.minY - reach > b.maxY || b.minY - reach > a.maxY) continue;
      between = Math.min(between, loopDistance(figures[i], figures[j]));
      overlap ||= crosses(figures[i], figures[j]) || inside(figures[i][0], figures[j]) || inside(figures[j][0], figures[i]);
    }
    edge = Math.min(edge, loopDistance(figures[i], outline));
  }
  return { between, edge, overlap };
}

function settingsFor(pattern: PattiesSettings["pattern"], change: Partial<PattiesSettings> = {}): PattiesSettings {
  return normalizePatties({ ...DEFAULT_PATTIES, ...PATTIES_PRESETS[pattern], pattern, ...change });
}

const SHAKE = { shakeMove: 60, shakeTurn: 40, shakeSize: 60 };

describe("Patties: shake", () => {
  it("is off by default, and its settings are kept within their range", () => {
    expect(DEFAULT_PATTIES.shakeMove).toBe(0);
    expect(DEFAULT_PATTIES.shakeTurn).toBe(0);
    expect(DEFAULT_PATTIES.shakeSize).toBe(0);
    const wild = normalizePatties({ shakeMove: 300, shakeTurn: -20, shakeSize: 12.4 });
    expect(wild.shakeMove).toBe(100);
    expect(wild.shakeTurn).toBe(0);
    expect(wild.shakeSize).toBe(12);
    expect(normalizePatties({ shakeTurn: 999 }).shakeTurn).toBe(180);
    expect(pattiesSettingsProblem({ shakeMove: "lots" })).toBe(".shakeMove must be a number");
  });

  it("applies to every pattern but the pegboard, whose slots keep their measures for the hooks", () => {
    for (const pattern of PATTIES_PATTERNS) expect(pattiesPatternUses(pattern, "shake"), pattern).toBe(pattern !== "pegboard");
    const still = pattiesPlan(settingsFor("pegboard"), 100, 100);
    const shaken = pattiesPlan(settingsFor("pegboard", SHAKE), 100, 100);
    expect(shaken.figures).toEqual(still.figures);
  });

  it("leaves the plate as it was with no shake", () => {
    const settings = settingsFor("dots");
    expect(pattiesPlan({ ...settings, shakeMove: 0, shakeTurn: 0, shakeSize: 0 }, 80, 80)).toEqual(pattiesPlan(settings, 80, 80));
  });

  it("moves, turns and resizes the figures, the same way for the same seed and another way for another", () => {
    const still = pattiesPlan(settingsFor("dots", { sides: 4, roundness: 0 }), 80, 80);
    const shaken = pattiesPlan(settingsFor("dots", { sides: 4, roundness: 0, ...SHAKE }), 80, 80);
    expect(shaken.figures.length).toBe(still.figures.length);
    const moved = shaken.figures.filter((loop, index) => {
      const a = centre(loop), b = centre(still.figures[index]);
      return Math.hypot(a.x - b.x, a.y - b.y) > 0.05;
    });
    expect(moved.length).toBeGreaterThan(still.figures.length * 0.6);
    expect(pattiesPlan(settingsFor("dots", { sides: 4, roundness: 0, ...SHAKE }), 80, 80)).toEqual(shaken);
    expect(pattiesPlan(settingsFor("dots", { sides: 4, roundness: 0, ...SHAKE, seed: 2 }), 80, 80).figures).not.toEqual(shaken.figures);
  });

  it("keeps every bar and the border on every outline and in every arrangement", () => {
    for (const pattern of PATTIES_PATTERNS) {
      for (const outline of PATTIES_OUTLINES) {
        for (const layout of outline === "fan" ? (["straight"] as const) : PATTIES_LAYOUTS) {
          for (const cutEdge of [false, true]) {
            const settings = settingsFor(pattern, { outline, layout, cutEdge, count: layout === "polar" ? 12 : PATTIES_PRESETS[pattern].count, ...SHAKE });
            const size = pattiesNaturalSize(settings, 80, 70);
            const plan = pattiesPlan(settings, size.width, size.depth);
            const name = `${pattern} ${outline} ${layout}${cutEdge ? " cut" : ""}`;
            if (!plan.figures.length) continue;
            const result = bars(plan.outline, plan.figures, settings.gap * 2);
            const least = pattern === "petals" ? pattiesSpoke(settings.gap) : settings.gap;
            expect(result.overlap, name).toBe(false);
            expect(result.between, name).toBeGreaterThanOrEqual(least * 0.97);
            expect(result.edge, name).toBeGreaterThanOrEqual(Math.max(settings.frame, 0.4) * 0.97);
          }
        }
      }
    }
  }, 60_000);

  it("loses no figure at the edge: a shaken figure that would leave the plate stays where it was", () => {
    for (const outline of PATTIES_OUTLINES) {
      const settings = settingsFor("dots", { outline, shakeMove: 100, shakeSize: 100 });
      const size = pattiesNaturalSize(settings, 80, 70);
      const still = pattiesPlan({ ...settings, shakeMove: 0, shakeSize: 0 }, size.width, size.depth);
      const shaken = pattiesPlan(settings, size.width, size.depth);
      // One that was left out may even find room on the plate when it is shaken.
      expect(shaken.figures.length, outline).toBeGreaterThanOrEqual(still.figures.length);
    }
  });
});
