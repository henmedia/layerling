import { describe, expect, it } from "vitest";
import { changesLockedOutline } from "@/lib/sketchLock";
import { mirrorSketchSelection, SKETCH_MIRROR_HORIZONTAL, SKETCH_MIRROR_VERTICAL, sketchMirrorAxisThroughSegment, type SketchMirrorAxis } from "@/lib/sketchMirror";
import { closedPathRegions, orderedPaths, pathEdges } from "@/lib/sketchPaths";
import type { SketchPoint, SketchProfile } from "@/types/layerling";

function idFactory() {
  let next = 0;
  return (prefix: string) => `${prefix}-${(next += 1)}`;
}

/** The right half of a bracket: its first and last point lie on the vertical axis (x = 0). */
const halfOutline: SketchProfile = {
  points: [
    { id: "a", x: 0, z: -20 },
    { id: "b", x: 30, z: -20 },
    { id: "c", x: 30, z: 10 },
    { id: "d", x: 0, z: 10 },
  ],
  segments: [
    { id: "ab", startId: "a", endId: "b" },
    { id: "bc", startId: "b", endId: "c" },
    { id: "cd", startId: "c", endId: "d" },
  ],
};

const everything = { kind: "multiple" as const, pointIds: ["a", "b", "c", "d"], segmentIds: ["ab", "bc", "cd"] };

describe("mirror in the sketch (#512)", () => {
  it("copies the selection to the other side of the vertical axis, with the originals kept", () => {
    const result = mirrorSketchSelection(halfOutline, everything, SKETCH_MIRROR_VERTICAL, idFactory())!;
    const at = (x: number, z: number) => result.profile.points.filter((point) => Math.abs(point.x - x) < 1e-9 && Math.abs(point.z - z) < 1e-9);
    expect(at(30, -20)).toHaveLength(1);
    expect(at(-30, -20)).toHaveLength(1);
    expect(at(-30, 10)).toHaveLength(1);
  });

  it("shares the points on the axis, so the two halves make one closed outline", () => {
    const result = mirrorSketchSelection(halfOutline, everything, SKETCH_MIRROR_VERTICAL, idFactory())!;
    expect(result.profile.points).toHaveLength(6);
    expect(result.profile.segments).toHaveLength(6);
    const degree = new Map<string, number>();
    result.profile.segments.forEach((segment) => {
      degree.set(segment.startId, (degree.get(segment.startId) ?? 0) + 1);
      degree.set(segment.endId, (degree.get(segment.endId) ?? 0) + 1);
    });
    expect([...degree.values()].every((count) => count === 2)).toBe(true);
  });

  it("returns only what was added, to select it", () => {
    const result = mirrorSketchSelection(halfOutline, everything, SKETCH_MIRROR_VERTICAL, idFactory())!;
    expect(result.pointIds).toHaveLength(2);
    expect(result.segmentIds).toHaveLength(3);
    expect(result.pointIds.some((id) => ["a", "b", "c", "d"].includes(id))).toBe(false);
  });

  it("mirrors top-bottom across the horizontal axis", () => {
    const result = mirrorSketchSelection(halfOutline, { kind: "point", id: "b" }, SKETCH_MIRROR_HORIZONTAL, idFactory())!;
    const copy = result.profile.points.find((point) => point.id === result.pointIds[0])!;
    expect(copy.x).toBeCloseTo(30);
    expect(copy.z).toBeCloseTo(20);
  });

  it("mirrors across a straight line of the sketch, curve handles included", () => {
    const profile: SketchProfile = {
      points: [
        { id: "p", x: 10, z: 0, handleOut: { x: 14, z: 0 } },
        { id: "q", x: 10, z: 10 },
        { id: "m", x: 20, z: 0 },
        { id: "n", x: 20, z: 10 },
      ],
      segments: [
        { id: "pq", startId: "p", endId: "q" },
        { id: "axis", startId: "m", endId: "n" },
      ],
    };
    const axis = sketchMirrorAxisThroughSegment(profile, "axis")!;
    const result = mirrorSketchSelection(profile, { kind: "point", id: "p" }, axis, idFactory())!;
    const copy = result.profile.points.find((point) => point.id === result.pointIds[0])!;
    expect(copy.x).toBeCloseTo(30);
    expect(copy.z).toBeCloseTo(0);
    expect(copy.handleOut?.x).toBeCloseTo(26);
  });

  it("mirrors across a slanted line", () => {
    const profile: SketchProfile = {
      points: [{ id: "p", x: 10, z: 0 }, { id: "m", x: 0, z: 0 }, { id: "n", x: 10, z: 10 }],
      segments: [{ id: "axis", startId: "m", endId: "n" }],
    };
    const result = mirrorSketchSelection(profile, { kind: "point", id: "p" }, sketchMirrorAxisThroughSegment(profile, "axis")!, idFactory())!;
    const copy = result.profile.points.find((point) => point.id === result.pointIds[0])!;
    expect(copy.x).toBeCloseTo(0);
    expect(copy.z).toBeCloseTo(10);
  });

  it("takes no curve or point as an axis", () => {
    const profile: SketchProfile = {
      points: [{ id: "m", x: 0, z: 0, handleOut: { x: 5, z: 5 } }, { id: "n", x: 10, z: 10 }],
      segments: [{ id: "curve", startId: "m", endId: "n", kind: "bezier" }],
    };
    expect(sketchMirrorAxisThroughSegment(profile, "curve")).toBeNull();
    expect(sketchMirrorAxisThroughSegment(profile, "missing")).toBeNull();
  });

  it("does not lay a line that lies on the axis twice", () => {
    const profile: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 0, z: 10 }],
      segments: [{ id: "ab", startId: "a", endId: "b" }],
    };
    expect(mirrorSketchSelection(profile, { kind: "segment", id: "ab" }, SKETCH_MIRROR_VERTICAL, idFactory())).toBeNull();
  });

  it("returns nothing without a selection or with only a picture selected", () => {
    expect(mirrorSketchSelection(halfOutline, null, SKETCH_MIRROR_VERTICAL, idFactory())).toBeNull();
    const withImage: SketchProfile = { ...halfOutline, images: [{ id: "img", name: "ref", dataUrl: "data:", mimeType: "image/png", pixelWidth: 1, pixelHeight: 1, x: 5, z: 5, width: 4, depth: 4 }] };
    expect(mirrorSketchSelection(withImage, { kind: "image", id: "img" }, SKETCH_MIRROR_VERTICAL, idFactory())).toBeNull();
  });
});

