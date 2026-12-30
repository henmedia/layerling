import { beforeAll, describe, expect, it } from "vitest";
import type { OcctKernel } from "occt-wasm";
import { offsetSolid } from "@/lib/cadShell";
import { initHeadCrownKernel, makeHead, measureMesh } from "./helpers/headCrown3175Harness";

describe("Issue #3175 round-2 edge cases: narrow neck outward sharp", () => {
  let cad: OcctKernel;
  const editorStd = { linearDeflection: 0.05, angularDeflection: 0.16 };

  beforeAll(async () => {
    cad = await initHeadCrownKernel();
  });

  it("offsets narrow-neck head (0.3) outward sharp (+3 and +10) cleanly", () => {
    const neck3 = makeHead(cad, { width: 160, depth: 200, height: 240, headNeck: 0.3 }, "head-3175-r2");
    const beforeHandles = cad.shapeCount;
    try {
      const out3Sharp = offsetSolid(cad, neck3, 3, false, "sharp");
      const out10Round = offsetSolid(cad, neck3, 10, false, "round");
      const out10Sharp = offsetSolid(cad, neck3, 10, false, "sharp");
      try {
        const m3Sweep = measureMesh(cad, out3Sharp);
        const m3Std = measureMesh(cad, out3Sharp, editorStd);
        expect(cad.isValid(out3Sharp)).toBe(true);
        expect(m3Sweep.openEdges).toBe(0);
        expect(m3Sweep.crownWorst).toBeLessThan(20);
        expect(m3Sweep.midWorst).toBeLessThan(12);
        expect(m3Std.crownWorst).toBeLessThan(20);
        expect(m3Sweep.ymin).toBeCloseTo(-3, 1);
        expect(m3Sweep.ymax).toBeCloseTo(243, 1);

        const m10Std = measureMesh(cad, out10Sharp, editorStd);
        expect(cad.isValid(out10Sharp)).toBe(true);
        expect(m10Std.openEdges).toBe(0);
        expect(m10Std.crownWorst).toBeLessThan(20);
        expect(m10Std.midWorst).toBeLessThan(12);
        expect(m10Std.ymin).toBeCloseTo(-10, 1);
        expect(m10Std.ymax).toBeCloseTo(250, 1);
        expect(cad.getVolume(out10Sharp)).toBeGreaterThan(cad.getVolume(out10Round));
      } finally {
        cad.release(out3Sharp);
        cad.release(out10Round);
        cad.release(out10Sharp);
      }
      expect(cad.shapeCount).toBe(beforeHandles);
    } finally {
      cad.release(neck3);
    }
  }, 300_000);
});
