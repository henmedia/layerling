import { describe, expect, it } from "vitest";
import { joinOpenEnds, openEndPoints, openEndUnder } from "@/lib/sketchPointJoin";
import { orderedPaths } from "@/lib/sketchPaths";
import type { SketchProfile } from "@/types/layerling";

// A square with its last side taken away: d and a are open ends.
function openSquare(): SketchProfile {
  return {
    points: [
      { id: "a", x: 0, z: 0 }, { id: "b", x: 40, z: 0 }, { id: "c", x: 40, z: 40 }, { id: "d", x: 0, z: 40 },
    ],
    segments: [
      { id: "ab", startId: "a", endId: "b", kind: "line" },
      { id: "bc", startId: "b", endId: "c", kind: "line" },
      { id: "cd", startId: "c", endId: "d", kind: "line" },
    ],
  };
}

describe("closing a gap by dragging an open end onto the other (#698)", () => {
  it("lists only the open ends as snap places", () => {
    expect(openEndPoints(openSquare(), "d")).toEqual([{ x: 0, z: 0 }]);
  });

  it("does nothing while the ends lie apart", () => {
    expect(openEndUnder(openSquare(), "d")).toBeNull();
    expect(joinOpenEnds(openSquare(), "d")).toBeNull();
  });

  it("makes one point of two ends that meet, and the outline closes", () => {
    const profile = openSquare();
    profile.points[3] = { id: "d", x: 0, z: 0 };
    const joined = joinOpenEnds(profile, "d")!;
    expect(joined.points.map((point) => point.id)).toEqual(["a", "b", "c"]);
    expect(joined.segments.find((segment) => segment.id === "cd")).toMatchObject({ startId: "c", endId: "a" });
    const paths = orderedPaths(joined);
    expect(paths).toHaveLength(1);
    expect(paths[0].closed).toBe(true);
  });

  it("takes the handle of the dragged end across when the sides meet end to start", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, handleOut: { x: 5, z: -10 } },
        { id: "b", x: 40, z: 0 },
        { id: "c", x: 0, z: 0, handleIn: { x: -5, z: 8 } },
      ],
      segments: [
        { id: "ab", startId: "a", endId: "b", kind: "bezier" },
        { id: "bc", startId: "b", endId: "c", kind: "bezier" },
      ],
    };
    const joined = joinOpenEnds(profile, "c")!;
    expect(joined.points.find((point) => point.id === "a")).toMatchObject({ handleOut: { x: 5, z: -10 }, handleIn: { x: -5, z: 8 }, mode: "split" });
  });

  it("leaves two curved sides that would both start there as they are", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, handleOut: { x: 5, z: -10 } },
        { id: "b", x: 40, z: 0, handleIn: { x: 30, z: 5 } },
        { id: "c", x: 0, z: 0, handleOut: { x: -5, z: 8 } },
        { id: "d", x: -40, z: 0, handleIn: { x: -30, z: 5 } },
      ],
      segments: [
        { id: "ab", startId: "a", endId: "b", kind: "bezier" },
        { id: "cd", startId: "c", endId: "d", kind: "bezier" },
      ],
    };
    expect(joinOpenEnds(profile, "c")).toBeNull();
  });

  it("does not join the two ends of one single side, nor a point of a locked outline", () => {
    const single: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 0, z: 0 }],
      segments: [{ id: "ab", startId: "a", endId: "b", kind: "line" }],
    };
    expect(joinOpenEnds(single, "b")).toBeNull();
    const locked = openSquare();
    locked.points[3] = { id: "d", x: 0, z: 0, locked: true };
    expect(joinOpenEnds(locked, "d")).toBeNull();
  });
});