type Vec = { x: number; z: number };

function reflected(axis: SketchMirrorAxis, position: Vec): Vec {
  const dx = position.x - axis.point.x;
  const dz = position.z - axis.point.z;
  const along = dx * axis.direction.x + dz * axis.direction.z;
  return { x: axis.point.x + 2 * along * axis.direction.x - dx, z: axis.point.z + 2 * along * axis.direction.z - dz };
}

/** The sides of these ids as the sketch draws them: a curve by the out handle of its start and the in handle of its end. */
function sampled(profile: SketchProfile, segmentIds: readonly string[], steps = 128): Vec[][] {
  const byId = new Map(profile.points.map((point) => [point.id, point]));
  return profile.segments.filter((segment) => segmentIds.includes(segment.id)).map((segment) => {
    const start = byId.get(segment.startId) as SketchPoint;
    const end = byId.get(segment.endId) as SketchPoint;
    const curved = segment.kind !== "line" && start.handleOut && end.handleIn;
    const first = curved ? start.handleOut! : start;
    const second = curved ? end.handleIn! : end;
    return Array.from({ length: steps + 1 }, (_, index) => {
      const t = index / steps;
      const u = 1 - t;
      if (!curved) return { x: start.x + (end.x - start.x) * t, z: start.z + (end.z - start.z) * t };
      return {
        x: u ** 3 * start.x + 3 * u * u * t * first.x + 3 * u * t * t * second.x + t ** 3 * end.x,
        z: u ** 3 * start.z + 3 * u * u * t * first.z + 3 * u * t * t * second.z + t ** 3 * end.z,
      };
    });
  });
}

function distanceToLines(position: Vec, lines: Vec[][]) {
  let best = Infinity;
  lines.forEach((line) => {
    for (let index = 1; index < line.length; index += 1) {
      const from = line[index - 1];
      const to = line[index];
      const dx = to.x - from.x;
      const dz = to.z - from.z;
      const lengthSquared = dx * dx + dz * dz;
      const amount = lengthSquared > 0 ? Math.min(1, Math.max(0, ((position.x - from.x) * dx + (position.z - from.z) * dz) / lengthSquared)) : 0;
      best = Math.min(best, Math.hypot(position.x - from.x - amount * dx, position.z - from.z - amount * dz));
    }
  });
  return best;
}

