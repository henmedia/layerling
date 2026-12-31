import { beforeAll, describe, expect, it } from "vitest";
import type { OcctKernel } from "occt-wasm";
import { offsetSolidSideways } from "@/lib/cadShell";
import { buildHead, exactY, flatAreaAtY, initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";

describe("offsetSolidSideways default head (Issue #3195)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initOffsetSidewaysKernel();
  });

  it("grows and shrinks the default head without cutting off its curved crown", () => {
    const head = buildHead(cad);
    const baseVol = cad.getVolume(head);
    try {
      for (const edges of ["sharp", "round"] as const) {
        const grown = offsetSolidSideways(cad, head, 3, false, edges);
        expect(cad.isValid(grown), `grow ${edges}`).toBe(true);
        const gy = exactY(cad, grown);
        expect(gy.ymin, `grow ${edges} ymin`).toBeCloseTo(0, 2);
        expect(gy.ymax, `grow ${edges} ymax`).toBeCloseTo(233, 2);
        expect(cad.getVolume(grown), `grow ${edges} vol`).toBeGreaterThan(baseVol * 1.08);
        // Only the original tiny 0.8% closing disc (~1.4 mm2), never a large cut oval (~2200 mm2).
        expect(flatAreaAtY(cad, grown, gy.ymax), `grow ${edges} crown flat`).toBeLessThan(20);
        cad.release(grown);

        const shrunk = offsetSolidSideways(cad, head, 3, true, edges);
        expect(cad.isValid(shrunk), `shrink ${edges}`).toBe(true);
        const sy = exactY(cad, shrunk);
        expect(sy.ymin, `shrink ${edges} ymin`).toBeCloseTo(0, 2);
        expect(sy.ymax, `shrink ${edges} ymax`).toBeCloseTo(227, 2);
        expect(cad.getVolume(shrunk), `shrink ${edges} vol`).toBeLessThan(baseVol * 0.92);
        expect(flatAreaAtY(cad, shrunk, sy.ymax), `shrink ${edges} crown flat`).toBeLessThan(20);
        cad.release(shrunk);
      }
    } finally {
      cad.release(head);
    }
  });
});
