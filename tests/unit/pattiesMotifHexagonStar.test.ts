import { describe, expect, it } from "vitest";
import { DEFAULT_PATTIES, PATTIES_PRESETS, normalizePatties, pattiesPlan, pattiesSettingsProblem, type PattiesLoop, type PattiesPoint } from "@/lib/pattiesPattern";
import { PATTIES_MOTIFS, PATTIES_READY_MOTIFS, pattiesMotifFromRings, pattiesMotifOutlines } from "@/lib/pattiesMotifShapes";

/**
 * Discussion #2055: the motif pattern offers a hexagon and a star as ready figures, so a plate of hexagons or stars
 * no longer needs a drawing of one's own.
 */

function pointToEdge(p: PattiesPoint, a: PattiesPoint, b: PattiesPoint) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/** The least distance between two loops that do not cross. */
function loopDistance(first: PattiesLoop, second: PattiesLoop) {
  // Loops that cross, or lie one inside the other, are no distance apart.
  const side = (a: PattiesPoint, b: PattiesPoint, p: PattiesPoint) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  const inside = (p: PattiesPoint, loop: PattiesLoop) => {
    let in_ = false;
    for (let i = 0, j = loop.length - 1; i < loop.length; j = i, i += 1) {
      const a = loop[i], b = loop[j];
      if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) in_ = !in_;
    }
    return in_;
  };
  for (let i = 0; i < first.length; i += 1) {
    const a = first[i], b = first[(i + 1) % first.length];
    for (let j = 0; j < second.length; j += 1) {
      const c = second[j], d = second[(j + 1) % second.length];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return 0;
    }
  }
  if (inside(first[0], second) || inside(second[0], first)) return 0;
  let least = Infinity;
  for (let i = 0; i < first.length; i += 1) {
    const a = first[i], b = first[(i + 1) % first.length];
    for (let j = 0; j < second.length; j += 1) {
      const c = second[j], d = second[(j + 1) % second.length];
      least = Math.min(least, pointToEdge(a, c, d), pointToEdge(b, c, d), pointToEdge(c, a, b), pointToEdge(d, a, b));
    }
  }
  return least;
}

function plan(motif: "hexagon" | "star", change: Record<string, unknown> = {}) {
  return pattiesPlan(normalizePatties({ ...DEFAULT_PATTIES, ...PATTIES_PRESETS.motif, pattern: "motif", motif, count: 5, ...change }), 80, 80);
}

