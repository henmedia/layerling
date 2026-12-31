import * as THREE from "three";

/** How far one side of an arc or circle may turn round its centre: a triangle's, rectangle's or hexagon's corners lie on a circle too. */
const CIRCLE_MAX_STEP = (46 * Math.PI) / 180;
/**
 * Maximum ratio between the longest and shortest non-degenerate angular steps, for an edge of few steps only (an
 * isosceles trapezoid's corners lie on a circle too). A finely divided circle that a cut split at an extra point has
 * one short step beside the even ones and stays a circle.
 */
const CIRCLE_MAX_STEP_RATIO = 2.5;
const CIRCLE_RATIO_CHECK_BELOW_STEPS = 6;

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
  if (!onCircle) return null;
  let shortestStep = Infinity;
  let longestStep = 0;
  let nonZeroSteps = 0;
  for (let index = 0; index + 1 < points.length; index += 1) {
    const step = points[index].clone().sub(center).angleTo(points[index + 1].clone().sub(center));
    if (!Number.isFinite(step) || step > CIRCLE_MAX_STEP) return null;
    if (step > 1e-4) {
      nonZeroSteps += 1;
      if (step < shortestStep) shortestStep = step;
      if (step > longestStep) longestStep = step;
    }
  }
  if (nonZeroSteps < 3 || (nonZeroSteps < CIRCLE_RATIO_CHECK_BELOW_STEPS && longestStep > shortestStep * CIRCLE_MAX_STEP_RATIO)) return null;
  return { center, radius, normal: unitNormal };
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
 * clearly the one: within a quarter of the old radius, and the next at least twice as far off. When `beforePaths`
 * holds the body's edges before the change, a circle that already stood there as a different concentric rim (such as
 * the outer rim of a hollowed cylinder after the hollow was removed) is not mistaken for the vanished rim. Null otherwise.
 */
