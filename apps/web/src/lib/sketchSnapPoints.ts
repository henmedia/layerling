import { circularArcCenter } from "@/lib/sketchCircularArc";
import { constructionCrossings } from "@/lib/sketchConstruction";
import { cubicPoint, orderedPaths } from "@/lib/sketchPaths";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

type Plane = { x: number; z: number };

const round = (value: number) => Number(value.toFixed(4)) || 0;

/**
 * Where a new or dragged point snaps to on the sketch itself (#624): the middle of every straight
 * line, construction lines too, and the centre of every circle or rounded corner. A circle is four arcs
 * round one centre, which is listed once. With `exceptPointId`, whatever has that point as an end is left
 * out: a point that is being dragged would otherwise snap to the middle of its own line and run away.
 */
export function sketchSnapPoints(profile: SketchProfile, exceptPointId?: string | null): Plane[] {
  const pointById = new Map(profile.points.map((point) => [point.id, point]));
  const found = new Map<string, Plane>();
  const add = (point: Plane) => {
    const x = round(point.x);
    const z = round(point.z);
    found.set(`${x}:${z}`, { x, z });
  };
  profile.segments.forEach((segment) => {
    if (exceptPointId && (segment.startId === exceptPointId || segment.endId === exceptPointId)) return;
    const start = pointById.get(segment.startId);
    const end = pointById.get(segment.endId);
    if (!start || !end) return;
    const first = start.handleOut;
    const second = end.handleIn;
    if ((segment.kind ?? "line") === "line" || !first || !second) {
      add({ x: (start.x + end.x) / 2, z: (start.z + end.z) / 2 });
      return;
    }
    const center = circularArcCenter(start, first, second, end);
    if (center) add(center);
  });
  // The frame middle of every closed outline (rectangles, polygons, stars...), so moving shapes and drawn points
  // can snap to a shape's centre, not only to circles (#2526).
  // Each path only looks at the segments that touch its own points (Antigravity round 31): asking
  // movingSelectionCentre per path walked every segment of the sketch once for every closed outline.
  const touching = segmentsByPoint(profile);
  orderedPaths(profile).forEach((path) => {
    if (!path.closed) return;
    if (exceptPointId && path.points.some((point) => point.id === exceptPointId)) return;
    const near = new Set<SketchSegment>();
    path.points.forEach((point) => touching.get(point.id)?.forEach((segment) => near.add(segment)));
    const centre = selectionCentre([...near], path.points);
    if (centre) add(centre);
  });
  // A middle that is a point already is not listed again; it snaps as a point.
  profile.points.forEach((point) => found.delete(`${round(point.x)}:${round(point.z)}`));
  return [...found.values()];
}

/** The middles of the sides of a shape's outline given by its corners in order, for the bodies shown underneath. */
export function outlineSideMiddles(corners: readonly Plane[]): Plane[] {
  return corners.map((corner, index) => {
    const next = corners[(index + 1) % corners.length];
    return { x: (corner.x + next.x) / 2, z: (corner.z + next.z) / 2 };
  });
}

/**
 * Where the middle of a moved selection snaps to (#1236): the ends and corners of the rest of the sketch, the middles
 * of its lines and centres of its circles, and where its construction lines cross. What moves is left out, and so is
 * every line with an end among it, as it would move along under the selection.
 */
export function selectionSnapTargets(profile: SketchProfile, movingIds: ReadonlySet<string>): Plane[] {
  const rest: SketchProfile = {
    ...profile,
    points: profile.points.filter((point) => !movingIds.has(point.id)),
    segments: profile.segments.filter((segment) => !movingIds.has(segment.startId) && !movingIds.has(segment.endId)),
  };
  const found = new Map<string, Plane>();
  const add = (point: Plane) => {
    const x = round(point.x);
    const z = round(point.z);
    found.set(`${x}:${z}`, { x, z });
  };
  rest.points.forEach(add);
  sketchSnapPoints(rest).forEach(add);
  constructionCrossings(rest).forEach(add);
  return [...found.values()];
}

/**
 * The middle of what moves, as the selection frame shows it: the box round its points and its curves. A circle's or
 * a rectangle's middle is its centre. Null when nothing moves.
 */
export function movingSelectionCentre(profile: SketchProfile, startPoints: readonly SketchPoint[]): Plane | null {
  return selectionCentre(profile.segments, startPoints);
}

/** Every segment by the ids of its two ends. */
function segmentsByPoint(profile: SketchProfile) {
  const touching = new Map<string, SketchSegment[]>();
  const note = (id: string, segment: SketchSegment) => {
    const list = touching.get(id);
    if (list) list.push(segment);
    else touching.set(id, [segment]);
  };
  profile.segments.forEach((segment) => {
    note(segment.startId, segment);
    if (segment.endId !== segment.startId) note(segment.endId, segment);
  });
  return touching;
}

