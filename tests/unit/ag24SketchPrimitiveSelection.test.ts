import { describe, expect, it } from "vitest";
import { addLineIntersectionPoints } from "@/lib/sketchPointRefinement";
import { addedPrimitiveSelection } from "@/lib/sketchPrimitiveSelection";
import { sketchPrimitiveGeometry } from "@/lib/sketchPrimitives";
import type { SketchProfile } from "@/types/layerling";

let counter = 0;
const makeId = (prefix: string) => `${prefix}-${(counter += 1)}`;

describe("a shape added from the sketch menu stays selected as a whole (review of #2526)", () => {
  it("takes every piece of its lines and the crossing points along, but none of the line it crosses", () => {
    const before: SketchProfile = {
      points: [
        { id: "a", x: -50, z: 0, mode: "corner" },
        { id: "b", x: 50, z: 0, mode: "corner" },
      ],
      segments: [{ id: "line", startId: "a", endId: "b" }],
    } as SketchProfile;
    const { points, segments } = sketchPrimitiveGeometry("rectangle", { x: 0, z: 0 }, makeId, 20);
    const next = { ...before, points: [...before.points, ...points], segments: [...before.segments, ...segments] };
    const committed = addLineIntersectionPoints(next, makeId);
    // The rectangle's two upright sides are cut where the line crosses them.
    expect(committed.segments.length).toBe(1 + 2 + segments.length + 2);

    const selection = addedPrimitiveSelection(committed, before, {
      pointIds: points.map((point) => point.id),
      segmentIds: segments.map((segment) => segment.id),
    });
    // Every segment that is not a piece of the old line: the line itself and its two new pieces are the first three.
    const linePieces = committed.segments.slice(0, 3).map((segment) => segment.id);
    expect(linePieces[0]).toBe("line");
    expect(new Set(selection.segmentIds)).toEqual(new Set(committed.segments.map((segment) => segment.id).filter((id) => !linePieces.includes(id))));
    expect(selection.segmentIds).toHaveLength(segments.length + 2);
    // The rectangle's corners and the two crossing points.
    expect(selection.pointIds).toHaveLength(points.length + 2);
    expect(selection.pointIds).not.toContain("a");
    expect(selection.pointIds).not.toContain("b");
  });

  it("is the shape's own points and lines when nothing is crossed", () => {
    const before = { points: [], segments: [] } as unknown as SketchProfile;
    const { points, segments } = sketchPrimitiveGeometry("rectangle", { x: 0, z: 0 }, makeId, 20);
    const next = { ...before, points, segments } as SketchProfile;
    const selection = addedPrimitiveSelection(addLineIntersectionPoints(next, makeId), before, {
      pointIds: points.map((point) => point.id),
      segmentIds: segments.map((segment) => segment.id),
    });
    expect(selection).toEqual({ pointIds: points.map((point) => point.id), segmentIds: segments.map((segment) => segment.id) });
  });
});
