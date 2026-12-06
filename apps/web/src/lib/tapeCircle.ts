import * as THREE from "three";

/**
 * The circle through three points of an edge, or null when the edge is no circle: the centre, the radius
 * and the unit normal of its plane. Every point of the edge has to lie on it (an arc counts, a full ring too).
 */
export function circleOfEdgePoints(points: readonly THREE.Vector3[]) {
  if (points.length < 4) return null;
  const a = points[0];
  const b = points[Math.floor(points.length / 3)];
  const c = points[Math.floor((points.length * 2) / 3)];
  const ab = b.clone().sub(a);
  const ac = c.clone().sub(a);
  const normal = ab.clone().cross(ac);
  const normalLengthSquared = normal.lengthSq();
  if (normalLengthSquared < 1e-12) return null;
  const center = a.clone().add(
    normal.clone().cross(ab).multiplyScalar(ac.lengthSq()).add(ac.clone().cross(normal).multiplyScalar(ab.lengthSq())).multiplyScalar(1 / (2 * normalLengthSquared)),
  );
  const radius = center.distanceTo(a);
  if (!(radius > 1e-6)) return null;
  const unitNormal = normal.clone().normalize();
  const tolerance = Math.max(1e-4, radius * 5e-3);
  const onCircle = points.every((point) => Math.abs(center.distanceTo(point) - radius) <= tolerance && Math.abs(point.clone().sub(center).dot(unitNormal)) <= tolerance);
  return onCircle ? { center, radius, normal: unitNormal } : null;
}

/**
 * The place on the true circle nearest to `point`. The display edge of a circle is a polygon, and a
 * point on one of its sides lies a little inside the circle; measured from there, a diameter comes out
 * a few hundredths short.
 */
export function pointOnCircle(circle: { center: THREE.Vector3; radius: number; normal: THREE.Vector3 }, point: THREE.Vector3) {
  const offset = point.clone().sub(circle.center);
  offset.addScaledVector(circle.normal, -offset.dot(circle.normal));
  const length = offset.length();
  return length > 1e-9 ? circle.center.clone().addScaledVector(offset, circle.radius / length) : point.clone();
}

/** The point across the circle: the other end of the diameter that starts at `point`, when `point` lies on it. */
export function pointAcrossCircle(circle: { center: THREE.Vector3; radius: number }, point: THREE.Vector3) {
  if (Math.abs(circle.center.distanceTo(point) - circle.radius) > Math.max(1e-4, circle.radius * 0.02)) return null;
  return circle.center.clone().multiplyScalar(2).sub(point);
}

/**
 * The foot of the perpendicular from `from` onto the straight segment `a`–`b`, when it falls on
 * the segment itself and is not `from` itself (#589).
 */
export function perpendicularFootOnSegment(from: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) {
  const ab = b.clone().sub(a);
  const lengthSquared = ab.lengthSq();
  if (lengthSquared <= 1e-12) return null;
  const rawAmount = from.clone().sub(a).dot(ab) / lengthSquared;
  if (rawAmount < -1e-6 || rawAmount > 1 + 1e-6) return null;
  const amount = Math.max(0, Math.min(1, rawAmount));
  const point = a.clone().addScaledVector(ab, amount);
  if (point.distanceToSquared(from) <= 1e-12) return null;
  return { point, amount };
}

/**
 * The foot of the perpendicular from `from` onto the plane through `planePoint` with normal
 * `planeNormal`, or null when `from` already lies in that plane (#589).
 */
export function perpendicularFootOnPlane(from: THREE.Vector3, planePoint: THREE.Vector3, planeNormal: THREE.Vector3) {
  const length = planeNormal.length();
  if (length <= 1e-9) return null;
  const unitNormal = planeNormal.clone().divideScalar(length);
  const signedDistance = from.clone().sub(planePoint).dot(unitNormal);
  if (Math.abs(signedDistance) <= 1e-6) return null;
  return from.clone().addScaledVector(unitNormal, -signedDistance);
}

/**
 * The points on a circle where the line from `from` meets the circle radially (at a right angle to
 * the tangent): the nearest and the farthest point on the ring, excluding `from` itself (#589).
 */
export function perpendicularPointsOnCircle(
  circle: { center: THREE.Vector3; radius: number; normal: THREE.Vector3 },
  from: THREE.Vector3,
) {
  const offset = from.clone().sub(circle.center);
  offset.addScaledVector(circle.normal, -offset.dot(circle.normal));
  const length = offset.length();
  if (length <= 1e-6) return [];
  const radial = offset.divideScalar(length);
  const near = circle.center.clone().addScaledVector(radial, circle.radius);
  const far = circle.center.clone().addScaledVector(radial, -circle.radius);
  const tolerance = Math.max(1e-4, circle.radius * 0.02);
  return [near, far].filter((point) => point.distanceTo(from) > tolerance);
}

