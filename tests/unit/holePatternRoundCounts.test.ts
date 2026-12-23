import { describe, expect, it } from "vitest";
import {
  DEFAULT_HOLE_PATTERN,
  HOLE_PATTERN_MIN_WALL,
  holeFootprintPolygon,
  holePatternRowSpacing,
  holePatternRowSpacingPatch,
  normalizeHolePattern,
  roundWallCenters,
  segmentSegmentDistance,
  type HolePatternSettings,
  type RoundWallOutline,
} from "@/lib/holePattern";

/*
 * A number of holes round a round wall (Discussion #2982): typed in, they are shared out evenly round the whole wall,
 * whatever the spacing says, and a number of rows stands about the middle of it.
 */

type Point = { u: number; v: number };

/** A wall of this radius and height laid flat, `from` to `to` as parts of the way round, with an opening if asked. */
function wall(radius: number, height: number, options: { part?: number; opening?: { u: number; v: number; width: number; height: number } } = {}): RoundWallOutline {
  const circumference = 2 * Math.PI * radius;
  const closed = options.part === undefined;
  const low = closed ? -circumference / 2 : -(circumference * options.part!) / 2;
  const high = -low;
  const { opening } = options;
  // The wall as columns, the ones of the opening in two pieces above and below it.
  const cuts = [low, high, ...(opening ? [opening.u - opening.width / 2, opening.u + opening.width / 2] : [])].sort((a, b) => a - b);
  const triangles: Point[][] = [];
  const add = (u0: number, u1: number, v0: number, v1: number) => {
    triangles.push([{ u: u0, v: v0 }, { u: u1, v: v0 }, { u: u1, v: v1 }], [{ u: u0, v: v0 }, { u: u1, v: v1 }, { u: u0, v: v1 }]);
  };
  for (let i = 0; i + 1 < cuts.length; i += 1) {
    if (opening && i === 1) {
      add(cuts[i], cuts[i + 1], 0, opening.v - opening.height / 2);
      add(cuts[i], cuts[i + 1], opening.v + opening.height / 2, height);
    } else add(cuts[i], cuts[i + 1], 0, height);
  }
  const edges: [Point, Point][] = [[{ u: low, v: 0 }, { u: high, v: 0 }], [{ u: low, v: height }, { u: high, v: height }]];
  if (!closed) edges.push([{ u: low, v: 0 }, { u: low, v: height }], [{ u: high, v: 0 }, { u: high, v: height }]);
  if (opening) {
    const [u0, u1, v0, v1] = [opening.u - opening.width / 2, opening.u + opening.width / 2, opening.v - opening.height / 2, opening.v + opening.height / 2];
    edges.push([{ u: u0, v: v0 }, { u: u1, v: v0 }], [{ u: u1, v: v0 }, { u: u1, v: v1 }], [{ u: u1, v: v1 }, { u: u0, v: v1 }], [{ u: u0, v: v1 }, { u: u0, v: v0 }]);
  }
  return { radius, circumference, closed, triangles, edges };
}

const settings = (extra: Partial<HolePatternSettings>) => normalizeHolePattern({ ...DEFAULT_HOLE_PATTERN, form: "round", size: 5, spacing: 9, margin: 2, ...extra });

/** The rows from the bottom up, each with its holes in order round the wall. */
function rowsOf(centers: Point[]) {
  const rows = new Map<number, number[]>();
  for (const c of centers) rows.set(Math.round(c.v * 1000), [...(rows.get(Math.round(c.v * 1000)) ?? []), c.u]);
  return [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([v, us]) => ({ v: v / 1000, us: us.sort((a, b) => a - b) }));
}

/** The least wall between any two holes on the face, measured across the place where the wall closes too. */
function leastWall(outline: RoundWallOutline, asked: HolePatternSettings, centers: Point[]) {
  const polygon = holeFootprintPolygon(asked).map((point) => ({ u: outline.radius * Math.asin(point.u / outline.radius), v: point.v }));
  let least = Infinity;
  for (let a = 0; a < centers.length; a += 1) {
    for (let b = a + 1; b < centers.length; b += 1) {
      for (const round of outline.closed ? [-outline.circumference, 0, outline.circumference] : [0]) {
        const dU = centers[b].u - centers[a].u + round;
        const dV = centers[b].v - centers[a].v;
        if (Math.hypot(dU, dV) > 60) continue;
        for (let i = 0; i < polygon.length; i += 1) {
          for (let j = 0; j < polygon.length; j += 1) {
            const move = (point: Point) => ({ u: point.u + dU, v: point.v + dV });
            least = Math.min(least, segmentSegmentDistance(polygon[i], polygon[(i + 1) % polygon.length], move(polygon[j]), move(polygon[(j + 1) % polygon.length])));
          }
        }
      }
    }
  }
  return least;
}

