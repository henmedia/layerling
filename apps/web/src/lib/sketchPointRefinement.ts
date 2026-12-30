import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

export type SketchSegmentPlacement = {
  point: { x: number; z: number };
  amount: number;
};

type IdFactory = (prefix: string) => string;

type SplitResult = {
  profile: SketchProfile;
  pointId: string;
  inserted: boolean;
};

const ENDPOINT_EPSILON = 1e-7;
const POINT_EPSILON = 1e-6;

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

function lerpPoint(a: { x: number; z: number }, b: { x: number; z: number }, amount: number) {
  return {
    x: a.x + (b.x - a.x) * amount,
    z: a.z + (b.z - a.z) * amount,
  };
}

function cubicPoint(
  start: { x: number; z: number },
  first: { x: number; z: number },
  second: { x: number; z: number },
  end: { x: number; z: number },
  amount: number,
) {
  const inverse = 1 - amount;
  return {
    x: inverse ** 3 * start.x + 3 * inverse ** 2 * amount * first.x + 3 * inverse * amount ** 2 * second.x + amount ** 3 * end.x,
    z: inverse ** 3 * start.z + 3 * inverse ** 2 * amount * first.z + 3 * inverse * amount ** 2 * second.z + amount ** 3 * end.z,
  };
}

function distanceSquared(a: { x: number; z: number }, b: { x: number; z: number }) {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return dx * dx + dz * dz;
}

function isStraightSegment(segment: SketchSegment) {
  return !segment.kind || segment.kind === "line";
}

export function closestPointOnSketchSegment(
  segment: SketchSegment,
  start: SketchPoint,
  end: SketchPoint,
  target: { x: number; z: number },
): SketchSegmentPlacement {
  const first = start.handleOut;
  const second = end.handleIn;
  if (isStraightSegment(segment) || !first || !second) {
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const lengthSquared = dx * dx + dz * dz;
    const amount = lengthSquared > ENDPOINT_EPSILON
      ? clamp01(((target.x - start.x) * dx + (target.z - start.z) * dz) / lengthSquared)
      : 0;
    return { point: lerpPoint(start, end, amount), amount };
  }

  const samples = 64;
  let bestIndex = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let index = 0; index <= samples; index += 1) {
    const amount = index / samples;
    const point = cubicPoint(start, first, second, end, amount);
    const distance = distanceSquared(point, target);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  }

  let left = Math.max(0, (bestIndex - 1) / samples);
  let right = Math.min(1, (bestIndex + 1) / samples);
  for (let iteration = 0; iteration < 22; iteration += 1) {
    const third = (right - left) / 3;
    const firstAmount = left + third;
    const secondAmount = right - third;
    const firstDistance = distanceSquared(cubicPoint(start, first, second, end, firstAmount), target);
    const secondDistance = distanceSquared(cubicPoint(start, first, second, end, secondAmount), target);
    if (firstDistance <= secondDistance) right = secondAmount;
    else left = firstAmount;
  }
  const amount = clamp01((left + right) / 2);
  return { point: cubicPoint(start, first, second, end, amount), amount };
}

