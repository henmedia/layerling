import { describe, expect, it } from "vitest";
import {
  connectSketchSegment,
  constructionCrossings,
  constructionSegmentCount,
  crossingOfPieces,
  solidSketchProfile,
  withSegmentsConstruction,
} from "@/lib/sketchConstruction";
import { changesLockedOutline } from "@/lib/sketchLock";
import { orderedSketchPaths } from "@/lib/sketchSmoothHandles";
import { orderedPaths } from "@/lib/sketchPaths";
import { cadSketchRegions, orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import type { SketchProfile } from "@/types/layerling";

const square: SketchProfile = {
  points: [
    { id: "a", x: 0, z: 0 }, { id: "b", x: 40, z: 0 }, { id: "c", x: 40, z: 40 }, { id: "d", x: 0, z: 40 },
    { id: "e", x: 20, z: -10 }, { id: "f", x: 20, z: 50 },
    { id: "g", x: -10, z: 20 }, { id: "h", x: 50, z: 20 },
  ],
  segments: [
    { id: "ab", startId: "a", endId: "b", kind: "line" },
    { id: "bc", startId: "b", endId: "c", kind: "line" },
    { id: "cd", startId: "c", endId: "d", kind: "line" },
    { id: "da", startId: "d", endId: "a", kind: "line" },
    { id: "ef", startId: "e", endId: "f", kind: "line", construction: true },
    { id: "gh", startId: "g", endId: "h", kind: "line", construction: true },
  ],
};

describe("construction lines (#229)", () => {
  it("counts them and drops them with their own points only", () => {
    expect(constructionSegmentCount(square)).toBe(2);
    const solid = solidSketchProfile(square);
    expect(solid.segments.map((segment) => segment.id)).toEqual(["ab", "bc", "cd", "da"]);
    expect(solid.points.map((point) => point.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("keeps a point that a solid line also uses", () => {
    const shared: SketchProfile = { ...square, segments: [...square.segments, { id: "ae", startId: "a", endId: "e", kind: "line", construction: true }] };
    expect(solidSketchProfile(shared).points.map((point) => point.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("leaves a profile without construction lines as the same object", () => {
    const plain: SketchProfile = { points: square.points.slice(0, 4), segments: square.segments.slice(0, 4) };
    expect(solidSketchProfile(plain)).toBe(plain);
  });

  it("does not turn a construction line into outline, region or open path", () => {
    expect(orderedPaths(square)).toHaveLength(1);
    expect(orderedPaths(square)[0].closed).toBe(true);
    const cad = orderedCadSketchPaths(square);
    expect(cad).toHaveLength(1);
    expect(cad[0].closed).toBe(true);
    expect(cadSketchRegions(square)).toHaveLength(1);
  });

  it("a sketch with only construction lines has no outline at all", () => {
    const only: SketchProfile = { points: square.points.slice(4), segments: square.segments.slice(4) };
    expect(orderedPaths(only)).toHaveLength(0);
    expect(cadSketchRegions(only)).toHaveLength(0);
  });

  it("sets and takes off the mark", () => {
    const marked = withSegmentsConstruction(square, new Set(["ab"]), true);
    expect(marked.segments.find((segment) => segment.id === "ab")?.construction).toBe(true);
    const back = withSegmentsConstruction(marked, new Set(["ab"]), false);
    expect(back.segments.find((segment) => segment.id === "ab")).toEqual({ id: "ab", startId: "a", endId: "b", kind: "line" });
    expect("construction" in (back.segments.find((segment) => segment.id === "ab") ?? {})).toBe(false);
  });

  it("finds where two pieces cross and where they do not", () => {
    expect(crossingOfPieces([{ x: 0, z: 0 }, { x: 10, z: 10 }], [{ x: 0, z: 10 }, { x: 10, z: 0 }])).toEqual({ x: 5, z: 5 });
    expect(crossingOfPieces([{ x: 0, z: 0 }, { x: 10, z: 0 }], [{ x: 0, z: 5 }, { x: 10, z: 5 }])).toBeNull();
    expect(crossingOfPieces([{ x: 0, z: 0 }, { x: 4, z: 4 }], [{ x: 0, z: 10 }, { x: 10, z: 0 }])).toBeNull();
  });

  it("snaps to the crossings of a construction line with other lines", () => {
    const crossings = constructionCrossings(square);
    // The two construction lines cross in the middle; each also crosses two sides of the square.
    expect(crossings).toContainEqual({ x: 20, z: 20 });
    expect(crossings).toContainEqual({ x: 20, z: 0 });
    expect(crossings).toContainEqual({ x: 20, z: 40 });
    expect(crossings).toContainEqual({ x: 0, z: 20 });
    expect(crossings).toContainEqual({ x: 40, z: 20 });
    expect(crossings).toHaveLength(5);
  });

  it("finds nothing without a construction line", () => {
    expect(constructionCrossings({ points: square.points.slice(0, 4), segments: square.segments.slice(0, 4) })).toEqual([]);
  });
});

describe("connectSketchSegment (Discussion #3196)", () => {
  const makeId = () => {
    let n = 0;
    return (prefix: string) => `${prefix}-${++n}`;
  };

  const openQuadWithConstructionTop: SketchProfile = {
    points: [
      { id: "a", x: 0, z: 0, mode: "corner" },
      { id: "b", x: 40, z: 0, mode: "corner" },
      { id: "c", x: 40, z: 30, mode: "corner" },
      { id: "d", x: 0, z: 30, mode: "corner" },
    ],
    segments: [
      { id: "top", startId: "a", endId: "b", kind: "line", construction: true },
      { id: "right", startId: "b", endId: "c", kind: "line" },
      { id: "bottom", startId: "c", endId: "d", kind: "line" },
      { id: "left", startId: "d", endId: "a", kind: "line" },
    ],
  };

  it("converts a construction line on the same course into a normal line, keeping its id and closing the outline", () => {
    const result = connectSketchSegment(openQuadWithConstructionTop, "a", "b", {
      kind: "line",
      construction: false,
      createId: makeId(),
    });
    expect(result.changed).toBe(true);
    expect(result.profile.segments).toHaveLength(4);
    const top = result.profile.segments.find((s) => s.id === "top");
    expect(top).toEqual({ id: "top", startId: "a", endId: "b", kind: "line" });
    expect("construction" in (top ?? {})).toBe(false);
    expect(orderedSketchPaths(result.profile).some((p) => p.closed)).toBe(true);
    expect(cadSketchRegions(result.profile)).toHaveLength(1);
  });

  it("converts the construction line in the opposite direction too, keeping its id", () => {
    const result = connectSketchSegment(openQuadWithConstructionTop, "b", "a", {
      kind: "line",
      construction: false,
      createId: makeId(),
    });
    expect(result.changed).toBe(true);
    expect(result.profile.segments).toHaveLength(4);
    const top = result.profile.segments.find((s) => s.id === "top");
    expect(top?.id).toBe("top");
    expect(top?.construction).toBeUndefined();
    expect(orderedSketchPaths(result.profile).some((p) => p.closed)).toBe(true);
  });

  it("treats a Bezier construction line without facing handles as straight and converts it", () => {
    const bezierStraight: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, mode: "corner" },
        { id: "b", x: 40, z: 0, mode: "corner" },
      ],
      segments: [{ id: "ab", startId: "a", endId: "b", kind: "bezier", construction: true }],
    };
    const result = connectSketchSegment(bezierStraight, "a", "b", {
      kind: "line",
      construction: false,
      createId: makeId(),
    });
    expect(result.changed).toBe(true);
    expect(result.profile.segments).toEqual([{ id: "ab", startId: "a", endId: "b", kind: "line" }]);
  });

  it("keeps both when a straight line is drawn across a curved construction line", () => {
    const curvedConstruction: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, mode: "smooth", handleOut: { x: 10, z: -15 } },
        { id: "b", x: 40, z: 0, mode: "smooth", handleIn: { x: 30, z: -15 } },
      ],
      segments: [{ id: "ab-c", startId: "a", endId: "b", kind: "bezier", construction: true }],
    };
    const result = connectSketchSegment(curvedConstruction, "a", "b", {
      kind: "line",
      construction: false,
      createId: makeId(),
    });
    expect(result.changed).toBe(true);
    expect(result.profile.segments).toHaveLength(2);
    expect(result.profile.segments[0]).toMatchObject({ id: "ab-c", kind: "bezier", construction: true });
    expect(result.profile.segments[1]).toMatchObject({ startId: "a", endId: "b", kind: "line" });
    expect(result.profile.segments[1].construction).toBeUndefined();
  });

  it("keeps both when a curved Bezier line is drawn across a straight construction line", () => {
    const straightConstructionWithPulledHandles: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, mode: "smooth", handleOut: { x: 10, z: 15 } },
        { id: "b", x: 40, z: 0, mode: "smooth", handleIn: { x: 30, z: 15 } },
      ],
      segments: [{ id: "ab-c", startId: "a", endId: "b", kind: "line", construction: true }],
    };
    const result = connectSketchSegment(straightConstructionWithPulledHandles, "a", "b", {
      kind: "bezier",
      construction: false,
      createId: makeId(),
    });
    expect(result.changed).toBe(true);
    expect(result.profile.segments).toHaveLength(2);
    expect(result.profile.segments[0]).toMatchObject({ id: "ab-c", kind: "line", construction: true });
    expect(result.profile.segments[1]).toMatchObject({ startId: "a", endId: "b", kind: "bezier" });
  });

  it("does not convert a straight construction line when Smooth would bend it off course", () => {
    const result = connectSketchSegment(openQuadWithConstructionTop, "a", "b", {
      kind: "smooth",
      construction: false,
      createId: makeId(),
    });
    expect(result.changed).toBe(true);
    expect(result.profile.segments).toHaveLength(5);
    expect(result.profile.segments.find((s) => s.id === "top")?.construction).toBe(true);
    expect(result.profile.segments.some((s) => s.kind === "smooth" && !s.construction)).toBe(true);
  });

  it("does nothing when drawing a construction line on a normal line", () => {
    const result = connectSketchSegment(openQuadWithConstructionTop, "b", "c", {
      kind: "line",
      construction: true,
      createId: makeId(),
    });
    expect(result.changed).toBe(false);
    expect(result.profile).toBe(openQuadWithConstructionTop);
  });

  it("does nothing when drawing a normal line on an existing normal line", () => {
    const result = connectSketchSegment(openQuadWithConstructionTop, "b", "c", {
      kind: "line",
      construction: false,
      createId: makeId(),
    });
    expect(result.changed).toBe(false);
    expect(result.profile).toBe(openQuadWithConstructionTop);
  });

  it("does nothing when drawing a construction line on a construction line", () => {
    const result = connectSketchSegment(openQuadWithConstructionTop, "a", "b", {
      kind: "line",
      construction: true,
      createId: makeId(),
    });
    expect(result.changed).toBe(false);
    expect(result.profile).toBe(openQuadWithConstructionTop);
  });

  it("still trips changesLockedOutline when the construction line belongs to a locked outline", () => {
    const locked: SketchProfile = {
      ...openQuadWithConstructionTop,
      points: openQuadWithConstructionTop.points.map((p) => ({ ...p, locked: true })),
    };
    const result = connectSketchSegment(locked, "a", "b", {
      kind: "line",
      construction: false,
      createId: makeId(),
    });
    expect(result.changed).toBe(true);
    expect(changesLockedOutline(locked, result.profile)).toBe(true);
  });
});