describe("a number of holes round a wall (Discussion #2982)", () => {
  const tube = wall(25, 40);

  it("spreads exactly that many evenly round, whatever the spacing", () => {
    for (const spacing of [6, 9, 30]) {
      const result = roundWallCenters(tube, settings({ arrangement: "grid", spacing, perRow: 12, rowCount: 1 }));
      expect(result.centers).toHaveLength(12);
      expect(result.columns).toBe(12);
      expect(result.spacing).toBeCloseTo(tube.circumference / 12);
      expect(result.countShort).toBeUndefined();
      const [{ us, v }] = rowsOf(result.centers);
      expect(v).toBeCloseTo(20);
      for (let i = 1; i < us.length; i += 1) expect(us[i] - us[i - 1]).toBeCloseTo(tube.circumference / 12);
      expect(us[0] + tube.circumference - us[us.length - 1]).toBeCloseTo(tube.circumference / 12);
    }
  });

  it("puts a hole where the wall was picked", () => {
    const { centers } = roundWallCenters(tube, settings({ arrangement: "grid", perRow: 7, rowCount: 1 }));
    expect(centers.some((c) => Math.abs(c.u) < 1e-6)).toBe(true);
  });

  it("gives every staggered row the same number, half a step over", () => {
    const result = roundWallCenters(tube, settings({ arrangement: "staggered", perRow: 10, rowCount: 3 }));
    const rows = rowsOf(result.centers);
    expect(rows.map((row) => row.us.length)).toEqual([10, 10, 10]);
    const step = tube.circumference / 10;
    const over = ((((rows[1].us[0] - rows[0].us[0]) % step) + step) % step);
    expect(over).toBeCloseTo(step / 2);
    expect(rows[2].v - rows[0].v).toBeCloseTo(2 * holePatternRowSpacing(settings({ arrangement: "staggered" })));
    expect((rows[0].v + rows[2].v) / 2).toBeCloseTo(20);
    expect(result.countShort).toBeUndefined();
  });

  it("fills the number left at 0: rows as many as fit, or holes round by the spacing", () => {
    const byRow = roundWallCenters(tube, settings({ arrangement: "grid", perRow: 8 }));
    expect(byRow.rows).toBeGreaterThan(2);
    expect(rowsOf(byRow.centers).every((row) => row.us.length === 8)).toBe(true);
    expect(byRow.countShort).toBeUndefined();
    const byCount = roundWallCenters(tube, settings({ arrangement: "grid", rowCount: 2 }));
    expect(rowsOf(byCount.centers).map((row) => row.us.length)).toEqual([17, 17]);
    expect(byCount.countShort).toBeUndefined();
  });

  it("makes as many as leave a wall between them where more were asked for, and says so", () => {
    const asked = settings({ arrangement: "grid", perRow: 60, rowCount: 1 });
    const result = roundWallCenters(tube, asked);
    expect(result.countShort).toBe(true);
    expect(result.columns).toBe(Math.floor(tube.circumference / (2 * 25 * Math.asin(2.5 / 25) + HOLE_PATTERN_MIN_WALL)));
    expect(result.centers).toHaveLength(result.columns!);
    expect(leastWall(tube, asked, result.centers)).toBeGreaterThan(HOLE_PATTERN_MIN_WALL - 1e-3);
  });

  it("says so where not all rows fit, or an opening takes holes out of a row", () => {
    const rows = roundWallCenters(tube, settings({ arrangement: "grid", perRow: 6, rowCount: 9 }));
    expect(rows.countShort).toBe(true);
    expect(rows.rows).toBeLessThan(9);
    expect(rows.centers.length).toBeGreaterThan(0);
    const opened = wall(25, 40, { opening: { u: 0, v: 20, width: 40, height: 20 } });
    const holed = roundWallCenters(opened, settings({ arrangement: "grid", perRow: 12, rowCount: 1 }));
    expect(holed.countShort).toBe(true);
    expect(holed.centers.length).toBeLessThan(12);
    expect(holed.centers.every((c) => Math.abs(c.u) > 20 + 2 + 2.5 - 1e-6)).toBe(true);
  });

  it("keeps the rows clear of each other where the number brings a row's holes closer than the spacing", () => {
    // Slots whose rows interlock at the spacing set; at 12 round a radius of 25 they stand 13 mm apart instead of 22.
    for (const extra of [
      { form: "slot", size: 12, height: 4, spacing: 26, rowSpacing: 2.2, perRow: 12 },
      { form: "slot", size: 12, height: 4, holeAngle: 30, spacing: 26, rowSpacing: 4, perRow: 11 },
      { form: "rectangle", size: 6, height: 3, holeAngle: 45, spacing: 20, rowSpacing: 3, perRow: 18 },
      { form: "hexagon", size: 8, holeAngle: 20, spacing: 8.5, perRow: 17 },
      { form: "square", size: 6, holeAngle: 45, spacing: 9, perRow: 16 },
    ] as Partial<HolePatternSettings>[]) {
      for (const arrangement of ["staggered", "grid"] as const) {
        const asked = settings({ ...extra, arrangement });
        const result = roundWallCenters(tube, asked);
        expect(result.rows).toBeGreaterThan(1);
        // What the window shows as the row spacing is what is made.
        const rows = rowsOf(result.centers);
        expect(rows[1].v - rows[0].v).toBeCloseTo(result.rowSpacing!, 2);
        expect(result.rowSpacing!).toBeGreaterThanOrEqual(holePatternRowSpacing(asked) - 1e-9);
        expect(leastWall(tube, asked, result.centers)).toBeGreaterThan(HOLE_PATTERN_MIN_WALL - 1e-3);
      }
    }
  });

  it("goes by the spacing on a part of a wall, with both numbers about its middle", () => {
    const half = wall(25, 40, { part: 0.5 });
    const result = roundWallCenters(half, settings({ arrangement: "grid", perRow: 5, rowCount: 2 }));
    const rows = rowsOf(result.centers);
    expect(rows.map((row) => row.us.length)).toEqual([5, 5]);
    expect(rows[0].us[1] - rows[0].us[0]).toBeCloseTo(9);
    expect(rows[0].us[0] + rows[0].us[4]).toBeCloseTo(0);
    expect(rows[1].v - rows[0].v).toBeCloseTo(9);
    expect(result.countShort).toBeUndefined();
    expect(roundWallCenters(half, settings({ arrangement: "grid", perRow: 20, rowCount: 2 })).countShort).toBe(true);
    // The rows go round the wall also where it is higher than it is wide.
    const high = wall(10, 80, { part: 0.5 });
    expect(rowsOf(roundWallCenters(high, settings({ arrangement: "grid", perRow: 2, rowCount: 6 })).centers).map((row) => row.us.length)).toEqual([2, 2, 2, 2, 2, 2]);
  });

  it("leaves a random arrangement and a pattern without numbers as they were", () => {
    const random = settings({ arrangement: "random", randomCount: 15 });
    expect(roundWallCenters(tube, { ...random, perRow: 4, rowCount: 1 })).toEqual(roundWallCenters(tube, random));
    const plain = roundWallCenters(tube, settings({}));
    expect(plain.columns).toBe(Math.floor(tube.circumference / 9));
    expect(plain).not.toHaveProperty("countShort");
    expect(plain).not.toHaveProperty("rowSpacing");
  });

  it("sets the rows apart by the row spacing for every form", () => {
    for (const extra of [{ arrangement: "grid" }, { arrangement: "staggered" }, { form: "slot", size: 8, height: 4, arrangement: "staggered" }] as Partial<HolePatternSettings>[]) {
      const base = settings(extra);
      const wider = normalizeHolePattern({ ...base, ...holePatternRowSpacingPatch(base, 14) });
      expect(holePatternRowSpacing(wider)).toBeCloseTo(14);
    }
  });

  it("lets the rows of a few slots round a wall interlock, whatever spacing was set before (Antigravity, rounds 1 and 2)", () => {
    const slots = settings({ form: "slot", size: 12, height: 5, spacing: 15, arrangement: "staggered", perRow: 6 });
    const asked = { ...slots, ...holePatternRowSpacingPatch(slots, 3) };
    const closer = normalizeHolePattern(asked, true);
    expect(closer).toMatchObject({ rowSpacing: 3, spacing: 15 });
    const result = roundWallCenters(tube, closer);
    expect(result.rowSpacing).toBeCloseTo(3);
    expect(leastWall(tube, closer, result.centers)).toBeGreaterThan(HOLE_PATTERN_MIN_WALL - 1e-3);
    // Another number, form or face afterwards starts from the spacing that was set, and its rows keep clear again.
    const more = normalizeHolePattern({ ...closer, perRow: 11 }, true);
    expect(leastWall(tube, more, roundWallCenters(tube, more).centers)).toBeGreaterThan(HOLE_PATTERN_MIN_WALL - 1e-3);
    expect(normalizeHolePattern({ ...closer, form: "round" }, true).spacing).toBe(15);
    for (const left of [normalizeHolePattern({ ...closer, perRow: 0 }, true), normalizeHolePattern({ ...closer, arrangement: "random" }, true), normalizeHolePattern(closer)]) {
      expect(left.spacing).toBe(15);
      expect(left.rowSpacing).toBeGreaterThan(5);
    }
  });

  it("says so too where a hole is too wide for the wall", () => {
    expect(roundWallCenters(wall(3, 40), settings({ arrangement: "grid", size: 6, perRow: 4 }))).toMatchObject({ centers: [], countShort: true });
    expect(roundWallCenters(wall(3, 40), settings({ arrangement: "grid", size: 6 }))).not.toHaveProperty("countShort");
  });
});
