import { describe, expect, it } from "vitest";
import { cadSketchRegions, orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { mirrorSketchSelection, SKETCH_MIRROR_VERTICAL } from "@/lib/sketchMirror";
import { closedPathRegions, orderedPaths } from "@/lib/sketchPaths";
import { sketchProfileToRevolvePolygons } from "@/lib/sketchRevolve";
import { selectedClosedSketchPoints } from "@/lib/sketchRotation";
import { orderedSketchPaths } from "@/lib/sketchSmoothHandles";
import type { SketchProfile } from "@/types/layerling";

/*
 * A leaf of two curves between the same two points (Antigravity round 16, 7a): what mirroring one curve on the line
 * through its ends makes. It is a closed outline; two straight sides between two points still close nothing.
 */

/** A curve from (x, -10) to (x, 10) bowing out to the right, mirrored on the vertical line through its ends. */
function mirroredLeaf(x = 0): SketchProfile {
  const half: SketchProfile = {
    points: [
      { id: "a", x, z: -10, handleOut: { x: x + 8, z: -5 } },
      { id: "b", x, z: 10, handleIn: { x: x + 8, z: 5 } },
    ],
    segments: [{ id: "ab", startId: "a", endId: "b", kind: "bezier" }],
  };
  let next = 0;
  const axis = { ...SKETCH_MIRROR_VERTICAL, point: { x, z: 0 } };
  const mirrored = mirrorSketchSelection(half, { kind: "multiple", pointIds: ["a", "b"], segmentIds: ["ab"] }, axis, (prefix) => `${prefix}-${(next += 1)}`);
  if (!mirrored) throw new Error("mirror made nothing");
  return mirrored.profile;
}

const twoLines: SketchProfile = {
  points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 10, z: 0 }],
  segments: [{ id: "s1", startId: "a", endId: "b", kind: "line" }, { id: "s2", startId: "b", endId: "a", kind: "line" }],
};

describe("a ring of two sides (round 16, 7a)", () => {
  it("mirroring a curve on its own ends gives two points and two curves", () => {
    const leaf = mirroredLeaf();
    expect(leaf.points).toHaveLength(2);
    expect(leaf.segments).toHaveLength(2);
  });

  it("is a closed outline for the body, the sketch view, revolving and turning", () => {
    const leaf = mirroredLeaf();
    expect(orderedCadSketchPaths(leaf).map((path) => path.closed)).toEqual([true]);
    const regions = cadSketchRegions(leaf);
    expect(regions).toHaveLength(1);
    expect(regions[0].holes).toHaveLength(0);
    expect(orderedPaths(leaf).map((path) => path.closed)).toEqual([true]);
    expect(closedPathRegions(orderedPaths(leaf))).toHaveLength(1);
    // Revolving takes the part left of the axis (x <= 0).
    expect(sketchProfileToRevolvePolygons(mirroredLeaf(-20)).length).toBe(1);
    expect(selectedClosedSketchPoints(leaf, { pointIds: ["a", "b"], segmentIds: leaf.segments.map((segment) => segment.id) })?.map((point) => point.id).sort()).toEqual(["a", "b"]);
  });

  it("keeps the walk the smooth handles take as it was: a leaf tip has no neighbour on each side", () => {
    expect(orderedSketchPaths(mirroredLeaf()).map((path) => path.closed)).toEqual([false]);
  });

  it("leaves two straight sides, and two curves without their handles, open", () => {
    expect(orderedCadSketchPaths(twoLines).map((path) => path.closed)).toEqual([false]);
    expect(cadSketchRegions(twoLines)).toEqual([]);
    expect(orderedPaths(twoLines).map((path) => path.closed)).toEqual([false]);
    expect(sketchProfileToRevolvePolygons({ ...twoLines, points: twoLines.points.map((point) => ({ ...point, x: point.x - 20 })) })).toEqual([]);
    expect(selectedClosedSketchPoints(twoLines, { pointIds: ["a", "b"], segmentIds: ["s1", "s2"] })).toBeNull();
    const bareCurves: SketchProfile = { ...twoLines, segments: twoLines.segments.map((segment) => ({ ...segment, kind: "bezier" as const })) };
    expect(orderedCadSketchPaths(bareCurves).map((path) => path.closed)).toEqual([false]);
    expect(selectedClosedSketchPoints(bareCurves, { pointIds: ["a", "b"], segmentIds: ["s1", "s2"] })).toBeNull();
  });

  it("still refuses a turn of one point or of an open line of two", () => {
    const leaf = mirroredLeaf();
    expect(selectedClosedSketchPoints(leaf, { pointIds: ["a"], segmentIds: [leaf.segments[0].id] })).toBeNull();
    expect(selectedClosedSketchPoints(leaf, { pointIds: ["a", "b"], segmentIds: [leaf.segments[0].id] })).toBeNull();
  });
});
