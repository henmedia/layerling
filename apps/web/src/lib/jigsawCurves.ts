/**
 * The cut lines of a jigsaw puzzle: lines and round arcs only, so a CAD body cut along them gets planes and cylinders
 * for its walls and not a curve per piece. An edge between two corners of the grid is a shoulder, a neck, a head and
 * the way back, each running into the next without a corner: the head is wider than the neck, so two pieces hold in the
 * plane they lie in, and nothing on a tab is pointed.
 *
 * Everything lies in the plane of the plate, in millimetres. A path runs from its first point to its last; the side to
 * its left is the one a positive offset goes to.
 */

export type JigsawPoint = [number, number];

/** A piece of a cut line from `a` to `b`: straight, or round `c`, counterclockwise or not. */
export type JigsawSegment =
  | { kind: "line"; a: JigsawPoint; b: JigsawPoint }
  | { kind: "arc"; a: JigsawPoint; b: JigsawPoint; c: JigsawPoint; r: number; ccw: boolean; steps: number };

export type JigsawTabShape = "round" | "wide" | "angular";
export const JIGSAW_TAB_SHAPES: readonly JigsawTabShape[] = ["round", "wide", "angular"];

/** How far a chord of the drawn mesh may lie off its arc, in mm, and the widest angle one chord spans. */
const CHORD_ERROR = 0.012;
const CHORD_ANGLE = Math.PI / 15;
const TWO_PI = 2 * Math.PI;

const sub = (a: JigsawPoint, b: JigsawPoint): JigsawPoint => [a[0] - b[0], a[1] - b[1]];
const along = (a: JigsawPoint, d: JigsawPoint, t: number): JigsawPoint => [a[0] + d[0] * t, a[1] + d[1] * t];
const dot = (a: JigsawPoint, b: JigsawPoint) => a[0] * b[0] + a[1] * b[1];
const cross = (a: JigsawPoint, b: JigsawPoint) => a[0] * b[1] - a[1] * b[0];
const length = (a: JigsawPoint) => Math.hypot(a[0], a[1]);
const leftOf = (d: JigsawPoint): JigsawPoint => [-d[1], d[0]];

function unit(a: JigsawPoint): JigsawPoint {
  const size = length(a) || 1;
  return [a[0] / size, a[1] / size];
}

/** How far an arc turns from its start to its end, in radians, always positive and at most a full turn. */
export function arcSweep(segment: Extract<JigsawSegment, { kind: "arc" }>) {
  const from = Math.atan2(segment.a[1] - segment.c[1], segment.a[0] - segment.c[0]);
  const to = Math.atan2(segment.b[1] - segment.c[1], segment.b[0] - segment.c[0]);
  const turn = segment.ccw ? to - from : from - to;
  return ((turn % TWO_PI) + TWO_PI) % TWO_PI;
}

export function arcPoint(segment: Extract<JigsawSegment, { kind: "arc" }>, share: number): JigsawPoint {
  const from = Math.atan2(segment.a[1] - segment.c[1], segment.a[0] - segment.c[0]);
  const angle = from + (segment.ccw ? 1 : -1) * arcSweep(segment) * share;
  return [segment.c[0] + segment.r * Math.cos(angle), segment.c[1] + segment.r * Math.sin(angle)];
}

function arc(a: JigsawPoint, b: JigsawPoint, c: JigsawPoint, r: number, ccw: boolean): JigsawSegment {
  const made: Extract<JigsawSegment, { kind: "arc" }> = { kind: "arc", a, b, c, r, ccw, steps: 1 };
  const angle = Math.min(CHORD_ANGLE, 2 * Math.acos(Math.max(0, 1 - CHORD_ERROR / Math.max(r, CHORD_ERROR))));
  made.steps = Math.max(1, Math.ceil(arcSweep(made) / angle - 1e-9));
  return made;
}

export function segmentLength(segment: JigsawSegment) {
  return segment.kind === "line" ? length(sub(segment.b, segment.a)) : segment.r * arcSweep(segment);
}

