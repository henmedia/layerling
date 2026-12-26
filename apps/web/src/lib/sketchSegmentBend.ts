import { isDegenerateHandle, thirdToward } from "@/lib/sketchBezierHandles";
import { closestPointOnSketchSegment } from "@/lib/sketchPointRefinement";
import { isSegmentCurved } from "@/lib/sketchSegmentCurve";
import { cloneSketchProfile, withoutSmoothSidesAt } from "@/lib/sketchSmoothHandles";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

type Pt = { x: number; z: number };

/** How close (in screen pixels) Alt + pointer must come to a segment to bend it. */
export const BEND_PICK_PX = 10;
/** Screen-space radius around a point where Alt + click keeps priority over segment bending. */
export const BEND_POINT_PRIORITY_PX = 6;
/** Parameter clamp range so minimum-norm handle shifts never blow up near an endpoint. */
export const MIN_BEND_T = 0.15;
export const MAX_BEND_T = 0.85;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function cubicAt(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const u = 1 - t;
  return {
    x: u ** 3 * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t ** 3 * p3.x,
    z: u ** 3 * p0.z + 3 * u * u * t * p1.z + 3 * u * t * t * p2.z + t ** 3 * p3.z,
  };
}

function slotHeld(profile: SketchProfile, segmentId: string, pointId: string, slot: "handleOut" | "handleIn"): boolean {
  return profile.segments.some((entry) =>
    entry.id !== segmentId && (entry.kind ?? "line") !== "line" && (slot === "handleOut" ? entry.startId === pointId : entry.endId === pointId));
}

function hasUsableCurveHandles(start: Pt, end: Pt, handleOut?: Pt, handleIn?: Pt): handleOut is Pt {
  return Boolean(handleOut && handleIn && (!isDegenerateHandle(start, handleOut) || !isDegenerateHandle(end, handleIn)));
}

/** True when a segment is geometrically straight for bending (line, missing handles, or both handles on endpoints). */
export function isSegmentStraightForBend(
  profile: SketchProfile,
  segment: SketchSegment,
  start: SketchPoint,
  end: SketchPoint,
): boolean {
  return !isSegmentCurved(profile, segment) || !hasUsableCurveHandles(start, end, start.handleOut, end.handleIn);
}

/** Closest point and curve parameter on a segment for starting a bend drag. */
export function bendPointOnSegment(
  segment: SketchSegment,
  start: SketchPoint,
  end: SketchPoint,
  at: Pt,
): { point: Pt; t: number } {
  if ((segment.kind ?? "line") === "line" || !hasUsableCurveHandles(start, end, start.handleOut, end.handleIn)) {
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const len2 = dx * dx + dz * dz;
    const t = len2 > 1e-12 ? clamp01(((at.x - start.x) * dx + (at.z - start.z) * dz) / len2) : 0.5;
    return { point: { x: start.x + dx * t, z: start.z + dz * t }, t };
  }
  const placement = closestPointOnSketchSegment(segment, start, end, at);
  return { point: placement.point, t: placement.amount };
}

/**
 * Computes new cubic Bezier handles so the curve passes through `target` at parameter `t`.
 * Uses the minimum-norm shift of the two Bernstein control points, producing symmetric `4/3 * delta`
 * handles at `t = 0.5` and shifting the nearer handle proportionally more when grabbed off-center.
 * Straight segments (or segments whose handles both sit on the endpoints) start from the 1/3 and 2/3 chord points.
 */
export function bendSegmentHandles(
  start: Pt,
  end: Pt,
  target: Pt,
  options?: { handleOut?: Pt; handleIn?: Pt; t?: number },
): { handleOut: Pt; handleIn: Pt } | null {
  if (
    !Number.isFinite(start.x) || !Number.isFinite(start.z)
    || !Number.isFinite(end.x) || !Number.isFinite(end.z)
    || !Number.isFinite(target.x) || !Number.isFinite(target.z)
    || (options?.t !== undefined && !Number.isFinite(options.t))
    || (options?.handleOut !== undefined && (!Number.isFinite(options.handleOut.x) || !Number.isFinite(options.handleOut.z)))
    || (options?.handleIn !== undefined && (!Number.isFinite(options.handleIn.x) || !Number.isFinite(options.handleIn.z)))
  ) return null;
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const len = Math.hypot(dx, dz);
  if (!Number.isFinite(len) || len < 1e-6) return null;
  const hasHandles = Boolean(
    options?.handleOut &&
      options?.handleIn &&
      (!isDegenerateHandle(start, options.handleOut) || !isDegenerateHandle(end, options.handleIn)),
  );
  const h1 = hasHandles ? options!.handleOut! : thirdToward(start, end);
  const h2 = hasHandles ? options!.handleIn! : thirdToward(end, start);
  const tRaw = clamp01(options?.t ?? 0.5);
  const t = Math.min(MAX_BEND_T, Math.max(MIN_BEND_T, tRaw));
  const grab = cubicAt(start, h1, h2, end, tRaw);
  const deltaX = target.x - grab.x;
  const deltaZ = target.z - grab.z;
  const u = 1 - t;
  const b1 = 3 * u * u * t;
  const b2 = 3 * u * t * t;
  const denom = b1 * b1 + b2 * b2;
  const s1 = b1 / denom;
  const s2 = b2 / denom;
  return {
    handleOut: { x: h1.x + s1 * deltaX, z: h1.z + s1 * deltaZ },
    handleIn: { x: h2.x + s2 * deltaX, z: h2.z + s2 * deltaZ },
  };
}

