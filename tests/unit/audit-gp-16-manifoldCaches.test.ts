import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { archPartNaturalSize, archPartTriangles } from "@/lib/archPartShape";
import { cagedLadderNaturalSize, cagedLadderSettings } from "@/lib/cagedLadder";
import { cagedLadderTriangles } from "@/lib/cagedLadderGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

let manifold: ManifoldToplevel;

beforeAll(async () => {
  manifold = await manifoldModule();
  manifold.setup();
  rememberManifoldRuntime(manifold);
});

describe("Manifold union caches in archPartShape and cagedLadderGeometry", () => {
  it("reuses the Manifold union in archPartTriangles across withOpen and box stretch, bit-identically", () => {
    const model = "rundbogenfenster";
    const natural = archPartNaturalSize({ archPartModel: model });
    const base = { archPartModel: model, width: natural.width, depth: natural.depth, height: natural.height };
    const unionSpy = vi.spyOn(manifold.Manifold, "union");
    try {
      const first = archPartTriangles(base, true);
      expect(unionSpy).toHaveBeenCalledTimes(1);

      const second = archPartTriangles(base, true);
      expect(unionSpy).toHaveBeenCalledTimes(1);
      expect(Array.from(second)).toEqual(Array.from(first));

      // Export/boolean call (withOpen = false) shares the same Manifold union.
      const closed = archPartTriangles(base, false);
      expect(unionSpy).toHaveBeenCalledTimes(1);
      expect(closed.length).toBeGreaterThan(0);

      // Stretching the box reuses the cached union and does not mutate it.
      const stretched = archPartTriangles({ ...base, width: natural.width * 2 }, true);
      expect(unionSpy).toHaveBeenCalledTimes(1);
      expect(stretched.length).toBe(first.length);
      for (let i = 0; i < first.length; i += 3) {
        expect(stretched[i]).toBeCloseTo(first[i] * 2, 5);
        expect(stretched[i + 1]).toBe(first[i + 1]);
        expect(stretched[i + 2]).toBe(first[i + 2]);
      }

      // Re-reading unstretched proves the cache was not mutated.
      const third = archPartTriangles(base, true);
      expect(Array.from(third)).toEqual(Array.from(first));
    } finally {
      unionSpy.mockRestore();
    }
  });

  it("reuses the Manifold union in cagedLadderTriangles across repeated calls and box stretches, bit-identically", () => {
    const settings = cagedLadderSettings({});
    const natural = cagedLadderNaturalSize(settings);
    const base = { ...settings, width: natural.width, depth: natural.depth, height: 45 };
    const unionSpy = vi.spyOn(manifold.Manifold, "union");
    try {
      const first = cagedLadderTriangles(base);
      expect(unionSpy).toHaveBeenCalledTimes(1);

      const second = cagedLadderTriangles(base);
      expect(unionSpy).toHaveBeenCalledTimes(1);
      expect(Array.from(second)).toEqual(Array.from(first));

      const stretched = cagedLadderTriangles({ ...base, width: natural.width * 1.5, depth: natural.depth * 2 });
      expect(unionSpy).toHaveBeenCalledTimes(1);
      expect(stretched.length).toBe(first.length);
      for (let i = 0; i < first.length; i += 3) {
        expect(stretched[i]).toBeCloseTo(first[i] * 1.5, 5);
        expect(stretched[i + 1]).toBe(first[i + 1]);
        expect(stretched[i + 2]).toBeCloseTo(first[i + 2] * 2, 5);
      }

      // Mutating caller's returned array must not corrupt the cache.
      first[0] = 99999;
      const third = cagedLadderTriangles(base);
      expect(Array.from(third)).toEqual(Array.from(second));
    } finally {
      unionSpy.mockRestore();
    }
  });
});