/** How far the copy lies from the mirror image of the sides `of`, sample for sample and both ways. */
function offTheImage(before: SketchProfile, of: readonly string[], result: { profile: SketchProfile; segmentIds: string[] }, axis: SketchMirrorAxis) {
  const image = sampled(before, of).map((line) => line.map((position) => reflected(axis, position)));
  const copy = sampled(result.profile, result.segmentIds);
  return Math.max(...image.flat().map((position) => distanceToLines(position, copy)), ...copy.flat().map((position) => distanceToLines(position, image)));
}

/** How far the sides that were there before have moved. */
function originalsMoved(before: SketchProfile, after: SketchProfile) {
  const ids = before.segments.map((segment) => segment.id);
  const then = sampled(before, ids);
  const now = sampled(after, ids);
  return Math.max(...then.flatMap((line, lineIndex) => line.map((position, index) => Math.hypot(position.x - now[lineIndex][index].x, position.z - now[lineIndex][index].z))));
}

function regionAreas(profile: SketchProfile) {
  return closedPathRegions(orderedPaths(profile)).map((region) => {
    const polygon = pathEdges([region.outer]).map((edge) => edge.from);
    return Math.abs(polygon.reduce((sum, position, index) => {
      const next = polygon[(index + 1) % polygon.length];
      return sum + position.x * next.z - next.x * position.z;
    }, 0)) / 2;
  });
}

const sides = (ids: string[]) => ({ kind: "multiple" as const, pointIds: [], segmentIds: ids });
const pointOf = (profile: SketchProfile, id: string) => profile.points.find((point) => point.id === id)!;

/** A quarter circle of radius 20 needs handles this long. */
const ARC = 20 * 0.5522847498;

/** The right half of a circle around the middle, as two curves: its ends lie on the vertical axis. */
function halfCircle(): SketchProfile {
  return {
    points: [
      { id: "a", x: 0, z: -20, handleOut: { x: ARC, z: -20 } },
      { id: "b", x: 20, z: 0, handleIn: { x: 20, z: -ARC }, handleOut: { x: 20, z: ARC }, mode: "smooth" },
      { id: "c", x: 0, z: 20, handleIn: { x: ARC, z: 20 } },
    ],
    segments: [
      { id: "ab", startId: "a", endId: "b", kind: "bezier" },
      { id: "bc", startId: "b", endId: "c", kind: "bezier" },
    ],
  };
}

