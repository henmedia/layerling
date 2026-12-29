import { beforeAll, describe, expect, it } from "vitest";
import Module, { type ManifoldToplevel } from "manifold-3d";
import { articulateSolid, normalizeFlexiOptions } from "@/lib/flexiJoints";

type Solid = ReturnType<ManifoldToplevel["Manifold"]["cube"]>;
let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await Module();
  runtime.setup();
});

describe("Audit gp44-07: flexiJoints handles closed inner cavities and nested solids in link 0", () => {
  it("articulates a bar with a closed cavity (and nested solid) in link 0 without falsely reporting tooShort", () => {
    const created: Array<{ delete?: () => void }> = [];
    const k = <T extends { delete?: () => void }>(x: T): T => { created.push(x); return x; };
    try {
      const bar = k(runtime.Manifold.cube([100, 12, 20], true).translate([0, 6, 0]));
      const cav1 = k(runtime.Manifold.cube([10, 6, 8], true).translate([-35, 6, 0]));
      const cav2 = k(runtime.Manifold.cube([10, 6, 8], true).translate([35, 6, 0]));
      const nested = k(runtime.Manifold.cube([4, 2, 4], true).translate([-35, 6, 0]));

      // Case 1: Single cavity in link 0 (before fix: failed with { code: "tooShort" }).
      const hollow1 = k(bar.subtract(cav1));
      const res1 = articulateSolid(runtime, hollow1, normalizeFlexiOptions({ axis: "x", joints: 1, clearance: 0.4, swing: 30, bend: "side" }));
      expect("error" in res1).toBe(false);
      if ("error" in res1) return;
      res1.links.forEach(k);
      expect(res1.links).toHaveLength(2);
      expect(res1.links.every((l) => l.volume() > 0)).toBe(true);
      const link0Shells = res1.links[0].decompose().map(k);
      expect(link0Shells.some((s) => Math.abs(s.volume() - (-480)) < 1)).toBe(true);

      // Compare total volume against solid bar with the exact same joint: difference must equal the 480 mm3 cavity!
      const solidRes = articulateSolid(runtime, bar, normalizeFlexiOptions({ axis: "x", joints: 1, clearance: 0.4, swing: 30, bend: "side" }));
      if ("error" in solidRes) throw new Error(JSON.stringify(solidRes.error));
      solidRes.links.forEach(k);
      const solidSum = solidRes.links.reduce((s, l) => s + l.volume(), 0);
      const hollow1Sum = res1.links.reduce((s, l) => s + l.volume(), 0);
      expect(solidSum - hollow1Sum).toBeCloseTo(480, 1);

      // Case 2: Multiple cavities + a solid nested inside link 0's cavity.
      const hollowNested = k(bar.subtract(cav1).subtract(cav2).add(nested));
      const res2 = articulateSolid(runtime, hollowNested, normalizeFlexiOptions({ axis: "x", joints: 1, clearance: 0.4, swing: 30, bend: "side" }));
      expect("error" in res2).toBe(false);
      if ("error" in res2) return;
      res2.links.forEach(k);
      expect(res2.links).toHaveLength(2);
      const hollow2Sum = res2.links.reduce((s, l) => s + l.volume(), 0);
      expect(solidSum - hollow2Sum).toBeCloseTo(480 + 480 - 32, 1);
    } finally {
      new Set(created).forEach((x) => { try { x.delete?.(); } catch {} });
    }
  });
});