/**
 * Locks `target` to the cardinal world axis (X, Y or Z) along which it has moved furthest from
 * `from`, projected into the plane through `from` with normal `planeNormal` when given (#589).
 */
export function axisLockedPoint(from: THREE.Vector3, target: THREE.Vector3, planeNormal?: THREE.Vector3 | null) {
  const delta = target.clone().sub(from);
  if (delta.lengthSq() <= 1e-12) return target.clone();
  const axes = [
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, 0, 1),
  ];
  const normal = planeNormal && planeNormal.lengthSq() > 1e-12 ? planeNormal.clone().normalize() : null;
  let bestPoint: THREE.Vector3 | null = null;
  let bestProjection = -1;
  for (const rawAxis of axes) {
    const axis = normal ? rawAxis.clone().addScaledVector(normal, -rawAxis.dot(normal)) : rawAxis;
    const axisLength = axis.length();
    if (axisLength <= 1e-6) continue;
    axis.divideScalar(axisLength);
    const signed = delta.dot(axis);
    if (Math.abs(signed) > bestProjection) {
      bestProjection = Math.abs(signed);
      bestPoint = from.clone().addScaledVector(axis, signed);
    }
  }
  return bestPoint ?? target.clone();
}

const TAPE_MAIN_AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)] as const;
/** How far, in mm, a point may lie off the straight line through the first point and still count as on it. */
export const TAPE_AXIS_TOLERANCE = 1e-3;

/**
 * The points of an edge that lie straight along a main axis from `from` (Discussion #2464): where the line through
 * `from` along X, Y or Z meets the segment, so that a measurement to there reads along that one axis only. A segment
 * that runs along the axis, and the point `from` itself, give none. `amount` is how far along the segment, 0 to 1.
 */
export function axisPointsOnSegment(from: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) {
  const found: Array<{ point: THREE.Vector3; amount: number }> = [];
  const along = b.clone().sub(a);
  const length = along.length();
  if (length < 1e-9) return found;
  along.divideScalar(length);
  const offset = from.clone().sub(a);
  for (const axis of TAPE_MAIN_AXES) {
    const cos = axis.dot(along);
    if (Math.abs(cos) > 0.9999) continue;
    // The nearest points of the axis line (from + s axis) and of the segment's line (a + t along).
    const onAxis = axis.dot(offset);
    const onSegment = along.dot(offset);
    const denominator = 1 - cos * cos;
    const s = (cos * onSegment - onAxis) / denominator;
    const t = (onSegment - cos * onAxis) / denominator;
    if (t < -TAPE_AXIS_TOLERANCE || t > length + TAPE_AXIS_TOLERANCE || Math.abs(s) <= TAPE_AXIS_TOLERANCE) continue;
    const amount = Math.min(1, Math.max(0, t / length));
    const point = a.clone().addScaledVector(along, amount * length);
    if (point.distanceTo(from.clone().addScaledVector(axis, s)) > TAPE_AXIS_TOLERANCE) continue;
    found.push({ point, amount });
  }
  return found;
}

/**
 * The points of a plane that lie straight along a main axis from `from` (Discussion #2464): where the lines through
 * `from` along X, Y and Z cross it. An axis that runs along the plane, and a plane through `from` itself, give none.
 */
export function axisPointsOnPlane(from: THREE.Vector3, planePoint: THREE.Vector3, planeNormal: THREE.Vector3) {
  const normal = planeNormal.clone().normalize();
  const gap = planePoint.clone().sub(from).dot(normal);
  const found: THREE.Vector3[] = [];
  for (const axis of TAPE_MAIN_AXES) {
    const cos = axis.dot(normal);
    if (Math.abs(cos) < 1e-6) continue;
    const s = gap / cos;
    if (Math.abs(s) <= TAPE_AXIS_TOLERANCE) continue;
    found.push(from.clone().addScaledVector(axis, s));
  }
  return found;
}


/**
 * How far the body at one end of a measurement moves when a length is typed for it: along the
 * measured line until the two points are `length` apart (#823). A negative length takes that end
 * past the other point by as much, for a hole inside a box measured from the box's edge (#963).
 * Null when the points lie on top of each other and give no direction.
 */
export function tapeLengthShift(start: THREE.Vector3, end: THREE.Vector3, length: number, movesEnd: boolean) {
  const current = start.distanceTo(end);
  if (current < 1e-6) return null;
  const shift = end.clone().sub(start).multiplyScalar((length - current) / current);
  return movesEnd ? shift : shift.negate();
}

/**
 * The same for the reach along one axis, as the label's tip lists it (Discussion #610): the body moves
 * along that axis only, until the two points are `length` apart on it, and stays where it was on the
 * other two. It stays on the side of the other point it was on; a negative length takes it that far
 * to the other side. `axis` is the axis inside the scene (y up). Null when the points are level on it.
 */
