import { describe, expect, it } from "vitest";
import { addLineIntersectionPoints } from "@/lib/sketchPointRefinement";
import type { SketchProfile } from "@/types/layerling";

describe("Audit gp19-33: addLineIntersectionPoints avoids endpoint self-loops", () => {
  it("does not split a segment into a self-loop when a crossing snaps to its start endpoint", () => {
    let next = 0;
    const createId = (prefix: string) => `${prefix}-${++next}`;
    // Crossing at (5e-7, 0): t = 5e-7 > ENDPOINT_EPSILON (1e-7), yet within POINT_EPSILON (1e-6) of p0.
    const profile: SketchProfile = {
      points: [
        { id: "p0", x: 0, z: 0, mode: "corner" },
        { id: "p1", x: 1, z: 0, mode: "corner" },
        { id: "p2", x: 5e-7, z: -1, mode: "corner" },
        { id: "p3", x: 5e-7, z: 1, mode: "corner" },
      ],
      segments: [
        { id: "s0", startId: "p0", endId: "p1", kind: "line" },
        { id: "s1", startId: "p2", endId: "p3", kind: "line" },
      ],
    };

    const result = addLineIntersectionPoints(profile, createId);
    expect(result.segments.filter((segment) => segment.startId === segment.endId)).toEqual([]);
    expect(result.segments.some((segment) => segment.startId === "p0" && segment.endId === "p1")).toBe(true);
    expect(result.segments.filter((segment) => segment.startId === "p0" || segment.endId === "p0")).toHaveLength(3);
  });

  it("does not split a segment into a self-loop when a crossing snaps to its end endpoint", () => {
    let next = 0;
    const createId = (prefix: string) => `${prefix}-${++next}`;
    const profile: SketchProfile = {
      points: [
        { id: "p0", x: 0, z: 0, mode: "corner" },
        { id: "p1", x: 1, z: 0, mode: "corner" },
        { id: "p2", x: 1 - 5e-7, z: -1, mode: "corner" },
        { id: "p3", x: 1 - 5e-7, z: 1, mode: "corner" },
      ],
      segments: [
        { id: "s0", startId: "p0", endId: "p1", kind: "line" },
        { id: "s1", startId: "p2", endId: "p3", kind: "line" },
      ],
    };

    const result = addLineIntersectionPoints(profile, createId);
    expect(result.segments.filter((segment) => segment.startId === segment.endId)).toEqual([]);
    expect(result.segments.some((segment) => segment.startId === "p0" && segment.endId === "p1")).toBe(true);
  });

  it("still splits genuine interior crossings normally", () => {
    let next = 0;
    const createId = (prefix: string) => `${prefix}-${++next}`;
    const profile: SketchProfile = {
      points: [
        { id: "p0", x: 0, z: 0, mode: "corner" },
        { id: "p1", x: 10, z: 0, mode: "corner" },
        { id: "p2", x: 5, z: -5, mode: "corner" },
        { id: "p3", x: 5, z: 5, mode: "corner" },
      ],
      segments: [
        { id: "s0", startId: "p0", endId: "p1", kind: "line" },
        { id: "s1", startId: "p2", endId: "p3", kind: "line" },
      ],
    };

    const result = addLineIntersectionPoints(profile, createId);
    expect(result.points).toHaveLength(5);
    expect(result.segments).toHaveLength(4);
    expect(result.segments.filter((segment) => segment.startId === segment.endId)).toEqual([]);
  });
});
