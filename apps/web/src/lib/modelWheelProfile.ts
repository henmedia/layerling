/**
 * Outlines of straight lines and true circular arcs in a half plane, for the bodies of a tyre and a rim (modelWheel.ts,
 * Discussion #2875). A tyre's and a rim's cross-section is drawn in the plane through the axle: `u` runs along the axle
 * (the wheel's front at +u), `r` away from it. Turned round the axle, a line becomes a plane, a cylinder or a cone and
 * an arc a torus or a sphere, so the exact body has true faces and the mesh is cut from the same outline.
 *
 * The same lines and arcs draw the windows between a rim's spokes, there in the wheel's face: `u` is x and `r` is z.
 *
 * Only arithmetic: no three.js, no kernel.
 */

export type WheelPoint = { u: number; r: number };

export type WheelLine = { kind: "line"; a: WheelPoint; b: WheelPoint };
/** A circular arc from `a` to `b` about `c`, counter-clockwise when u points right and r up; never half a turn or more. */
export type WheelArc = { kind: "arc"; a: WheelPoint; b: WheelPoint; c: WheelPoint; radius: number; ccw: boolean };
export type WheelSegment = WheelLine | WheelArc;

const EPS = 1e-9;

export const wheelPoint = (u: number, r: number): WheelPoint => ({ u, r });
export const wheelLine = (a: WheelPoint, b: WheelPoint): WheelLine => ({ kind: "line", a, b });

function distance(a: WheelPoint, b: WheelPoint) {
  return Math.hypot(b.u - a.u, b.r - a.r);
}

/** The angle an arc turns through, positive counter-clockwise. */
export function wheelArcSweep(arc: WheelArc): number {
  const start = Math.atan2(arc.a.r - arc.c.r, arc.a.u - arc.c.u);
  const end = Math.atan2(arc.b.r - arc.c.r, arc.b.u - arc.c.u);
  let sweep = end - start;
  if (arc.ccw) {
    while (sweep < 0) sweep += 2 * Math.PI;
    while (sweep >= 2 * Math.PI) sweep -= 2 * Math.PI;
  } else {
    while (sweep > 0) sweep -= 2 * Math.PI;
    while (sweep <= -2 * Math.PI) sweep += 2 * Math.PI;
  }
  return sweep;
}

/** An arc about `c` from `a` to `b`, or the straight line when the two are the same point or the arc has no radius. */
export function wheelArc(a: WheelPoint, b: WheelPoint, c: WheelPoint, ccw: boolean): WheelSegment {
  const radius = distance(a, c);
  if (radius < 1e-7 || distance(a, b) < 1e-9) return wheelLine(a, b);
  return { kind: "arc", a, b, c, radius, ccw };
}

export function wheelSegmentLength(segment: WheelSegment): number {
  return segment.kind === "line" ? distance(segment.a, segment.b) : Math.abs(wheelArcSweep(segment)) * segment.radius;
}

/** The point at the share `t` (0 to 1) of a segment's length. */
export function wheelSegmentPoint(segment: WheelSegment, t: number): WheelPoint {
  if (segment.kind === "line") return { u: segment.a.u + (segment.b.u - segment.a.u) * t, r: segment.a.r + (segment.b.r - segment.a.r) * t };
  const start = Math.atan2(segment.a.r - segment.c.r, segment.a.u - segment.c.u);
  const angle = start + wheelArcSweep(segment) * t;
  return { u: segment.c.u + segment.radius * Math.cos(angle), r: segment.c.r + segment.radius * Math.sin(angle) };
}

/** The direction of travel at the share `t` of a segment, of length 1. */
export function wheelSegmentTangent(segment: WheelSegment, t: number): WheelPoint {
  if (segment.kind === "line") {
    const length = distance(segment.a, segment.b) || 1;
    return { u: (segment.b.u - segment.a.u) / length, r: (segment.b.r - segment.a.r) / length };
  }
  const at = wheelSegmentPoint(segment, t);
  const [du, dr] = [(at.u - segment.c.u) / segment.radius, (at.r - segment.c.r) / segment.radius];
  return segment.ccw ? { u: -dr, r: du } : { u: dr, r: -du };
}