describe("mirror in the sketch: curves that meet the axis", () => {
  it("mirrors a half circle of two curves into a whole one", () => {
    const profile = halfCircle();
    const result = mirrorSketchSelection(profile, sides(["ab", "bc"]), SKETCH_MIRROR_VERTICAL, idFactory())!;
    expect(offTheImage(profile, ["ab", "bc"], result, SKETCH_MIRROR_VERTICAL)).toBeLessThan(1e-9);
    expect(originalsMoved(profile, result.profile)).toBe(0);
    const areas = regionAreas(result.profile);
    expect(areas).toHaveLength(1);
    expect(areas[0]).toBeGreaterThan(Math.PI * 400 - 3);
    expect(areas[0]).toBeLessThan(Math.PI * 400);
    // The shared points keep the handle of the original and get its image for the copy.
    expect(pointOf(result.profile, "a").handleOut).toEqual({ x: ARC, z: -20 });
    expect(pointOf(result.profile, "a").handleIn!.x).toBeCloseTo(-ARC, 9);
    expect(pointOf(result.profile, "c").handleOut!.x).toBeCloseTo(-ARC, 9);
    expect(result.pointIds).toHaveLength(1);
    expect(result.segmentIds).toHaveLength(2);
    expect(result.segmentIds.every((id) => !["ab", "bc"].includes(id))).toBe(true);
  });

  it("mirrors one curve between two points on the axis into the curve opposite", () => {
    const profile: SketchProfile = {
      points: [{ id: "a", x: 0, z: -20, handleOut: { x: 80 / 3, z: -20 } }, { id: "c", x: 0, z: 20, handleIn: { x: 80 / 3, z: 20 } }],
      segments: [{ id: "ac", startId: "a", endId: "c", kind: "bezier" }],
    };
    const result = mirrorSketchSelection(profile, { kind: "segment", id: "ac" }, SKETCH_MIRROR_VERTICAL, idFactory())!;
    expect(result.profile.segments).toHaveLength(2);
    expect(result.pointIds).toHaveLength(0);
    expect(offTheImage(profile, ["ac"], result, SKETCH_MIRROR_VERTICAL)).toBeLessThan(1e-9);
    expect(originalsMoved(profile, result.profile)).toBe(0);
    expect(pointOf(result.profile, "a").handleIn!.x).toBeCloseTo(-80 / 3, 9);
    expect(pointOf(result.profile, "c").handleOut!.x).toBeCloseTo(-80 / 3, 9);
    // Mirrored once more, the curve opposite is there already.
    expect(mirrorSketchSelection(result.profile, { kind: "segment", id: "ac" }, SKETCH_MIRROR_VERTICAL, idFactory())).toBeNull();
  });

  it("mirrors a half shape closed by a line on the axis, the line laid once", () => {
    const half = halfCircle();
    const profile: SketchProfile = { ...half, segments: [...half.segments, { id: "ca", startId: "c", endId: "a", kind: "line" }] };
    const result = mirrorSketchSelection(profile, sides(["ab", "bc", "ca"]), SKETCH_MIRROR_VERTICAL, idFactory())!;
    expect(result.segmentIds).toHaveLength(2);
    expect(offTheImage(profile, ["ab", "bc"], result, SKETCH_MIRROR_VERTICAL)).toBeLessThan(1e-9);
    expect(originalsMoved(profile, result.profile)).toBe(0);
  });

  it("mirrors a line and a curve that reach the axis, at a slanted axis too", () => {
    const axis: SketchMirrorAxis = { point: { x: 3, z: 1 }, direction: { x: Math.SQRT1_2, z: Math.SQRT1_2 } };
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 3, z: 1 },
        { id: "b", x: 14, z: 4, handleOut: { x: 16, z: 8 } },
        { id: "c", x: 13, z: 11, handleIn: { x: 17, z: 12 }, handleOut: { x: 12, z: 10.5 }, mode: "smooth" },
      ],
      segments: [
        { id: "ab", startId: "a", endId: "b", kind: "line" },
        { id: "bc", startId: "b", endId: "c", kind: "bezier" },
      ],
    };
    const result = mirrorSketchSelection(profile, sides(["ab", "bc"]), axis, idFactory())!;
    expect(offTheImage(profile, ["ab", "bc"], result, axis)).toBeLessThan(1e-9);
    expect(originalsMoved(profile, result.profile)).toBe(0);
    expect(regionAreas(result.profile)).toHaveLength(1);
    // The unused out handle of the shared point gives way to the image; the two no longer run on in one line.
    const shared = pointOf(result.profile, "c");
    expect(shared.handleIn).toEqual({ x: 17, z: 12 });
    expect(shared.handleOut!.x).toBeCloseTo(14, 9);
    expect(shared.handleOut!.z).toBeCloseTo(15, 9);
    expect(shared.mode).toBe("split");
  });

  it("keeps a smooth point on the axis smooth where the curve crosses the axis squarely", () => {
    const profile = halfCircle();
    profile.points[0] = { ...profile.points[0], handleIn: { x: -5, z: -20 }, mode: "smooth" };
    const result = mirrorSketchSelection(profile, sides(["ab", "bc"]), SKETCH_MIRROR_VERTICAL, idFactory())!;
    expect(pointOf(result.profile, "a").mode).toBe("smooth");
    expect(pointOf(result.profile, "a").handleIn!.x).toBeCloseTo(-ARC, 9);
  });

  it("leaves a curve that touches the axis along it as it was laid", () => {
    const profile: SketchProfile = {
      points: [
        { id: "p", x: 10, z: -15, handleOut: { x: 4, z: -12 } },
        { id: "m", x: 0, z: 0, handleIn: { x: 0, z: -6 }, handleOut: { x: 0, z: 6 }, mode: "smooth" },
        { id: "q", x: 10, z: 15, handleIn: { x: 4, z: 12 } },
      ],
      segments: [
        { id: "pm", startId: "p", endId: "m", kind: "bezier" },
        { id: "mq", startId: "m", endId: "q", kind: "bezier" },
      ],
    };
    const result = mirrorSketchSelection(profile, sides(["pm", "mq"]), SKETCH_MIRROR_VERTICAL, idFactory())!;
    expect(offTheImage(profile, ["pm", "mq"], result, SKETCH_MIRROR_VERTICAL)).toBeLessThan(1e-9);
    expect(pointOf(result.profile, "m")).toEqual(pointOf(profile, "m"));
  });

  it("mirrors a curve that runs through a point on the axis squarely, both of its handles in use", () => {
    const profile: SketchProfile = {
      points: [
        { id: "p", x: 10, z: -15, handleOut: { x: 10, z: -8 } },
        { id: "m", x: 0, z: 0, handleIn: { x: 5, z: 0 }, handleOut: { x: -5, z: 0 }, mode: "smooth" },
        { id: "q", x: -10, z: 15, handleIn: { x: -10, z: 8 } },
      ],
      segments: [
        { id: "pm", startId: "p", endId: "m", kind: "bezier" },
        { id: "mq", startId: "m", endId: "q", kind: "bezier" },
      ],
    };
    const result = mirrorSketchSelection(profile, sides(["pm", "mq"]), SKETCH_MIRROR_VERTICAL, idFactory())!;
    expect(offTheImage(profile, ["pm", "mq"], result, SKETCH_MIRROR_VERTICAL)).toBeLessThan(1e-9);
    expect(pointOf(result.profile, "m")).toEqual(pointOf(profile, "m"));
  });

  it("never changes a handle another curve bends by, nor a locked point", () => {
    // The curve from r ends at a by a's in handle; the copy of ab would need that handle for itself.
    const taken: SketchProfile = {
      points: [
        { id: "r", x: -5, z: -30, handleOut: { x: -5, z: -25 } },
        { id: "a", x: 0, z: -20, handleIn: { x: -3, z: -22 }, handleOut: { x: ARC, z: -20 }, mode: "split" },
        { id: "b", x: 20, z: 0, handleIn: { x: 20, z: -ARC } },
      ],
      segments: [
        { id: "ra", startId: "r", endId: "a", kind: "bezier" },
        { id: "ab", startId: "a", endId: "b", kind: "bezier" },
      ],
    };
    const kept = mirrorSketchSelection(taken, sides(["ab"]), SKETCH_MIRROR_VERTICAL, idFactory())!;
    expect(originalsMoved(taken, kept.profile)).toBe(0);
    expect(pointOf(kept.profile, "a")).toEqual(pointOf(taken, "a"));
    // Laid as before: from the shared point to the new one.
    expect(kept.profile.segments.at(-1)!.startId).toBe("a");

    const locked = halfCircle();
    locked.points = locked.points.map((point) => ({ ...point, locked: true }));
    const result = mirrorSketchSelection(locked, sides(["ab", "bc"]), SKETCH_MIRROR_VERTICAL, idFactory())!;
    expect(changesLockedOutline(locked, result.profile)).toBe(false);
  });

  it("keeps the direction and the handles of curves away from the axis, both curves of a closed pair", () => {
    const profile: SketchProfile = {
      points: [
        { id: "o", x: 0, z: -30, handleOut: { x: 5, z: -30 } },
        { id: "p", x: 10, z: 0, handleIn: { x: 15, z: -8 }, handleOut: { x: 15, z: 8 } },
        { id: "q", x: 30, z: 0, handleIn: { x: 25, z: 8 }, handleOut: { x: 25, z: -8 } },
      ],
      segments: [
        { id: "op", startId: "o", endId: "p", kind: "bezier" },
        { id: "pq", startId: "p", endId: "q", kind: "bezier" },
        { id: "qp", startId: "q", endId: "p", kind: "bezier" },
      ],
    };
    // Only the closed pair is selected: it reaches the axis through a side that is not mirrored.
    const result = mirrorSketchSelection(profile, sides(["pq", "qp"]), SKETCH_MIRROR_VERTICAL, idFactory())!;
    expect(result.segmentIds).toHaveLength(2);
    expect(offTheImage(profile, ["pq", "qp"], result, SKETCH_MIRROR_VERTICAL)).toBeLessThan(1e-9);
    const copy = result.profile.points.find((point) => point.x === -10)!;
    expect(copy.handleIn).toEqual({ x: -15, z: -8 });
    expect(copy.handleOut).toEqual({ x: -15, z: 8 });
    const first = result.profile.segments.find((segment) => segment.id === result.segmentIds[0])!;
    expect(first.startId).toBe(copy.id);
    expect(pointOf(result.profile, "o")).toEqual(pointOf(profile, "o"));
  });
});
