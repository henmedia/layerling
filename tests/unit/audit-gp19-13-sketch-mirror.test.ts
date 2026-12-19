import { describe, expect, it } from "vitest";
import { mirrorSketchSelection, SKETCH_MIRROR_VERTICAL } from "@/lib/sketchMirror";
import type { SketchProfile } from "@/types/layerling";

function makeIdGen(tag: string) {
  let n = 0;
  return (prefix: string) => `${tag}-${prefix}-${++n}`;
}

describe("Audit gp19-13: mirrorSketchSelection crossing-point selection", () => {
  it("excludes pre-existing unrelated crossing points while keeping crossings on mirrored segments", () => {
    const profile: SketchProfile = {
      points: [
        { id: "x1", x: 10, z: 0 },
        { id: "x2", x: 30, z: 20 },
        { id: "x3", x: 10, z: 20 },
        { id: "x4", x: 30, z: 0 },
        { id: "m1", x: -20, z: 5 },
        { id: "m2", x: -10, z: 5 },
      ],
      segments: [
        { id: "xs1", startId: "x1", endId: "x2", kind: "line" },
        { id: "xs2", startId: "x3", endId: "x4", kind: "line" },
        { id: "ms1", startId: "m1", endId: "m2", kind: "line" },
      ],
    };

    const result = mirrorSketchSelection(profile, { kind: "segment", id: "ms1" }, SKETCH_MIRROR_VERTICAL, makeIdGen("mir"))!;
    expect(result).not.toBeNull();
    const byId = new Map(result.profile.points.map((point) => [point.id, point]));
    const selectedCoords = result.pointIds.map((id) => {
      const point = byId.get(id)!;
      return [point.x, point.z];
    });
    // The mirrored segment runs (20, 5) -> (10, 5), crossing xs1 at (15, 5);
    // the unrelated crossing of xs1 and xs2 at (20, 10) must not be selected.
    expect(selectedCoords).not.toContainEqual([20, 10]);
    expect(selectedCoords).toContainEqual([20, 5]);
    expect(selectedCoords).toContainEqual([10, 5]);
    expect(selectedCoords).toContainEqual([15, 5]);
    expect(result.pointIds).toHaveLength(3);
  });

  it("excludes pre-existing unrelated crossing points when mirroring a lone point", () => {
    const profile: SketchProfile = {
      points: [
        { id: "x1", x: 10, z: 0 },
        { id: "x2", x: 30, z: 20 },
        { id: "x3", x: 10, z: 20 },
        { id: "x4", x: 30, z: 0 },
        { id: "lone", x: -5, z: 5 },
      ],
      segments: [
        { id: "xs1", startId: "x1", endId: "x2", kind: "line" },
        { id: "xs2", startId: "x3", endId: "x4", kind: "line" },
      ],
    };

    const result = mirrorSketchSelection(profile, { kind: "point", id: "lone" }, SKETCH_MIRROR_VERTICAL, makeIdGen("pt"))!;
    expect(result).not.toBeNull();
    expect(result.segmentIds).toEqual([]);
    expect(result.pointIds).toHaveLength(1);
    const mirroredPoint = result.profile.points.find((point) => point.id === result.pointIds[0])!;
    expect([mirroredPoint.x, mirroredPoint.z]).toEqual([5, 5]);
  });

  it("keeps normal mirror selection identical when there are no unrelated crossings", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0 },
        { id: "b", x: -10, z: 0 },
        { id: "c", x: -10, z: 10 },
        { id: "d", x: 0, z: 10 },
      ],
      segments: [
        { id: "ab", startId: "a", endId: "b", kind: "line" },
        { id: "bc", startId: "b", endId: "c", kind: "line" },
        { id: "cd", startId: "c", endId: "d", kind: "line" },
      ],
    };
    const result = mirrorSketchSelection(
      profile,
      { kind: "multiple", pointIds: ["a", "b", "c", "d"], segmentIds: ["ab", "bc", "cd"] },
      SKETCH_MIRROR_VERTICAL,
      makeIdGen("norm"),
    )!;
    expect(result.pointIds).toHaveLength(2);
    expect(result.segmentIds).toHaveLength(3);
  });
});