export function resizedRoundEdge(
  old: readonly THREE.Vector3[],
  paths: ReadonlyArray<readonly THREE.Vector3[]>,
  beforePaths?: ReadonlyArray<readonly THREE.Vector3[]>,
) {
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
  if (beforePaths?.length && best.off > reach) {
    const earlier = beforePaths.flatMap((points) => {
      if (!roundEdgeMeasure(points)?.full) return [];
      const circle = circleOfEdgePoints(points)!;
      if (circle.center.distanceTo(before.center) > reach || Math.abs(circle.normal.dot(before.normal)) < 0.999) return [];
      return Math.abs(circle.radius - before.radius) > reach ? [circle.radius] : [];
    });
    // Only when no new circle came: with both walls of a groove resized, one can take the size the other had.
    if (found.every((entry) => earlier.some((radius) => Math.abs(radius - entry.circle.radius) <= reach))) return null;
  }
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

/** How far one side of an arc may turn round its centre: a rectangle's or a hexagon's corners lie on a circle too. */
const ARC_MAX_STEP = (46 * Math.PI) / 180;
/** How far round an arc must reach, all its sides together, to count. */
const ARC_MIN_TURN = (20 * Math.PI) / 180;
/** How much further round one side of an arc may turn than another. */
const ARC_STEP_SPREAD = 1.5;

/**
 * The round stretches of an edge that is not round all along (Discussion #2497): the arcs at the ends of a capsule's
 * outline, between its straight sides, or a rounded corner of a box. A stretch is at least three sides in a row whose
 * corners lie on one circle, none of them turning further round it than ARC_MAX_STEP. Each comes with the centre,
 * radius and plane of its circle.
 */
export function roundArcsOfEdgePath(points: readonly THREE.Vector3[]) {
  const fits = (run: readonly THREE.Vector3[]) => {
    const circle = circleOfEdgePoints(run);
    if (!circle) return null;
    let turn = 0;
    let shortest = Infinity;
    let longest = 0;
    for (let index = 0; index + 1 < run.length; index += 1) {
      const step = run[index].clone().sub(circle.center).angleTo(run[index + 1].clone().sub(circle.center));
      if (step > ARC_MAX_STEP) return null;
      turn += step;
      shortest = Math.min(shortest, step);
      longest = Math.max(longest, step);
    }
    // The sides of an arc turn alike. Two corners of one arc, the straight side and two of the next arc lie on a circle
    // too, as every isosceles trapezoid does, but the straight side turns far further round it.
    if (longest > shortest * ARC_STEP_SPREAD) return null;
    return { circle, turn };
  };
  // A closed path may begin anywhere, also inside an arc: it is read round twice, so an arc across its start is found
  // whole, and of the runs found more than once only the longest is kept (Antigravity on #2497).
  const extent = points.reduce((most, point) => Math.max(most, point.distanceTo(points[0])), 0);
  const closed = points.length > 4 && points[0].distanceTo(points[points.length - 1]) <= Math.max(1e-6, extent * 1e-6);
  const ring = closed ? points.slice(0, -1) : points;
  const count = ring.length;
  const walk = closed ? [...ring, ...ring] : ring;
  const runs: Array<{ from: number; to: number; circle: NonNullable<ReturnType<typeof circleOfEdgePoints>> }> = [];
  let from = 0;
  while (from + 3 < walk.length && from < count) {
    if (!fits(walk.slice(from, from + 4))) {
      from += 1;
      continue;
    }
    let to = from + 4;
    while (to < walk.length && (!closed || to - from < count) && fits(walk.slice(from, to + 1))) to += 1;
    const found = fits(walk.slice(from, to));
    if (found && found.turn >= ARC_MIN_TURN) runs.push({ from, to, circle: found.circle });
    // The last corner of one arc may be the first of the next, where two arcs meet without a straight side between.
    from = to - 1;
  }
  const covered = (inner: { from: number; to: number }, outer: { from: number; to: number }) =>
    [0, count, -count].some((shift) => outer.from <= inner.from + shift && inner.to + shift <= outer.to);
  return runs
    .filter((run, index) => !closed || !runs.some((other, at) => at !== index && covered(run, other) && (!covered(other, run) || at < index)))
    .map((run) => run.circle);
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
  const raw: Array<[THREE.Vector3, THREE.Vector3]> = [];
  const bounds = new THREE.Box3();
  for (const path of paths) {
    for (let index = 0; index + 1 < path.length; index += 1) {
      if (path[index].distanceToSquared(path[index + 1]) < 1e-12) continue;
      raw.push([path[index], path[index + 1]]);
      bounds.expandByPoint(path[index]).expandByPoint(path[index + 1]);
    }
  }
  if (raw.length < 3) return [];
  const tolerance = Math.max(1e-6, bounds.getSize(new THREE.Vector3()).length() * 1e-5);
  // The ends of the pieces welded into corners once, each with the corners it has a piece to: a walk then looks a
  // corner's pieces up by number, not by searching round a point (a spool's 14,000 pieces took a second, #2464).
  // Cells much wider than the tolerance, keyed by number: a point looks into a neighbouring cell only when it lies
  // within the tolerance of its border, so nearly always into its own alone.
  const cell = tolerance * 20;
  const origin = bounds.getCenter(new THREE.Vector3());
  const grid = new Map<number, number[]>();
  const vertices: THREE.Vector3[] = [];
  const cellKey = (x: number, y: number, z: number) => ((x + 0x8000) * 0x10000 + (y + 0x8000)) * 0x10000 + (z + 0x8000);
  const reach = (value: number, base: number) => {
    const shifted = value - base;
    const at = Math.round(shifted / cell);
    const off = shifted - at * cell;
    return [at, off < tolerance - cell / 2 ? -1 : off > cell / 2 - tolerance ? 1 : 0] as const;
  };
  const weld = (point: THREE.Vector3) => {
    const [cx, sx] = reach(point.x, origin.x);
    const [cy, sy] = reach(point.y, origin.y);
    const [cz, sz] = reach(point.z, origin.z);
    for (const dx of sx ? [0, sx] : [0]) for (const dy of sy ? [0, sy] : [0]) for (const dz of sz ? [0, sz] : [0]) {
      const near = grid.get(cellKey(cx + dx, cy + dy, cz + dz));
      if (!near) continue;
      for (const id of near) if (vertices[id].distanceTo(point) <= tolerance) return id;
    }
    const id = vertices.length;
    vertices.push(point);
    const key = cellKey(cx, cy, cz);
    const list = grid.get(key);
    if (list) list.push(id);
    else grid.set(key, [id]);
    return id;
  };
  const neighbours: number[][] = [];
  const pieceOf = new Map<number, number>();
  const pieces: Array<[number, number]> = [];
  const pairKey = (a: number, b: number) => Math.min(a, b) * 0x200000 + Math.max(a, b);
  for (const [a, b] of raw) {
    const from = weld(a);
    const to = weld(b);
    if (from === to || pieceOf.has(pairKey(from, to))) continue;
    pieceOf.set(pairKey(from, to), pieces.length);
    pieces.push([from, to]);
    (neighbours[from] ??= []).push(to);
    (neighbours[to] ??= []).push(from);
  }
  const inLine = (from: number, to: number, heading: THREE.Vector3) => vertices[to].clone().sub(vertices[from]).normalize().dot(heading) > 1 - 1e-6;
  /** The corners a straight run from `from` along `heading` reaches, nearest first, up to `limit` away. */
  const corners = (from: number, heading: THREE.Vector3, limit: number) => {
    const reached: number[] = [];
    let at = from;
    for (let step = 0; step < 16; step += 1) {
      let next = -1;
      for (const point of neighbours[at] ?? []) {
        if (!inLine(at, point, heading) || vertices[point].distanceTo(vertices[from]) > limit + tolerance) continue;
        // The shortest step, so no corner on the way is passed by.
        if (next < 0 || vertices[point].distanceTo(vertices[at]) < vertices[next].distanceTo(vertices[at])) next = point;
      }
      if (next < 0) break;
      reached.push(next);
      at = next;
    }
    return reached;
  };
  /** The corners up to where a side of `length` from `from` along `heading` ends, or null when no run goes exactly that far. */
  const side = (from: number, heading: THREE.Vector3, length: number) => {
    const reached = corners(from, heading, length);
    const end = reached.findIndex((point) => Math.abs(vertices[point].distanceTo(vertices[from]) - length) <= Math.max(tolerance, length * 0.01));
    return end < 0 ? null : reached.slice(0, end + 1);
  };

  const loops: RegularPolygonLoop[] = [];
  // Found loops by where their middle lies, to tell a new one from one found again from another of its sides. Two
  // around one middle are different loops when their size, sides or plane differ: a hexagon nut and its hole, a plate
  // and a square hole in its middle.
  const byCentre = new Map<string, RegularPolygonLoop[]>();
  const centreCell = tolerance * 20;
  const centreKey = (point: THREE.Vector3, dx = 0, dy = 0, dz = 0) => `${Math.round(point.x / centreCell) + dx},${Math.round(point.y / centreCell) + dy},${Math.round(point.z / centreCell) + dz}`;
  const known = (loop: RegularPolygonLoop) => {
    for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) for (let dz = -1; dz <= 1; dz += 1) {
      if (byCentre.get(centreKey(loop.center, dx, dy, dz))?.some((other) => other.sides === loop.sides
        && other.center.distanceTo(loop.center) <= tolerance * 10
        && Math.abs(other.radius - loop.radius) <= Math.max(tolerance, loop.radius * 0.01)
        && Math.abs(other.normal.dot(loop.normal)) > 0.999)) return true;
    }
    return false;
  };
  // The pieces of each found loop, with its plane: a walk from one of them in that plane only finds that loop again.
  // A piece may also be the side of another loop in another plane, as the rim of a square hole is of its wall.
  // The plane is kept with its side as seen along the piece from its lower-numbered end: two loops side by side in one
  // plane share a piece but lie on opposite sides of it, as the middle cell of a honeycomb does with each round it.
  const used = new Map<number, THREE.Vector3[]>();
  const sided = (from: number, to: number, normal: THREE.Vector3) => (from < to ? normal : normal.clone().negate());
  const usedIn = (piece: number, normal: THREE.Vector3) => used.get(piece)?.some((other) => other.dot(normal) > 0.999) ?? false;
  for (let index = 0; index < pieces.length; index += 1) {
    const [start, toward] = pieces[index];
    const heading = vertices[toward].clone().sub(vertices[start]).normalize();
    // The first side is as long as the run from the start to one of the corners along it.
    const firstRun = corners(start, heading, Infinity).slice(0, 4);
    for (let reach = 0; reach < firstRun.length; reach += 1) {
      const second = firstRun[reach];
      const length = vertices[second].distanceTo(vertices[start]);
      for (const third of neighbours[second] ?? []) {
        const onward = vertices[third].clone().sub(vertices[second]).normalize();
        const turn = Math.acos(THREE.MathUtils.clamp(heading.dot(onward), -1, 1));
        const count = Math.round((2 * Math.PI) / turn);
        if (count < 3 || count > POLYGON_MAX_SIDES || Math.abs(turn - (2 * Math.PI) / count) > 0.01) continue;
        const normal = heading.clone().cross(onward).normalize();
        if (usedIn(index, sided(start, toward, normal))) continue;
        const path = [start, ...firstRun.slice(0, reach + 1)];
        const sideEnds = [start, second];
        const direction = heading.clone();
        let closed = false;
        for (let at = 1; at < count; at += 1) {
          direction.applyAxisAngle(normal, turn);
          const run = side(path[path.length - 1], direction, length);
          if (!run) break;
          const end = run[run.length - 1];
          path.push(...run);
          if (at === count - 1) closed = vertices[end].distanceTo(vertices[start]) <= Math.max(tolerance, length * 0.01);
          else sideEnds.push(end);
        }
        if (!closed) continue;
        const points = sideEnds.map((id) => vertices[id]);
        const center = points.reduce((sum, point) => sum.add(point), new THREE.Vector3()).multiplyScalar(1 / points.length);
        const radius = center.distanceTo(points[0]);
        if (!points.every((point) => Math.abs(center.distanceTo(point) - radius) <= Math.max(tolerance, radius * 0.005))) continue;
        const loop = { center, radius, inner: radius * Math.cos(Math.PI / count), normal, sides: count };
        for (let at = 0; at + 1 < path.length; at += 1) {
          const piece = pieceOf.get(pairKey(path[at], path[at + 1]));
          if (piece !== undefined) (used.get(piece) ?? used.set(piece, []).get(piece)!).push(sided(path[at], path[at + 1], normal));
        }
        if (known(loop)) continue;
        loops.push(loop);
        const key = centreKey(center);
        (byCentre.get(key) ?? byCentre.set(key, []).get(key)!).push(loop);
      }
    }
  }
  return loops;
}
