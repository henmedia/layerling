import type { SketchProfile, SketchSegment } from "@/types/layerling";

/**
 * Construction lines in a sketch (#229): lines that help to place points - drawn dashed, never
 * part of the body, and a point snaps to where they cross. They are ordinary segments with
 * `construction` set, so they move, copy and delete like any line; only the outline leaves them out.
 */
export const isConstructionSegment = (segment: Pick<SketchSegment, "construction">) => segment.construction === true;

export function constructionSegmentCount(profile: SketchProfile) {
  return profile.segments.filter(isConstructionSegment).length;
}

/**
 * The profile as the body sees it: without its construction lines, and without the points that
 * only they use. A point no line uses at all stays as it was.
 */
export function solidSketchProfile(profile: SketchProfile): SketchProfile {
  if (!profile.segments.some(isConstructionSegment)) return profile;
  const segments = profile.segments.filter((segment) => !isConstructionSegment(segment));
  const solidUsed = new Set(segments.flatMap((segment) => [segment.startId, segment.endId]));
  const constructionOnly = new Set(
    profile.segments.filter(isConstructionSegment).flatMap((segment) => [segment.startId, segment.endId]).filter((id) => !solidUsed.has(id)),
  );
  return { ...profile, points: profile.points.filter((point) => !constructionOnly.has(point.id)), segments };
}

/** The segments with `construction` set or taken off; the rest of the profile as it was. */
export function withSegmentsConstruction(profile: SketchProfile, ids: ReadonlySet<string>, construction: boolean): SketchProfile {
  return {
    ...profile,
    segments: profile.segments.map((segment) => {
      if (!ids.has(segment.id)) return segment;
      const { construction: _was, ...rest } = segment;
      return construction ? { ...rest, construction: true } : rest;
    }),
  };
}

/**
 * What the construction-line toggle button does for one or more selected segments (Discussion #2650):
 * when any selected segment is solid, clicking makes all of them construction lines; when all are
 * already construction lines, clicking makes all of them solid.
 */
export function sketchConstructionToggle(segments: readonly Pick<SketchSegment, "construction">[]): {
  allConstruction: boolean;
  nextConstruction: boolean;
} {
  const allConstruction = segments.length > 0 && segments.every(isConstructionSegment);
  return { allConstruction, nextConstruction: !allConstruction };
}

type Plane = { x: number; z: number };

/** How near, in mm, a crossing lies to a point or another crossing to count as that one. */
const SAME_CROSSING = 1e-6;

/** Where two straight pieces cross, null when they miss or run side by side. */
export function crossingOfPieces(a: readonly [Plane, Plane], b: readonly [Plane, Plane]): Plane | null {
  const [p, p2] = a;
  const [q, q2] = b;
  const rX = p2.x - p.x;
  const rZ = p2.z - p.z;
  const sX = q2.x - q.x;
  const sZ = q2.z - q.z;
  const denominator = rX * sZ - rZ * sX;
  if (Math.abs(denominator) < 1e-12) return null;
  const t = ((q.x - p.x) * sZ - (q.z - p.z) * sX) / denominator;
  const u = ((q.x - p.x) * rZ - (q.z - p.z) * rX) / denominator;
  const slack = 1e-9;
  if (t < -slack || t > 1 + slack || u < -slack || u > 1 + slack) return null;
  return { x: p.x + t * rX, z: p.z + t * rZ };
}

/**
 * The points a new point snaps to besides the ends of the lines: where a construction line
 * crosses another straight line, construction or not. Curved segments are left out. A crossing
 * that is a point already is not listed again.
 */
export function constructionCrossings(profile: SketchProfile): Plane[] {
  if (!profile.segments.some((segment) => isConstructionSegment(segment) && (segment.kind ?? "line") === "line")) {
    return [];
  }
  const pointById = new Map(profile.points.map((point) => [point.id, point]));
  const straight = profile.segments.flatMap((segment) => {
    if ((segment.kind ?? "line") !== "line") return [];
    const start = pointById.get(segment.startId);
    const end = pointById.get(segment.endId);
    return start && end ? [{ segment, start, end }] : [];
  });
  if (straight.length < 2) return [];
  const crossings: Plane[] = [];
  // Points and crossings found so far, in cells twice the distance at which two count as one: a point that near lies
  // in the same cell or a neighbouring one, so only those are gone through, not every point of the sketch for every
  // crossing (Antigravity, round 22). Which crossings come out, and in what order, is as before.
  const cells = new Map<string, Plane[]>();
  const cellOf = (value: number) => Math.floor(value / (2 * SAME_CROSSING));
  const remember = (point: Plane) => {
    const key = `${cellOf(point.x)}:${cellOf(point.z)}`;
    const cell = cells.get(key);
    if (cell) cell.push(point);
    else cells.set(key, [point]);
  };
  const known = (point: Plane) => {
    const column = cellOf(point.x);
    const row = cellOf(point.z);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        const cell = cells.get(`${column + dx}:${row + dz}`);
        if (cell?.some((entry) => Math.hypot(entry.x - point.x, entry.z - point.z) < SAME_CROSSING)) return true;
      }
    }
    return false;
  };
  profile.points.forEach(remember);
  straight.forEach((first, index) => {
    if (!isConstructionSegment(first.segment)) return;
    straight.forEach((second, otherIndex) => {
      // Two construction lines are looked at once, from the one that comes first.
      if (otherIndex === index || (isConstructionSegment(second.segment) && otherIndex < index)) return;
      const crossing = crossingOfPieces([first.start, first.end], [second.start, second.end]);
      if (crossing && !known(crossing)) {
        crossings.push(crossing);
        remember(crossing);
      }
    });
  });
  return crossings;
}