export function tapeAxisLengthShift(start: THREE.Vector3, end: THREE.Vector3, axis: "x" | "y" | "z", length: number, movesEnd: boolean) {
  const current = end[axis] - start[axis];
  if (Math.abs(current) < 1e-6) return null;
  const shift = new THREE.Vector3();
  shift[axis] = Math.sign(current) * length - current;
  return movesEnd ? shift : shift.negate();
}

/**
 * The round edge a measured one has become after the body changed, such as the rim of a hole given another diameter
 * (Discussion #2213): a whole circle among `paths` round the same middle and in the same plane. `old` is the measured
 * edge as it was. With several such circles (a tube's two rims) the one nearest in size counts, and only when it is
 * clearly the one: within a quarter of the old radius, and the next at least twice as far off. Null otherwise.
 */
export function resizedRoundEdge(old: readonly THREE.Vector3[], paths: ReadonlyArray<readonly THREE.Vector3[]>) {
  if (!roundEdgeMeasure(old)?.full) return null;
  const before = circleOfEdgePoints(old)!;
  // The middle of a polygon's circle is exact; the room is for the rounding of a stored place.
  const reach = Math.max(0.02, before.radius * 0.002);
  const found = paths.flatMap((points) => {
    if (!roundEdgeMeasure(points)?.full) return [];
    const circle = circleOfEdgePoints(points)!;
    if (circle.center.distanceTo(before.center) > reach || Math.abs(circle.normal.dot(before.normal)) < 0.999) return [];
    return [{ points, circle, off: Math.abs(circle.radius - before.radius) }];
  }).sort((a, b) => a.off - b.off);
  const best = found[0];
  if (!best) return null;
  const other = found.find((entry) => Math.abs(entry.circle.radius - best.circle.radius) > reach);
  if (other && (best.off > before.radius * 0.25 || other.off < best.off * 2)) return null;
  return best;
}

/**
 * What a whole round edge measures (asked for in the Facebook group): a full circle its diameter, an arc its radius,
 * each with the length along the edge. A circle's polyline may stop one side short of where it began, so a gap no
 * longer than its longest side still counts as closed. Null for any edge that is not round.
 */
export function roundEdgeMeasure(points: readonly THREE.Vector3[]) {
  const circle = circleOfEdgePoints(points);
  if (!circle) return null;
  let length = 0;
  let longestSide = 0;
  for (let index = 0; index + 1 < points.length; index += 1) {
    const side = points[index].distanceTo(points[index + 1]);
    length += side;
    longestSide = Math.max(longestSide, side);
  }
  const gap = points[0].distanceTo(points[points.length - 1]);
  const full = gap <= longestSide * 1.01 + Math.max(1e-6, circle.radius * 1e-4);
  return { full, diameter: circle.radius * 2, radius: circle.radius, length: full ? length + gap : length };
}

/**
 * A closed round edge (a whole circle, the rim of a cylinder or a hole) and how close a point has to come to one of
 * its points to lie on it; null for any other edge.
 */
export function closedRoundEdge(points: readonly THREE.Vector3[]) {
  const round = roundEdgeMeasure(points);
  return round?.full ? { points, tolerance: Math.max(1e-6, round.radius * 1e-4) } : null;
}

/**
 * Whether a corner only sits on a closed round edge: where the side lines of a faceted cylinder end on its rim, each
 * end is a corner of its line, but on the rim it is just one of its points. A click there means the rim, so its
 * diameter comes in one click on a cylinder too, not only on a half sphere (Making Layers, 1.142.0).
 */
export function cornerOnRoundEdge(corner: THREE.Vector3, edge: { points: readonly THREE.Vector3[]; tolerance: number }) {
  return edge.points.some((point) => point.distanceTo(corner) <= edge.tolerance);
}

/** A closed outline of equal straight sides at equal angles, such as the rim of a hexagon hole (Discussion #2464). */
export type RegularPolygonLoop = { center: THREE.Vector3; radius: number; inner: number; normal: THREE.Vector3; sides: number };

/** Most sides an outline may have to count as a polygon here: more is drawn as a circle anyway. */
const POLYGON_MAX_SIDES = 12;

/**
 * The regular polygons among straight edges (Discussion #2464): the rims of hexagon or square holes and of prisms. A
 * corner of one has three edges, two of the rim and one along the wall, so the edges are not chained round it, and its
 * middle was never offered. Found by walking from corner to corner, each side as long as the first and turned by the
 * same angle in the same plane, until the walk comes back to where it started. A side may be made of several pieces in
 * a line, and a piece in line with a side may go on past its corner, as where a mesh's edges run from one hole's side
 * to the next one's: the walk takes a side as far as its length and no further.
 */
