import { describe, expect, it } from "vitest";
import { createGearGeometry, gearCenterHoleLimits, roundGearMeasures } from "@/lib/gearGeometry";
import { createKnurlGeometry } from "@/lib/knurlGeometry";
import { flatSpringSettings, flatSpringTurnLimits } from "@/lib/flatSpringGeometry";
import { buildHoneycombHoles, createHoneycombGeometry } from "@/lib/honeycombGeometry";
import { entryStairsTriangles } from "@/lib/entryStairsGeometry";
import { analyzeTriangleSoup } from "@/lib/svgImport";

function stats(geom: { getAttribute: (name: string) => { array: ArrayLike<number>; count: number }; computeBoundingBox: () => void; boundingBox: { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } } | null; dispose: () => void }) {
  geom.computeBoundingBox();
  const pos = geom.getAttribute("position");
  const analysis = analyzeTriangleSoup(Array.from(pos.array));
  const box = geom.boundingBox!;
  const out = {
    vertices: pos.count,
    triangles: analysis.triangleCount,
    volume: analysis.volume,
    boundaryEdges: analysis.boundaryEdges,
    nonManifoldEdges: analysis.nonManifoldEdges,
    min: [box.min.x, box.min.y, box.min.z],
    max: [box.max.x, box.max.y, box.max.z],
  };
  geom.dispose();
  return out;
}

describe("audit gp-09 perf equivalence (old vs new)", () => {
  it("preserves exact round gear geometry and center-hole limits", () => {
    const roundGear = { width: 40, depth: 40, height: 10, teeth: 24, gearProfile: "round" as const, centerHoleSize: 8 };
    expect(gearCenterHoleLimits(40, 40, undefined, { teeth: 24, gearProfile: "round" }).max).toBeCloseTo(roundGearMeasures(40, 40, { teeth: 24 }).rootRadius * 1.5, 12);
    const s = stats(createGearGeometry(roundGear));
    expect(s.vertices).toBe(19584);
    expect(s.triangles).toBe(6528);
    expect(s.volume).toBeCloseTo(10663.409544813205, 6);
    expect(s.boundaryEdges).toBe(0);
    expect(s.nonManifoldEdges).toBe(0);
  });

  it("preserves exact round and diamond knurl meshes", () => {
    const roundStats = stats(createKnurlGeometry({ width: 20, height: 30, knurlPattern: "round", knurlCount: 30, knurlDepth: 0.6, knurlChamfer: 0.5 }));
    expect(roundStats.vertices).toBe(129600);
    expect(roundStats.triangles).toBe(43200);
    expect(roundStats.volume).toBeCloseTo(8865.309571987995, 6);
    expect(roundStats.boundaryEdges).toBe(0);
    expect(roundStats.nonManifoldEdges).toBe(0);

    const diamondStats = stats(createKnurlGeometry({ width: 20, height: 30, knurlPattern: "diamond", knurlCount: 30, knurlDepth: 0.6, knurlAngle: 30, knurlChamfer: 0.5 }));
    expect(diamondStats.vertices).toBe(216000);
    expect(diamondStats.triangles).toBe(72000);
    expect(diamondStats.volume).toBeCloseTo(8658.496930685487, 6);
    expect(diamondStats.boundaryEdges).toBe(0);
    expect(diamondStats.nonManifoldEdges).toBe(0);
  });

  it("preserves exact flat spring turn limits and settings", () => {
    expect(flatSpringTurnLimits(50, 20, 2, "zigzag", "plain").max).toBe(11);
    expect(flatSpringSettings({ springPattern: "zigzag", springEnds: "plain", springWire: 2, springTurns: 6 }, 50, 20)).toEqual({
      pattern: "zigzag",
      ends: "eye",
      wire: 2,
      turns: 6,
    });
  });

  it("preserves exact honeycomb hole count and geometry", () => {
    expect(buildHoneycombHoles(160, 160, 6, 1.5, 2).length).toBe(471);
    const s = stats(createHoneycombGeometry({ width: 80, depth: 80, height: 5, honeycombCellSize: 8, honeycombWallThickness: 1.5, honeycombFrameWidth: 2 }));
    expect(s.vertices).toBe(6264);
    expect(s.triangles).toBe(2088);
    expect(s.volume).toBeCloseTo(12046.770629882829, 6);
    expect(s.boundaryEdges).toBe(0);
    expect(s.nonManifoldEdges).toBe(0);
  });

  it("preserves exact entry stairs triangle count", () => {
    const stairs = entryStairsTriangles({ stairsRisers: 4, stairsRise: 20, stairsTread: 8, stairsLanding: 15, stairsRailing: "both" });
    expect(stairs.length).toBe(1944);
  });
});
