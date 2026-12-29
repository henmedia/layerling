import { beforeAll, describe, expect, it } from "vitest";
import { JoinType, type OcctKernel } from "occt-wasm";
import { offsetSurfaceFolded } from "@/lib/cadOffsetFold";
import { offsetSolid } from "@/lib/cadShell";
import { initHeadCrownKernel, makeHead, measureMesh } from "./helpers/headCrown3175Harness";

describe("Issue #3175 round-2 edge cases: volume integrity and evolute refusal", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initHeadCrownKernel();
  });

  it("preserves full outward volume on crown 0.2 +10 sharp and refuses evolute folds on crown 0.7 +10 quickly", () => {
    const crown2 = makeHead(cad, { width: 150, depth: 190, height: 230, headCrown: 0.2 }, "head-3175-r2");
    const crown7 = makeHead(cad, { width: 150, depth: 190, height: 230, headCrown: 0.7 }, "head-3175-r2");
    const beforeHandles = cad.shapeCount;
    try {
      const c2Round = offsetSolid(cad, crown2, 10, false, "round");
      const c2Sharp = offsetSolid(cad, crown2, 10, false, "sharp");
      try {
        expect(cad.isValid(c2Sharp)).toBe(true);
        expect(cad.getVolume(c2Sharp)).toBeGreaterThan(cad.getVolume(c2Round));
        const m = measureMesh(cad, c2Sharp);
        expect(m.openEdges).toBe(0);
        expect(m.crownWorst).toBeLessThan(20);
      } finally {
        cad.release(c2Round);
        cad.release(c2Sharp);
      }

      const rawArc8 = cad.offset(crown7, 8, 1e-6, JoinType.Arc);
      const rawArc10 = cad.offset(crown7, 10, 1e-6, JoinType.Arc);
      try {
        expect(offsetSurfaceFolded(cad, crown7, rawArc8, 8)).toBe(false);
        expect(offsetSurfaceFolded(cad, crown7, rawArc10, 10)).toBe(true);
      } finally {
        cad.release(rawArc8);
        cad.release(rawArc10);
      }

      const refuseStart = Date.now();
      expect(() => offsetSolid(cad, crown7, 10, false, "round")).toThrow(/cannot be grown or shrunk/i);
      expect(() => offsetSolid(cad, crown7, 10, false, "sharp")).toThrow(/cannot be grown or shrunk/i);
      expect(Date.now() - refuseStart).toBeLessThan(15_000);

      expect(cad.shapeCount).toBe(beforeHandles);
    } finally {
      cad.release(crown2);
      cad.release(crown7);
    }
  }, 120_000);
});
