import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { hirthGentleFlankAngle, hirthSplit } from "@/lib/hirthGeometry";
import { cagedLadderTriangles } from "@/lib/cagedLadderGeometry";
import { arcPoints } from "@/lib/enclosureMesh";
import { gridfinityLetterGroups } from "@/lib/gridfinityLetterColor";
import { createGridfinityGeometry } from "@/lib/gridfinityGeometry";

describe("audit gp2-09 edge cases (G-L generators)", () => {
  it("guards non-positive width/depth in hirthSplit and hirthGentleFlankAngle", () => {
    for (const [w, d] of [[0, 0], [0, 20], [-5, 20], [20, -1]]) {
      for (const angle of [60, 90]) {
        const split = hirthSplit(w, d, 24, 1, angle);
        expect(Number.isFinite(split)).toBe(true);
        expect(split).toBeGreaterThanOrEqual(0);
        expect(split).toBeLessThanOrEqual(1);
        const gentle = hirthGentleFlankAngle(w, d, 24, 1, split);
        expect(Number.isFinite(gentle)).toBe(true);
      }
    }
  });

  it("merges overlapping rails and brackets in cagedLadderTriangles when ladderRail >= ladderWidth/2", () => {
    const merged = cagedLadderTriangles({
      height: 100,
      ladderWidth: 10,
      ladderRail: 10,
      ladderCage: false,
      ladderBrackets: 2,
    });
    const separate = cagedLadderTriangles({
      height: 100,
      ladderWidth: 10,
      ladderRail: 2,
      ladderCage: false,
      ladderBrackets: 2,
    });
    expect(merged.length).toBeGreaterThan(0);
    expect(Array.from(merged).every(Number.isFinite)).toBe(true);
    // Merged rails emit 1 rail box + 2 merged bracket boxes (3 boxes = 36 tris = 324 floats),
    // strictly fewer than separate rails + rungs + pairs of brackets.
    expect(merged.length).toBe(3 * 12 * 9);
    expect(merged.length).toBeLessThan(separate.length);
  });

  it("guards steps <= 0 in arcPoints without producing NaN", () => {
    for (const steps of [0, -4]) {
      const pts = arcPoints({ u: 5, v: 3 }, 2, 0, Math.PI / 2, steps);
      expect(pts.length).toBe(2);
      expect(pts.every((p) => Number.isFinite(p.u) && Number.isFinite(p.v))).toBe(true);
    }
  });

  it("returns early in gridfinityLetterGroups when letters contain no glyph rings", () => {
    const geom = new THREE.BoxGeometry(10, 10, 10).toNonIndexed();
    geom.clearGroups();
    const out = gridfinityLetterGroups(geom, [{ glyphs: [[]], top: 5.4 }]);
    expect(out).toBe(geom);
    expect(out.groups.length).toBe(0);
    geom.dispose();
  });

  it("does not throw in createGridfinityGeometry when Manifold runtime is unavailable", () => {
    const geom = createGridfinityGeometry({
      gridfinityType: "bin",
      gridfinityUnitsX: 1,
      gridfinityUnitsZ: 1,
      gridfinityUnitsY: 3,
      gridfinityScoop: true,
    });
    expect(geom.getAttribute("position").count).toBeGreaterThan(0);
    geom.dispose();
  });
});