/** The way a path runs at the start or the end of one of its segments. */
export function segmentDirection(segment: JigsawSegment, atEnd: boolean): JigsawPoint {
  if (segment.kind === "line") return unit(sub(segment.b, segment.a));
  const out = unit(sub(atEnd ? segment.b : segment.a, segment.c));
  return segment.ccw ? leftOf(out) : [out[1], -out[0]];
}

export function reversedPath(path: readonly JigsawSegment[]): JigsawSegment[] {
  return [...path].reverse().map((segment) => (segment.kind === "line"
    ? { kind: "line", a: segment.b, b: segment.a }
    : { ...segment, a: segment.b, b: segment.a, ccw: !segment.ccw }));
}

/** The corners of a path as it is drawn and cut: the chords of its arcs, the first point included. */
export function pathPoints(path: readonly JigsawSegment[]): JigsawPoint[] {
  const points: JigsawPoint[] = path.length ? [path[0].a] : [];
  for (const segment of path) {
    if (segment.kind === "arc") for (let step = 1; step < segment.steps; step += 1) points.push(arcPoint(segment, step / segment.steps));
    points.push(segment.b);
  }
  return points;
}

/** A tab on an edge: where its neck stands along the edge, how wide its head is, to which side it goes, and how far the head leans. */
export type JigsawTab = { at: number; width: number; side: 1 | -1; lean: number };

/** A tab's measures in shares of its head's width: neck, the round into the neck, the head's corner circles and how far apart they lie, and its height where the shape sets it. */
const TAB_MEASURES: Record<JigsawTabShape, { neck: number; foot: number; corner: number; apart: number; crown: number | null; rise: number }> = {
  // One circle on a neck.
  round: { neck: 0.56, foot: 0.17, corner: 0.5, apart: 0, crown: null, rise: 0 },
  // Two circles under a flat crown, as on many cardboard puzzles.
  wide: { neck: 0.5, foot: 0.15, corner: 0.33, apart: 0.17, crown: 0.24, rise: 0 },
  // Straight flanks and a flat top with round corners, as on puzzle mats for children.
  angular: { neck: 0.6, foot: 0.12, corner: 0.15, apart: 0.35, crown: null, rise: 0.5 },
};

/** The neck's width of a tab whose head is `width` wide. */
export function jigsawNeckWidth(shape: JigsawTabShape, width: number) {
  return TAB_MEASURES[shape].neck * width;
}

/** How far the head reaches over the edge of its neck once the play is taken off both: what holds two pieces together. */
export function jigsawGrip(shape: JigsawTabShape, width: number, play: number) {
  return ((1 - TAB_MEASURES[shape].neck) * width) / 2 - play;
}

/** How high a tab stands over its edge. */
export function jigsawTabHeight(shape: JigsawTabShape, width: number) {
  const { corner, apart, crown } = TAB_MEASURES[shape];
  const centre = headCentre(shape, width, 0);
  if (crown === null) return centre + corner * width;
  return centre - crown * width + corner * width + Math.hypot(apart * width, crown * width);
}

/** How high the head's circles stand: as low as their necks let them, or as high as the shape has it. */
function headCentre(shape: JigsawTabShape, width: number, lean: number) {
  const { neck, foot, corner, apart, rise } = TAB_MEASURES[shape];
  const reach = (foot + corner) * width;
  const low = Math.max(...[-1, 1].map((side) => {
    const across = (neck / 2 + foot - apart) * width + side * lean;
    return foot * width + Math.sqrt(Math.max(0, reach * reach - across * across));
  }));
  return Math.max(low, rise * width);
}

/** The straight line that leaves one circle and runs into the other with the turn changing over: nothing where they touch. */
function crossTangent(from: JigsawPoint, fromRadius: number, to: JigsawPoint, toRadius: number): { leave: JigsawPoint; reach: JigsawPoint; far: boolean } {
  const between = sub(to, from);
  const gap = length(between);
  const both = fromRadius + toRadius;
  const angle = Math.atan2(between[1], between[0]) + Math.asin(Math.min(1, both / gap));
  const left = leftOf([Math.cos(angle), Math.sin(angle)]);
  return { leave: along(from, left, -fromRadius), reach: along(to, left, toRadius), far: gap - both > 1e-7 };
}

