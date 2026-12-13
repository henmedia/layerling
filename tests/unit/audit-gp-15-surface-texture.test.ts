import { describe, expect, it } from "vitest";
import {
  simplifySurfaceTextureOutline,
  SURFACE_TEXTURE_MAX_REGION_POINTS,
  surfaceTextureRegionDistance,
} from "@/lib/surfaceTexture";

describe("audit-gp-15 surfaceTexture", () => {
  it("simplifySurfaceTextureOutline terminates when tolerance is 0, negative, or NaN on large rings", () => {
    const circle: Array<[number, number]> = Array.from({ length: SURFACE_TEXTURE_MAX_REGION_POINTS + 40 }, (_, i) => {
      const a = (i / (SURFACE_TEXTURE_MAX_REGION_POINTS + 40)) * 2 * Math.PI;
      return [Math.cos(a) * 20, Math.sin(a) * 20];
    });
    for (const badTolerance of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const simplified = simplifySurfaceTextureOutline(circle, badTolerance);
      expect(simplified.length).toBeGreaterThanOrEqual(3);
      expect(simplified.length).toBeLessThanOrEqual(SURFACE_TEXTURE_MAX_REGION_POINTS);
    }
  });

  it("surfaceTextureRegionDistance ignores trailing odd coordinate instead of returning NaN", () => {
    // 10x10 square with an extra trailing coordinate
    const oddOutline = [0, 0, 10, 0, 10, 10, 0, 10, 999];
    const dist = surfaceTextureRegionDistance(oddOutline, 5, 5);
    expect(Number.isFinite(dist)).toBe(true);
    expect(dist).toBeCloseTo(5, 6);
  });
});
