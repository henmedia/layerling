import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { MOLD_DEFAULTS, moldForSolid, normalizeMoldOptions } from "@/lib/moldTool";

type Solid = { delete?: () => void };

describe("Audit gp5-28: coreMold split-sleeve seam keys stay inside sleeve height", () => {
  it("clamps seam key radius to half sleeve height and skips keys when too small", async () => {
    const kernel = await Module();
    kernel.setup();
    const created: Solid[] = [];
    const keep = <T extends Solid>(value: T) => (created.push(value), value);
    try {
      // 50x50x10 mm open-top dish with large keySize=16: seam keys must stay inside [0, 9.96] and not hit coreBase.
      const outer = keep(kernel.Manifold.cube([50, 10, 50], true).translate([0, 5, 0]));
      const inner = keep(kernel.Manifold.cube([44, 10, 44], true).translate([0, 5.8, 0]));
      const dish = keep(outer.subtract(inner));
      const res = moldForSolid(
        kernel,
        dish,
        normalizeMoldOptions({
          ...MOLD_DEFAULTS,
          kind: "core",
          shellSplit: true,
          keys: true,
          keySize: 16,
          keyFit: 0.2,
          wall: 5,
          floor: 3,
          shrinkage: 0,
        }),
        false,
      );
      if ("error" in res) throw new Error(`${res.error} ${res.message ?? ""}`);
      const sleeve1 = res.parts.find((p) => p.role === "sleeveHalf" && p.number === 1)!.solid;
      const sleeve2 = res.parts.find((p) => p.role === "sleeveHalf" && p.number === 2)!.solid;
      const base = res.parts.find((p) => p.role === "coreBase")!.solid;
      created.push(sleeve1, sleeve2, base);

      const b1 = sleeve1.boundingBox();
      const b2 = sleeve2.boundingBox();
      expect(b1.min[1]).toBeGreaterThanOrEqual(-0.01);
      expect(b1.max[1]).toBeLessThanOrEqual(10);
      expect(b2.min[1]).toBeGreaterThanOrEqual(-0.01);
      expect(b2.max[1]).toBeLessThanOrEqual(10);
      const overlap = keep(sleeve1.intersect(base));
      expect(overlap.volume()).toBeLessThan(0.01);
    } finally {
      Array.from(new Set(created)).forEach((v) => v?.delete?.());
    }
  });
});
