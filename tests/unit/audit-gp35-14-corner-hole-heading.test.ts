import { describe, expect, it } from "vitest";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { regionsWithHolesInCorners } from "@/lib/sketchCornerHoles";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

function disjointCornerHoles(kind: "bezier" | "smooth"): SketchProfile {
  const points: SketchPoint[] = [
    { id: "o0", x: 0, z: 0 }, { id: "o1", x: 40, z: 0 }, { id: "o2", x: 40, z: 40 }, { id: "o3", x: 0, z: 40 },
    // Hole A: CW crescent whose first step a0->a1 has chord ~89 deg (near +Z) but handleOut tangent ~2.9 deg (near +X).
    { id: "a0", x: 0, z: 0, handleOut: { x: 20, z: 1 } },
    { id: "a1", x: 0.5, z: 28, handleIn: { x: 22, z: 22 } },
    { id: "a2", x: 26, z: 28 },
    { id: "a3", x: 28, z: 1 },
    // Hole B: small CW triangle near +Z (first step b0->b2 at ~86 deg), sitting to the left of Hole A's curve.
    { id: "b0", x: 0, z: 0 },
    { id: "b2", x: 1, z: 14 },
    { id: "b1", x: 4, z: 14 },
  ];
  const segments: SketchSegment[] = [
    { id: "os0", startId: "o0", endId: "o1", kind: "line" },
    { id: "os1", startId: "o1", endId: "o2", kind: "line" },
    { id: "os2", startId: "o2", endId: "o3", kind: "line" },
    { id: "os3", startId: "o3", endId: "o0", kind: "line" },
    { id: "as0", startId: "a0", endId: "a1", kind },
    { id: "as1", startId: "a1", endId: "a2", kind: "line" },
    { id: "as2", startId: "a2", endId: "a3", kind: "line" },
    { id: "as3", startId: "a3", endId: "a0", kind: "line" },
    { id: "bs0", startId: "b0", endId: "b2", kind: "line" },
    { id: "bs1", startId: "b2", endId: "b1", kind: "line" },
    { id: "bs2", startId: "b1", endId: "b0", kind: "line" },
  ];
  return { points, segments };
}

describe("Audit gp35-14: sketchCornerHoles heading matches curve kind and handle rules", () => {
  it("orders smooth-curve holes sharing a corner identically to bezier holes with the same handles", () => {
    const bezierSteps = regionsWithHolesInCorners(cadSketchRegions(disjointCornerHoles("bezier")))![0].outer.steps.map((s) => s.segment.id);
    const smoothSteps = regionsWithHolesInCorners(cadSketchRegions(disjointCornerHoles("smooth")))![0].outer.steps.map((s) => s.segment.id);
    expect(smoothSteps).toEqual(bezierSteps);
  });

  it("ignores a dangling single handle when the far end lacks a handle (geometrically a straight line)", () => {
    const points: SketchPoint[] = [
      { id: "o0", x: 0, z: 0 },
      { id: "o1", x: 40, z: 0 },
      { id: "o2", x: 40, z: 40 },
      { id: "o3", x: 0, z: 40 },
      // Hole A is a CW triangle near +X; a-0 is marked bezier with a dangling handleOut toward +Z and NO handleIn on a1.
      { id: "a0", x: 0, z: 0, handleOut: { x: 1, z: 30 } },
      { id: "a1", x: 20, z: 6 },
      { id: "a2", x: 20, z: 2 },
      // Hole B is a CW triangle closer to +Z than Hole A's true straight geometry.
      { id: "b0", x: 0, z: 0 },
      { id: "b1", x: 4, z: 20 },
      { id: "b2", x: 8, z: 20 },
    ];
    const segments: SketchSegment[] = [
      { id: "o-0", startId: "o0", endId: "o1", kind: "line" },
      { id: "o-1", startId: "o1", endId: "o2", kind: "line" },
      { id: "o-2", startId: "o2", endId: "o3", kind: "line" },
      { id: "o-3", startId: "o3", endId: "o0", kind: "line" },
      { id: "a-0", startId: "a0", endId: "a1", kind: "bezier" },
      { id: "a-1", startId: "a1", endId: "a2", kind: "line" },
      { id: "a-2", startId: "a2", endId: "a0", kind: "line" },
      { id: "b-0", startId: "b0", endId: "b1", kind: "line" },
      { id: "b-1", startId: "b1", endId: "b2", kind: "line" },
      { id: "b-2", startId: "b2", endId: "b0", kind: "line" },
    ];
    const wire = regionsWithHolesInCorners(cadSketchRegions({ points, segments }))![0].outer.steps.map((s) => s.segment.id[0]);
    const holeOrder = wire.filter((name, i) => name !== wire[i - 1] && name !== "o");
    expect(holeOrder).toEqual(["b", "a"]);
  });
});
