import { cloneSketchProfile } from "@/lib/sketchSmoothHandles";
import type { SketchProfile, SketchSegment } from "@/types/layerling";

/** How far a freshly curved side bows out, as a part of its length. */
export const CURVE_BULGE = 0.25;

/** A side is drawn as a curve when it is not a line and both of its ends have the handle that faces it. */
export function isSegmentCurved(profile: SketchProfile, segment: SketchSegment) {
  if ((segment.kind ?? "line") === "line") return false;
  const start = profile.points.find((point) => point.id === segment.startId);
  const end = profile.points.find((point) => point.id === segment.endId);
  return Boolean(start?.handleOut && end?.handleIn);
}

/**
 * Sides drawn with the Smooth Curve tool have their handles laid anew whenever another smooth curve is added or a
 * neighbour point is deleted, which would undo a split or flip at these points; they keep their shape but become
 * plain curves, as when points are split (Antigravity rounds 1 and 2). Sides whose two ends are both locked stay,
 * a locked outline does not change.
 */
function withoutSmoothSidesAt(profile: SketchProfile, pointIds: ReadonlySet<string>) {
  if (!pointIds.size) return;
  const locked = new Set(profile.points.filter((point) => point.locked).map((point) => point.id));
  profile.segments = profile.segments.map((entry) =>
    entry.kind === "smooth" && (pointIds.has(entry.startId) || pointIds.has(entry.endId)) && !(locked.has(entry.startId) && locked.has(entry.endId))
      ? { ...entry, kind: "bezier" as const }
      : entry);
}

/**
 * Bends a straight side into a curve, by a quarter of its length. It bows away from the sides it is joined
 * to, so a side that cuts a corner off rounds that corner instead of bending against it (Discussion #1782).
 * Where the neighbours do not say (none, or one on each side), it bows away from the middle of a closed
 * sketch, to its left on an open line. The side's own two handles are set; they can be dragged afterwards.
 * Null when there is nothing to curve.
 */
export function curveSketchSegment(profile: SketchProfile, segmentId: string, bulge = CURVE_BULGE): SketchProfile | null {
  const next = cloneSketchProfile(profile);
  const segment = next.segments.find((entry) => entry.id === segmentId);
  const start = segment && next.points.find((point) => point.id === segment.startId);
  const end = segment && next.points.find((point) => point.id === segment.endId);
  if (!segment || !start || !end || start.id === end.id) return null;
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-6) return null;
  // The normal on the left of start -> end, turned to point away from the sketch's middle.
  let normal = { x: dz / length, z: -dx / length };
  const middle = { x: (start.x + end.x) / 2, z: (start.z + end.z) / 2 };
  const centre = next.points.reduce((sum, point) => ({ x: sum.x + point.x / next.points.length, z: sum.z + point.z / next.points.length }), { x: 0, z: 0 });
  const closed = next.points.length >= 3 && next.points.every((point) => next.segments.filter((entry) => entry.startId === point.id || entry.endId === point.id).length >= 2);
  // Where the joined sides lead to, measured across this side: both on one side of it means a corner cut off.
  const across = (point: { x: number; z: number }) => (point.x - middle.x) * normal.x + (point.z - middle.z) * normal.z;
  const neighbourPull = next.segments.reduce((sum, entry) => {
    if (entry.id === segment.id) return sum;
    const farId = entry.startId === start.id || entry.startId === end.id ? entry.endId : entry.endId === start.id || entry.endId === end.id ? entry.startId : null;
    const far = farId && farId !== start.id && farId !== end.id ? next.points.find((point) => point.id === farId) : null;
    return far ? sum + across(far) : sum;
  }, 0);
  if (Math.abs(neighbourPull) > length * 1e-3) {
    if (neighbourPull > 0) normal = { x: -normal.x, z: -normal.z };
  } else if (closed && (middle.x - centre.x) * normal.x + (middle.z - centre.z) * normal.z < 0) normal = { x: -normal.x, z: -normal.z };
  const push = length * bulge;
  // A point has one handleOut, for the curve that starts there, and one handleIn, for the curve that ends there.
  // Where another curve already bends by one of them, the side is laid the other way round; where both ways are
  // taken (a third curve at a point), it stays straight instead of bending another curve along with it.
  const slotHeld = (pointId: string, slot: "handleOut" | "handleIn") => next.segments.some((entry) =>
    entry.id !== segment.id && (entry.kind ?? "line") !== "line" && (slot === "handleOut" ? entry.startId === pointId : entry.endId === pointId));
  const forwardFree = !slotHeld(start.id, "handleOut") && !slotHeld(end.id, "handleIn");
  const reverseFree = !slotHeld(end.id, "handleOut") && !slotHeld(start.id, "handleIn");
  if (!forwardFree && !reverseFree) return null;
  const from = forwardFree ? start : end;
  const to = forwardFree ? end : start;
  const sign = forwardFree ? 1 : -1;
  if (!forwardFree) {
    segment.startId = end.id;
    segment.endId = start.id;
  }
  segment.kind = "bezier";
  from.handleOut = { x: from.x + (sign * dx) / 3 + normal.x * push, z: from.z + (sign * dz) / 3 + normal.z * push };
  to.handleIn = { x: to.x - (sign * dx) / 3 + normal.x * push, z: to.z - (sign * dz) / 3 + normal.z * push };
  // A smooth point keeps its two handles in one line; two curves bowing out at it no longer do, so it becomes a
  // split corner instead of pulling the other curve round when one handle is dragged.
  for (const point of [from, to]) {
    if (point.mode !== "smooth" || !point.handleIn || !point.handleOut) continue;
    const inX = point.handleIn.x - point.x;
    const inZ = point.handleIn.z - point.z;
    const outX = point.handleOut.x - point.x;
    const outZ = point.handleOut.z - point.z;
    const inLine = Math.abs(inX * outZ - inZ * outX) <= 1e-6 * Math.max(1, Math.hypot(inX, inZ) * Math.hypot(outX, outZ)) && inX * outX + inZ * outZ <= 0;
    if (!inLine) point.mode = "split";
  }
  // The two handles just laid belong to this curve whatever the points were before.
  withoutSmoothSidesAt(next, new Set([from.id, to.id]));
  return next;
}