export function splitSketchSegment(
  profile: SketchProfile,
  segmentId: string,
  amountValue: number,
  createId: IdFactory,
): SplitResult {
  const segment = profile.segments.find((entry) => entry.id === segmentId);
  if (!segment) return { profile, pointId: "", inserted: false };
  const start = profile.points.find((entry) => entry.id === segment.startId);
  const end = profile.points.find((entry) => entry.id === segment.endId);
  if (!start || !end) return { profile, pointId: "", inserted: false };

  const amount = clamp01(amountValue);
  if (amount <= ENDPOINT_EPSILON) return { profile, pointId: start.id, inserted: false };
  if (amount >= 1 - ENDPOINT_EPSILON) return { profile, pointId: end.id, inserted: false };

  const first = start.handleOut;
  const second = end.handleIn;
  const newPointId = createId("sketch-point");
  let point: SketchPoint;
  let nextPoints = profile.points;

  if (!isStraightSegment(segment) && first && second) {
    const a = lerpPoint(start, first, amount);
    const b = lerpPoint(first, second, amount);
    const c = lerpPoint(second, end, amount);
    const d = lerpPoint(a, b, amount);
    const e = lerpPoint(b, c, amount);
    const position = lerpPoint(d, e, amount);
    point = {
      id: newPointId,
      ...position,
      handleIn: d,
      handleOut: e,
      mode: "smooth",
    };
    nextPoints = profile.points.map((entry) => {
      if (entry.id === start.id) return { ...entry, handleOut: a };
      if (entry.id === end.id) return { ...entry, handleIn: c };
      return entry;
    });
  } else {
    point = { id: newPointId, ...lerpPoint(start, end, amount), mode: "corner" };
  }

  const secondSegmentId = createId("sketch-segment");
  return {
    profile: {
      ...profile,
      points: [...nextPoints, point],
      segments: profile.segments.flatMap((entry) => entry.id === segmentId ? [
        { ...entry, endId: point.id },
        { ...entry, id: secondSegmentId, startId: point.id },
      ] : [entry]),
    },
    pointId: point.id,
    inserted: true,
  };
}

type SegmentSplit = { amount: number; pointId: string };

/**
 * Is `after` the same sketch as `before`, only with points in other places? Then nothing was
 * drawn, erased or joined: shapes were moved (#239). Moved lines that cross get no shared point
 * from this, or two shapes pushed over each other would be welded together and could not be
 * pulled apart again.
 */
export function onlyMovesPoints(before: SketchProfile, after: SketchProfile) {
  if (before.points.length !== after.points.length || before.segments.length !== after.segments.length) return false;
  const pointIds = new Set(before.points.map((point) => point.id));
  if (!after.points.every((point) => pointIds.has(point.id))) return false;
  const segments = new Map(before.segments.map((segment) => [segment.id, segment]));
  return after.segments.every((segment) => {
    const known = segments.get(segment.id);
    return Boolean(known)
      && known!.startId === segment.startId
      && known!.endId === segment.endId
      && known!.kind === segment.kind
      && Boolean(known!.construction) === Boolean(segment.construction);
  });
}

function cross(ax: number, az: number, bx: number, bz: number) {
  return ax * bz - az * bx;
}

/**
 * The pairs of lines that can cross, in the order the plain double loop over `lines` met them (first index, then
 * second), so points are made and ids handed out exactly as before (Antigravity round 31). Construction lines are left
 * out: they never cut the outline (#229), the crossing is a place to snap to. Each line's box is widened by the
 * stretch the crossing test allows past its ends (ENDPOINT_EPSILON of its length), so no pair the test would take is
 * dropped; a sweep along x then skips the pairs whose boxes lie apart instead of trying every pair.
 */
function lineCandidatePairs(lines: readonly SketchSegment[], pointById: ReadonlyMap<string, SketchPoint>): Array<[number, number]> {
  const boxes: Array<{ index: number; minX: number; maxX: number; minZ: number; maxZ: number }> = [];
  lines.forEach((segment, index) => {
    if (segment.construction) return;
    const a = pointById.get(segment.startId)!;
    const b = pointById.get(segment.endId)!;
    const pad = ENDPOINT_EPSILON * (Math.hypot(b.x - a.x, b.z - a.z) + 1);
    boxes.push({
      index,
      minX: Math.min(a.x, b.x) - pad,
      maxX: Math.max(a.x, b.x) + pad,
      minZ: Math.min(a.z, b.z) - pad,
      maxZ: Math.max(a.z, b.z) + pad,
    });
  });
  // A line with a coordinate that is not a number cannot be sorted into the sweep and is left out.
  const usable = boxes.filter((box) => Number.isFinite(box.minX) && Number.isFinite(box.maxX) && Number.isFinite(box.minZ) && Number.isFinite(box.maxZ));
  usable.sort((left, right) => left.minX - right.minX);
  const pairs: Array<[number, number]> = [];
  for (let first = 0; first < usable.length; first += 1) {
    const one = usable[first];
    for (let second = first + 1; second < usable.length; second += 1) {
      const other = usable[second];
      if (other.minX > one.maxX) break;
      if (other.maxZ < one.minZ || other.minZ > one.maxZ) continue;
      pairs.push(one.index < other.index ? [one.index, other.index] : [other.index, one.index]);
    }
  }
  pairs.sort((left, right) => left[0] - right[0] || left[1] - right[1]);
  return pairs;
}

