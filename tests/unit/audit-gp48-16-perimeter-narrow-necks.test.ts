import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import {
  HOLE_PATTERN_MIN_WALL,
  holeFitPolygon,
  holePatternCenters,
  normalizeHolePattern,
  rectangleOutline,
  segmentSegmentDistance,
  type FaceOutline,
  type HolePatternSettings,
  type Point2,
} from "@/lib/holePattern";
import { holePatternShapes, type PerforableFace } from "@/lib/holePatternShapes";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const ring = (patch: Partial<HolePatternSettings>) =>
  normalizeHolePattern({ form: "round", size: 6, margin: 3, arrangement: "perimeter", depth: null, ...patch });

const narrowDumbbell = (): FaceOutline => ({
  loops: [[
    { u: 0, v: 0 },
    { u: 60, v: 0 },
    { u: 60, v: 32 },
    { u: 100, v: 32 },
    { u: 100, v: 0 },
    { u: 160, v: 0 },
    { u: 160, v: 80 },
    { u: 100, v: 80 },
    { u: 100, v: 48 },
    { u: 60, v: 48 },
    { u: 60, v: 80 },
    { u: 0, v: 80 },
  ]],
});

const lShape = (): FaceOutline => ({
  loops: [[
    { u: 0, v: 0 },
    { u: 160, v: 0 },
    { u: 160, v: 70 },
    { u: 70, v: 70 },
    { u: 70, v: 160 },
    { u: 0, v: 160 },
  ]],
});

function insidePoly(loop: readonly Point2[], p: Point2): boolean {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i, i += 1) {
    const a = loop[i];
    const b = loop[j];
    if ((a.v > p.v) !== (b.v > p.v) && p.u < ((b.u - a.u) * (p.v - a.v)) / (b.v - a.v) + a.u) {
      inside = !inside;
    }
  }
  return inside;
}

function minPairGap(centers: readonly Point2[], settings: HolePatternSettings): number {
  const fp = holeFitPolygon(settings, 0);
  const polys = centers.map((c) => fp.map((p) => ({ u: c.u + p.u, v: c.v + p.v })));
  let best = Infinity;
  for (let i = 0; i < polys.length; i += 1) {
    for (let j = i + 1; j < polys.length; j += 1) {
      const a = polys[i];
      const b = polys[j];
      if (a.some((p) => insidePoly(b, p)) || b.some((p) => insidePoly(a, p))) return -1;
      for (let e1 = 0; e1 < a.length; e1 += 1) {
        for (let e2 = 0; e2 < b.length; e2 += 1) {
          best = Math.min(best, segmentSegmentDistance(a[e1], a[(e1 + 1) % a.length], b[e2], b[(e2 + 1) % b.length]));
        }
      }
    }
  }
  return best;
}

describe("perimeter hole pattern on narrow necks", () => {
  it.each<[string, Partial<HolePatternSettings>]>([
    ["round by spacing", { form: "round", size: 6, margin: 3, spacing: 15, perimeterBy: "spacing" }],
    ["round by count", { form: "round", size: 6, margin: 3, perimeterBy: "count", perimeterCount: 16 }],
    ["square turned", { form: "square", size: 6, margin: 3, holeAngle: 45, perimeterBy: "count", perimeterCount: 17 }],
    ["rectangle", { form: "rectangle", size: 5, height: 8, margin: 1, spacing: 15, perimeterBy: "spacing" }],
    ["hexagon", { form: "hexagon", size: 6, margin: 2, spacing: 14, perimeterBy: "spacing" }],
    ["teardrop", { form: "teardrop", size: 6, margin: 2, spacing: 15, perimeterBy: "spacing" }],
  ])("drops overlapping holes on a narrow dumbbell neck and counts them in skipped: %s", (_label, patch) => {
    const settings = ring(patch);
    const result = holePatternCenters(narrowDumbbell(), settings);
    expect(result.centers.length).toBeGreaterThan(0);
    expect(result.ring?.skipped ?? 0).toBeGreaterThan(0);
    expect(minPairGap(result.centers, settings)).toBeGreaterThanOrEqual(HOLE_PATTERN_MIN_WALL - 1e-4);
  });

  it("keeps the wide lobes of the dumbbell evenly populated and unchanged", () => {
    const settings = ring({ form: "round", size: 6, margin: 3, spacing: 20, perimeterBy: "spacing" });
    const result = holePatternCenters(narrowDumbbell(), settings);
    // Outer vertical edges of left lobe (u = 6) and right lobe (u = 154) are 68 mm long -> 4 holes each (at v = 6, 28.67, 51.33, 74).
    const leftEdge = result.centers.filter((c) => Math.abs(c.u - 6) < 0.05).map((c) => c.v).sort((a, b) => a - b);
    const rightEdge = result.centers.filter((c) => Math.abs(c.u - 154) < 0.05).map((c) => c.v).sort((a, b) => a - b);
    expect(leftEdge).toHaveLength(4);
    expect(rightEdge).toHaveLength(4);
    for (let i = 0; i < 4; i += 1) {
      expect(leftEdge[i]).toBeCloseTo(6 + (68 * i) / 3, 3);
      expect(rightEdge[i]).toBeCloseTo(6 + (68 * i) / 3, 3);
    }
  });

  it("drops overlapping holes on narrow L-shape arms at large margin and is deterministic", () => {
    const settings = ring({ form: "square", size: 6, margin: 30, spacing: 14, perimeterBy: "spacing" });
    const first = holePatternCenters(lShape(), settings);
    const second = holePatternCenters(lShape(), settings);
    expect(first.centers).toEqual(second.centers);
    expect(first.ring?.skipped ?? 0).toBeGreaterThan(0);
    expect(minPairGap(first.centers, settings)).toBeGreaterThanOrEqual(HOLE_PATTERN_MIN_WALL - 1e-4);
  });

  it("reports skipped identically through holePatternShapes (used by panel and perforate_face)", () => {
    const settings = ring({ form: "round", size: 6, margin: 3, spacing: 15, perimeterBy: "spacing" });
    const direct = holePatternCenters(narrowDumbbell(), settings);
    const face: PerforableFace = {
      workplane: { origin: { x: 0, y: 10, z: 0 }, normal: { x: 0, y: 1, z: 0 }, xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 } } as PerforableFace["workplane"],
      outline: narrowDumbbell(),
      thickness: 10,
    };
    const shaped = holePatternShapes(face, settings, "Hole");
    expect(shaped.holes).toHaveLength(direct.centers.length);
    expect(shaped.ring?.skipped).toBe(direct.ring?.skipped);
    expect(shaped.ring?.skipped ?? 0).toBeGreaterThan(0);
  });

  it("leaves a wide plate untouched with zero skipped", () => {
    const settings = ring({ form: "round", size: 6, margin: 5, spacing: 20, perimeterBy: "spacing" });
    const wide = holePatternCenters(rectangleOutline(0, 0, 200, 120), settings);
    expect(wide.ring?.skipped).toBe(0);
    expect(minPairGap(wide.centers, settings)).toBeGreaterThanOrEqual(HOLE_PATTERN_MIN_WALL - 1e-4);
  });

  it("keeps sloped holes on a wide plate without false drops", () => {
    const settings = ring({ form: "round", size: 6, margin: 5, spacing: 15, holeTilt: 30, perimeterBy: "spacing" });
    const wide = holePatternCenters(rectangleOutline(0, 0, 200, 140), settings, 10);
    expect(wide.ring?.skipped).toBe(0);
    expect(wide.centers.length).toBeGreaterThan(8);
  });
});