describe("joining open ends: straight sides are turned round, construction lines count apart (round 15)", () => {
  const curveAndLine = (lineStartsAtEnd: boolean): SketchProfile => ({
    points: [
      { id: "a", x: 0, z: 0, handleOut: { x: 5, z: -10 } },
      { id: "b", x: 40, z: 0, handleIn: { x: 30, z: 5 } },
      { id: "c", x: 0, z: 0 },
      { id: "d", x: -40, z: 0 },
    ],
    segments: [
      { id: "ab", startId: "a", endId: "b", kind: "bezier" },
      lineStartsAtEnd ? { id: "cd", startId: "c", endId: "d", kind: "line" } : { id: "cd", startId: "d", endId: "c", kind: "line" },
    ],
  });

  it("turns the straight side round where both sides start at the joined point", () => {
    // The line dragged onto the curve's start: it then ends where the curve starts.
    const joined = joinOpenEnds(curveAndLine(true), "c")!;
    expect(joined.segments.find((segment) => segment.id === "cd")).toMatchObject({ startId: "d", endId: "a" });
    expect(joined.points.find((point) => point.id === "a")).toEqual({ id: "a", x: 0, z: 0, handleOut: { x: 5, z: -10 } });
    // A line that already ends there stays as it lies.
    expect(joinOpenEnds(curveAndLine(false), "c")!.segments.find((segment) => segment.id === "cd")).toMatchObject({ startId: "d", endId: "a" });
  });

  it("joins a curve dragged onto a straight side that starts there too, and keeps the curve's shape", () => {
    const joined = joinOpenEnds(curveAndLine(true), "a")!;
    expect(joined.points.find((point) => point.id === "a")).toBeUndefined();
    expect(joined.points.find((point) => point.id === "c")).toMatchObject({ handleOut: { x: 5, z: -10 } });
    expect(joined.segments.find((segment) => segment.id === "ab")).toMatchObject({ startId: "c", endId: "b" });
    expect(joined.segments.find((segment) => segment.id === "cd")).toMatchObject({ startId: "d", endId: "c" });
  });

  it("does not carry over a handle the dragged point only has left from an earlier curve", () => {
    const profile = openSquare();
    profile.points[3] = { id: "d", x: 0, z: 0, handleIn: { x: 3, z: 3 } };
    profile.points[0] = { id: "a", x: 0, z: 0, handleOut: { x: 9, z: 9 }, mode: "smooth" };
    expect(joinOpenEnds(profile, "d")!.points.find((point) => point.id === "a")).toEqual(profile.points[0]);
  });

  it("closes an outline whose end also carries a construction line, and takes the line along", () => {
    const profile = openSquare();
    profile.points[3] = { id: "d", x: 0, z: 0 };
    profile.points.push({ id: "h", x: -20, z: -20 });
    profile.segments.push({ id: "dh", startId: "d", endId: "h", kind: "line", construction: true });
    expect(openEndPoints(profile).map((point) => `${point.x},${point.z}`)).toEqual(["0,0", "0,0"]);
    const joined = joinOpenEnds(profile, "d")!;
    expect(orderedPaths(joined)[0].closed).toBe(true);
    expect(joined.segments.find((segment) => segment.id === "dh")).toMatchObject({ startId: "a", endId: "h" });
  });

  it("joins the free end of a construction line to another construction line only", () => {
    const profile = openSquare();
    profile.points[3] = { id: "d", x: 0, z: 40 };
    profile.points.push({ id: "h1", x: 0, z: 0 }, { id: "h2", x: 30, z: -30 }, { id: "g1", x: 5, z: 5 }, { id: "g2", x: 60, z: 5 });
    profile.segments.push(
      { id: "h", startId: "h1", endId: "h2", kind: "line", construction: true },
      { id: "g", startId: "g1", endId: "g2", kind: "line", construction: true },
    );
    // h1 lies on the outline's open end a: the two stay two points.
    expect(joinOpenEnds(profile, "h1")).toBeNull();
    // It snaps to the free ends of construction lines, not to the open ends of the outline.
    expect(openEndPoints(profile, "h1")).toEqual([{ x: 30, z: -30 }, { x: 5, z: 5 }, { x: 60, z: 5 }]);
    // The ends of an outline are the only ones marked as open.
    expect(openEndPoints(profile)).toEqual([{ x: 0, z: 0 }, { x: 0, z: 40 }]);
    const moved = { ...profile, points: profile.points.map((point) => (point.id === "g1" ? { ...point, x: 0, z: 0 } : point)) };
    const joined = joinOpenEnds(moved, "g1")!;
    expect(joined.points.find((point) => point.id === "g1")).toBeUndefined();
    expect(joined.segments.find((segment) => segment.id === "g")).toMatchObject({ startId: "g2", endId: "h1" });
    expect(joined.segments.find((segment) => segment.id === "ab")).toMatchObject({ startId: "a", endId: "b" });
  });
});
