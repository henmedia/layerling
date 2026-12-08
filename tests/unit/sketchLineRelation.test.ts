import { describe, expect, it } from "vitest";
import { isStraightSketchLine, relateSketchLine } from "@/lib/sketchLineRelation";
import type { SketchPoint, SketchProfile } from "@/types/layerling";

const pointOf = (points: SketchPoint[], id: string) => points.find((point) => point.id === id)!;
const direction = (points: SketchPoint[], from: string, to: string) => {
  const a = pointOf(points, from);
  const b = pointOf(points, to);
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  return { x: (b.x - a.x) / length, z: (b.z - a.z) / length, length };
};
const cross = (u: { x: number; z: number }, v: { x: number; z: number }) => u.x * v.z - u.z * v.x;
const dot = (u: { x: number; z: number }, v: { x: number; z: number }) => u.x * v.x + u.z * v.z;

/** A slanted reference line r1-r2 at about 30 degrees, and a free line a-b well away from it. */
const apart: SketchProfile = {
  points: [
    { id: "r1", x: 0, z: 0 },
    { id: "r2", x: 40, z: 23.094 },
    { id: "a", x: 0, z: 40 },
    { id: "b", x: 30, z: 45 },
  ],
  segments: [
    { id: "ref", startId: "r1", endId: "r2" },
    { id: "ab", startId: "a", endId: "b" },
  ],
};

/** An open corner: the lines c-p and p-q meet at p at about 70 degrees. */
const corner: SketchProfile = {
  points: [
    { id: "c", x: 0, z: 0 },
    { id: "p", x: 30, z: 0 },
    { id: "q", x: 40, z: 27 },
  ],
  segments: [
    { id: "cp", startId: "c", endId: "p" },
    { id: "pq", startId: "p", endId: "q" },
  ],
};

