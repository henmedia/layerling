import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { holePatternCenters, type FaceOutline, type HolePatternSettings } from "@/lib/holePattern";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

describe("audit gp4-09: perimeter count with corner holes does not exceed perimeterCount on narrow faces", () => {
  it("places at most the requested perimeterCount holes on a narrow rectangle", () => {
    // Inset ring on a 120 x 14 rectangle with size=4, margin=2 (inset=4): sides ~112, 6, 112, 6.
    // With perimeterCount=5, exact shares are [2.37, 0.13, 2.37, 0.13]; flooring to >= 1 gave [2, 1, 2, 1] = 6 > 5.
    const outline: FaceOutline = {
      loops: [[
        { u: -60, v: -7 },
        { u: 60, v: -7 },
        { u: 60, v: 7 },
        { u: -60, v: 7 },
      ]],
    };
    const settings: HolePatternSettings = {
      form: "round",
      size: 4,
      height: 4,
      spacing: 6,
      arrangement: "perimeter",
      perimeterBy: "count",
      perimeterCount: 5,
      perimeterCorners: true,
      margin: 2,
      depth: null,
    };
    const result = holePatternCenters(outline, settings);
    expect(result.tooMany).toBe(false);
    expect(result.centers).toHaveLength(5);
  });
});
