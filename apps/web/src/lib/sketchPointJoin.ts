import { isConstructionSegment } from "@/lib/sketchConstruction";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

/*
 * Closing a gap by dragging (#698). Delete a side of a hexagon and two open ends are left; drag one
 * onto the other and they become one point, so the outline is closed again. Before, the two stayed
 * separate points lying on top of each other, and the sketch never counted as closed.
 *
 * Only an open end (a point with one side) joins another open end. A side that is already between
 * the two would be left with no length, so those two are left alone.
 *
 * The outline and the construction lines are counted apart, as everywhere else in a sketch: the end of
 * an outline is open whether or not a construction line ends there too, and it joins the open end of an
 * outline only. A construction line whose end lies free joins the free end of another construction line.
 */

const SAME_PLACE = 1e-6;

function sidesOf(profile: SketchProfile, pointId: string, construction: boolean) {
  return profile.segments.filter((segment) =>
    (segment.startId === pointId || segment.endId === pointId) && isConstructionSegment(segment) === construction);
}

/** Whether the point is an end of construction lines only: it then joins by them, any other point by its outline. */
function joinsByConstruction(profile: SketchProfile, pointId: string) {
  return sidesOf(profile, pointId, false).length === 0 && sidesOf(profile, pointId, true).length > 0;
}

const isLine = (segment: SketchSegment) => (segment.kind ?? "line") === "line";

/** The open end another open end was dragged onto, or null. */
export function openEndUnder(profile: SketchProfile, pointId: string): SketchPoint | null {
  const dragged = profile.points.find((point) => point.id === pointId);
  if (!dragged || dragged.locked) return null;
  const construction = joinsByConstruction(profile, pointId);
  const draggedSides = sidesOf(profile, pointId, construction);
  if (draggedSides.length !== 1) return null;
  const joining = draggedSides[0];
  const found = profile.points.find((point) => {
    if (point.id === pointId || point.locked) return false;
    if (Math.hypot(point.x - dragged.x, point.z - dragged.z) > SAME_PLACE) return false;
    if (joinsByConstruction(profile, point.id) !== construction) return false;
    const sides = sidesOf(profile, point.id, construction);
    if (sides.length !== 1) return false;
    // A side that runs between the two would shrink to nothing.
    return sides[0].id !== joining.id;
  });
  return found ?? null;
}

/**
 * The other open ends of the sketch: where a dragged open end snaps to. They are the ends of the outline, or the
 * free ends of the construction lines when the dragged point is one of those.
 */
export function openEndPoints(profile: SketchProfile, exceptPointId?: string | null): { x: number; z: number }[] {
  const construction = Boolean(exceptPointId) && joinsByConstruction(profile, exceptPointId as string);
  const solidEnds = new Set<string>();
  const used = new Map<string, number>();
  profile.segments.forEach((segment) => {
    if (!isConstructionSegment(segment)) {
      solidEnds.add(segment.startId);
      solidEnds.add(segment.endId);
    }
    if (isConstructionSegment(segment) !== construction) return;
    used.set(segment.startId, (used.get(segment.startId) ?? 0) + 1);
    used.set(segment.endId, (used.get(segment.endId) ?? 0) + 1);
  });
  return profile.points
    .filter((point) => point.id !== exceptPointId && !point.locked && used.get(point.id) === 1 && !(construction && solidEnds.has(point.id)))
    .map((point) => ({ x: point.x, z: point.z }));
}

/**
 * Whether the dragged point's one side can be put on `target`. A side uses the handle of its start
 * as the out handle and the handle of its end as the in handle, so two sides that both start or both
 * end at the joined point would need the same handle twice. A straight one of the two is turned
 * round then: it has no handles to lose. Two curves stay apart.
 */
function handlesFit(dragged: SketchPoint, draggedSide: SketchSegment, target: SketchPoint, targetSide: SketchSegment) {
  const draggedStarts = draggedSide.startId === dragged.id;
  const targetStarts = targetSide.startId === target.id;
  if (draggedStarts !== targetStarts) return true;
  return isLine(draggedSide) || isLine(targetSide);
}

/**
 * The dragged open end becomes the open end it lies on. Null when there is nothing to join, or the
 * two sides would have to bend from the same handle.
 */
export function joinOpenEnds(profile: SketchProfile, pointId: string): SketchProfile | null {
  const target = openEndUnder(profile, pointId);
  if (!target) return null;
  const dragged = profile.points.find((point) => point.id === pointId)!;
  const construction = joinsByConstruction(profile, pointId);
  const draggedSide = sidesOf(profile, pointId, construction)[0];
  const targetSide = sidesOf(profile, target.id, construction)[0];
  if (!handlesFit(dragged, draggedSide, target, targetSide)) return null;
  const draggedStarts = draggedSide.startId === dragged.id;
  const targetStarts = targetSide.startId === target.id;
  // Both start here, or both end here: the straight one is turned round, so the outline runs on in one direction
  // and the point keeps a free handle for each side. When both are straight, turn the later-drawn one so an open
  // line's first-drawn direction stays put (#3115).
  const draggedIndex = profile.segments.indexOf(draggedSide);
  const targetIndex = profile.segments.indexOf(targetSide);
  const turns = draggedStarts !== targetStarts
    ? null
    : isLine(draggedSide) && isLine(targetSide)
      ? (draggedIndex >= 0 && targetIndex >= 0 && draggedIndex < targetIndex ? targetSide : draggedSide)
      : isLine(draggedSide)
        ? draggedSide
        : targetSide;
  // Only a curve bends by a handle; what a point with a straight side still carries is left behind.
  const draggedHandle = isLine(draggedSide) ? undefined : draggedStarts ? dragged.handleOut : dragged.handleIn;
  const merged: SketchPoint = { ...target };
  if (draggedHandle) {
    if (draggedStarts) merged.handleOut = { ...draggedHandle };
    else merged.handleIn = { ...draggedHandle };
    if (merged.handleIn && merged.handleOut) merged.mode = "split";
  }
  return {
    ...profile,
    points: profile.points.filter((point) => point.id !== pointId).map((point) => (point.id === target.id ? merged : point)),
    segments: profile.segments.flatMap((segment) => {
      const joined = {
        ...segment,
        startId: segment.startId === pointId ? target.id : segment.startId,
        endId: segment.endId === pointId ? target.id : segment.endId,
      };
      // A construction line that ran between the two open ends collapses to zero length once they merge.
      if (joined.startId === joined.endId) return [];
      return [segment.id === turns?.id ? { ...joined, startId: joined.endId, endId: joined.startId } : joined];
    }),
  };
}
