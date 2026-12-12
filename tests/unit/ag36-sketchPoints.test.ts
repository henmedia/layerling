import { describe, expect, it } from "vitest";
import { sketchPointShape } from "@/components/SketchEntityShapes";
import { removeSketchSegments, straightenSketchSegment } from "@/lib/sketchSegmentCurve";
import { sketchWithPointMode } from "@/lib/sketchSmoothHandles";
import type { SketchProfile } from "@/types/layerling";

// Antigravity round 36, points 13, 14 and 21: sides that stop being curves (corner mode, deletion) leave no
// dangling handles or stale smooth modes at their far ends, and a point is drawn by the handles it really has.

/** An open path a - b - c - d, all smooth, joined by smooth curves. */
function smoothPath(): SketchProfile {
  return {
    points: [
      { id: "a", x: 0, z: 0, mode: "smooth", handleIn: { x: -1, z: 0 }, handleOut: { x: 1, z: 1 } },
      { id: "b", x: 10, z: 0, mode: "smooth", handleIn: { x: 9, z: -1 }, handleOut: { x: 11, z: 1 } },
      { id: "c", x: 20, z: 0, mode: "smooth", handleIn: { x: 19, z: -1 }, handleOut: { x: 21, z: 1 } },
      { id: "d", x: 30, z: 0, mode: "smooth", handleIn: { x: 29, z: -1 }, handleOut: { x: 31, z: 0 } },
    ],
    segments: [
      { id: "ab", startId: "a", endId: "b", kind: "smooth" },
      { id: "bc", startId: "b", endId: "c", kind: "smooth" },
      { id: "cd", startId: "c", endId: "d", kind: "smooth" },
    ],
    images: [],
  } as SketchProfile;
}

const point = (profile: SketchProfile, id: string) => profile.points.find((entry) => entry.id === id)!;
const segment = (profile: SketchProfile, id: string) => profile.segments.find((entry) => entry.id === id)!;

describe("round 36: sketch point cleaning", () => {
  it("corner mode tidies the far ends of the sides it straightens", () => {
    const next = sketchWithPointMode(smoothPath(), "b", "corner")!;
    expect(segment(next, "ab").kind).toBe("line");
    expect(segment(next, "bc").kind).toBe("line");
    // a: its only side is a line now, so its handles were dangling: a corner.
    expect(point(next, "a").handleOut).toBeUndefined();
    expect(point(next, "a").handleIn).toBeUndefined();
    expect(point(next, "a").mode).toBe("corner");
    // c: keeps the out handle cd uses, loses the in handle bc used, and is split (one handle has nothing to mirror).
    expect(point(next, "c").handleIn).toBeUndefined();
    expect(point(next, "c").handleOut).toEqual({ x: 21, z: 1 });
    expect(point(next, "c").mode).toBe("split");
    // cd keeps its shape as a plain curve, so the next smooth curve does not lay c's handles anew.
    expect(segment(next, "cd").kind).toBe("bezier");
    expect(point(next, "d").handleIn).toEqual({ x: 29, z: -1 });
  });

  it("corner mode next to straight sides leaves their far ends alone", () => {
    const profile = smoothPath();
    profile.segments = profile.segments.map((entry) => ({ ...entry, kind: "line" as const }));
    const next = sketchWithPointMode(profile, "b", "corner")!;
    expect(point(next, "a")).toEqual(point(profile, "a"));
    expect(point(next, "c")).toEqual(point(profile, "c"));
  });

  it("deleting a curved side tidies its ends as straightening does", () => {
    const profile = smoothPath();
    const removed = removeSketchSegments(profile, ["bc"]);
    expect(removed.segments.map((entry) => entry.id)).toEqual(["ab", "cd"]);
    expect(point(removed, "b").handleOut).toBeUndefined();
    expect(point(removed, "b").handleIn).toEqual({ x: 9, z: -1 });
    expect(point(removed, "b").mode).toBe("split");
    expect(point(removed, "c").handleIn).toBeUndefined();
    expect(point(removed, "c").mode).toBe("split");
    expect(segment(removed, "ab").kind).toBe("bezier");
    expect(segment(removed, "cd").kind).toBe("bezier");
    // The same ends as straightening, minus the side itself.
    const straightened = straightenSketchSegment(profile, "bc")!;
    expect(removed.points).toEqual(straightened.points);
    // The input is not changed.
    expect(profile.segments).toHaveLength(3);
    expect(point(profile, "b").handleOut).toEqual({ x: 11, z: 1 });
  });

  it("deleting both sides of a point leaves a corner", () => {
    const removed = removeSketchSegments(smoothPath(), new Set(["ab", "bc"]));
    expect(point(removed, "b").handleIn).toBeUndefined();
    expect(point(removed, "b").handleOut).toBeUndefined();
    expect(point(removed, "b").mode).toBe("corner");
    expect(point(removed, "a").mode).toBe("corner");
  });

  it("deleting a straight side changes no point", () => {
    const profile = smoothPath();
    profile.segments[1] = { ...profile.segments[1], kind: "line" };
    const removed = removeSketchSegments(profile, ["bc"]);
    expect(removed.points).toEqual(profile.points);
  });

  it("a smooth point is drawn by the handles it really has", () => {
    expect(sketchPointShape({ x: 0, z: 0, mode: "smooth" })).toBe("diamond");
    expect(sketchPointShape({ x: 0, z: 0, mode: "smooth", handleIn: { x: 0, z: 0 }, handleOut: { x: 0, z: 0 } })).toBe("diamond");
    expect(sketchPointShape({ x: 0, z: 0, mode: "smooth", handleOut: { x: 1, z: 0 } })).toBe("square");
    expect(sketchPointShape({ x: 0, z: 0, mode: "smooth", handleIn: { x: -1, z: 0 }, handleOut: { x: 1, z: 0 } })).toBe("circle");
  });
});