/**
 * The shoulder from an edge's corner to the round that leads into the neck. With a bow it leaves the corner that many
 * radians away from the tab and comes round in one wide arc, as the edges of a sawn puzzle do; without, it runs straight.
 */
function shoulder(foot: JigsawPoint, radius: number, bow: number): { path: JigsawSegment[]; end: JigsawPoint } {
  const straight: JigsawPoint = [foot[0], foot[1] - radius];
  const line = { path: [{ kind: "line" as const, a: [0, 0] as JigsawPoint, b: straight }], end: straight };
  if (bow < 1e-3) return line;
  const normal: JigsawPoint = [Math.sin(bow), Math.cos(bow)];
  const reach = 2 * (dot(normal, foot) - radius);
  if (reach <= 1e-6) return line;
  const wide = (dot(foot, foot) - radius * radius) / reach;
  if (!(wide > 2 * radius) || wide > 1e5) return line;
  const centre: JigsawPoint = [normal[0] * wide, normal[1] * wide];
  const end = along(centre, unit(sub(foot, centre)), wide);
  return { path: [arc([0, 0], end, centre, wide, true)], end };
}

/** A path mirrored at the upright line through x = `at`, run through the other way, so it still goes from left to right. */
function mirroredPath(path: readonly JigsawSegment[], at: number): JigsawSegment[] {
  const flip = (p: JigsawPoint): JigsawPoint => [2 * at - p[0], p[1]];
  return reversedPath(path).map((segment) => (segment.kind === "line"
    ? { kind: "line", a: flip(segment.a), b: flip(segment.b) }
    : { ...segment, a: flip(segment.a), b: flip(segment.b), c: flip(segment.c), ccw: !segment.ccw }));
}

/**
 * An edge from one corner to the other with a tab on it, or a plain one, slightly bowed. `bows` are the angles at the two
 * corners. The first and last index of the segments that make the tab come along: neck, head and neck.
 */
