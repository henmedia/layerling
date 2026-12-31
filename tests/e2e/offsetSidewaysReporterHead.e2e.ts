import { beforeAll, describe, expect, it } from "vitest";
import type { OcctKernel } from "occt-wasm";
import { offsetSolidSideways } from "@/lib/cadShell";
import { buildHead, exactY, flatAreaAtY, initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";

describe("offsetSolidSideways reporter head (Issue #3195)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initOffsetSidewaysKernel();
  });

  it("grows and shrinks the reporter's head (Issue #3195) cleanly without a flat crown", () => {
    const head = buildHead(cad, {
      width: 241,
      depth: 278,
      height: 303,
      headCrown: 0.45,
      headJaw: 0.8733333333333333,
      headNeck: 1,
      headTop: 0,
    });
    const baseVol = cad.getVolume(head);
    try {
      for (const edges of ["sharp", "round"] as const) {
        const grown = offsetSolidSideways(cad, head, 3, false, edges);
        expect(cad.isValid(grown), `grow ${edges}`).toBe(true);
        const gy = exactY(cad, grown);
        expect(gy.ymin, `grow ${edges} ymin`).toBeCloseTo(0, 2);
        expect(gy.ymax, `grow ${edges} ymax`).toBeCloseTo(306, 2);
        expect(cad.getVolume(grown), `grow ${edges} vol`).toBeGreaterThan(baseVol * 1.05);
        // Old code cut a ~4040 mm2 flat oval onto the crown; new keeps only the ~3.4 mm2 closing disc.
        expect(flatAreaAtY(cad, grown, gy.ymax), `grow ${edges} crown flat`).toBeLessThan(20);
        cad.release(grown);

        const shrunk = offsetSolidSideways(cad, head, 3, true, edges);
        expect(cad.isValid(shrunk), `shrink ${edges}`).toBe(true);
        const sy = exactY(cad, shrunk);
        expect(sy.ymin, `shrink ${edges} ymin`).toBeCloseTo(0, 2);
        expect(sy.ymax, `shrink ${edges} ymax`).toBeCloseTo(300, 2);
        expect(cad.getVolume(shrunk), `shrink ${edges} vol`).toBeLessThan(baseVol * 0.96);
        expect(flatAreaAtY(cad, shrunk, sy.ymax), `shrink ${edges} crown flat`).toBeLessThan(20);
        cad.release(shrunk);
      }
    } finally {
      cad.release(head);
    }
  });
});
