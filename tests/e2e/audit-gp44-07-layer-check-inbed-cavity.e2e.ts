import { beforeAll, describe, expect, it } from "vitest";
import Module, { type ManifoldToplevel } from "manifold-3d";
import { checkLayersOfSolid } from "@/lib/layerCheck";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await Module();
  runtime.setup();
});

describe("Audit gp44-07: layerCheck inBed area subtracts closed internal cavities", () => {
  it("reports true cross-section area when a hollow body is sunk into the bed across its cavity", () => {
    const outer = runtime.Manifold.cube([30, 30, 30], true).translate([0, 10, 0]); // y in [-5, 25]
    const cav = runtime.Manifold.cube([14, 20, 14], true).translate([0, 8, 0]); // y in [-2, 18], crosses y = 0
    const hollow = outer.subtract(cav);
    try {
      const result = checkLayersOfSolid(runtime, hollow, { layerHeight: 1.0 });
      const inBed = result.findings.filter((f) => f.kind === "inBed");
      expect(inBed).toHaveLength(1);
      // True bed cross-section: 30*30 - 14*14 = 704 mm2 (before fix: 900 mm2).
      expect(inBed[0].areaMm2).toBeCloseTo(704, 1);
      expect(inBed[0].value).toBeCloseTo(5, 2);
    } finally {
      [outer, cav, hollow].forEach((s) => s.delete());
    }
  });
});