describe("Patties: the hexagon and the star as ready motifs (Discussion #2055)", () => {
  it("are offered with the other ready figures, before one's own", () => {
    expect(PATTIES_READY_MOTIFS).toEqual(["heart", "drop", "moon", "cross", "leaf", "paw", "hexagon", "star"]);
    expect(PATTIES_MOTIFS.at(-1)).toBe("custom");
    expect(normalizePatties({ motif: "star" }).motif).toBe("star");
    expect(pattiesSettingsProblem({ pattern: "motif", motif: "hexagon" })).toBeNull();
  });

  it("make a hexagon of six even sides with a corner at the top", () => {
    const [loop] = pattiesMotifOutlines("hexagon", undefined);
    expect(loop).toHaveLength(6);
    const sides = loop.map((p, i) => Math.hypot(loop[(i + 1) % 6].x - p.x, loop[(i + 1) % 6].y - p.y));
    for (const side of sides) expect(side).toBeCloseTo(sides[0], 9);
    expect(Math.max(...loop.map((p) => p.y))).toBeCloseTo(1, 9);
    expect(loop.find((p) => p.y > 0.999)!.x).toBeCloseTo(0, 9);
  });

  it("make a star of five points, its inward corners nearer the middle", () => {
    const [loop] = pattiesMotifOutlines("star", undefined);
    expect(loop).toHaveLength(10);
    const middle = { x: loop.reduce((sum, p) => sum + p.x, 0) / 10, y: loop.reduce((sum, p) => sum + p.y, 0) / 10 };
    const reach = loop.map((p) => Math.hypot(p.x - middle.x, p.y - middle.y));
    for (let i = 0; i < 10; i += 2) {
      expect(reach[i]).toBeCloseTo(reach[0], 6);
      expect(reach[i + 1]).toBeCloseTo(reach[0] * 0.45, 6);
    }
    // One point stands straight up.
    const top = loop.reduce((best, p) => (p.y > best.y ? p : best));
    expect(top.x).toBeCloseTo(middle.x, 9);
  });

  it("fill a stencil in rows and in rings and keep the bar between every two figures", () => {
    for (const motif of ["hexagon", "star"] as const) {
      for (const layout of ["straight", "polar"] as const) {
        const { figures } = plan(motif, { layout, gap: 1.6 });
        expect(figures.length, `${motif} ${layout}`).toBeGreaterThan(layout === "polar" ? 3 : 8);
        // In rows a figure keeps its corners; round a ring it is bent with the ring and gets more points.
        if (layout === "straight") for (const figure of figures) expect(figure.length, motif).toBe(motif === "hexagon" ? 6 : 10);
        for (let i = 0; i < figures.length; i += 1) {
          for (let j = i + 1; j < figures.length; j += 1) expect(loopDistance(figures[i], figures[j])).toBeGreaterThan(1.6 - 1e-6);
        }
      }
    }
  });

  it("stand exactly a bar from their neighbours at the closest point, as the diamonds do (#2415)", () => {
    // A ready figure used to be fitted into a circle, so a hexagon at the thinnest bar left a gap of about 1.7 mm
    // along its flat sides. Now the closest distance between two figures is the bar, whatever the figure.
    for (const motif of ["hexagon", "star"] as const) {
      for (const gap of [0.4, 1.6]) {
        const { figures } = plan(motif, { layout: "straight", gap });
        let closest = Infinity;
        for (let i = 0; i < figures.length; i += 1) {
          for (let j = i + 1; j < figures.length; j += 1) closest = Math.min(closest, loopDistance(figures[i], figures[j]));
        }
        expect(closest, `${motif} ${gap}`).toBeGreaterThan(gap - 1e-6);
        expect(closest, `${motif} ${gap}`).toBeLessThan(gap + 1e-3);
      }
    }
    // Neighbours in a row of hexagons touch along flat sides: every pair of neighbours is a bar apart, not only the
    // closest pair on the plate.
    const { figures } = plan("hexagon", { layout: "straight", gap: 0.4 });
    const near = figures.flatMap((a, i) => figures.slice(i + 1).map((b) => loopDistance(a, b))).filter((d) => d < 2);
    for (const d of near) expect(d).toBeCloseTo(0.4, 3);
  });

  it("keep the bar for long figures, two separate parts and a figure in a figure, and are quick (Antigravity on #2415)", () => {
    const ring = (points: [number, number][]) => points.map(([x, y]) => ({ x, y }));
    const rect = (x0: number, y0: number, x1: number, y1: number) => ring([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    const motifs = {
      // A tall bar reaches past the first ring of neighbours.
      bar: pattiesMotifFromRings([rect(-8, -100, 8, 100)], false)!,
      // Two parts that pass each other at a larger size.
      dots: pattiesMotifFromRings([rect(-95, -10, -75, 10), rect(75, -10, 95, 10)], false)!,
      // A small part that would land inside the neighbour's large one.
      disc: pattiesMotifFromRings([rect(-80, -50, 20, 50), rect(70, -8, 90, 8)], false)!,
    };
    for (const [name, motifLoops] of Object.entries(motifs)) {
      for (const [turn, bulge, cutEdge] of [[0, 0, false], [60, 0, false], [0, 40, false], [60, 0, true]] as const) {
        const { figures } = pattiesPlan(normalizePatties({ pattern: "motif", motif: "custom", motifLoops, count: 6, gap: 0.4, bulge, turn, cutEdge }), 80, 80);
        expect(figures.length, name).toBeGreaterThan(2);
        // Every two loops are compared, the parts of one figure too: they stay more than a bar apart here, and the
        // plate's edge may drop single parts, so no fixed count of parts can tell the figures apart.
        const boxes = figures.map((loop) => {
          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
          for (const p of loop) {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
          }
          return { minX, maxX, minY, maxY };
        });
        let closest = Infinity;
        for (let i = 0; i < figures.length; i += 1) {
          const a = boxes[i];
          for (let j = i + 1; j < figures.length; j += 1) {
            const b = boxes[j];
            if (a.minX - b.maxX >= 0.4 || b.minX - a.maxX >= 0.4 || a.minY - b.maxY >= 0.4 || b.minY - a.maxY >= 0.4) continue;
            closest = Math.min(closest, loopDistance(figures[i], figures[j]));
          }
        }
        expect(closest, `${name} ${turn} ${bulge} ${cutEdge}`).toBeGreaterThan(0.4 - 1e-4);
      }
    }
    // The heart is a ready figure with many points: the fit must not make a plate slow.
    const started = performance.now();
    pattiesPlan(normalizePatties({ pattern: "motif", motif: "heart", count: 6, gap: 0.4, bulge: 0 }), 80, 80);
    expect(performance.now() - started).toBeLessThan(400);
    // Thousands of pairs are compared here, so the test takes seconds; the plates themselves take milliseconds.
  }, 20000);

  it("stay figures of their own kind on a round plate, as raised and as sunk", () => {
    for (const mode of ["raised", "sunk"] as const) {
      const stars = plan("star", { outline: "round", mode });
      const hexagons = plan("hexagon", { outline: "round", mode });
      expect(stars.figures.length).toBeGreaterThan(0);
      expect(hexagons.figures.length).toBeGreaterThan(0);
      expect(stars.figures).not.toEqual(hexagons.figures);
    }
  });
});
