import { describe, expect, it } from "vitest";
import { sketchProfileWithoutPoint } from "@/lib/sketchPointRemoval";
import type { SketchProfile } from "@/types/layerling";

/** A curve as it is drawn, from its end nearer the left: start, out handle, in handle, end. The same read from either end. */
function drawn(profile: SketchProfile, id: string) {
  const { startId, endId } = profile.segments.find((segment) => segment.id === id)!;
  const start = profile.points.find((entry) => entry.id === startId)!;
  const end = profile.points.find((entry) => entry.id === endId)!;
  const read = [start, start.handleOut ?? start, end.handleIn ?? end, end].map(({ x, z }) => ({ x, z }));
  return start.x <= end.x ? read : read.reverse();
}

// Runde 17, point 9b: a point has one handleOut (for the curve that starts there) and one handleIn (for the
// curve that ends there). Deleting a point between a line and a curve laid the joined side so that it read a
// handle another curve bends by, and two lines saved without a kind were joined into a curve.
describe("deleting a point between a line and a curve (Runde 17)", () => {
  const mixed = (): SketchProfile => ({
    points: [
      { id: "a", x: 0, z: 0 },
      { id: "b", x: 20, z: 0 },
      { id: "c", x: 40, z: 0, handleOut: { x: 33, z: -8 }, handleIn: { x: 45, z: 8 } },
      { id: "d", x: 50, z: 20, handleOut: { x: 52, z: 15 } },
    ],
    segments: [
      { id: "s1", kind: "line", startId: "a", endId: "b" },
      { id: "s2", kind: "bezier", startId: "c", endId: "b" },
      { id: "s3", kind: "bezier", startId: "d", endId: "c" },
    ],
  });

  it("lays the joined side so the curve's end keeps its own handle", () => {
    const after = sketchProfileWithoutPoint(mixed(), "b");
    const joined = after.segments.find((s) => !["s1", "s2", "s3"].includes(s.id))!;
    // The handle the removed curve had at c, not the one s3 bends by.
    expect(drawn(after, joined.id)).toEqual([{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 33, z: -8 }, { x: 40, z: 0 }]);
    expect(drawn(after, "s3")).toEqual(drawn(mixed(), "s3"));
    // The line keeps the direction it was drawn in, a to d, so a stroke on one side stays there (gp40).
    expect(after.segments.map((s) => `${s.startId}>${s.endId}`).sort()).toEqual(["a>c", "c>d"]);
  });

  it("joins two lines saved without a kind into a line", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, handleOut: { x: 3, z: -4 } },
        { id: "b", x: 10, z: 0 },
        { id: "c", x: 20, z: 0, handleIn: { x: 17, z: 4 } },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b" } as SketchProfile["segments"][number],
        { id: "s2", startId: "b", endId: "c" } as SketchProfile["segments"][number],
      ],
    };
    const after = sketchProfileWithoutPoint(profile, "b");
    expect(after.segments).toHaveLength(1);
    expect(after.segments[0].kind).toBe("line");
  });

  it("leaves two curves in a row as before", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, handleOut: { x: 5, z: -5 } },
        { id: "b", x: 10, z: -7, handleIn: { x: 6, z: -8 }, handleOut: { x: 14, z: -6 } },
        { id: "c", x: 20, z: 0, handleIn: { x: 15, z: -5 } },
      ],
      segments: [
        { id: "s1", kind: "bezier", startId: "a", endId: "b" },
        { id: "s2", kind: "bezier", startId: "b", endId: "c" },
      ],
    };
    const after = sketchProfileWithoutPoint(profile, "b");
    expect(after.segments).toHaveLength(1);
    expect([after.segments[0].startId, after.segments[0].endId]).toEqual(["a", "c"]);
    expect(after.segments[0].kind).toBe("bezier");
  });
});