/** The side to the left of the direction of travel: the outside of an outline that runs clockwise. */
export function wheelLeft(tangent: WheelPoint): WheelPoint {
  return { u: -tangent.r, r: tangent.u };
}

export function wheelChainLength(chain: readonly WheelSegment[]): number {
  return chain.reduce((sum, segment) => sum + wheelSegmentLength(segment), 0);
}

/** The point, the direction and the left side at the distance `s` along a chain, measured from its start. */
export function wheelChainAt(chain: readonly WheelSegment[], s: number): { point: WheelPoint; tangent: WheelPoint; left: WheelPoint } {
  let rest = s;
  for (let index = 0; index < chain.length; index += 1) {
    const length = wheelSegmentLength(chain[index]);
    if (rest <= length + EPS || index === chain.length - 1) {
      const t = length > EPS ? Math.min(1, Math.max(0, rest / length)) : 0;
      const tangent = wheelSegmentTangent(chain[index], t);
      return { point: wheelSegmentPoint(chain[index], t), tangent, left: wheelLeft(tangent) };
    }
    rest -= length;
  }
  const tangent = { u: 1, r: 0 };
  return { point: { u: 0, r: 0 }, tangent, left: wheelLeft(tangent) };
}

/** The part of a segment between two shares of its length. */
function segmentPart(segment: WheelSegment, from: number, to: number): WheelSegment {
  const a = wheelSegmentPoint(segment, from);
  const b = wheelSegmentPoint(segment, to);
  return segment.kind === "line" ? wheelLine(a, b) : wheelArc(a, b, segment.c, segment.ccw);
}

/** The stretch of a chain between the distances `from` and `to` along it. */
export function wheelSubChain(chain: readonly WheelSegment[], from: number, to: number): WheelSegment[] {
  const out: WheelSegment[] = [];
  let start = 0;
  for (const segment of chain) {
    const length = wheelSegmentLength(segment);
    const end = start + length;
    const lo = Math.max(from, start);
    const hi = Math.min(to, end);
    if (hi - lo > 1e-7 && length > EPS) out.push(segmentPart(segment, (lo - start) / length, (hi - start) / length));
    start = end;
  }
  return out;
}

/** A segment the other way round. */
export function wheelReversedSegment(segment: WheelSegment): WheelSegment {
  return segment.kind === "line" ? wheelLine(segment.b, segment.a) : { ...segment, a: segment.b, b: segment.a, ccw: !segment.ccw };
}

export function wheelReversedChain(chain: readonly WheelSegment[]): WheelSegment[] {
  return [...chain].reverse().map(wheelReversedSegment);
}

/** A chain seen in the mirror u = 0, still running the same way along the mirrored outline. */
export function wheelMirroredChain(chain: readonly WheelSegment[]): WheelSegment[] {
  const flip = (point: WheelPoint) => ({ u: -point.u, r: point.r });
  return chain.map((segment) => (segment.kind === "line" ? wheelLine(flip(segment.a), flip(segment.b)) : { ...segment, a: flip(segment.a), b: flip(segment.b), c: flip(segment.c), ccw: !segment.ccw }));
}

/**
 * A segment moved sideways by `by`, to the left of its direction of travel (negative: to the right). An arc keeps its
 * centre; null when it would have no radius left.
 */
