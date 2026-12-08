import { describe, expect, it } from "vitest";
import { circularArcCenter } from "@/lib/sketchCircularArc";
import { sketchPrimitiveGeometry } from "@/lib/sketchPrimitives";
import { MAX_MOVING_SNAP_POINTS, movingSelectionCentre, movingSelectionSnapOrigins, outlineSideMiddles, selectionSnapTargets, sketchSnapPoints, snappedSelectionMove, snappedSelectionTarget } from "@/lib/sketchSnapPoints";
import type { SketchProfile } from "@/types/layerling";

const square: SketchProfile = {
  points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 40, z: 0 }, { id: "c", x: 40, z: 20 }],
  segments: [
    { id: "ab", startId: "a", endId: "b", kind: "line" },
    { id: "bc", startId: "b", endId: "c", kind: "line", construction: true },
  ],
};

describe("snapping to middles and centres (#624)", () => {
  it("lists the middle of every straight line, construction lines too", () => {
    expect(sketchSnapPoints(square)).toEqual([{ x: 20, z: 0 }, { x: 40, z: 10 }]);
  });

  it("leaves out the lines of a point that is dragged", () => {
    expect(sketchSnapPoints(square, "c")).toEqual([{ x: 20, z: 0 }]);
    expect(sketchSnapPoints(square, "b")).toEqual([]);
  });

  it("does not list a middle that is a point already", () => {
    const withMiddle: SketchProfile = { ...square, points: [...square.points, { id: "m", x: 20, z: 0 }] };
    expect(sketchSnapPoints(withMiddle)).toEqual([{ x: 40, z: 10 }]);
  });

  it("lists the centre of a circle once, not once per arc", () => {
    let count = 0;
    const circle = sketchPrimitiveGeometry("circle", { x: 12, z: -7 }, () => `id-${count++}`, undefined, undefined);
    const profile: SketchProfile = { points: circle.points, segments: circle.segments };
    const snaps = sketchSnapPoints(profile);
    const centres = snaps.filter((point) => Math.hypot(point.x - 12, point.z + 7) < 0.01);
    expect(centres.length).toBe(1);
  });

  it("takes the centre of a quarter circle arc", () => {
    const radius = 10;
    const k = (4 / 3) * Math.tan(Math.PI / 8) * radius;
    const centre = circularArcCenter({ x: radius, z: 0 }, { x: radius, z: k }, { x: k, z: radius }, { x: 0, z: radius });
    expect(centre!.x).toBeCloseTo(0, 3);
    expect(centre!.z).toBeCloseTo(0, 3);
  });

  it("gives the middles of the sides of an outline", () => {
    expect(outlineSideMiddles([{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 4 }, { x: 0, z: 4 }])).toEqual([
      { x: 5, z: 0 }, { x: 10, z: 2 }, { x: 5, z: 4 }, { x: 0, z: 2 },
    ]);
  });
});

describe("snapping the middle of a moved shape (#1236)", () => {
  const withCircle = () => {
    let count = 0;
    const circle = sketchPrimitiveGeometry("circle", { x: 12, z: -7 }, () => `circle-${count++}`, undefined, undefined);
    const profile: SketchProfile = { points: [...square.points, ...circle.points], segments: [...square.segments, ...circle.segments] };
    return { profile, circle };
  };

  it("takes a circle's centre as the middle of what moves", () => {
    const { profile, circle } = withCircle();
    const centre = movingSelectionCentre(profile, circle.points)!;
    expect(centre.x).toBeCloseTo(12, 4);
    expect(centre.z).toBeCloseTo(-7, 4);
  });

  it("offers the ends, middles and crossings of the rest of the sketch, not the moved shape's own", () => {
    const { profile, circle } = withCircle();
    const targets = selectionSnapTargets(profile, new Set(circle.points.map((point) => point.id)));
    expect(targets).toEqual(expect.arrayContaining([{ x: 0, z: 0 }, { x: 40, z: 0 }, { x: 40, z: 20 }, { x: 20, z: 0 }, { x: 40, z: 10 }]));
    expect(targets.some((point) => Math.hypot(point.x - 12, point.z + 7) < 0.01)).toBe(false);
    expect(targets).toHaveLength(5);
  });

  it("leaves out a line one of whose ends moves along", () => {
    const targets = selectionSnapTargets(square, new Set(["b"]));
    expect(targets).toEqual([{ x: 0, z: 0 }, { x: 40, z: 20 }]);
  });

  it("lands the middle on the nearest target within reach, and on none beyond it", () => {
    const targets = [{ x: 20, z: 0 }, { x: 21, z: 0 }];
    expect(snappedSelectionTarget({ x: 12, z: -7 }, { x: 8.6, z: 7.2 }, targets, 1)).toEqual({ x: 21, z: 0 });
    expect(snappedSelectionTarget({ x: 12, z: -7 }, { x: 8, z: 4 }, targets, 1)).toBeNull();
  });
});