/**
 * Lays a curved side's bow on the other side of the line between its ends (Discussion #2566): both handles are
 * mirrored across that line, so the shape stays the same, turned over. A smooth end point whose other handle
 * stays where it is becomes a split corner, as when a curve is first laid. Null when the side is not curved.
 */
export function flipSketchSegmentCurve(profile: SketchProfile, segmentId: string): SketchProfile | null {
  const next = cloneSketchProfile(profile);
  const segment = next.segments.find((entry) => entry.id === segmentId);
  if (!segment || !isSegmentCurved(next, segment)) return null;
  const start = next.points.find((point) => point.id === segment.startId);
  const end = next.points.find((point) => point.id === segment.endId);
  if (!start?.handleOut || !end?.handleIn || start.id === end.id) return null;
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-6) return null;
  const ux = dx / length;
  const uz = dz / length;
  // A handle that lies on the line between the ends mirrors onto itself: with both there, nothing would change.
  const offChord = (handle: { x: number; z: number }) => Math.abs((handle.x - start.x) * uz - (handle.z - start.z) * ux) > 1e-9;
  if (!offChord(start.handleOut) && !offChord(end.handleIn)) return null;
  const mirror = (handle: { x: number; z: number }) => {
    const vx = handle.x - start.x;
    const vz = handle.z - start.z;
    const along = vx * ux + vz * uz;
    return { x: start.x + 2 * along * ux - vx, z: start.z + 2 * along * uz - vz };
  };
  start.handleOut = mirror(start.handleOut);
  end.handleIn = mirror(end.handleIn);
  // A smooth point keeps its two handles in one line; the one that was turned over may no longer lie in it.
  for (const point of [start, end]) {
    if (point.mode !== "smooth" || !point.handleIn || !point.handleOut) continue;
    const inX = point.handleIn.x - point.x;
    const inZ = point.handleIn.z - point.z;
    const outX = point.handleOut.x - point.x;
    const outZ = point.handleOut.z - point.z;
    const inLine = Math.abs(inX * outZ - inZ * outX) <= 1e-6 * Math.max(1, Math.hypot(inX, inZ) * Math.hypot(outX, outZ)) && inX * outX + inZ * outZ <= 0;
    if (!inLine) point.mode = "split";
  }
  withoutSmoothSidesAt(next, new Set([start.id, end.id]));
  return next;
}

/** Makes a curved side straight again; a handle another curve still needs stays. */
export function straightenSketchSegment(profile: SketchProfile, segmentId: string): SketchProfile | null {
  const next = cloneSketchProfile(profile);
  const segment = next.segments.find((entry) => entry.id === segmentId);
  if (!segment || (segment.kind ?? "line") === "line") return null;
  segment.kind = "line";
  const stillCurved = (pointId: string, role: "start" | "end") => next.segments.some((entry) =>
    entry.id !== segment.id && (entry.kind ?? "line") !== "line" && (role === "start" ? entry.startId === pointId : entry.endId === pointId));
  const start = next.points.find((point) => point.id === segment.startId);
  const end = next.points.find((point) => point.id === segment.endId);
  // Both slots of either end: a handle no curved side starts or ends at any longer is a dangling one.
  for (const point of [start, end]) {
    if (!point) continue;
    if (!stillCurved(point.id, "start")) point.handleOut = undefined;
    if (!stillCurved(point.id, "end")) point.handleIn = undefined;
  }
  // The other smooth sides at these points keep their shape as plain curves, or the next smooth curve would lay
  // the handles anew and turn the points back to smooth (Antigravity round 2).
  withoutSmoothSidesAt(next, new Set([start?.id, end?.id].filter((id): id is string => Boolean(id))));
  // A point left without handles is a corner, and a smooth one left with a single handle has nothing to mirror: the
  // shape of the point shows its kind (Discussion #2625, Antigravity round 1).
  for (const point of [start, end]) {
    if (!point) continue;
    if (!point.handleIn && !point.handleOut) point.mode = "corner";
    else if (point.mode === "smooth" && (!point.handleIn || !point.handleOut)) point.mode = "split";
  }
  return next;
}
