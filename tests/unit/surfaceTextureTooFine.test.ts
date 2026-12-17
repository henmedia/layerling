import { describe, expect, it } from "vitest";
import { applySurfaceTexture, normalizeSurfaceTexture, SURFACE_TEXTURE_PREVIEW_TRIANGLES } from "@/lib/surfaceTexture";

type Vec3 = [number, number, number];

/** A closed box standing on the plate, inside frame, faces wound outward. */
function box(w: number, h: number, d: number): number[] {
  const [x0, x1, y0, y1, z0, z1] = [-w / 2, w / 2, 0, h, -d / 2, d / 2];
  const p: Vec3[] = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
  const faces = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1], [3, 2, 6], [3, 6, 7], [0, 3, 7], [0, 7, 4], [1, 5, 6], [1, 6, 2]];
  return faces.flatMap((face) => face.flatMap((i) => p[i]));
}

/*
 * Discussion #2232: honeycomb, cells and bumps were cut whatever it cost. Bumps 1 mm apart on a 100 mm cube made 1.9
 * million triangles in the preview, honeycomb 4.6 million in 36 seconds. Far beyond the budget they stay uncut now.
 */
describe("a surface texture with far more cells than the budget holds", () => {
  for (const pattern of ["honeycomb", "cells", "bumps"] as const) {
    it(`leaves ${pattern} uncut, within the budget, and says so`, { timeout: 60_000 }, () => {
      const result = applySurfaceTexture(box(100, 100, 100), normalizeSurfaceTexture({ pattern, spacing: 1, depth: 0.3, profile: "round" }), { preview: true });
      expect(result.indices.length / 3).toBeLessThanOrEqual(SURFACE_TEXTURE_PREVIEW_TRIANGLES);
      expect(result.stats.limited).toBe(true);
    });
  }

  // Over the budget only the sides along x were cut, and those along y and z stayed coarse beside them.
  for (const spacing of [6, 1]) {
    it(`cuts all sides or none all round, ${spacing} mm`, { timeout: 60_000 }, () => {
      const settings = normalizeSurfaceTexture({ pattern: "honeycomb", spacing, depth: 0.3, profile: "round", projection: "allRound", bottomFree: 0, topFree: 0 });
      const { vertices, indices } = applySurfaceTexture(box(50, 50, 50), settings, { preview: true, maxTriangles: 30_000 });
      const sides = [0, 0, 0];
      for (let f = 0; f < indices.length; f += 3) {
        const [x, y, z] = [0, 1, 2].map((k) => (vertices[indices[f] * 3 + k] + vertices[indices[f + 1] * 3 + k] + vertices[indices[f + 2] * 3 + k]) / 3);
        const gap = [25 - Math.abs(x), Math.min(y, 50 - y), 25 - Math.abs(z)];
        sides[gap.indexOf(Math.min(...gap))] += 1;
      }
      expect(Math.max(...sides) / Math.min(...sides)).toBeLessThan(1.3);
      if (spacing === 6) expect(indices.length / 3).toBeGreaterThan(30_000);
      else expect(indices.length / 3).toBeLessThanOrEqual(30_000);
    });
  }

  it("still cuts a pattern a little over the budget", { timeout: 60_000 }, () => {
    const settings = normalizeSurfaceTexture({ pattern: "honeycomb", spacing: 4, depth: 0.3, profile: "round" });
    const result = applySurfaceTexture(box(50, 50, 50), settings, { preview: true, maxTriangles: 50_000 });
    expect(result.indices.length / 3).toBeGreaterThan(50_000);
  });
});
