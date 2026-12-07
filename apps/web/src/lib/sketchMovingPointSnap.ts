import { sketchSnapPoints } from "@/lib/sketchSnapPoints";
import { openEndPoints } from "@/lib/sketchPointJoin";
import type { SketchProfile } from "@/types/layerling";

type Plane = { x: number; z: number };

const round = (value: number) => Number(value.toFixed(4)) || 0;

/**
 * What a dragged point snaps to on the sketch itself, worked out once as the drag starts instead of at every move
 * of the pointer (Antigravity, round 22): the middles and centres of the lines that do not end at it, and the other
 * open ends. Only the dragged point moves, and none of these depends on it but for one thing: a middle that lies
 * where the point is now is a point already and drops out, as `sketchSnapPoints` leaves it out.
 */
export type MovingPointSnap = {
  base: SketchProfile;
  pointId: string;
  middles: Plane[];
  ends: Plane[];
};

export function movingPointSnap(profile: SketchProfile, pointId: string): MovingPointSnap {
  const others = { ...profile, points: profile.points.filter((point) => point.id !== pointId) };
  return { base: profile, pointId, middles: sketchSnapPoints(others, pointId), ends: openEndPoints(profile, pointId) };
}

/** Whether `shown` is `base` with only the dragged point moved: then the snap worked out from `base` holds for it. */
function onlyPointMoved(base: SketchProfile, shown: SketchProfile, pointId: string) {
  if (shown === base) return true;
  if (shown.segments !== base.segments || shown.points.length !== base.points.length) return false;
  return shown.points.every((point, index) => point === base.points[index] || (point.id === pointId && base.points[index].id === pointId));
}

/**
 * The middles and the open ends the dragged point snaps to in `shown`, in the order `sketchSnapPoints` and
 * `openEndPoints` give them; worked out afresh when `shown` differs from where the drag began in more than that point.
 */
export function movingPointSnapTargets(snap: MovingPointSnap | null, shown: SketchProfile, pointId: string): Plane[] {
  if (!snap || snap.pointId !== pointId || !onlyPointMoved(snap.base, shown, pointId)) {
    return [...sketchSnapPoints(shown, pointId), ...openEndPoints(shown, pointId)];
  }
  const dragged = shown.points.find((point) => point.id === pointId);
  const at = dragged ? `${round(dragged.x)}:${round(dragged.z)}` : null;
  const middles = at === null ? snap.middles : snap.middles.filter((middle) => `${middle.x}:${middle.z}` !== at);
  return [...middles, ...snap.ends];
}