export function jigsawEdge(from: JigsawPoint, to: JigsawPoint, tab: JigsawTab | null, shape: JigsawTabShape, bows: readonly [number, number]): { path: JigsawSegment[]; tab: [number, number] | null } {
  const span = length(sub(to, from));
  const direction = unit(sub(to, from));
  if (!tab) return { path: [{ kind: "line", a: from, b: to }], tab: null };
  const { neck, foot, corner, apart, crown } = TAB_MEASURES[shape];
  const w = tab.width;
  const footRadius = foot * w;
  const cornerRadius = corner * w;
  const lean = tab.lean;
  const height = headCentre(shape, w, lean);
  const half = (neck / 2) * w + footRadius;
  // Drawn upright, from (0, 0) to (span, 0) with the tab up; the right half is the left half of the mirrored edge.
  const side = (at: number, headAt: number, bow: number) => {
    const footCentre: JigsawPoint = [at - half, footRadius];
    const start = shoulder(footCentre, footRadius, bow);
    const headCorner: JigsawPoint = [headAt - apart * w, height];
    const across = crossTangent(footCentre, footRadius, headCorner, cornerRadius);
    const path = [...start.path, arc(start.end, across.leave, footCentre, footRadius, true)];
    if (across.far) path.push({ kind: "line", a: across.leave, b: across.reach });
    return { path, shoulders: start.path.length, end: across.far ? across.reach : across.leave, corner: headCorner };
  };
  const leftHalf = side(tab.at, tab.at + lean, bows[0]);
  const rightHalf = side(span - tab.at, span - tab.at - lean, bows[1]);
  const right = mirroredPath(rightHalf.path, span / 2);
  const rightEnd: JigsawPoint = [span - rightHalf.end[0], rightHalf.end[1]];
  const rightCorner: JigsawPoint = [span - rightHalf.corner[0], rightHalf.corner[1]];
  const head: JigsawSegment[] = [];
  if (apart === 0) {
    head.push(arc(leftHalf.end, rightEnd, leftHalf.corner, cornerRadius, false));
  } else if (crown === null) {
    const topLeft: JigsawPoint = [leftHalf.corner[0], height + cornerRadius];
    const topRight: JigsawPoint = [rightCorner[0], height + cornerRadius];
    head.push(arc(leftHalf.end, topLeft, leftHalf.corner, cornerRadius, false), { kind: "line", a: topLeft, b: topRight }, arc(topRight, rightEnd, rightCorner, cornerRadius, false));
  } else {
    // The crown: one wide arc that runs into both corner circles from outside.
    const centre: JigsawPoint = [(leftHalf.corner[0] + rightCorner[0]) / 2, height - crown * w];
    const radius = cornerRadius + length(sub(leftHalf.corner, centre));
    const topLeft = along(centre, unit(sub(leftHalf.corner, centre)), radius);
    const topRight = along(centre, unit(sub(rightCorner, centre)), radius);
    head.push(arc(leftHalf.end, topLeft, leftHalf.corner, cornerRadius, false), arc(topLeft, topRight, centre, radius, false), arc(topRight, rightEnd, rightCorner, cornerRadius, false));
  }
  const upright = [...leftHalf.path, ...head, ...right];
  const across = leftOf(direction);
  const place = (p: JigsawPoint): JigsawPoint => along(along(from, direction, p[0]), across, p[1] * tab.side);
  const path = upright.map((segment): JigsawSegment => (segment.kind === "line"
    ? { kind: "line", a: place(segment.a), b: place(segment.b) }
    : { ...segment, a: place(segment.a), b: place(segment.b), c: place(segment.c), ccw: tab.side === 1 ? segment.ccw : !segment.ccw }));
  // The corners themselves, not what the turn made of them, so that edges that meet there meet exactly.
  path[0].a = from;
  path[path.length - 1].b = to;
  return { path, tab: [leftHalf.shoulders, path.length - 1 - rightHalf.shoulders] };
}

function shifted(segment: JigsawSegment, by: number): JigsawSegment {
  if (segment.kind === "line") {
    const normal = leftOf(unit(sub(segment.b, segment.a)));
    return { kind: "line", a: along(segment.a, normal, by), b: along(segment.b, normal, by) };
  }
  // The centre of a counterclockwise arc lies to its left, so the arc gets smaller that way.
  const r = segment.ccw ? segment.r - by : segment.r + by;
  const scaled = (p: JigsawPoint) => along(segment.c, sub(p, segment.c), r / segment.r);
  return { ...segment, a: scaled(segment.a), b: scaled(segment.b), r };
}

/** The point near `guess` that lies on both lines or circles. */
function meeting(first: JigsawSegment, second: JigsawSegment, guess: JigsawPoint): JigsawPoint | null {
  const off = (segment: JigsawSegment, p: JigsawPoint): { value: number; slope: JigsawPoint } => {
    if (segment.kind === "line") {
      const normal = leftOf(unit(sub(segment.b, segment.a)));
      return { value: dot(sub(p, segment.a), normal), slope: normal };
    }
    const out = sub(p, segment.c);
    return { value: length(out) - segment.r, slope: unit(out) };
  };
  let p = guess;
  for (let step = 0; step < 30; step += 1) {
    const one = off(first, p);
    const two = off(second, p);
    if (Math.abs(one.value) < 1e-11 && Math.abs(two.value) < 1e-11) return p;
    const turn = cross(one.slope, two.slope);
    if (Math.abs(turn) < 1e-9) return null;
    p = [p[0] - (one.value * two.slope[1] - two.value * one.slope[1]) / turn, p[1] - (two.value * one.slope[0] - one.value * two.slope[0]) / turn];
  }
  const missed = Math.max(Math.abs(off(first, p).value), Math.abs(off(second, p).value));
  return missed < 1e-8 ? p : null;
}

