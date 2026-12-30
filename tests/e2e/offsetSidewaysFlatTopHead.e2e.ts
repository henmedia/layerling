import { beforeAll, describe, expect, it } from "vitest";
import type { OcctKernel } from "occt-wasm";
import { offsetSolidSideways } from "@/lib/cadShell";
import { buildHead, exactY, flatAreaAtY, initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";

describe("offsetSolidSideways flat-top head (Issue #3195)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initOffsetSidewaysKernel();
  });

  it("keeps the flat top of headTop 0.3 at its height (despite loose B-spline bounding box)", () => {
    const head = buildHead(cad, { headTop: 0.3 });
    const baseVol = cad.getVolume(head);
    try {
      for (const edges of ["sharp", "round"] as const) {
        const grown = offsetSolidSideways(cad, head, 3, false, edges);
        expect(cad.isValid(grown), `grow ${edges}`).toBe(true);
        const gy = exactY(cad, grown);
        expect(gy.ymin).toBeCloseTo(0, 2);
        expect(gy.ymax).toBeCloseTo(230, 2);
        expect(cad.getVolume(grown)).toBeGreaterThan(baseVol * 1.08);
        expect(flatAreaAtY(cad, grown, 230)).toBeGreaterThan(5000);
        cad.release(grown);
      }
      const shrunk = offsetSolidSideways(cad, head, 3, true, "round");
      expect(cad.isValid(shrunk)).toBe(true);
      const sy = exactY(cad, shrunk);
      expect(sy.ymin).toBeCloseTo(0, 2);
      expect(sy.ymax).toBeCloseTo(230, 2);
      expect(cad.getVolume(shrunk)).toBeLessThan(baseVol * 0.92);
      expect(flatAreaAtY(cad, shrunk, 230)).toBeGreaterThan(1000);
      cad.release(shrunk);
    } finally {
      cad.release(head);
    }
  });
});