export function wheelOffsetSegment(segment: WheelSegment, by: number): WheelSegment | null {
  if (segment.kind === "line") {
    const left = wheelLeft(wheelSegmentTangent(segment, 0));
    const move = (point: WheelPoint) => ({ u: point.u + left.u * by, r: point.r + left.r * by });
    return wheelLine(move(segment.a), move(segment.b));
  }
  const radius = segment.ccw ? segment.radius - by : segment.radius + by;
  if (radius < 1e-6) return null;
  const scale = radius / segment.radius;
  const move = (point: WheelPoint) => ({ u: segment.c.u + (point.u - segment.c.u) * scale, r: segment.c.r + (point.r - segment.c.r) * scale });
  return { kind: "arc", a: move(segment.a), b: move(segment.b), c: segment.c, radius, ccw: segment.ccw };
}

type Carrier = { kind: "line"; point: WheelPoint; direction: WheelPoint } | { kind: "circle"; c: WheelPoint; radius: number };

function carrierOf(segment: WheelSegment): Carrier {
  return segment.kind === "line" ? { kind: "line", point: segment.a, direction: wheelSegmentTangent(segment, 0) } : { kind: "circle", c: segment.c, radius: segment.radius };
}

/** Where two endless lines or whole circles cross. */
function carrierCrossings(a: Carrier, b: Carrier): WheelPoint[] {
  if (a.kind === "line" && b.kind === "line") {
    const cross = a.direction.u * b.direction.r - a.direction.r * b.direction.u;
    if (Math.abs(cross) < 1e-12) return [];
    const t = ((b.point.u - a.point.u) * b.direction.r - (b.point.r - a.point.r) * b.direction.u) / cross;
    return [{ u: a.point.u + a.direction.u * t, r: a.point.r + a.direction.r * t }];
  }
  if (a.kind === "circle" && b.kind === "line") return carrierCrossings(b, a);
  if (a.kind === "line" && b.kind === "circle") {
    const [fu, fr] = [a.point.u - b.c.u, a.point.r - b.c.r];
    const along = fu * a.direction.u + fr * a.direction.r;
    const under = along * along - (fu * fu + fr * fr - b.radius * b.radius);
    if (under < -1e-9) return [];
    const root = Math.sqrt(Math.max(0, under));
    return [-along - root, -along + root].map((t) => ({ u: a.point.u + a.direction.u * t, r: a.point.r + a.direction.r * t }));
  }
  if (a.kind === "circle" && b.kind === "circle") {
    const apart = distance(a.c, b.c);
    if (apart < 1e-12 || apart > a.radius + b.radius + 1e-9 || apart < Math.abs(a.radius - b.radius) - 1e-9) return [];
    const along = (a.radius * a.radius - b.radius * b.radius + apart * apart) / (2 * apart);
    const across = Math.sqrt(Math.max(0, a.radius * a.radius - along * along));
    const [du, dr] = [(b.c.u - a.c.u) / apart, (b.c.r - a.c.r) / apart];
    const foot = { u: a.c.u + du * along, r: a.c.r + dr * along };
    return [{ u: foot.u - dr * across, r: foot.r + du * across }, { u: foot.u + dr * across, r: foot.r - du * across }];
  }
  return [];
}

function nearest(points: WheelPoint[], to: WheelPoint): WheelPoint | null {
  let best: WheelPoint | null = null;
  for (const point of points) if (!best || distance(point, to) < distance(best, to)) best = point;
  return best;
}

/** Where the carriers of two segments cross, nearest to `near`; null when they do not. */
export function wheelCrossing(first: WheelSegment, second: WheelSegment, near: WheelPoint): WheelPoint | null {
  return nearest(carrierCrossings(carrierOf(first), carrierOf(second)), near);
}

