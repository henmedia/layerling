import { describe, expect, it } from "vitest";
import { createGearGeometry, gearCenterHoleLimits } from "@/lib/gearGeometry";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { createHirthGeometry, hirthMeasures } from "@/lib/hirthGeometry";
import { gridfinityLetterMeshes } from "@/lib/gridfinityLetterColor";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import type { WorkplaneShape } from "@/types/layerling";

function geometryPositions(geometry: { getAttribute: (name: string) => { array: ArrayLike<number> } }) {
  const arr = geometry.getAttribute("position").array;
  const out = new Float32Array(arr.length);
  for (let i = 0; i < arr.length; i += 1) out[i] = arr[i];
  return out;
}

describe("audit gp-09 edge cases (gear, hirth, gridfinity)", () => {
  it("keeps tiny gear center hole inside the tooth root and valid for CAD profile", () => {
    const simpleLimits = gearCenterHoleLimits(0.02, 0.02, undefined, { gearProfile: "simple" });
    expect(simpleLimits.max).toBeLessThan(0.01);
    expect(simpleLimits.max).toBeGreaterThan(0);

    const tinySimple: WorkplaneShape = {
      id: "tiny-gear-simple",
      name: "tiny-gear",
      kind: "gear",
      color: "#888888",
      x: 0,
      z: 0,
      elevation: 0,
      size: 0.02,
      width: 0.02,
      depth: 0.02,
      height: 1,
      rotation: 0,
      gearProfile: "simple",
      centerHoleSize: 0.01,
    };
    const geom = createGearGeometry(tinySimple);
    const pos = geometryPositions(geom);
    expect(Array.from(pos).every(Number.isFinite)).toBe(true);
    const analysis = analyzeTriangleSoup(Array.from(pos));
    expect(analysis.boundaryEdges).toBe(0);
    expect(analysis.nonManifoldEdges).toBe(0);
    expect(analysis.volume).toBeGreaterThan(0);
    expect(() => cadModifierProfileForShape(tinySimple)).not.toThrow();
    geom.dispose();

    const tinyInvolute: WorkplaneShape = {
      ...tinySimple,
      id: "tiny-gear-involute",
      size: 0.01,
      width: 0.01,
      depth: 0.01,
      teeth: 12,
      gearProfile: "involute",
    };
    expect(() => cadModifierProfileForShape(tinyInvolute)).not.toThrow();
  });

  it("clamps non-positive or non-finite Hirth width/depth without producing NaN", () => {
    for (const [width, depth] of [[0, 20], [-5, 20], [20, 0], [NaN, NaN]]) {
      const m = hirthMeasures({ height: 10 }, width, depth);
      expect(Number.isFinite(m.rx) && m.rx > 0).toBe(true);
      expect(Number.isFinite(m.rz) && m.rz > 0).toBe(true);
      expect(Number.isFinite(m.split)).toBe(true);
      const geom = createHirthGeometry({ width, depth, height: 10 });
      const pos = geometryPositions(geom);
      expect(pos.length).toBeGreaterThan(0);
      expect(Array.from(pos).every(Number.isFinite)).toBe(true);
      geom.dispose();
    }
  });

  it("handles Gridfinity bins without throwing when label text produces no glyphs", () => {
    const bin: WorkplaneShape = {
      id: "gf-empty",
      name: "gf",
      kind: "gridfinity",
      color: "#888888",
      x: 0,
      z: 0,
      elevation: 0,
      size: 42,
      width: 42,
      depth: 42,
      height: 21,
      rotation: 0,
      gridfinityType: "bin",
      gridfinityLabelBack: true,
      gridfinityLabelBackText: "   ",
    };
    expect(() => gridfinityLetterMeshes(bin)).not.toThrow();
  });
});
