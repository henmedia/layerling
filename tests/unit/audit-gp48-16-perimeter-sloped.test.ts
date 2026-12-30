import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import {
  holePatternCenters,
  normalizeHolePattern,
  rectangleOutline,
  type FaceOutline,
} from "@/lib/holePattern";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

describe("Audit gp48-16: sloped perimeter holes keep full ring", () => {
  const rect = rectangleOutline(0, 0, 200, 140);
  const flange: FaceOutline = {
    loops: [...rectangleOutline(0, 0, 200, 140).loops, ...rectangleOutline(25, 25, 175, 115).loops],
  };

  it.each([-45, -15, 15, 30, 45])("keeps all 8 sloped round perimeter holes on a rectangle at tilt %s deg", (holeTilt) => {
    for (const margin of [0, 3, 10]) {
      const settings = normalizeHolePattern({
        form: "round",
        size: 6,
        margin,
        holeTilt,
        arrangement: "perimeter",
        perimeterBy: "count",
        perimeterCount: 8,
        depth: null,
      });
      const result = holePatternCenters(rect, settings, 8);
      expect(result.centers).toHaveLength(8);
      expect(result.ring?.skipped).toBe(0);
    }
  });

  it("keeps sloped perimeter holes on a flange and only counts inner-edge skips", () => {
    const settings = normalizeHolePattern({
      form: "round",
      size: 6,
      margin: 3,
      holeTilt: 15,
      arrangement: "perimeter",
      perimeterBy: "count",
      perimeterCount: 8,
      depth: null,
    });
    const result = holePatternCenters(flange, settings, 8);
    expect(result.centers.length + (result.ring?.skipped ?? 0)).toBe(8);
    expect(result.centers).toHaveLength(8);
    expect(result.ring?.skipped).toBe(0);
  });
});
