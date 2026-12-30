import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import {
  holePatternCenters,
  normalizeHolePattern,
  type FaceOutline,
  type HolePatternSettings,
  type Point2,
} from "@/lib/holePattern";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const ring = (patch: Partial<HolePatternSettings>) =>
  normalizeHolePattern({ form: "round", size: 6, margin: 10, arrangement: "perimeter", depth: null, ...patch });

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

const wideDumbbell = (): FaceOutline => ({
  loops: [[
    { u: 0, v: 0 },
    { u: 60, v: 0 },
    { u: 60, v: 20 },
    { u: 100, v: 20 },
    { u: 100, v: 0 },
    { u: 160, v: 0 },
    { u: 160, v: 80 },
    { u: 100, v: 80 },
    { u: 100, v: 60 },
    { u: 60, v: 60 },
    { u: 60, v: 80 },
    { u: 0, v: 80 },
  ]],
});

const wideLShape = (): FaceOutline => ({
  loops: [[
    { u: 0, v: 0 },
    { u: 200, v: 0 },
    { u: 200, v: 100 },
    { u: 100, v: 100 },
    { u: 100, v: 200 },
    { u: 0, v: 200 },
  ]],
});

describe("perimeter hole pattern around inward corners", () => {
  it("keeps all 20 round holes around an L-shape inward corner at margin 20 mm", () => {
    for (const perimeterCorners of [true, false]) {
      const { centers, ring: line } = holePatternCenters(
        lShape(),
        ring({ margin: 20, perimeterBy: "count", perimeterCount: 20, perimeterCorners }),
      );
      expect(centers).toHaveLength(20);
      expect(line?.skipped ?? 0).toBe(0);
    }
  });

  it("keeps all 20 round holes around a wide L-shape inward corner at margin 30 mm (and loses none to chord sag on a narrow arm)", () => {
    for (const perimeterCorners of [true, false]) {
      const wide = holePatternCenters(
        wideLShape(),
        ring({ margin: 30, perimeterBy: "count", perimeterCount: 20, perimeterCorners }),
      );
      expect(wide.centers).toHaveLength(20);
      expect(wide.ring?.skipped ?? 0).toBe(0);

      const narrow = holePatternCenters(
        lShape(),
        ring({ margin: 30, perimeterBy: "count", perimeterCount: 20, perimeterCorners }),
      );
      expect(narrow.centers.length + (narrow.ring?.skipped ?? 0)).toBe(20);
    }
  });

  it("keeps all 16 round holes around the four inward corners of a wide-neck dumbbell at margin 10 mm", () => {
    for (const perimeterCorners of [true, false]) {
      const { centers, ring: line } = holePatternCenters(
        wideDumbbell(),
        ring({ margin: 10, perimeterBy: "count", perimeterCount: 16, perimeterCorners }),
      );
      expect(centers).toHaveLength(16);
      expect(line?.skipped ?? 0).toBe(0);
    }
  });
});