/** How far along a segment (0 to 1, less or more beyond its ends) the point of its carrier nearest to `point` lies. */
export function wheelShareOf(segment: WheelSegment, point: WheelPoint): number {
  if (segment.kind === "line") {
    const length = distance(segment.a, segment.b);
    if (length < EPS) return 0;
    return ((point.u - segment.a.u) * (segment.b.u - segment.a.u) + (point.r - segment.a.r) * (segment.b.r - segment.a.r)) / (length * length);
  }
  const sweep = wheelArcSweep(segment);
  const start = Math.atan2(segment.a.r - segment.c.r, segment.a.u - segment.c.u);
  let turn = Math.atan2(point.r - segment.c.r, point.u - segment.c.u) - start;
  // Towards the arc's own direction, then the shorter way round for a point just before its start.
  while (turn > Math.PI) turn -= 2 * Math.PI;
  while (turn < -Math.PI) turn += 2 * Math.PI;
  return Math.abs(sweep) < EPS ? 0 : turn / sweep;
}

export type WheelFillet = { first: WheelSegment; arc: WheelSegment; second: WheelSegment; from: number; to: number };

/**
 * The corner between two segments that follow each other, rounded with the radius asked for: the first segment up to
 * the arc, the arc, and the second segment from it. `from` and `to` say how much of each segment is left (a share of its
 * length, 0 to 1). `inside` is the side the arc's centre lies on: -1 to the right of the direction of travel (a corner
 * that turns clockwise), 1 to the left. Null when no such arc touches both.
 */
export function wheelFillet(first: WheelSegment, second: WheelSegment, radius: number, inside: 1 | -1): WheelFillet | null {
  if (!(radius > 1e-6)) return null;
  const moved1 = wheelOffsetSegment(first, inside * radius);
  const moved2 = wheelOffsetSegment(second, inside * radius);
  if (!moved1 || !moved2) return null;
  const centre = nearest(carrierCrossings(carrierOf(moved1), carrierOf(moved2)), first.b);
  if (!centre) return null;
  const foot = (segment: WheelSegment): WheelPoint => {
    if (segment.kind === "line") {
      const t = wheelShareOf(segment, centre);
      return { u: segment.a.u + (segment.b.u - segment.a.u) * t, r: segment.a.r + (segment.b.r - segment.a.r) * t };
    }
    const apart = distance(centre, segment.c) || 1;
    return { u: segment.c.u + ((centre.u - segment.c.u) / apart) * segment.radius, r: segment.c.r + ((centre.r - segment.c.r) / apart) * segment.radius };
  };
  const [touch1, touch2] = [foot(first), foot(second)];
  const [from, to] = [wheelShareOf(first, touch1), wheelShareOf(second, touch2)];
  if (!(from > 1e-6 && from <= 1 + 1e-9 && to >= -1e-9 && to < 1 - 1e-6)) return null;
  return {
    first: segmentPart(first, 0, Math.min(1, from)),
    arc: wheelArc(touch1, touch2, centre, inside === 1),
    second: segmentPart(second, Math.max(0, to), 1),
    from: Math.min(1, from),
    to: Math.max(0, to),
  };
}

/**
 * The largest radius, up to `wanted`, with which the corner between two segments can be rounded while the first keeps
 * at least the share `keepFirst` of its length and the second at most loses the share `takeSecond` of its own.
 */
export function wheelLargestFillet(first: WheelSegment, second: WheelSegment, wanted: number, inside: 1 | -1, keepFirst: number, takeSecond: number): WheelFillet | null {
  const fits = (radius: number) => {
    const made = wheelFillet(first, second, radius, inside);
    return made && made.from >= keepFirst - 1e-9 && made.to <= takeSecond + 1e-9 ? made : null;
  };
  const whole = fits(wanted);
  if (whole) return whole;
  let low = 0;
  let high = wanted;
  let best: WheelFillet | null = null;
  for (let step = 0; step < 40; step += 1) {
    const middle = (low + high) / 2;
    const made = fits(middle);
    if (made) {
      best = made;
      low = middle;
    } else high = middle;
  }
  return best;
}

/** How far a chord may lie off its arc, in millimetres. */
export const WHEEL_CHORD_ERROR = 0.02;
/** The most flat steps a mesh is turned round the axle in. */
export const WHEEL_TURN_STEPS = 256;

