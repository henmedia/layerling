import { describe, expect, it } from "vitest";
import { orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { sampledPath } from "@/lib/sketchStroke";
import { AXIS_ARROW_COLORS, SKETCH_ZERO_LINE_WIDTH, sketchZeroLineStyle } from "@/lib/workplaneGrid";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

describe("the sketch's zero lines", () => {
  it("take the axis arrows' colours, X across and Y up", () => {
    expect(sketchZeroLineStyle(0, "x", true)).toEqual({ stroke: AXIS_ARROW_COLORS.x, strokeWidth: SKETCH_ZERO_LINE_WIDTH });
    expect(sketchZeroLineStyle(0, "y", true)).toEqual({ stroke: AXIS_ARROW_COLORS.y, strokeWidth: SKETCH_ZERO_LINE_WIDTH });
  });

  it("leaves every other line, and all of them with the axis arrows off, to the stylesheet", () => {
    expect(sketchZeroLineStyle(10, "x", true)).toBeUndefined();
    expect(sketchZeroLineStyle(0, "x", false)).toBeUndefined();
  });
});

/*
 * A side of no length - a point dragged onto its neighbour - is left out and its two ends become one point. The
 * point that goes may be the one a curve starts or ends at: its handle has to go to the point that stays, or the
 * curve is read without it and comes out straight.
 */
describe("a side of no length beside a curve", () => {
  const line = (id: string, startId: string, endId: string): SketchSegment => ({ id, startId, endId, kind: "line" });
  const curve = (id: string, startId: string, endId: string): SketchSegment => ({ id, startId, endId, kind: "bezier" });
  const lowest = (profile: SketchProfile) => Math.min(...orderedCadSketchPaths(profile).flatMap(sampledPath).map((point) => point.z));
  const closedOutlines = (profile: SketchProfile) => orderedCadSketchPaths(profile).filter((path) => path.closed).length;
  // A box 30 x 20 whose top side bulges up to z = -11.25; `a` and `b` lie on each other at its top left corner.
  const corners: SketchPoint[] = [{ id: "c", x: 30, z: 0, handleIn: { x: 30, z: -15 } }, { id: "d", x: 30, z: 20 }, { id: "e", x: 0, z: 20 }];
  const rest = [line("cd", "c", "d"), line("de", "d", "e"), line("ea", "e", "a")];

  it("keeps the curve that starts at the point that goes", () => {
    const profile: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 0, z: 0, handleOut: { x: 0, z: -15 } }, ...corners],
      segments: [line("ab", "a", "b"), curve("bc", "b", "c"), ...rest],
    };
    expect(closedOutlines(profile)).toBe(1);
    // It used to be 0: the curve was built as a straight line.
    expect(lowest(profile)).toBeCloseTo(-11.25, 6);
    // The sketch itself is not touched.
    expect(profile.points[0].handleOut).toBeUndefined();
  });

  it("keeps the curve that ends at the point that goes, drawn the other way round", () => {
    const profile: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 0, z: 0, handleIn: { x: 0, z: -15 } }, { ...corners[0], handleIn: undefined, handleOut: { x: 30, z: -15 } }, corners[1], corners[2]],
      segments: [line("ab", "a", "b"), curve("cb", "c", "b"), ...rest],
    };
    expect(lowest(profile)).toBeCloseTo(-11.25, 6);
  });

  it("keeps both curves where one ends at the point that stays and one starts at the one that goes", () => {
    // The left side is a curve too, ending at `a` with a's own handle: both handles end up on the one point.
    const profile: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0, handleIn: { x: -12, z: 0 } }, { id: "b", x: 0, z: 0, handleOut: { x: 0, z: -15 } }, corners[0], corners[1], { id: "e", x: 0, z: 20, handleOut: { x: -12, z: 20 } }],
      segments: [line("ab", "a", "b"), curve("bc", "b", "c"), line("cd", "c", "d"), line("de", "d", "e"), curve("ea", "e", "a")],
    };
    const samples = orderedCadSketchPaths(profile).flatMap(sampledPath);
    expect(Math.min(...samples.map((point) => point.z))).toBeCloseTo(-11.25, 6);
    expect(Math.min(...samples.map((point) => point.x))).toBeCloseTo(-9, 6);
  });

  it("keeps the curve past several sides of no length in a row", () => {
    const profile: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "a2", x: 0, z: 0, handleOut: { x: 5, z: 5 } }, { id: "b", x: 0, z: 0, handleOut: { x: 0, z: -15 } }, ...corners],
      segments: [line("aa2", "a", "a2"), line("a2b", "a2", "b"), curve("bc", "b", "c"), ...rest],
    };
    expect(closedOutlines(profile)).toBe(1);
    // The handle of the point between them, which no curve reads, is not taken for it.
    expect(lowest(profile)).toBeCloseTo(-11.25, 6);
  });

  it("keeps both curves where both start at the two points, by turning one of them round", () => {
    // Both curves are drawn away from the corner, so both read the handle a point has only one of.
    const profile: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0, handleOut: { x: -12, z: 0 } }, { id: "b", x: 0, z: 0, handleOut: { x: 0, z: -15 } }, corners[0], corners[1], { id: "e", x: 0, z: 20, handleIn: { x: -12, z: 20 } }],
      segments: [line("ab", "a", "b"), curve("bc", "b", "c"), line("cd", "c", "d"), line("de", "d", "e"), curve("ae", "a", "e")],
    };
    const samples = orderedCadSketchPaths(profile).flatMap(sampledPath);
    expect(Math.min(...samples.map((point) => point.z))).toBeCloseTo(-11.25, 6);
    expect(Math.min(...samples.map((point) => point.x))).toBeCloseTo(-9, 6);
  });

  it("does not give the curve a handle the point that goes never had", () => {
    // `b` has no handle, so its curve is a straight side; the handle left on `a` from before is not read for it.
    const profile: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0, handleOut: { x: 0, z: -15 } }, { id: "b", x: 0, z: 0 }, ...corners],
      segments: [line("ab", "a", "b"), curve("bc", "b", "c"), ...rest],
    };
    expect(lowest(profile)).toBeCloseTo(0, 9);
  });

  it("hands back the very points of a sketch without such a side", () => {
    const profile: SketchProfile = {
      points: [{ id: "b", x: 0, z: 0, handleOut: { x: 0, z: -15 } }, ...corners],
      segments: [curve("bc", "b", "c"), line("cd", "c", "d"), line("de", "d", "e"), line("eb", "e", "b")],
    };
    const [path] = orderedCadSketchPaths(profile);
    expect(path.closed).toBe(true);
    path.points.forEach((point) => expect(profile.points).toContain(point));
    path.steps.forEach((step) => expect(profile.segments).toContain(step.segment));
    expect(lowest(profile)).toBeCloseTo(-11.25, 6);
  });
});