export function addLineIntersectionPoints(profile: SketchProfile, createId: IdFactory) {
  const pointById = new Map(profile.points.map((point) => [point.id, point]));
  const lines = profile.segments.filter((segment) => isStraightSegment(segment) && pointById.has(segment.startId) && pointById.has(segment.endId));
  const candidatePairs = lineCandidatePairs(lines, pointById);
  if (candidatePairs.length === 0) return profile;
  const splits = new Map<string, SegmentSplit[]>();
  const addedPoints: SketchPoint[] = [];

  // Lazily indexed 3x3 spatial hash of width 2 * POINT_EPSILON, preserving exact linear-scan precedence
  // (lowest index across profile.points then addedPoints) while avoiding O(K * (N + K)) scans on dense crossings.
  const CELL_SIZE = 2 * POINT_EPSILON;
  const MAX_GRID_COORD = 1e8;
  let cells: Map<string, Array<{ index: number; point: SketchPoint }>> | null = null;
  const overflowPoints: Array<{ index: number; point: SketchPoint }> = [];
  const inGridRange = (point: { x: number; z: number }) =>
    Math.abs(point.x) <= MAX_GRID_COORD && Math.abs(point.z) <= MAX_GRID_COORD;
  const indexPoint = (point: SketchPoint, index: number) => {
    if (!cells) return;
    if (!inGridRange(point)) {
      overflowPoints.push({ index, point });
      return;
    }
    const key = `${Math.floor(point.x / CELL_SIZE)}:${Math.floor(point.z / CELL_SIZE)}`;
    const bucket = cells.get(key);
    if (bucket) bucket.push({ index, point });
    else cells.set(key, [{ index, point }]);
  };
  const ensureCells = () => {
    if (cells) return;
    cells = new Map();
    for (let i = 0; i < profile.points.length; i += 1) indexPoint(profile.points[i], i);
    for (let i = 0; i < addedPoints.length; i += 1) indexPoint(addedPoints[i], profile.points.length + i);
  };

  const pointNear = (position: { x: number; z: number }) => {
    if (!inGridRange(position)) {
      for (const point of profile.points) {
        if (Math.hypot(point.x - position.x, point.z - position.z) <= POINT_EPSILON) return point;
      }
      for (const point of addedPoints) {
        if (Math.hypot(point.x - position.x, point.z - position.z) <= POINT_EPSILON) return point;
      }
      return null;
    }
    ensureCells();
    const cx = Math.floor(position.x / CELL_SIZE);
    const cz = Math.floor(position.z / CELL_SIZE);
    let bestIndex = Number.POSITIVE_INFINITY;
    let bestPoint: SketchPoint | null = null;
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        const bucket = cells!.get(`${cx + dx}:${cz + dz}`);
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i += 1) {
          const entry = bucket[i];
          if (entry.index < bestIndex && Math.hypot(entry.point.x - position.x, entry.point.z - position.z) <= POINT_EPSILON) {
            bestIndex = entry.index;
            bestPoint = entry.point;
          }
        }
      }
    }
    for (let i = 0; i < overflowPoints.length; i += 1) {
      const entry = overflowPoints[i];
      if (entry.index < bestIndex && Math.hypot(entry.point.x - position.x, entry.point.z - position.z) <= POINT_EPSILON) {
        bestIndex = entry.index;
        bestPoint = entry.point;
      }
    }
    return bestPoint;
  };

  const addSplit = (segment: SketchSegment, amount: number, pointId: string) => {
    if (amount <= ENDPOINT_EPSILON || amount >= 1 - ENDPOINT_EPSILON || pointId === segment.startId || pointId === segment.endId) return;
    const current = splits.get(segment.id) ?? [];
    if (!current.some((entry) => entry.pointId === pointId || Math.abs(entry.amount - amount) <= ENDPOINT_EPSILON)) {
      current.push({ amount, pointId });
      splits.set(segment.id, current);
    }
  };

  for (const [firstIndex, secondIndex] of candidatePairs) {
    const firstSegment = lines[firstIndex];
    const a = pointById.get(firstSegment.startId)!;
    const b = pointById.get(firstSegment.endId)!;
    const rx = b.x - a.x;
    const rz = b.z - a.z;
    const secondSegment = lines[secondIndex];
    if (
      firstSegment.startId === secondSegment.startId ||
      firstSegment.startId === secondSegment.endId ||
      firstSegment.endId === secondSegment.startId ||
      firstSegment.endId === secondSegment.endId
    ) continue;

    const c = pointById.get(secondSegment.startId)!;
    const d = pointById.get(secondSegment.endId)!;
    const sx = d.x - c.x;
    const sz = d.z - c.z;
    const denominator = cross(rx, rz, sx, sz);
    const denominatorTolerance = ENDPOINT_EPSILON * Math.max(1, Math.hypot(rx, rz) * Math.hypot(sx, sz));
    if (Math.abs(denominator) <= denominatorTolerance) continue;

    const qpx = c.x - a.x;
    const qpz = c.z - a.z;
    const firstAmount = cross(qpx, qpz, sx, sz) / denominator;
    const secondAmount = cross(qpx, qpz, rx, rz) / denominator;
    if (
      firstAmount < -ENDPOINT_EPSILON || firstAmount > 1 + ENDPOINT_EPSILON ||
      secondAmount < -ENDPOINT_EPSILON || secondAmount > 1 + ENDPOINT_EPSILON
    ) continue;

    const clampedFirst = clamp01(firstAmount);
    const clampedSecond = clamp01(secondAmount);
    const position = lerpPoint(a, b, clampedFirst);
    const firstEndpoint = clampedFirst <= ENDPOINT_EPSILON ? a : clampedFirst >= 1 - ENDPOINT_EPSILON ? b : null;
    const secondEndpoint = clampedSecond <= ENDPOINT_EPSILON ? c : clampedSecond >= 1 - ENDPOINT_EPSILON ? d : null;
    if (firstEndpoint && secondEndpoint) continue;

    let intersectionPoint = firstEndpoint ?? secondEndpoint ?? pointNear(position);
    if (!intersectionPoint) {
      intersectionPoint = { id: createId("sketch-point"), ...position, mode: "corner" };
      const addedIndex = profile.points.length + addedPoints.length;
      addedPoints.push(intersectionPoint);
      indexPoint(intersectionPoint, addedIndex);
    }
    addSplit(firstSegment, clampedFirst, intersectionPoint.id);
    addSplit(secondSegment, clampedSecond, intersectionPoint.id);
  }

  if (!splits.size) return profile;

  const segments = profile.segments.flatMap((segment) => {
    const segmentSplits = splits.get(segment.id);
    if (!segmentSplits?.length) return [segment];
    const ordered = [...segmentSplits].sort((left, right) => left.amount - right.amount);
    const pointIds = [segment.startId, ...ordered.map((entry) => entry.pointId), segment.endId];
    return pointIds.slice(0, -1).map((startId, index) => ({
      ...segment,
      id: index === 0 ? segment.id : createId("sketch-segment"),
      startId,
      endId: pointIds[index + 1],
    }));
  });

  return {
    ...profile,
    points: [...profile.points, ...addedPoints],
    segments,
  };
}
