import { describe, expect, it } from "vitest";
import { changesLockedOutline } from "@/lib/sketchLock";
import { removeSketchSegments, straightenSketchSegment } from "@/lib/sketchSegmentCurve";
import { sketchWithPointMode, tidyFreedSketchPoints, withSegmentHandles } from "@/lib/sketchSmoothHandles";
import type { SketchProfile } from "@/types/layerling";

describe("sketchSmoothHandles preserves locked neighbours", () => {
  it("does not mutate a locked corner when smoothing or splitting an unlocked neighbour", () => {
    const before: SketchProfile = {
      points: [
        { id: "p1", x: 0, z: 0, mode: "corner", locked: true },
        { id: "p2", x: 20, z: 0, mode: "corner" },
        { id: "p3", x: 20, z: 20, mode: "corner" },
        { id: "p4", x: 0, z: 20, mode: "corner" },
      ],
      segments: [
        { id: "s1", startId: "p1", endId: "p2", kind: "line" },
        { id: "s2", startId: "p2", endId: "p3", kind: "line" },
        { id: "s3", startId: "p3", endId: "p4", kind: "line" },
        { id: "s4", startId: "p4", endId: "p1", kind: "line" },
      ],
      images: [],
    };
    const afterSmooth = sketchWithPointMode(before, "p2", "smooth")!;
    expect(changesLockedOutline(before, afterSmooth)).toBe(false);
    expect(afterSmooth.points.find((p) => p.id === "p1")?.handleOut).toBeUndefined();
    expect(afterSmooth.points.find((p) => p.id === "p2")?.mode).toBe("smooth");
    expect(afterSmooth.points.find((p) => p.id === "p3")?.handleIn).toBeDefined();

    const afterSegHandles = withSegmentHandles(
      { ...before, segments: before.segments.map((s) => (s.id === "s1" ? { ...s, kind: "bezier" } : s)) },
      new Set(["s1"]),
    );
    expect(changesLockedOutline(before, afterSegHandles)).toBe(false);
    expect(afterSegHandles.points.find((p) => p.id === "p1")?.handleOut).toBeUndefined();
    expect(afterSegHandles.points.find((p) => p.id === "p2")?.handleIn).toBeDefined();
  });

  it("does not mutate a locked smooth corner when making an unlocked neighbour a corner, straightening, or deleting a connecting curve", () => {
    const before: SketchProfile = {
      points: [
        { id: "p1", x: 0, z: 0, mode: "smooth", locked: true, handleIn: { x: -5, z: 0 }, handleOut: { x: 5, z: 0 } },
        { id: "p2", x: 20, z: 0, mode: "smooth", handleIn: { x: 15, z: 0 }, handleOut: { x: 25, z: 0 } },
        { id: "p3", x: 20, z: 20, mode: "corner" },
      ],
      segments: [
        { id: "s1", startId: "p1", endId: "p2", kind: "bezier" },
        { id: "s2", startId: "p2", endId: "p3", kind: "bezier" },
        { id: "s3", startId: "p3", endId: "p1", kind: "line" },
      ],
      images: [],
    };
    const afterCorner = sketchWithPointMode(before, "p2", "corner")!;
    expect(changesLockedOutline(before, afterCorner)).toBe(false);
    expect(afterCorner.points.find((p) => p.id === "p1")?.mode).toBe("smooth");
    expect(afterCorner.points.find((p) => p.id === "p1")?.handleOut).toEqual({ x: 5, z: 0 });

    const afterStraighten = straightenSketchSegment(before, "s1")!;
    expect(changesLockedOutline(before, afterStraighten)).toBe(false);

    const afterRemove = removeSketchSegments(before, ["s1"]);
    expect(changesLockedOutline(before, afterRemove)).toBe(false);

    const cloned = structuredClone(before);
    cloned.segments[0].kind = "line";
    tidyFreedSketchPoints(cloned, new Set(["p1", "p2"]));
    expect(changesLockedOutline(before, cloned)).toBe(false);
    expect(cloned.points.find((p) => p.id === "p2")?.handleIn).toBeUndefined();
  });

  it("still preserves unlocked behaviour identically", () => {
    const unlocked: SketchProfile = {
      points: [
        { id: "p1", x: 0, z: 0, mode: "corner" },
        { id: "p2", x: 20, z: 0, mode: "corner" },
        { id: "p3", x: 20, z: 20, mode: "corner" },
      ],
      segments: [
        { id: "s1", startId: "p1", endId: "p2", kind: "line" },
        { id: "s2", startId: "p2", endId: "p3", kind: "line" },
        { id: "s3", startId: "p3", endId: "p1", kind: "line" },
      ],
      images: [],
    };
    const smooth = sketchWithPointMode(unlocked, "p2", "smooth")!;
    expect(smooth.points.find((p) => p.id === "p1")?.handleOut).toBeDefined();
    expect(smooth.points.find((p) => p.id === "p3")?.handleIn).toBeDefined();
    const back = sketchWithPointMode(smooth, "p2", "corner")!;
    expect(back.points.find((p) => p.id === "p1")?.handleOut).toBeUndefined();
    expect(back.points.find((p) => p.id === "p3")?.handleIn).toBeUndefined();
  });
});