describe("closed shape centres and snapping moving points (#2526)", () => {
  it("adds the frame centre of closed non-circular shapes (rectangles, polygons, stars) to snap targets", () => {
    let count = 0;
    const rect = sketchPrimitiveGeometry("rectangle", { x: 30, z: -15 }, () => `rect-${count++}`, 20, { depth: 10 });
    const star = sketchPrimitiveGeometry("star", { x: -20, z: 25 }, () => `star-${count++}`, 20, { sides: 5, innerPercent: 40 });
    const moving = sketchPrimitiveGeometry("rectangle", { x: 0, z: 0 }, () => `mov-${count++}`, 10);
    const profile: SketchProfile = {
      points: [...rect.points, ...star.points, ...moving.points],
      segments: [...rect.segments, ...star.segments, ...moving.segments],
    };
    const targets = selectionSnapTargets(profile, new Set(moving.points.map((point) => point.id)));
    expect(targets).toContainEqual({ x: 30, z: -15 });
    const starCentre = movingSelectionCentre(profile, star.points)!;
    expect(targets.some((point) => Math.hypot(point.x - starCentre.x, point.z - starCentre.z) < 0.001)).toBe(true);
    // The moving shape's own centre is not offered as a target.
    expect(targets.some((point) => Math.hypot(point.x, point.z) < 0.001)).toBe(false);
  });

  it("snaps a moving selection's own corner points as well as its centre, picking the nearest within reach", () => {
    let count = 0;
    const moving = sketchPrimitiveGeometry("rectangle", { x: 0, z: 0 }, () => `m-${count++}`, 20);
    const profile: SketchProfile = { points: moving.points, segments: moving.segments };
    const origins = movingSelectionSnapOrigins(profile, moving.points);
    // Centre (0, 0) plus the 4 corners (+-10, +-10).
    expect(origins).toHaveLength(5);
    // Moving by (9.8, 0.1) brings the right-top corner (10, -10) within 0.23 of target (20, -10).
    const match = snappedSelectionMove(origins, { x: 9.8, z: 0.1 }, [{ x: 20, z: -10 }], 1);
    expect(match).not.toBeNull();
    expect(match!.target).toEqual({ x: 20, z: -10 });
    expect(match!.delta.x).toBeCloseTo(10, 6);
    expect(match!.delta.z).toBeCloseTo(0, 6);
  });

  it("caps the number of moving points checked on large sketches and prefers corners", () => {
    const points = Array.from({ length: 200 }, (_, index) => ({
      id: `p-${index}`,
      x: index,
      z: 0,
      mode: index % 50 === 0 ? ("corner" as const) : ("smooth" as const),
    }));
    const segments = points.map((point, index) => ({
      id: `s-${index}`,
      startId: point.id,
      endId: points[(index + 1) % points.length].id,
      kind: "line" as const,
    }));
    const profile: SketchProfile = { points, segments };
    const origins = movingSelectionSnapOrigins(profile, points);
    // Centre + 4 corner points (indices 0, 50, 100, 150) <= MAX_MOVING_SNAP_POINTS + 1.
    expect(origins.length).toBeLessThanOrEqual(MAX_MOVING_SNAP_POINTS + 1);
    expect(origins).toContainEqual({ x: 0, z: 0 });
    expect(origins).toContainEqual({ x: 50, z: 0 });
    expect(origins).toContainEqual({ x: 150, z: 0 });
  });
});