/**
 * The middle of the box round `startPoints` and the curves among `segments` with both ends among them. A loop, not
 * Math.min(...list): an imported outline with thousands of curves has more samples than a call takes (round 31).
 */
function selectionCentre(segments: readonly SketchSegment[], startPoints: readonly SketchPoint[]): Plane | null {
  if (startPoints.length === 0) return null;
  const byId = new Map(startPoints.map((point) => [point.id, point]));
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const take = (point: Plane) => {
    if (point.x < minX) minX = point.x;
    if (point.x > maxX) maxX = point.x;
    if (point.z < minZ) minZ = point.z;
    if (point.z > maxZ) maxZ = point.z;
  };
  startPoints.forEach(take);
  segments.forEach((segment) => {
    const start = byId.get(segment.startId);
    const end = byId.get(segment.endId);
    if (!start || !end || (segment.kind ?? "line") === "line" || !start.handleOut || !end.handleIn) return;
    for (let index = 1; index < 16; index += 1) take(cubicPoint(start, start.handleOut, end.handleIn, end, index / 16));
  });
  return { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 };
}

/**
 * The target the moved middle lands on, if one lies within `reach` of where the pointer would put it, the nearest.
 * `centre` is the middle before the move, `delta` the move the pointer makes, off the grid.
 */
export function snappedSelectionTarget(centre: Plane, delta: Plane, targets: readonly Plane[], reach: number): Plane | null {
  const x = centre.x + delta.x;
  const z = centre.z + delta.z;
  let nearest: Plane | null = null;
  let nearestDistance = reach;
  targets.forEach((target) => {
    const distance = Math.hypot(target.x - x, target.z - z);
    if (distance <= nearestDistance) {
      nearest = target;
      nearestDistance = distance;
    }
  });
  return nearest;
}

/** Cap on how many moving points are checked against snap targets while dragging a large selection (#2526). */
export const MAX_MOVING_SNAP_POINTS = 64;

/**
 * The points of a moved selection that can snap to targets (#2526): the frame centre first, then the selection's
 * own points. On large outlines only corners and open ends are checked, capped at `maxPoints` so dragging stays fast.
 */
export function movingSelectionSnapOrigins(
  profile: SketchProfile,
  startPoints: readonly SketchPoint[],
  maxPoints = MAX_MOVING_SNAP_POINTS,
): Plane[] {
  const origins: Plane[] = [];
  const seen = new Set<string>();
  const add = (point: Plane) => {
    const x = round(point.x);
    const z = round(point.z);
    const key = `${x}:${z}`;
    if (seen.has(key)) return;
    seen.add(key);
    origins.push({ x: point.x, z: point.z });
  };
  const centre = movingSelectionCentre(profile, startPoints);
  if (centre) add(centre);
  if (startPoints.length <= maxPoints) {
    startPoints.forEach(add);
    return origins;
  }
  const degree = new Map<string, number>();
  profile.segments.forEach((segment) => {
    degree.set(segment.startId, (degree.get(segment.startId) ?? 0) + 1);
    degree.set(segment.endId, (degree.get(segment.endId) ?? 0) + 1);
  });
  const preferred = startPoints.filter((point) => point.mode !== "smooth" || (degree.get(point.id) ?? 0) !== 2);
  const pool = preferred.length > 0 ? preferred : startPoints;
  if (pool.length <= maxPoints) {
    pool.forEach(add);
    return origins;
  }
  const step = pool.length / maxPoints;
  for (let index = 0; index < maxPoints; index += 1) {
    add(pool[Math.floor(index * step)]!);
  }
  return origins;
}

/**
 * Checks the frame centre and moving points (`origins`) against `targets` and returns the nearest snap within
 * `reach` together with the adjusted move `delta` that lands that origin on the target (#2526).
 */
export function snappedSelectionMove(
  origins: readonly Plane[],
  delta: Plane,
  targets: readonly Plane[],
  reach: number,
): { delta: Plane; target: Plane } | null {
  let best: { delta: Plane; target: Plane } | null = null;
  let bestDistance = reach;
  for (const origin of origins) {
    const movedX = origin.x + delta.x;
    const movedZ = origin.z + delta.z;
    for (const target of targets) {
      const distance = Math.hypot(target.x - movedX, target.z - movedZ);
      if (distance <= reach && (best === null || distance < bestDistance)) {
        best = { delta: { x: target.x - origin.x, z: target.z - origin.z }, target };
        bestDistance = distance;
      }
    }
  }
  return best;
}