export function regularPolygonLoops(paths: readonly (readonly THREE.Vector3[])[]): RegularPolygonLoop[] {
  const pieces: Array<[THREE.Vector3, THREE.Vector3]> = [];
  const bounds = new THREE.Box3();
  for (const path of paths) {
    for (let index = 0; index + 1 < path.length; index += 1) {
      if (path[index].distanceToSquared(path[index + 1]) < 1e-12) continue;
      pieces.push([path[index], path[index + 1]]);
      bounds.expandByPoint(path[index]).expandByPoint(path[index + 1]);
    }
  }
  if (pieces.length < 3) return [];
  const tolerance = Math.max(1e-6, bounds.getSize(new THREE.Vector3()).length() * 1e-5);
  const cell = tolerance * 4;
  const ends = new Map<string, number[]>();
  pieces.forEach(([a, b], index) => [a, b].forEach((point) => {
    const key = `${Math.round(point.x / cell)},${Math.round(point.y / cell)},${Math.round(point.z / cell)}`;
    const list = ends.get(key);
    if (list) list.push(index);
    else ends.set(key, [index]);
  }));
  /** The far ends of the pieces that start at a point, as directions and points. */
  const outOf = (point: THREE.Vector3) => {
    const found: THREE.Vector3[] = [];
    const cx = Math.round(point.x / cell);
    const cy = Math.round(point.y / cell);
    const cz = Math.round(point.z / cell);
    for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) for (let dz = -1; dz <= 1; dz += 1) {
      ends.get(`${cx + dx},${cy + dy},${cz + dz}`)?.forEach((index) => {
        const [a, b] = pieces[index];
        if (a.distanceTo(point) <= tolerance) found.push(b);
        else if (b.distanceTo(point) <= tolerance) found.push(a);
      });
    }
    return found;
  };
  const inLine = (from: THREE.Vector3, to: THREE.Vector3, heading: THREE.Vector3) => to.clone().sub(from).normalize().dot(heading) > 1 - 1e-6;
  /** The corners a straight run from `from` along `heading` reaches, nearest first, up to `limit` away. */
  const corners = (from: THREE.Vector3, heading: THREE.Vector3, limit: number) => {
    const reached: THREE.Vector3[] = [];
    let at = from;
    for (let step = 0; step < 16; step += 1) {
      const onward = outOf(at).filter((point) => inLine(at, point, heading) && point.distanceTo(from) <= limit + tolerance);
      if (onward.length === 0) break;
      // The shortest step, so no corner on the way is passed by.
      at = onward.reduce((best, point) => (point.distanceTo(at) < best.distanceTo(at) ? point : best));
      reached.push(at);
    }
    return reached;
  };
  /** Where a side of `length` from `from` along `heading` ends, or null when no run of pieces goes exactly that far. */
  const sideEnd = (from: THREE.Vector3, heading: THREE.Vector3, length: number) => corners(from, heading, length)
    .find((point) => Math.abs(point.distanceTo(from) - length) <= Math.max(tolerance, length * 0.01)) ?? null;

  const loops: RegularPolygonLoop[] = [];
  const known = (center: THREE.Vector3) => loops.some((loop) => loop.center.distanceTo(center) <= tolerance * 10);
  for (const [start, toward] of pieces) {
    const heading = toward.clone().sub(start).normalize();
    // The first side is as long as the run from the start to one of the corners along it.
    for (const second of corners(start, heading, Infinity).slice(0, 4)) {
      const length = second.distanceTo(start);
      let done = false;
      for (const third of outOf(second)) {
        const onward = third.clone().sub(second).normalize();
        const turn = Math.acos(THREE.MathUtils.clamp(heading.dot(onward), -1, 1));
        const count = Math.round((2 * Math.PI) / turn);
        if (count < 3 || count > POLYGON_MAX_SIDES || Math.abs(turn - (2 * Math.PI) / count) > 0.01) continue;
        const normal = heading.clone().cross(onward).normalize();
        const points = [start, second];
        const direction = heading.clone();
        let closed = false;
        for (let side = 1; side < count; side += 1) {
          direction.applyAxisAngle(normal, turn);
          const end = sideEnd(points[points.length - 1], direction, length);
          if (!end) break;
          if (side === count - 1) closed = end.distanceTo(start) <= Math.max(tolerance, length * 0.01);
          else points.push(end);
        }
        if (!closed) continue;
        const center = points.reduce((sum, point) => sum.add(point), new THREE.Vector3()).multiplyScalar(1 / points.length);
        const radius = center.distanceTo(points[0]);
        if (!points.every((point) => Math.abs(center.distanceTo(point) - radius) <= Math.max(tolerance, radius * 0.005))) continue;
        if (!known(center)) loops.push({ center, radius, inner: radius * Math.cos(Math.PI / count), normal, sides: count });
        done = true;
        break;
      }
      if (done) break;
    }
  }
  return loops;
}
