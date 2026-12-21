import { createLocalId } from "@/lib/localIds";
import { changesLockedOutline } from "@/lib/sketchLock";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

/*
 * The three-point arc of the sketch (#643): a circular arc from a start to an end that runs
 * through a third point, the way Onshape and other CAD programs draw one. The sketch knows only
 * points and Bezier sides, so the arc is laid down as Bezier pieces of at most a quarter circle
 * each, with the handle length that keeps a cubic within a few ten-thousandths of the radius on
 * the circle - the same build the circle and the rounded corner use. After that it is ordinary
 * geometry: its points and sides can be moved, cut, erased or rounded like any other.
 */

export type SketchXZ = { x: number; z: number };

export type SketchArcGeometry = {
  center: SketchXZ;
  radius: number;
  /** Angle of the start, in radians, measured as atan2(z, x) around the centre. */
  startAngle: number;
  /** Signed sweep from the start to the end, through the third point. */
  sweep: number;
};

/** Points closer than this count as one, and a third point this close to the chord makes no arc. */
const EPSILON = 1e-6;
/** One Bezier piece covers at most this much of the circle. */
const MAX_PIECE = Math.PI / 2;

/**
 * The circle through `start`, `through` and `end`, and the part of it from start to end that passes
 * `through`. Null when the three lie on one line or two of them coincide: there is no arc then.
 */