/** Whether `segmentId` can be bent without touching locked endpoints or hijacking another curve's handle slot. */
export function canBendSketchSegment(profile: SketchProfile, segmentId: string): boolean {
  const segment = profile.segments.find((entry) => entry.id === segmentId);
  if (!segment) return false;
  const start = profile.points.find((point) => point.id === segment.startId);
  const end = profile.points.find((point) => point.id === segment.endId);
  if (!start || !end || start.id === end.id) return false;
  if (Math.hypot(end.x - start.x, end.z - start.z) < 1e-6) return false;
  if (start.locked || end.locked) return false;
  if (isSegmentCurved(profile, segment)) return true;
  const forwardFree = !slotHeld(profile, segment.id, start.id, "handleOut") && !slotHeld(profile, segment.id, end.id, "handleIn");
  const reverseFree = !slotHeld(profile, segment.id, end.id, "handleOut") && !slotHeld(profile, segment.id, start.id, "handleIn");
  return forwardFree || reverseFree;
}

function oppositeSegmentAt(
  profile: SketchProfile,
  segmentId: string,
  pointId: string,
  oppositeSlot: "handleIn" | "handleOut",
): SketchSegment | undefined {
  return profile.segments.find((entry) =>
    entry.id !== segmentId
    && (entry.kind ?? "line") !== "line"
    && (oppositeSlot === "handleOut" ? entry.startId === pointId : entry.endId === pointId));
}

function handlesCollinear(point: SketchPoint, a: Pt, b: Pt): boolean {
  const ax = a.x - point.x;
  const az = a.z - point.z;
  const bx = b.x - point.x;
  const bz = b.z - point.z;
  return Math.abs(ax * bz - az * bx) <= 1e-6 * Math.max(1, Math.hypot(ax, az) * Math.hypot(bx, bz))
    && ax * bx + az * bz <= 0;
}

function syncSmoothOpposite(point: SketchPoint, moved: Pt, oppositeSlot: "handleIn" | "handleOut") {
  if (point.mode !== "smooth") return;
  const existing = point[oppositeSlot];
  if (!existing || isDegenerateHandle(point, existing)) return;
  const dx = moved.x - point.x;
  const dz = moved.z - point.z;
  const movedLen = Math.hypot(dx, dz);
  const oppLen = Math.hypot(existing.x - point.x, existing.z - point.z);
  if (movedLen < 1e-9 || oppLen < 1e-9) return;
  point[oppositeSlot] = {
    x: point.x - (dx / movedLen) * oppLen,
    z: point.z - (dz / movedLen) * oppLen,
  };
}

/**
 * Bends a straight segment into a cubic Bezier curve or reshapes an already curved segment so it passes
 * through `target` at parameter `t`. Endpoints never move; on a segment that was already curved, smooth endpoints
 * keep their opposite handle collinear while preserving its length, while a first bend (or a bend beside a curve of
 * the other kind, construction or outline) turns a smooth endpoint into a split corner, as Curve does, instead of
 * pulling the other curve round; neighbouring `smooth` segments become plain `bezier` curves so
 * later smoothing does not overwrite the bend.
 */
export function bendSketchSegment(profile: SketchProfile, segmentId: string, target: Pt, t = 0.5): SketchProfile | null {
  const next = cloneSketchProfile(profile);
  const segment = next.segments.find((entry) => entry.id === segmentId);
  const start = segment && next.points.find((point) => point.id === segment.startId);
  const end = segment && next.points.find((point) => point.id === segment.endId);
  if (!segment || !start || !end || start.id === end.id) return null;
  if (start.locked || end.locked) return null;
  if (Math.hypot(end.x - start.x, end.z - start.z) < 1e-6) return null;

  const alreadyCurved = isSegmentCurved(next, segment);
  let from = start;
  let to = end;
  let effectiveT = clamp01(t);

  if (!alreadyCurved) {
    const forwardFree = !slotHeld(next, segment.id, start.id, "handleOut") && !slotHeld(next, segment.id, end.id, "handleIn");
    const reverseFree = !slotHeld(next, segment.id, end.id, "handleOut") && !slotHeld(next, segment.id, start.id, "handleIn");
    if (!forwardFree && !reverseFree) return null;
    if (!forwardFree) {
      segment.startId = end.id;
      segment.endId = start.id;
      from = end;
      to = start;
      effectiveT = 1 - effectiveT;
    }
  }

  const handles = bendSegmentHandles(from, to, target, {
    handleOut: alreadyCurved ? from.handleOut : undefined,
    handleIn: alreadyCurved ? to.handleIn : undefined,
    t: effectiveT,
  });
  if (!handles) return null;

  segment.kind = "bezier";
  from.handleOut = handles.handleOut;
  to.handleIn = handles.handleIn;
  const adjustOpposite = (point: SketchPoint, moved: Pt, oppositeSlot: "handleIn" | "handleOut") => {
    if (point.mode !== "smooth") return;
    const existing = point[oppositeSlot];
    if (!existing || isDegenerateHandle(point, existing)) return;
    const opposite = oppositeSegmentAt(next, segment.id, point.id, oppositeSlot);
    const crossKind = Boolean(opposite && Boolean(opposite.construction) !== Boolean(segment.construction));
    if (!alreadyCurved || crossKind) {
      if (!handlesCollinear(point, moved, existing)) point.mode = "split";
      return;
    }
    syncSmoothOpposite(point, moved, oppositeSlot);
  };
  adjustOpposite(from, from.handleOut, "handleIn");
  adjustOpposite(to, to.handleIn, "handleOut");
  withoutSmoothSidesAt(next, new Set([from.id, to.id]));
  return next;
}