describe("relateSketchLine", () => {
  it("turns a line apart from the reference parallel to it, keeping its length", () => {
    const result = relateSketchLine(apart, "ab", "ref", "parallel");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const line = direction(result.points, "a", "b");
    const reference = direction(result.points, "r1", "r2");
    expect(Math.abs(cross(line, reference))).toBeLessThan(1e-9);
    expect(line.length).toBeCloseTo(Math.hypot(30, 5), 9);
    // The reference does not move.
    expect(pointOf(result.points, "r1")).toEqual(apart.points[0]);
    expect(pointOf(result.points, "r2")).toEqual(apart.points[1]);
  });

  it("turns a line square to a slanted reference", () => {
    const result = relateSketchLine(apart, "ab", "ref", "perpendicular");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Math.abs(dot(direction(result.points, "a", "b"), direction(result.points, "r1", "r2")))).toBeLessThan(1e-9);
  });

  it("takes the smaller turn of the two ways the line could point", () => {
    // a-b points almost along the reference: parallel turns it a few degrees, not round by 180.
    const result = relateSketchLine(apart, "ab", "ref", "parallel");
    if (!result.ok) throw new Error("expected a turn");
    expect(dot(direction(result.points, "a", "b"), direction(result.points, "r1", "r2"))).toBeGreaterThan(0);
    // Its start stays (both ends are open ends, so the start is kept).
    expect(pointOf(result.points, "a")).toEqual(apart.points[2]);
  });

  it("turns about the corner it shares with the reference, so the reference stays as it is", () => {
    const result = relateSketchLine(corner, "pq", "cp", "perpendicular");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(pointOf(result.points, "p")).toEqual(corner.points[1]);
    expect(pointOf(result.points, "c")).toEqual(corner.points[0]);
    const moved = pointOf(result.points, "q");
    expect(moved.x).toBeCloseTo(30, 9);
    expect(moved.z).toBeCloseTo(Math.hypot(10, 27), 9);
  });

  it("works with a construction line as the reference", () => {
    const withConstruction: SketchProfile = { ...apart, segments: apart.segments.map((segment) => segment.id === "ref" ? { ...segment, construction: true } : segment) };
    expect(relateSketchLine(withConstruction, "ab", "ref", "parallel").ok).toBe(true);
  });

  it("swings the open end, not the end where other lines meet", () => {
    const hanging: SketchProfile = {
      points: [...apart.points, { id: "c", x: 10, z: 60 }],
      segments: [...apart.segments, { id: "bc", startId: "b", endId: "c" }],
    };
    const result = relateSketchLine(hanging, "ab", "ref", "parallel");
    if (!result.ok) throw new Error("expected a turn");
    expect(pointOf(result.points, "b")).toEqual(hanging.points[3]);
    expect(pointOf(result.points, "a")).not.toEqual(hanging.points[2]);
  });

  it("keeps a locked end and turns about it", () => {
    const lockedStart: SketchProfile = { ...apart, points: apart.points.map((point) => point.id === "a" ? { ...point, locked: true } : point) };
    const result = relateSketchLine(lockedStart, "ab", "ref", "perpendicular");
    if (!result.ok) throw new Error("expected a turn");
    expect(pointOf(result.points, "a")).toEqual(lockedStart.points[2]);
  });

  it("refuses when the end that would move is locked", () => {
    const bothLocked: SketchProfile = { ...apart, points: apart.points.map((point) => point.id === "a" || point.id === "b" ? { ...point, locked: true } : point) };
    expect(relateSketchLine(bothLocked, "ab", "ref", "parallel")).toEqual({ ok: false, reason: "locked" });
    const cornerLocked: SketchProfile = { ...corner, points: corner.points.map((point) => point.id === "q" ? { ...point, locked: true } : point) };
    expect(relateSketchLine(cornerLocked, "pq", "cp", "parallel")).toEqual({ ok: false, reason: "locked" });
  });

  it("refuses a curve, the same line, a line on both ends of the reference, and a line already in place", () => {
    const curved: SketchProfile = {
      points: apart.points.map((point) => point.id === "a" ? { ...point, handleOut: { x: 10, z: 30 } } : point.id === "b" ? { ...point, handleIn: { x: 20, z: 55 } } : point),
      segments: apart.segments.map((segment) => segment.id === "ab" ? { ...segment, kind: "bezier" as const } : segment),
    };
    expect(isStraightSketchLine(curved, "ab")).toBe(false);
    expect(relateSketchLine(curved, "ab", "ref", "parallel")).toEqual({ ok: false, reason: "notStraight" });
    expect(relateSketchLine(curved, "ref", "ab", "parallel")).toEqual({ ok: false, reason: "notStraight" });
    expect(relateSketchLine(apart, "ab", "ab", "parallel")).toEqual({ ok: false, reason: "sameLine" });
    const twin: SketchProfile = { ...apart, segments: [...apart.segments, { id: "twin", startId: "r2", endId: "r1" }] };
    expect(relateSketchLine(twin, "twin", "ref", "parallel")).toEqual({ ok: false, reason: "onReference" });
    const square: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 10, z: 0 }, { id: "c", x: 0, z: 5 }, { id: "d", x: 10, z: 5 }],
      segments: [{ id: "ab", startId: "a", endId: "b" }, { id: "cd", startId: "c", endId: "d" }],
    };
    expect(relateSketchLine(square, "cd", "ab", "parallel")).toEqual({ ok: false, reason: "already" });
  });

  it("rotates the whole closed shape (points and curve handles) about the pivot end (#2526)", () => {
    // A closed rectangle (p1-p2-p3-p4) with a curve handle on p1, plus a slanted reference line at 30 deg.
    const rectWithRef: SketchProfile = {
      points: [
        { id: "r1", x: 0, z: 0 },
        { id: "r2", x: 40, z: 23.09401076758503 },
        { id: "p1", x: 10, z: 50, handleIn: { x: 10, z: 55 } },
        { id: "p2", x: 30, z: 50 },
        { id: "p3", x: 30, z: 60 },
        { id: "p4", x: 10, z: 60 },
      ],
      segments: [
        { id: "ref", startId: "r1", endId: "r2" },
        { id: "s1", startId: "p1", endId: "p2" },
        { id: "s2", startId: "p2", endId: "p3" },
        { id: "s3", startId: "p3", endId: "p4" },
        { id: "s4", startId: "p4", endId: "p1" },
      ],
    };
    const result = relateSketchLine(rectWithRef, "s1", "ref", "parallel");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // Pivot p1 stays fixed; s1 becomes parallel to ref.
    expect(pointOf(result.points, "p1").x).toBeCloseTo(10, 9);
    expect(pointOf(result.points, "p1").z).toBeCloseTo(50, 9);
    expect(Math.abs(cross(direction(result.points, "p1", "p2"), direction(result.points, "r1", "r2")))).toBeLessThan(1e-9);
    // Rectangle keeps its right angles and side lengths (whole shape rotated rigidly).
    const s1 = direction(result.points, "p1", "p2");
    const s2 = direction(result.points, "p2", "p3");
    const s3 = direction(result.points, "p3", "p4");
    const s4 = direction(result.points, "p4", "p1");
    expect(s1.length).toBeCloseTo(20, 9);
    expect(s2.length).toBeCloseTo(10, 9);
    expect(s3.length).toBeCloseTo(20, 9);
    expect(s4.length).toBeCloseTo(10, 9);
    expect(Math.abs(dot(s1, s2))).toBeLessThan(1e-9);
    expect(Math.abs(dot(s2, s3))).toBeLessThan(1e-9);
    // Curve handle on pivot p1 rotated along with the shape (was at (10, 55), i.e. 5mm along +Z from p1).
    const h = pointOf(result.points, "p1").handleIn!;
    expect(Math.hypot(h.x - 10, h.z - 50)).toBeCloseTo(5, 9);
    expect(h.x).toBeCloseTo(10 - 5 * Math.sin(Math.PI / 6), 6);
    expect(h.z).toBeCloseTo(50 + 5 * Math.cos(Math.PI / 6), 6);
  });

  it("refuses to rotate a closed shape when another of its points is locked (#2526)", () => {
    const lockedRect: SketchProfile = {
      points: [
        { id: "r1", x: 0, z: 0 },
        { id: "r2", x: 40, z: 20 },
        { id: "p1", x: 10, z: 50 },
        { id: "p2", x: 30, z: 50 },
        { id: "p3", x: 30, z: 60, locked: true },
        { id: "p4", x: 10, z: 60 },
      ],
      segments: [
        { id: "ref", startId: "r1", endId: "r2" },
        { id: "s1", startId: "p1", endId: "p2" },
        { id: "s2", startId: "p2", endId: "p3" },
        { id: "s3", startId: "p3", endId: "p4" },
        { id: "s4", startId: "p4", endId: "p1" },
      ],
    };
    expect(relateSketchLine(lockedRect, "s1", "ref", "parallel")).toEqual({ ok: false, reason: "locked" });
  });
});