export function arcThroughThreePoints(start: SketchXZ, through: SketchXZ, end: SketchXZ): SketchArcGeometry | null {
  const ax = start.x, az = start.z;
  const bx = through.x, bz = through.z;
  const cx = end.x, cz = end.z;
  if (!Number.isFinite(ax) || !Number.isFinite(az) || !Number.isFinite(bx) || !Number.isFinite(bz) || !Number.isFinite(cx) || !Number.isFinite(cz)) {
    return null;
  }
  const d = 2 * (ax * (bz - cz) + bx * (cz - az) + cx * (az - bz));
  const chord = Math.hypot(cx - ax, cz - az);
  if (!Number.isFinite(d) || !Number.isFinite(chord) || chord < EPSILON || Math.abs(d) < EPSILON * Math.max(1, chord * chord)) return null;
  const a2 = ax * ax + az * az;
  const b2 = bx * bx + bz * bz;
  const c2 = cx * cx + cz * cz;
  const center = {
    x: (a2 * (bz - cz) + b2 * (cz - az) + c2 * (az - bz)) / d,
    z: (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d,
  };
  const radius = Math.hypot(ax - center.x, az - center.z);
  if (!Number.isFinite(center.x) || !Number.isFinite(center.z) || !Number.isFinite(radius) || !(radius > 0)) return null;
  const angle = (p: SketchXZ) => Math.atan2(p.z - center.z, p.x - center.x);
  const startAngle = angle(start);
  const ccw = (from: number, to: number) => {
    let delta = to - from;
    while (delta < 0) delta += 2 * Math.PI;
    while (delta >= 2 * Math.PI) delta -= 2 * Math.PI;
    return delta;
  };
  const toEnd = ccw(startAngle, angle(end));
  const toThrough = ccw(startAngle, angle(through));
  // Counter-clockwise reaches the end past the third point, or else the arc runs the other way.
  const sweep = toThrough < toEnd ? toEnd : toEnd - 2 * Math.PI;
  if (!Number.isFinite(startAngle) || !Number.isFinite(sweep)) return null;
  return { center, radius, startAngle, sweep };
}

/** Points along the arc for a preview, `steps` + 1 of them from start to end. */
export function arcPreviewPoints(arc: SketchArcGeometry, steps = 48): SketchXZ[] {
  return Array.from({ length: steps + 1 }, (_, index) => {
    const angle = arc.startAngle + (arc.sweep * index) / steps;
    return { x: arc.center.x + arc.radius * Math.cos(angle), z: arc.center.z + arc.radius * Math.sin(angle) };
  });
}

/** The arc's points with their handles, from start to end: the handles carry the curve. */
export function arcBezierPoints(arc: SketchArcGeometry): Array<SketchXZ & { handleIn?: SketchXZ; handleOut?: SketchXZ }> {
  const pieces = Math.max(1, Math.ceil(Math.abs(arc.sweep) / MAX_PIECE - 1e-9));
  const step = arc.sweep / pieces;
  const reach = (4 / 3) * Math.tan(Math.abs(step) / 4) * arc.radius;
  const sign = Math.sign(step);
  return Array.from({ length: pieces + 1 }, (_, index) => {
    const angle = arc.startAngle + step * index;
    const x = arc.center.x + arc.radius * Math.cos(angle);
    const z = arc.center.z + arc.radius * Math.sin(angle);
    // The tangent in the running direction of the arc.
    const tx = -Math.sin(angle) * sign;
    const tz = Math.cos(angle) * sign;
    return {
      x,
      z,
      ...(index > 0 ? { handleIn: { x: x - tx * reach, z: z - tz * reach } } : {}),
      ...(index < pieces ? { handleOut: { x: x + tx * reach, z: z + tz * reach } } : {}),
    };
  });
}

/** An end of the arc: a spot on the plane, or an existing point it starts or ends on. */
export type SketchArcEnd = SketchXZ & { pointId?: string };

type HandleSlot = "handleIn" | "handleOut";
const curved = (segment: SketchSegment) => (segment.kind ?? "line") !== "line";
/** The curves that bend by this handle of the point: one that starts there by its out handle, one that ends there by its in handle. */
const curvesBy = (profile: SketchProfile, pointId: string, slot: HandleSlot) =>
  profile.segments.filter((segment) => curved(segment) && (slot === "handleOut" ? segment.startId : segment.endId) === pointId);

/**
 * The profile with the one curve that bends by this handle of the point turned round, so the handle is free: the
 * curve keeps its shape, and at each of its ends its handle moves to the other slot. Null where that slot is taken
 * by another curve, or an end is locked.
 */
function withSlotFreed(profile: SketchProfile, pointId: string, slot: HandleSlot): SketchProfile | null {
  const blocking = curvesBy(profile, pointId, slot);
  if (blocking.length !== 1) return null;
  const side = blocking[0];
  const other: HandleSlot = slot === "handleOut" ? "handleIn" : "handleOut";
  const farId = slot === "handleOut" ? side.endId : side.startId;
  if (farId === pointId) return null;
  const near = profile.points.find((point) => point.id === pointId);
  const far = profile.points.find((point) => point.id === farId);
  if (!near || !far || near.locked || far.locked) return null;
  // Turned round, the curve reads the other handle at each end: here `other`, at its far end `slot`.
  if (curvesBy(profile, pointId, other).length || curvesBy(profile, farId, slot).length || curvesBy(profile, farId, other).length !== 1) return null;
  const moved = (point: SketchPoint, from: HandleSlot, to: HandleSlot): SketchPoint => {
    const { [from]: handle, [to]: _stale, ...rest } = point;
    return { ...rest, ...(handle ? { [to]: handle } : {}) };
  };
  return {
    ...profile,
    points: profile.points.map((point) => (point.id === pointId ? moved(point, slot, other) : point.id === farId ? moved(point, other, slot) : point)),
    segments: profile.segments.map((segment) => (segment.id === side.id ? { ...segment, startId: segment.endId, endId: segment.startId } : segment)),
  };
}

/** Whether the point's two handles run on in one line through it, as a smooth point's do. */
function handlesRunOn(point: SketchPoint) {
  if (!point.handleIn || !point.handleOut) return true;
  const ax = point.handleIn.x - point.x;
  const az = point.handleIn.z - point.z;
  const bx = point.handleOut.x - point.x;
  const bz = point.handleOut.z - point.z;
  const lengths = Math.hypot(ax, az) * Math.hypot(bx, bz);
  return lengths > 1e-18 && (ax * bx + az * bz) / lengths < -1 + 1e-4;
}

/**
 * The profile with the arc added. An end that lands on an existing point joins it, so an outline
 * can be closed with an arc. The chain is laid in the direction that leaves the handles other sides
 * already use at those points alone; where neither direction does, a curve that is in the way is
 * turned round if its ends allow it. An end whose handle cannot be had - three curves would meet in
 * the point - gets a point of its own at the same place, so no curve that is there is bent.
 * `construction` makes the arc a construction line.
 */
export function sketchProfileWithArc(
  profile: SketchProfile,
  start: SketchArcEnd,
  through: SketchXZ,
  end: SketchArcEnd,
  options: { construction?: boolean } = {},
): { profile: SketchProfile; radius: number } | null {
  const arc = arcThroughThreePoints(start, through, end);
  if (!arc) return null;
  const startPoint = start.pointId ? profile.points.find((point) => point.id === start.pointId) : undefined;
  const endPoint = end.pointId ? profile.points.find((point) => point.id === end.pointId) : undefined;
  if (startPoint && endPoint && startPoint.id === endPoint.id) return null;

  // A locked point keeps its handles (#653): the arc gets a point of its own there, as where three curves would meet.
  const free = (within: SketchProfile, point: SketchPoint | undefined, slot: HandleSlot) => !point || (!point.locked && curvesBy(within, point.id, slot).length === 0);
  // Laid from `first` to `last`, the chain bends by the out handle of its first point and the in handle of its last.
  const layings = [
    { reverse: false, first: startPoint, last: endPoint },
    { reverse: true, first: endPoint, last: startPoint },
  ];
  let base = profile;
  let laying = layings.find(({ first, last }) => free(profile, first, "handleOut") && free(profile, last, "handleIn"));
  if (!laying) {
    // Neither direction leaves the handles alone: a curve in the way is turned round where that sets the handle free.
    for (const candidate of layings) {
      let turned: SketchProfile | null = profile;
      if (candidate.first && !free(turned, candidate.first, "handleOut")) turned = withSlotFreed(turned, candidate.first.id, "handleOut");
      if (turned && candidate.last && !free(turned, candidate.last, "handleIn")) turned = withSlotFreed(turned, candidate.last.id, "handleIn");
      if (!turned || !free(turned, candidate.first, "handleOut") || !free(turned, candidate.last, "handleIn") || changesLockedOutline(profile, turned)) continue;
      base = turned;
      laying = candidate;
      break;
    }
  }
  // Still none: the direction that needs the fewest points of its own.
  const taken = ({ first, last }: (typeof layings)[number]) => Number(!free(base, first, "handleOut")) + Number(!free(base, last, "handleIn"));
  laying ??= taken(layings[1]) < taken(layings[0]) ? layings[1] : layings[0];
  const { reverse } = laying;

  const laid = arcBezierPoints(reverse ? { ...arc, startAngle: arc.startAngle + arc.sweep, sweep: -arc.sweep } : arc);
  const firstExisting = free(base, laying.first, "handleOut") ? laying.first : undefined;
  const lastExisting = free(base, laying.last, "handleIn") ? laying.last : undefined;

  const points = base.points.map((point) => ({ ...point }));
  const ids = laid.map((spot, index) => {
    const existing = index === 0 ? firstExisting : index === laid.length - 1 ? lastExisting : undefined;
    if (existing) {
      const target = points.find((point) => point.id === existing.id)!;
      if (spot.handleOut) target.handleOut = spot.handleOut;
      if (spot.handleIn) target.handleIn = spot.handleIn;
      // With a handle that does not run on from the one it has, a smooth point is a split one.
      if (target.mode === "smooth" && !handlesRunOn(target)) target.mode = "split";
      return existing.id;
    }
    const id = createLocalId("sketch-point");
    points.push({
      id,
      x: spot.x,
      z: spot.z,
      ...(spot.handleIn ? { handleIn: spot.handleIn } : {}),
      ...(spot.handleOut ? { handleOut: spot.handleOut } : {}),
      mode: index === 0 || index === laid.length - 1 ? "corner" : "smooth",
    });
    return id;
  });
  const segments: SketchSegment[] = [
    ...base.segments,
    ...ids.slice(1).map((id, index) => ({
      id: createLocalId("sketch-segment"),
      startId: ids[index],
      endId: id,
      kind: "bezier" as const,
      ...(options.construction ? { construction: true } : {}),
    })),
  ];
  return { profile: { ...base, points, segments }, radius: arc.radius };
}
