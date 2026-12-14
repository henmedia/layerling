import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { gratingPlatformNaturalSize, gratingPlatformSettings } from "@/lib/gratingPlatform";
import { gratingPlatformTriangles } from "@/lib/gratingPlatformGeometry";
import { entryStairsNaturalSize, entryStairsSettings } from "@/lib/entryStairs";
import { entryStairsTriangles } from "@/lib/entryStairsGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

let manifold: ManifoldToplevel;

beforeAll(async () => {
  manifold = await manifoldModule();
  manifold.setup();
  rememberManifoldRuntime(manifold);
});

describe("audit gp2-09 Manifold union caches in gratingPlatformGeometry and entryStairsGeometry", () => {
  it("reuses the Manifold union in gratingPlatformTriangles across repeated calls and box stretches, bit-identically", () => {
    const settings = gratingPlatformSettings({});
    const natural = gratingPlatformNaturalSize(settings);
    const base = { ...settings, width: natural.width, depth: natural.depth, height: natural.height };
    const unionSpy = vi.spyOn(manifold.Manifold, "union");
    try {
      const first = gratingPlatformTriangles(base);
      expect(unionSpy).toHaveBeenCalledTimes(1);

      const second = gratingPlatformTriangles(base);
      expect(unionSpy).toHaveBeenCalledTimes(1);
      expect(Array.from(second)).toEqual(Array.from(first));

      const stretched = gratingPlatformTriangles({ ...base, width: natural.width * 1.5, depth: natural.depth * 2, height: natural.height * 1.25 });
      expect(unionSpy).toHaveBeenCalledTimes(1);
      expect(stretched.length).toBe(first.length);
      for (let i = 0; i < first.length; i += 3) {
        expect(stretched[i]).toBeCloseTo(first[i] * 1.5, 5);
        expect(stretched[i + 1]).toBeCloseTo(first[i + 1] * 1.25, 5);
        expect(stretched[i + 2]).toBeCloseTo(first[i + 2] * 2, 5);
      }

      // Mutating caller's returned array must not corrupt the cache.
      first[0] = 99999;
      const third = gratingPlatformTriangles(base);
      expect(Array.from(third)).toEqual(Array.from(second));
    } finally {
      unionSpy.mockRestore();
    }
  });

  it("reuses the Manifold union in entryStairsTriangles across repeated calls and box stretches, bit-identically", () => {
    const settings = entryStairsSettings({});
    const natural = entryStairsNaturalSize(settings);
    const base = { ...settings, width: natural.width, depth: natural.depth, height: natural.height };
    const unionSpy = vi.spyOn(manifold.Manifold, "union");
    try {
      const first = entryStairsTriangles(base);
      expect(unionSpy).toHaveBeenCalledTimes(1);

      const second = entryStairsTriangles(base);
      expect(unionSpy).toHaveBeenCalledTimes(1);
      expect(Array.from(second)).toEqual(Array.from(first));

      const stretched = entryStairsTriangles({ ...base, width: natural.width * 1.5, depth: natural.depth * 2, height: natural.height * 1.25 });
      expect(unionSpy).toHaveBeenCalledTimes(1);
      expect(stretched.length).toBe(first.length);
      for (let i = 0; i < first.length; i += 3) {
        expect(stretched[i]).toBeCloseTo(first[i] * 1.5, 5);
        expect(stretched[i + 1]).toBeCloseTo(first[i + 1] * 1.25, 5);
        expect(stretched[i + 2]).toBeCloseTo(first[i + 2] * 2, 5);
      }

      first[0] = 99999;
      const third = entryStairsTriangles(base);
      expect(Array.from(third)).toEqual(Array.from(second));
    } finally {
      unionSpy.mockRestore();
    }
  });
});