/** Into how many straight pieces an arc is cut so that no chord lies further off it than `tolerance`. */
export function wheelArcSteps(radius: number, sweep: number, tolerance = WHEEL_CHORD_ERROR): number {
  const step = 2 * Math.acos(Math.max(0, Math.min(1, 1 - tolerance / Math.max(radius, tolerance))));
  return Math.max(1, Math.min(96, Math.ceil(Math.abs(sweep) / Math.max(step, 0.02))));
}

/** The corners of a chain drawn with straight pieces, the start of the first segment included. */
export function wheelChainPoints(chain: readonly WheelSegment[], tolerance = WHEEL_CHORD_ERROR): WheelPoint[] {
  const out: WheelPoint[] = [];
  chain.forEach((segment, index) => {
    if (index === 0) out.push(segment.a);
    if (segment.kind === "line") {
      out.push(segment.b);
      return;
    }
    const steps = wheelArcSteps(segment.radius, wheelArcSweep(segment), tolerance);
    for (let step = 1; step <= steps; step += 1) out.push(step === steps ? segment.b : wheelSegmentPoint(segment, step / steps));
  });
  return out;
}

/** The middle of an arc, the third point the exact kernel draws it through. */
export function wheelArcMiddle(arc: WheelArc): WheelPoint {
  return wheelSegmentPoint(arc, 0.5);
}

/** A closed outline from chains that follow each other: gaps between them are closed with straight lines. */
export function wheelClosedLoop(parts: readonly (readonly WheelSegment[])[]): WheelSegment[] {
  const out: WheelSegment[] = [];
  const add = (segment: WheelSegment) => {
    if (wheelSegmentLength(segment) < 1e-7) return;
    const last = out[out.length - 1];
    if (last && distance(last.b, segment.a) > 1e-7) out.push(wheelLine(last.b, segment.a));
    out.push(segment);
  };
  parts.forEach((part) => part.forEach(add));
  if (out.length && distance(out[out.length - 1].b, out[0].a) > 1e-7) out.push(wheelLine(out[out.length - 1].b, out[0].a));
  return out;
}

/** The area inside a closed outline, positive when it runs counter-clockwise. */
export function wheelLoopArea(loop: readonly WheelSegment[]): number {
  const points = wheelChainPoints(loop, 0.005);
  let twice = 0;
  for (let index = 0; index + 1 < points.length; index += 1) twice += points[index].u * points[index + 1].r - points[index + 1].u * points[index].r;
  return twice / 2;
}

/** How far along a chain, from its start, the chain's nearest point to `point` lies. */
export function wheelChainPlace(chain: readonly WheelSegment[], point: WheelPoint): number {
  let best = Infinity;
  let place = 0;
  let along = 0;
  for (const segment of chain) {
    const length = wheelSegmentLength(segment);
    const t = Math.min(1, Math.max(0, wheelShareOf(segment, point)));
    const apart = distance(wheelSegmentPoint(segment, t), point);
    if (apart < best - 1e-12) {
      best = apart;
      place = along + t * length;
    }
    along += length;
  }
  return place;
}

/**
 * How far a point lies from a chain: positive on its left side (the outside of an outline that runs clockwise),
 * negative on its right.
 */
export function wheelChainDistance(chain: readonly WheelSegment[], point: WheelPoint): number {
  let best = Infinity;
  let signed = 0;
  for (const segment of chain) {
    const t = Math.min(1, Math.max(0, wheelShareOf(segment, point)));
    const foot = wheelSegmentPoint(segment, t);
    const apart = distance(foot, point);
    if (apart < best - 1e-12) {
      best = apart;
      const left = wheelLeft(wheelSegmentTangent(segment, t));
      signed = (point.u - foot.u) * left.u + (point.r - foot.r) * left.r >= 0 ? apart : -apart;
    }
  }
  return signed;
}