/** An arc through a new start and end a hair off its circle, its middle kept. */
function arcThrough(segment: Extract<JigsawSegment, { kind: "arc" }>, a: JigsawPoint, b: JigsawPoint): JigsawSegment {
  const middle = arcPoint(segment, 0.5);
  const one = sub(middle, a);
  const two = sub(b, a);
  const turn = 2 * cross(one, two);
  if (Math.abs(turn) < 1e-9) return { kind: "line", a, b };
  const c: JigsawPoint = [a[0] + (two[1] * dot(one, one) - one[1] * dot(two, two)) / turn, a[1] + (one[0] * dot(two, two) - two[0] * dot(one, one)) / turn];
  return { ...segment, a, b, c, r: length(sub(a, c)) };
}

const moved = (segment: JigsawSegment, a: JigsawPoint, b: JigsawPoint): JigsawSegment => (segment.kind === "line" ? { ...segment, a, b } : { ...segment, a, b });

/** Turns this small count as none: the two ends are drawn together. */
const STRAIGHT_TURN = 0.004;

/**
 * A closed loop moved to its left by `by`: the outline of a piece, `by` inside the middle of its cuts. Where two edges
 * meet at a corner the moved ones are cut off or drawn out to the point they share; where an edge ends and the loop goes
 * back along its other side, a short line closes the end. Null where a segment is too small to move that far.
 */
export function offsetLoop(loop: readonly JigsawSegment[], by: number): JigsawSegment[] | null {
  const result: JigsawSegment[] = [];
  const made = loop.map((segment) => shifted(segment, by));
  if (made.some((segment) => segment.kind === "arc" && !(segment.r > 1e-3))) return null;
  const starts = made.map((segment) => segment.a);
  const ends = made.map((segment) => segment.b);
  const caps = new Map<number, JigsawSegment>();
  const drawn = new Set<number>();
  for (let index = 0; index < loop.length; index += 1) {
    const next = (index + 1) % loop.length;
    const before = segmentDirection(loop[index], true);
    const after = segmentDirection(loop[next], false);
    const turn = Math.atan2(cross(before, after), dot(before, after));
    if (Math.abs(turn) < STRAIGHT_TURN) {
      const middle: JigsawPoint = [(ends[index][0] + starts[next][0]) / 2, (ends[index][1] + starts[next][1]) / 2];
      if (Math.abs(turn) > 1e-9) {
        drawn.add(index);
        drawn.add(next);
      }
      ends[index] = middle;
      starts[next] = middle;
      continue;
    }
    if (Math.abs(turn) > 2.8) {
      caps.set(index, { kind: "line", a: ends[index], b: starts[next] });
      continue;
    }
    const normals: JigsawPoint = [leftOf(before)[0] + leftOf(after)[0], leftOf(before)[1] + leftOf(after)[1]];
    const guess = along(loop[index].b, normals, by / (1 + dot(before, after)));
    const shared = meeting(made[index], made[next], guess);
    if (!shared || length(sub(shared, guess)) > 4 * Math.abs(by) + 1e-6) return null;
    ends[index] = shared;
    starts[next] = shared;
  }
  for (let index = 0; index < loop.length; index += 1) {
    const segment = made[index];
    const trimmed = drawn.has(index) && segment.kind === "arc" ? arcThrough(segment, starts[index], ends[index]) : moved(segment, starts[index], ends[index]);
    // Cut off at both ends past its own length, a segment would run backwards.
    if (trimmed.kind === "line") {
      if (dot(sub(trimmed.b, trimmed.a), segmentDirection(loop[index], false)) <= 0) return null;
    } else if (segment.kind === "arc" && arcSweep(trimmed) > arcSweep(segment) + 1) {
      return null;
    }
    result.push(trimmed);
    const cap = caps.get(index);
    if (cap) result.push(cap);
  }
  return result;
}

/** Twice the area a closed list of points goes round, positive counterclockwise. */
export function doubleArea(points: readonly JigsawPoint[]) {
  let sum = 0;
  points.forEach((p, index) => {
    const q = points[(index + 1) % points.length];
    sum += p[0] * q[1] - q[0] * p[1];
  });
  return sum;
}