/** Finds the closest bendable segment within `reach` of `at`, yielding to any point within `pointReach`. */
export function pickBendSegment(
  profile: SketchProfile,
  at: Pt,
  reach: number,
  pointReach = 0,
): { segmentId: string; point: Pt; t: number; distance: number } | null {
  if (pointReach > 0) {
    for (const point of profile.points) {
      const dx = point.x - at.x;
      const dz = point.z - at.z;
      if (Math.abs(dx) <= pointReach && Math.abs(dz) <= pointReach && Math.hypot(dx, dz) <= pointReach) {
        return null;
      }
    }
  }
  if (!(reach >= 0)) return null;
  const byId = new Map<string, SketchPoint>();
  for (const point of profile.points) byId.set(point.id, point);
  // Build handle-slot occupancy lazily once a straight segment passes bounds culling: O(N) total instead of O(N^2).
  let heldOut: Map<string, string | null> | null = null;
  let heldIn: Map<string, string | null> | null = null;
  const ensureSlotMaps = () => {
    if (heldOut && heldIn) return;
    heldOut = new Map();
    heldIn = new Map();
    const mark = (map: Map<string, string | null>, pointId: string, segmentId: string) => {
      const prev = map.get(pointId);
      if (prev === undefined) map.set(pointId, segmentId);
      else if (prev !== segmentId) map.set(pointId, null);
    };
    for (const entry of profile.segments) {
      if ((entry.kind ?? "line") === "line") continue;
      mark(heldOut, entry.startId, entry.id);
      mark(heldIn, entry.endId, entry.id);
    }
  };
  const isSlotHeld = (map: Map<string, string | null>, segmentId: string, pointId: string) => {
    const holder = map.get(pointId);
    return holder !== undefined && holder !== segmentId;
  };
  let best: { segmentId: string; point: Pt; t: number; distance: number } | null = null;
  for (const segment of profile.segments) {
    const start = byId.get(segment.startId);
    const end = byId.get(segment.endId);
    if (!start || !end || start.id === end.id) continue;
    if (start.locked || end.locked) continue;
    // Every point on a line or cubic Bezier lies inside the bounding box of its control polygon.
    const curvedShape = (segment.kind ?? "line") !== "line" && hasUsableCurveHandles(start, end, start.handleOut, end.handleIn);
    let minX = start.x < end.x ? start.x : end.x;
    let maxX = start.x > end.x ? start.x : end.x;
    let minZ = start.z < end.z ? start.z : end.z;
    let maxZ = start.z > end.z ? start.z : end.z;
    if (curvedShape) {
      const h1 = start.handleOut!;
      const h2 = end.handleIn!;
      if (h1.x < minX) minX = h1.x;
      if (h1.x > maxX) maxX = h1.x;
      if (h2.x < minX) minX = h2.x;
      if (h2.x > maxX) maxX = h2.x;
      if (h1.z < minZ) minZ = h1.z;
      if (h1.z > maxZ) maxZ = h1.z;
      if (h2.z < minZ) minZ = h2.z;
      if (h2.z > maxZ) maxZ = h2.z;
    }
    const pad = (best ? best.distance : reach) + 1e-9;
    if (at.x < minX - pad || at.x > maxX + pad || at.z < minZ - pad || at.z > maxZ + pad) continue;
    if (Math.hypot(end.x - start.x, end.z - start.z) < 1e-6) continue;
    const curved = (segment.kind ?? "line") !== "line" && Boolean(start.handleOut && end.handleIn);
    if (!curved) {
      ensureSlotMaps();
      const forwardFree = !isSlotHeld(heldOut!, segment.id, start.id) && !isSlotHeld(heldIn!, segment.id, end.id);
      const reverseFree = !isSlotHeld(heldOut!, segment.id, end.id) && !isSlotHeld(heldIn!, segment.id, start.id);
      if (!forwardFree && !reverseFree) continue;
    }
    const hit = bendPointOnSegment(segment, start, end, at);
    const distance = Math.hypot(hit.point.x - at.x, hit.point.z - at.z);
    if (distance <= reach && (!best || distance < best.distance)) {
      best = { segmentId: segment.id, point: hit.point, t: hit.t, distance };
    }
  }
  return best;
}
