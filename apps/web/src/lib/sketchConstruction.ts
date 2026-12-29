import { isSegmentCurved } from "@/lib/sketchSegmentCurve";
import { withSmoothSketchHandles } from "@/lib/sketchSmoothHandles";
import type { SketchProfile, SketchSegment } from "@/types/layerling";

/**
 * Construction lines in a sketch (#229): lines that help to place points - drawn dashed, never
 * part of the body, and a point snaps to where they cross. They are ordinary segments with
 * `construction` set, so they move, copy and delete like any line; only the outline leaves them out.
 */
export function isConstructionSegment(segment: Pick<SketchSegment, "construction">) {
  return segment.construction === true;
}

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

type ConnectSegmentOptions = {
  kind: NonNullable<SketchSegment["kind"]>;
  construction: boolean;
  createId: (prefix: string) => string;
};

const HANDLE_TOLERANCE = 1e-6;

function sameHandleSpot(a: Plane, b: Plane) {
  return Math.abs(a.x - b.x) <= HANDLE_TOLERANCE && Math.abs(a.z - b.z) <= HANDLE_TOLERANCE;
}

/**
 * Whether a segment bows away from the straight line between its ends.
 * A Bezier or Smooth side without facing handles (isSegmentCurved), or whose handles lie on the chord
 * between its ends (plain Bezier clicks or a lone two-point smooth line), runs straight.
 */
function segmentCurvesOffChord(profile: SketchProfile, segment: SketchSegment): boolean {
  if (!isSegmentCurved(profile, segment)) return false;
  const start = profile.points.find((point) => point.id === segment.startId);
  const end = profile.points.find((point) => point.id === segment.endId);
  if (!start?.handleOut || !end?.handleIn) return false;
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-9) return false;
  const ux = dx / length;
  const uz = dz / length;
  const onChord = (handle: Plane) => {
    const vx = handle.x - start.x;
    const vz = handle.z - start.z;
    const perp = Math.abs(vx * uz - vz * ux);
    const along = vx * ux + vz * uz;
    return perp <= HANDLE_TOLERANCE && along >= -HANDLE_TOLERANCE && along <= length + HANDLE_TOLERANCE;
  };
  return !onChord(start.handleOut) || !onChord(end.handleIn);
}

/** Whether two segments between the same two points follow the same drawn course. */
function segmentsShareCourse(
  existingProfile: SketchProfile,
  existing: SketchSegment,
  candidateProfile: SketchProfile,
  candidate: SketchSegment,
): boolean {
  const existingCurved = segmentCurvesOffChord(existingProfile, existing);
  const candidateCurved = segmentCurvesOffChord(candidateProfile, candidate);
  if (existingCurved !== candidateCurved) return false;
  if (!existingCurved) return true;
  const exStart = existingProfile.points.find((point) => point.id === existing.startId);
  const exEnd = existingProfile.points.find((point) => point.id === existing.endId);
  const caStart = candidateProfile.points.find((point) => point.id === candidate.startId);
  const caEnd = candidateProfile.points.find((point) => point.id === candidate.endId);
  if (!exStart?.handleOut || !exEnd?.handleIn || !caStart?.handleOut || !caEnd?.handleIn) return false;
  if (existing.startId === candidate.startId && existing.endId === candidate.endId) {
    return sameHandleSpot(exStart.handleOut, caStart.handleOut) && sameHandleSpot(exEnd.handleIn, caEnd.handleIn);
  }
  return sameHandleSpot(exStart.handleOut, caEnd.handleIn) && sameHandleSpot(exEnd.handleIn, caStart.handleOut);
}

/**
 * Connects `startId` to `endId` in `profile` for Line, Bezier or Smooth drawing (Discussion #3196).
 * - Drawing a normal line between two points joined only by construction lines converts a construction line
 *   on the same course into that normal line, keeping its id.
 * - When the drawn line runs on a different course (curved against straight, or a different curve), both stay.
 * - Drawing on an existing normal line, or drawing a construction line on any existing line, does nothing.
 */
export function connectSketchSegment(
  profile: SketchProfile,
  startId: string,
  endId: string,
  options: ConnectSegmentOptions,
): { profile: SketchProfile; changed: boolean } {
  if (startId === endId) return { profile, changed: false };
  const between = profile.segments.filter(
    (segment) =>
      (segment.startId === startId && segment.endId === endId) ||
      (segment.startId === endId && segment.endId === startId),
  );
  if (between.length > 0 && (options.construction || between.some((segment) => !isConstructionSegment(segment)))) {
    return { profile, changed: false };
  }
  const probeId = "__sketch-connect-candidate__";
  const probe: SketchSegment = {
    id: probeId,
    startId,
    endId,
    kind: options.kind,
    ...(options.construction ? { construction: true } : {}),
  };
  const addedProbe: SketchProfile = { ...profile, segments: [...profile.segments, probe] };
  const addedPrepared = options.kind === "smooth" ? withSmoothSketchHandles(addedProbe) : addedProbe;
  const match = between.find((existing) => segmentsShareCourse(profile, existing, addedPrepared, probe));
  const withNewSegment = (): SketchProfile => {
    const id = options.createId("sketch-segment");
    return {
      ...addedPrepared,
      segments: addedPrepared.segments.map((segment) => (segment.id === probeId ? { ...segment, id } : segment)),
    };
  };
  if (!match) {
    return { profile: withNewSegment(), changed: true };
  }
  const converted: SketchProfile = {
    ...profile,
    segments: profile.segments.map((segment) => {
      if (segment.id !== match.id) return segment;
      const { construction: _was, ...rest } = segment;
      return { ...rest, startId, endId, kind: options.kind };
    }),
  };
  const convertedPrepared = options.kind === "smooth" ? withSmoothSketchHandles(converted) : converted;
  // Smooth must not convert a straight construction line and bend it off the course unnoticed.
  const convertedSegment = convertedPrepared.segments.find((segment) => segment.id === match.id);
  if (convertedSegment && !segmentsShareCourse(profile, match, convertedPrepared, convertedSegment)) {
    return { profile: withNewSegment(), changed: true };
  }
  return { profile: convertedPrepared, changed: true };
}
