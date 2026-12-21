import { describe, expect, it } from "vitest";
import { DEFAULT_HOLE_PATTERN, holeCrossSection, holePatternCenters, holePatternCutsAtEdge, normalizeHolePattern, type FaceOutline, type HolePatternSettings } from "@/lib/holePattern";

const rect = (width: number, depth: number): FaceOutline => ({
  loops: [[{ u: -width / 2, v: -depth / 2 }, { u: width / 2, v: -depth / 2 }, { u: width / 2, v: depth / 2 }, { u: -width / 2, v: depth / 2 }]],
});
const settings = (extra: Partial<HolePatternSettings>): HolePatternSettings => ({ ...DEFAULT_HOLE_PATTERN, form: "round", size: 15, spacing: 16, margin: 2, ...extra });
const perRow = (centers: { u: number; v: number }[]) => {
  const rows = new Map<number, number>();
  for (const c of centers) rows.set(Math.round(c.v * 100), (rows.get(Math.round(c.v * 100)) ?? 0) + 1);
  return [...rows.entries()].sort((a, b) => a[0] - b[0]).map((entry) => entry[1]);
};

describe("hole pattern by number (Discussion #2803)", () => {
  it("gives 48 staggered holes from 10 per row and 5 rows, about the middle", () => {
    const result = holePatternCenters(rect(180, 90), settings({ perRow: 10, rowCount: 5 }));
    expect(perRow(result.centers)).toEqual([10, 9, 10, 9, 10]);
    expect(result.countShort).toBeUndefined();
    expect(result.centers.reduce((sum, c) => sum + c.u, 0)).toBeCloseTo(0);
    expect(result.centers.reduce((sum, c) => sum + c.v, 0)).toBeCloseTo(0);
  });

  it("runs the rows along the face's longer side", () => {
    const result = holePatternCenters(rect(90, 180), settings({ perRow: 10, rowCount: 5 }));
    expect(result.centers).toHaveLength(48);
    expect(Math.max(...result.centers.map((c) => Math.abs(c.v)))).toBeCloseTo(72);
    expect(Math.max(...result.centers.map((c) => Math.abs(c.u)))).toBeLessThan(30);
  });

  it("keeps hexagons apart when the rows are turned", () => {
    const { centers } = holePatternCenters(rect(90, 180), settings({ form: "hexagon", size: 15, spacing: 13.5, perRow: 6, rowCount: 4 }));
    for (const a of centers) for (const b of centers) if (a !== b) expect(Math.hypot(a.u - b.u, a.v - b.v)).toBeGreaterThan(15);
  });

  it("gives a grid the same number in every row", () => {
    const result = holePatternCenters(rect(180, 90), settings({ arrangement: "grid", perRow: 8, rowCount: 3 }));
    expect(perRow(result.centers)).toEqual([8, 8, 8]);
  });

  it("fills the direction left at 0", () => {
    expect(new Set(perRow(holePatternCenters(rect(200, 90), settings({ arrangement: "grid", perRow: 4 })).centers))).toEqual(new Set([4]));
    expect(perRow(holePatternCenters(rect(200, 90), settings({ arrangement: "grid", rowCount: 2 })).centers)).toEqual([12, 12]);
  });

  it("makes only holes that fit and says so", () => {
    const result = holePatternCenters(rect(100, 90), settings({ perRow: 10, rowCount: 5 }));
    expect(result.countShort).toBe(true);
    expect(result.centers.every((c) => Math.abs(c.u) + 7.5 + 2 <= 50 + 1e-6)).toBe(true);
    expect(holePatternCenters(rect(10, 10), settings({ perRow: 3 })).centers).toEqual([]);
  });

  it("keeps the holes whole with no margin, and settings without numbers as they were", () => {
    expect(holePatternCutsAtEdge(settings({ margin: 0 }))).toBe(true);
    expect(holePatternCutsAtEdge(settings({ margin: 0, perRow: 5 }))).toBe(false);
    expect(normalizeHolePattern({ ...DEFAULT_HOLE_PATTERN })).not.toHaveProperty("perRow");
    expect(normalizeHolePattern({ ...DEFAULT_HOLE_PATTERN, perRow: 0, rowCount: 0 })).not.toHaveProperty("rowCount");
    expect(normalizeHolePattern({ ...DEFAULT_HOLE_PATTERN, perRow: 10, rowCount: 5 })).toMatchObject({ perRow: 10, rowCount: 5 });
  });

  it("keeps the wall when the rows are turned, for slots and for sloping holes (review)", () => {
    const cases: Partial<HolePatternSettings>[] = [
      { form: "slot", size: 12, height: 4, spacing: 22, rowSpacing: 3.19, perRow: 5, rowCount: 3 },
      { form: "rectangle", size: 4, height: 20, spacing: 10, rowSpacing: 10.2, perRow: 4, rowCount: 3 },
      { size: 10, spacing: 16, holeTilt: 60, perRow: 4, rowCount: 3 },
    ];
    for (const extra of cases) {
      const asked = settings(extra);
      const { centers } = holePatternCenters(rect(120, 240), asked);
      expect(centers.length).toBeGreaterThan(1);
      const section = holeCrossSection(asked);
      const squash = Math.cos(((asked.holeTilt ?? 0) * Math.PI) / 180);
      const width = Math.max(...section.map((p) => p.u)) - Math.min(...section.map((p) => p.u));
      const height = Math.max(...section.map((p) => p.v)) - Math.min(...section.map((p) => p.v));
      for (const a of centers) {
        for (const b of centers) {
          if (a === b) continue;
          // Far enough apart one way or the other, square to the holes (their round ends only add to it).
          const free = Math.max(Math.abs(a.u - b.u) - width, Math.abs(a.v - b.v) * squash - height);
          if (extra.form) expect(free).toBeGreaterThan(0.39);
          else expect(Math.hypot(a.u - b.u, (a.v - b.v) * squash) - width).toBeGreaterThan(0.39);
        }
      }
    }
  });

  it("does not let the slope's way through the wall widen the turned steps (review)", () => {
    const asked = settings({ arrangement: "grid", size: 6, spacing: 10, holeTilt: 45, perRow: 6, rowCount: 3 });
    expect(holePatternCenters(rect(80, 120), asked, 20).countShort).toBeUndefined();
  });

  it("zigzags a single staggered hole per row about the middle (review)", () => {
    const { centers } = holePatternCenters(rect(180, 90), settings({ size: 10, spacing: 20, perRow: 1, rowCount: 2 }));
    expect(centers.reduce((sum, c) => sum + c.u, 0)).toBeCloseTo(0);
  });

  it("stands a single row of one in the middle, and leaves a clear turned slot grid as asked (review)", () => {
    for (const face of [rect(100, 14), rect(18, 14), rect(14, 18)]) {
      const { centers } = holePatternCenters(face, settings({ size: 6, spacing: 20, perRow: 1 }));
      expect(centers).toHaveLength(1);
      expect(Math.hypot(centers[0].u, centers[0].v)).toBeCloseTo(0);
    }
    const slots = settings({ form: "slot", arrangement: "grid", size: 20, height: 4, holeAngle: 45, spacing: 6.223, rowSpacing: 16.405, perRow: 3, rowCount: 4 });
    expect(holePatternCenters(rect(50, 100), slots).centers).toHaveLength(12);
  });
});
