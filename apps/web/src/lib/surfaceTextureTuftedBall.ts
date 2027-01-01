/**
 * Tufting laid evenly on a body like a ball, an egg or a dome: cushions of about one size and never drawn narrow towards
 * the top, where those round an axis run together.
 *
 * How: the body's surface is thought blown up into a ball, its heights moved up and down so that angles change as little as
 * they can (an egg keeps its squares square; only their size changes a little). The ball is divided like a cube blown up round, into six
 * charts for squares and diamonds, or like a football into the twenty triangles of an icosahedron for hexagons. In each
 * chart lies the flat lattice of surfaceTextureTufted.ts. Two charts are mirror images over the edge they share, and so is
 * the lattice, so the cushions run on across it. Where three squares meet at a cube's corner three seams do, and the
 * icosahedron's corners are five-sided cushions.
 *
 * Millimetres; `x`, `y` across the body's axis and `z` along it, from a middle inside it.
 */

export type TuftBallKind = "cube" | "football";

/** Where a place of a lattice lies from the point asked about: that point right of and above it, mm, and a number of its own for the place. */
export type TuftBallOffset = { du: number; dv: number; i: number; j: number };

export type TuftBall = {
  kind: TuftBallKind;
  charts: number;
  /** A cushion's width, mm on the average, and how many go along a chart's side. */
  W: number;
  count: number;
  /** How much narrower than `W` the smallest cushion is, as a share: what has to fit on every one goes by it. */
  least: number;
  /** How much wider the largest cushion is than the smallest, and how much longer than wide the most drawn one. */
  uneven: number;
  stretch: number;
  /** The charts in groups of some that do not touch: what is cut in one does not reach another of its group. */
  apart: number[][];
  /** The planes through the middle the charts meet in, by their normals. */
  planes: number[][];
  /** Take the point asked about next. */
  aim: (x: number, y: number, z: number) => void;
  /** The chart it lies in. */
  chart: () => number;
  /** Where it lies in the plane of `chart`, which may be another than its own close by. */
  place: (chart: number) => [number, number];
  /** How far it lies beside a plane, mm. */
  beside: (plane: number) => number;
  /** How large the cushions are there, for the mean. */
  size: () => number;
  /** How far inside the tufting's ends it lies, mm (Infinity: it has none). */
  within: () => number;
  /** The same for a place (u, v) of the lattice of `chart`. */
  withinAt: (chart: number, u: number, v: number) => number;
  /** From a place (u, v) of the lattice of `chart` to the point asked about. */
  from: (chart: number, u: number, v: number) => TuftBallOffset;
};

export type TuftBallBody = {
  /** The body's triangles as [x, y, z] of their corners, nine numbers each, from its axis. */
  triangles: Float64Array;
  /** Which of them get the pattern. */
  kept: ArrayLike<number>;
  /** How far up it starts and ends, and which of these heights is widest. */
  bottom: number;
  top: number;
  widest: number;
  /** Between which heights the pattern goes (a height band); -Infinity and Infinity for none. */
  low: number;
  high: number;
  /** The way the front looks, as an angle round the axis. */
  front: number;
  /** How far short of a smooth top and bottom it ends, mm. */
  shortTop: number;
  shortBottom: number;
};

/** In as many steps from the top to the bottom the body's outline is taken, and in as many parts round. */
const STEPS = 720;
const ROUND = 24;
/** A body counts as a ball's like when at no height one side of it lies more than this many times as far out as another. */
const OVAL_MOST = 1.3;
/** And when its surface looks away from the middle everywhere, within about 70 degrees. */
const FACING_LEAST = 0.35;
/** The largest cushion is at most this many times as wide as the smallest, and none is longer than wide by more than that. */
const UNEVEN_MOST = 3;
const STRETCH_MOST = 1.8;
/** Closer to a pole than this (radians) the outline is taken as level there, which it has to be. */
const POLE = 0.1;

const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);
const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: number[]) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** How far out the surface lies by the angle from the top, mm (the mean all round), and how uneven it is round at most; null where a ray meets none. */
function outline(P: Float64Array) {
  const far = new Float64Array(STEPS * ROUND);
  for (let t = 0; t < P.length; t += 9) {
    const turn = (k: number) => Math.acos(clamp(P[t + k * 3 + 2] / (Math.hypot(P[t + k * 3], P[t + k * 3 + 1], P[t + k * 3 + 2]) || 1), -1, 1));
    const a = turn(0), b = turn(1), c = turn(2);
    const spread = Math.hypot(P[t] - P[t + 3], P[t + 1] - P[t + 4], P[t + 2] - P[t + 5]) + Math.hypot(P[t] - P[t + 6], P[t + 1] - P[t + 7], P[t + 2] - P[t + 8]);
    const reach = Math.hypot(P[t], P[t + 1], P[t + 2]) || 1;
    const n = clamp(Math.ceil((Math.max(Math.max(a, b, c) - Math.min(a, b, c), spread / reach) / Math.PI) * 180) + 1, 2, 90);
    for (let i = 0; i <= n; i += 1) {
      for (let j = 0; j <= n - i; j += 1) {
        const p = i / n, q = j / n, r = 1 - p - q;
        const x = p * P[t] + q * P[t + 3] + r * P[t + 6], y = p * P[t + 1] + q * P[t + 4] + r * P[t + 7], z = p * P[t + 2] + q * P[t + 5] + r * P[t + 8];
        const l = Math.hypot(x, y, z);
        if (!(l > 0)) return null;
        const k = clamp(Math.floor((Math.acos(clamp(z / l, -1, 1)) / Math.PI) * STEPS), 0, STEPS - 1);
        const m = ((Math.floor((Math.atan2(y, x) / (2 * Math.PI)) * ROUND) % ROUND) + ROUND) % ROUND;
        far[k * ROUND + m] = Math.max(far[k * ROUND + m], l);
      }
    }
  }
  const out = new Float64Array(STEPS);
  let oval = 1;
  for (let k = 0; k < STEPS; k += 1) {
    let sum = 0, count = 0, lo = Infinity, hi = 0;
    for (let m = 0; m < ROUND; m += 1) {
      const l = far[k * ROUND + m];
      if (!l) continue;
      sum += l;
      count += 1;
      lo = Math.min(lo, l);
      hi = Math.max(hi, l);
    }
    out[k] = count ? sum / count : 0;
    if (count > ROUND / 2) oval = Math.max(oval, hi / lo);
  }
  // Steps no point fell in take what lies between their neighbours.
  const known = Array.from(out.keys()).filter((k) => out[k] > 0);
  if (known.length < 8) return null;
  for (let k = 0, at = 0; k < STEPS; k += 1) {
    while (at < known.length - 1 && known[at + 1] <= k) at += 1;
    const lo = known[at], hi = known[Math.min(known.length - 1, at + (k >= lo ? 1 : 0))];
    if (!out[k]) out[k] = hi > lo ? out[lo] + ((k - lo) / (hi - lo)) * (out[hi] - out[lo]) : out[lo];
  }
  // A body of flat faces has small steps in its outline that are not its shape.
  const smooth = Float64Array.from(out, (_, k) => {
    let sum = 0, count = 0;
    for (let d = -6; d <= 6; d += 1) {
      const at = k + d;
      sum += out[at < 0 ? -1 - at : at >= STEPS ? 2 * STEPS - 1 - at : at];
      count += 1;
    }
    return sum / count;
  });
  return { radius: smooth, oval };
}

/** A cube's squares blown up are narrowest at its corners, and this much there. */
const CUBE_LEAST = 0.9;

/** Evens out the cells of a football's triangle: its middle is nearer to the ball's than its corners are. */
const EVEN_OUT = -0.3;
const evened = (x: number) => x * (1 - EVEN_OUT * x);

/** The six faces of a cube: the way each looks, and its two sides. */
function cubeCharts(front: number) {
  const ahead = [Math.cos(front), Math.sin(front), 0], beside = [-Math.sin(front), Math.cos(front), 0], up = [0, 0, 1];
  const less = (a: number[]) => a.map((x) => -x);
  const faces = [[ahead, beside, up], [beside, less(ahead), up], [less(ahead), less(beside), up], [less(beside), ahead, up], [up, beside, less(ahead)], [less(up), beside, ahead]];
  const planes: number[][] = [];
  const ways = [ahead, beside, up];
  for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) for (const way of [1, -1]) planes.push(unit(ways[p].map((x, k) => x + way * ways[q][k])));
  return { faces, planes };
}

/** The twenty triangles of an icosahedron with a corner at the top, each by its corners. */
function footballCharts(front: number) {
  const z = 1 / Math.sqrt(5), r = 2 / Math.sqrt(5);
  const ring = (k: number, low: boolean) => {
    const a = front + ((2 * k + (low ? 1 : 0)) * Math.PI) / 5;
    return [r * Math.cos(a), r * Math.sin(a), low ? -z : z];
  };
  const faces: number[][][] = [];
  for (let k = 0; k < 5; k += 1) {
    const a = ring(k, false), b = ring(k + 1, false), c = ring(k, true), d = ring(k + 1, true);
    faces.push([a, b, [0, 0, 1]], [c, b, a], [c, d, b], [d, c, [0, 0, -1]]);
  }
  const planes: number[][] = [];
  for (const [a, b, c] of faces) {
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const n = unit(cross(p, q));
      if (!planes.some((known) => Math.abs(dot(known, n)) > 1 - 1e-9)) planes.push(n);
    }
  }
  return { faces, planes };
}

/** Shares of a body's height the middle is kept off its ends. */
const MIDDLE_OFF = 0.02;
/** The best way to move the heights is looked for in strides of so many steps. */
const STRIDE = 8;
/** So much of its surface, as a share, may look another way: a hole through it, a foot. */
const ASIDE_MOST = 0.04;

/** Whether a triangle lies on a flat rim at height `at`, a cup's or a vase's: cushions end before it. Null where there is none, or the flat face closes the body. */
function rimAt(P: Float64Array, at: number) {
  const on = (t: number) => [2, 5, 8].every((k) => Math.abs(P[t + k] - at) < 1e-3);
  let any = false;
  for (let t = 0; t < P.length; t += 9) {
    if (!on(t)) continue;
    any = true;
    const turn = [0, 3, 6].map((k) => Math.sign(P[t + k] * P[t + ((k + 3) % 9) + 1] - P[t + ((k + 3) % 9)] * P[t + k + 1]));
    if (turn.every((x) => x >= 0) || turn.every((x) => x <= 0)) return null;
  }
  return any ? on : null;
}

/** The body seen from a middle `z` up its axis, blown up into a ball (see the top); null where it is not like one. */
function blownUp(body: TuftBallBody, z: number) {
  const P = Float64Array.from(body.triangles, (x, k) => (k % 3 === 2 ? x - z : x));
  const line = outline(P);
  if (!line || line.oval > OVAL_MOST) return null;
  const step = Math.PI / STEPS;
  // From where to where the pattern goes, seen on the faces that look outwards (a cup's floor does not close it at the top),
  // or where there are none of those, on the ones that look inwards.
  const ends = [[Math.PI, 0], [Math.PI, 0]];
  const rims = [rimAt(P, body.bottom - z), rimAt(P, body.top - z)];
  let area = 0, aside = 0, outside = 0;
  for (let t = 0; t < P.length; t += 9) {
    if (!body.kept[t / 9] || rims.some((rim) => rim?.(t))) continue;
    const a = [P[t], P[t + 1], P[t + 2]], b = [P[t + 3], P[t + 4], P[t + 5]], c = [P[t + 6], P[t + 7], P[t + 8]];
    const n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
    const size = Math.hypot(n[0], n[1], n[2]);
    const middle = [a[0] + b[0] + c[0], a[1] + b[1] + c[1], a[2] + b[2] + c[2]];
    if (size < 1e-9) continue;
    area += size / 2;
    const facing = dot(n, middle) / (size * Math.hypot(middle[0], middle[1], middle[2]) || 1);
    if (Math.abs(facing) < FACING_LEAST) aside += size / 2;
    if (facing > 0) outside += size / 2;
    const end = ends[facing > 0 ? 0 : 1];
    for (const p of [a, b, c]) {
      const turn = Math.acos(clamp(p[2] / (Math.hypot(p[0], p[1], p[2]) || 1), -1, 1));
      end[0] = Math.min(end[0], turn);
      end[1] = Math.max(end[1], turn);
    }
  }
  const [first, last] = ends[outside > 0 ? 0 : 1];
  if (!(last > first) || aside > ASIDE_MOST * area) return null;

  // Per step down from the top: the way along the surface, and the height on the ball that keeps every angle.
  const R = line.radius;
  const along = new Float64Array(STEPS + 1), drift = new Float64Array(STEPS + 1);
  for (let k = 0; k < STEPS; k += 1) {
    const at = clamp(k, 1, STEPS - 2), turn = (k + 0.5) * step, flat = Math.min(1, turn / POLE, (Math.PI - turn) / POLE);
    const way = Math.hypot(1, (flat * (R[at + 1] - R[at - 1])) / (2 * step) / R[at]);
    along[k + 1] = along[k] + R[k] * way * step;
    drift[k + 1] = drift[k] + ((way - 1) / Math.sin(turn)) * step;
  }
  const radiusAt = (k: number) => (k === 0 ? R[0] : k === STEPS ? R[STEPS - 1] : (R[k - 1] + R[k]) / 2);
  let from = clamp(Math.round(first / step), 0, STEPS), to = clamp(Math.round(last / step), 0, STEPS);
  const heightAt = (k: number) => z + radiusAt(k) * Math.cos(k * step);
  while (from < to && heightAt(from) > body.high) from += 1;
  while (to > from && heightAt(to) < body.low) to -= 1;
  if (to - from < 2 * STRIDE) return null;
  // Round the axis the cushions are squeezed as the body narrows: laid on a ball they have to come out more alike.
  let narrowest = Infinity, widest = 0;
  for (let k = from; k <= to; k += 1) {
    const out = radiusAt(k) * Math.sin(k * step);
    narrowest = Math.min(narrowest, out);
    widest = Math.max(widest, out);
  }
  const middleDrift = drift[Math.round((from + to) / 2)];
  const scaled = (shift: number, bend: number, stride: number) => {
    const turns = new Float64Array(STEPS + 1), round = new Float64Array(STEPS + 1), long = new Float64Array(STEPS + 1);
    turns[STEPS] = Math.PI;
    for (let k = stride; k < STEPS; k += stride) {
      turns[k] = 2 * Math.atan(Math.tan((k * step) / 2) * Math.exp(bend * (drift[k] - middleDrift) + shift));
      round[k] = (radiusAt(k) * Math.sin(k * step)) / Math.sin(turns[k]);
    }
    for (let k = stride; k < STEPS; k += stride) long[k] = (along[k + stride] - along[k - stride]) / (turns[k + stride] - turns[k - stride]);
    round[0] = long[0] = round[stride];
    round[STEPS] = long[STEPS] = round[STEPS - stride];
    let lo = Infinity, hi = 0, stretch = 1;
    for (let k = Math.ceil(from / stride) * stride; k <= to; k += stride) {
      const size = Math.sqrt(round[k] * long[k]);
      lo = Math.min(lo, size);
      hi = Math.max(hi, size);
      stretch = Math.max(stretch, round[k] / long[k], long[k] / round[k]);
    }
    return { turns, round, long, lo, uneven: hi / lo, stretch };
  };
  // Moved as a whole up or down, so that its top and bottom come out as alike as they can; and the angles given up as far
  // as the cushions' sizes gain by it.
  let best = { shift: 0, bend: 1, miss: Infinity };
  for (let bend = 10; bend >= -10; bend -= 1) {
    for (const shift of Array.from({ length: 31 }, (_, k) => (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.1)) {
      const other = scaled(shift, bend / 10, STRIDE);
      const miss = other.uneven * other.stretch ** 1.5;
      if (miss < best.miss - 1e-3) best = { shift, bend: bend / 10, miss };
    }
  }
  const made = scaled(best.shift, best.bend, 1);
  if (!(made.uneven <= UNEVEN_MOST && made.stretch <= STRETCH_MOST) || made.uneven * made.stretch * narrowest > widest) return null;
  return { z, step, from, to, along, miss: best.miss, ...made };
}

/**
 * The lattice laid on a body, its cushions about `asked` mm wide; null for a body that is not like a ball: one with flat
 * sides, a waist or a long thin one.
 */
export function tuftBall(body: TuftBallBody, kind: TuftBallKind, asked: number): TuftBall | null {
  const high = body.top - body.bottom;
  const inner = (z: number) => clamp(z, body.bottom + MIDDLE_OFF * high, body.top - MIDDLE_OFF * high);
  // A dome is seen from its foot, an egg from where it is widest.
  let found: NonNullable<ReturnType<typeof blownUp>> | null = null;
  for (const z of [inner(body.widest), (body.bottom + body.top) / 2]) {
    const other = blownUp(body, z);
    if (other && (!found || other.miss < 0.98 * found.miss)) found = other;
  }
  if (!found) return null;
  const { z: middleZ, step, from, to, along, turns, round, long } = found;

  // As many cushions as its surface holds of the size asked for.
  let area = 0, share = 0;
  for (let k = from; k < to; k += 1) {
    const part = Math.cos(turns[k]) - Math.cos(turns[k + 1]);
    area += part * ((round[k] + round[k + 1]) / 2) * ((long[k] + long[k + 1]) / 2);
    share += part;
  }
  const mean = Math.sqrt(area / share);
  const whole = 4 * Math.PI * mean * mean;
  const cell = Math.sqrt(3) / 2;
  // A half ball ends at a seam, not in the middle of a row: an even number of squares from one side to the other.
  const halved = kind === "cube" && ((to < STEPS && Math.abs(turns[to] - Math.PI / 2) < 0.06) || (from > 0 && Math.abs(turns[from] - Math.PI / 2) < 0.06)) ? 2 : 1;
  const count = kind === "cube" ? halved * Math.max(1, Math.round(Math.sqrt(whole / 6) / asked / halved)) : Math.max(1, Math.round(Math.sqrt(Math.max(0, whole / (cell * asked * asked) - 2) / 10)));
  const W = kind === "cube" ? Math.sqrt(whole / 6) / count : Math.sqrt(whole / (cell * (10 * count * count + 2)));
  const side = W * count;

  const { faces, planes } = kind === "cube" ? cubeCharts(body.front) : footballCharts(body.front);
  // A football's triangles: what a way from the middle is made up of, by their three corners.
  const shares = kind === "cube" ? [] : faces.map(([a, b, c]) => {
    const whole3 = dot(a, cross(b, c));
    return [cross(b, c), cross(c, a), cross(a, b)].map((n) => n.map((x) => x / whole3));
  });

  const apart: number[][] = [];
  const middles = faces.map((corners) => (kind === "cube" ? corners[0] : unit(corners[0].map((x, k) => x + corners[1][k] + corners[2][k]))));
  // Two faces of a cube do not touch when they look opposite ways, two of an icosahedron's when they look more than a right angle apart.
  const touch = (f: number, g: number) => dot(middles[f], middles[g]) > (kind === "cube" ? -0.5 : -0.1);
  for (let f = 0; f < faces.length; f += 1) {
    const group = apart.find((known) => known.every((g) => !touch(f, g)));
    if (group) group.push(f);
    else apart.push([f]);
  }

  const way = [0, 0, 1];
  let here = 1, arc = 0;
  /** By the height on the ball: the scale there round and up, and the way along the surface from the top, mm. */
  const look = (turn: number): [number, number, number] => {
    let lo = 0, hi = STEPS;
    while (hi - lo > 1) {
      const middle = (lo + hi) >> 1;
      if (turns[middle] <= turn) lo = middle;
      else hi = middle;
    }
    const t = clamp((turn - turns[lo]) / (turns[hi] - turns[lo] || 1), 0, 1);
    const at = (list: Float64Array) => list[lo] + t * (list[hi] - list[lo]);
    return [at(round), at(long), at(along)];
  };
  const aim = (x: number, y: number, height: number) => {
    const z = height - middleZ;
    const across = Math.hypot(x, y);
    const turn = Math.atan2(across, z);
    const at = clamp(turn / step, 0, STEPS), k = Math.min(STEPS - 1, Math.floor(at)), t = at - k;
    const there = turns[k] + t * (turns[k + 1] - turns[k]);
    here = Math.sqrt((round[k] + t * (round[k + 1] - round[k])) * (long[k] + t * (long[k + 1] - long[k])));
    arc = along[k] + t * (along[k + 1] - along[k]);
    const s = across > 0 ? Math.sin(there) / across : 0;
    way[0] = x * s;
    way[1] = y * s;
    way[2] = Math.cos(there);
  };
  const placeOf = (d: ArrayLike<number>, chart: number): [number, number] => {
    if (kind === "cube") {
      const [n, a, b] = faces[chart];
      const ahead = dot(d, n), size = side / (Math.PI / 2);
      return [Math.atan2(dot(d, a), ahead) * size, Math.atan2(dot(d, b), ahead) * size];
    }
    const [a, b, c] = shares[chart];
    const p = dot(d, a), q = dot(d, b), r = dot(d, c), sum = p + q + r || 1;
    const ep = evened(p / sum), eq = evened(q / sum), er = evened(r / sum), all = ep + eq + er;
    return [(side * (eq + er / 2)) / all, (side * er * (Math.sqrt(3) / 2)) / all];
  };
  const chart = () => {
    let most = -Infinity, found = 0;
    for (let f = 0; f < faces.length; f += 1) {
      const value = kind === "cube" ? dot(way, faces[f][0]) : Math.min(dot(way, shares[f][0]), dot(way, shares[f][1]), dot(way, shares[f][2]));
      if (value > most + 1e-12) [most, found] = [value, f];
    }
    return found;
  };

  /** A place of a lattice on the ball: the way to it, to its right and up, the scale there round and up and how far inside the ends it is. */
  type Spot = { way: number[]; right: number[]; up: number[]; round: number; long: number; within: number; i: number; j: number };
  const spots = faces.map(() => new Map<number, Spot>());
  const ends: [number, number] = [
    from > 2 ? along[from] + body.shortTop : -Infinity,
    to < STEPS - 2 ? along[to] - body.shortBottom : Infinity,
  ];
  const inEnds = (at: number) => Math.min(at - ends[0], ends[1] - at);
  const spotAt = (f: number, u: number, v: number): Spot => {
    const key = Math.round(u * 50) * 2 ** 24 + Math.round(v * 50);
    const known = spots[f].get(key);
    if (known) return known;
    let d: number[];
    if (kind === "cube") {
      const size = side / (Math.PI / 2);
      const [n, a, b] = faces[f], p = Math.tan(clamp(u / size, -1.5, 1.5)), q = Math.tan(clamp(v / size, -1.5, 1.5));
      d = unit(n.map((x, k) => x + p * a[k] + q * b[k]));
    } else {
      // The way there is found by closing in on it: from the flat triangle's own place.
      const [a, b, c] = faces[f];
      const goal = [u, v];
      const r0 = v / (side * (Math.sqrt(3) / 2)), q0 = u / side - r0 / 2;
      let q = q0, r = r0;
      const at = (q1: number, r1: number) => a.map((x, k) => (1 - q1 - r1) * x + q1 * b[k] + r1 * c[k]);
      for (let pass = 0; pass < 12; pass += 1) {
        const [x, y] = placeOf(at(q, r), f);
        const ex = goal[0] - x, ey = goal[1] - y;
        if (Math.abs(ex) + Math.abs(ey) < 1e-9) break;
        const h = 1e-5;
        const [xq, yq] = placeOf(at(q + h, r), f), [xr, yr] = placeOf(at(q, r + h), f);
        const j00 = (xq - x) / h, j10 = (yq - y) / h, j01 = (xr - x) / h, j11 = (yr - y) / h;
        const det = j00 * j11 - j01 * j10 || 1;
        q += (ex * j11 - ey * j01) / det;
        r += (ey * j00 - ex * j10) / det;
      }
      d = unit(at(q, r));
    }
    // Up towards the top; at the top and bottom themselves, the front.
    const level = Math.hypot(d[0], d[1]);
    const right = level > 1e-6 ? [-d[1] / level, d[0] / level, 0] : [-Math.sin(body.front), Math.cos(body.front), 0];
    const [wide, tall, at] = look(Math.acos(clamp(d[2], -1, 1)));
    const spot = { way: d, right, up: cross(d, right), round: wide, long: tall, within: inEnds(at), i: Math.round(d[0] * 9973 + 0.3), j: Math.round(d[1] * 9973 + 0.3) + 31 * Math.round(d[2] * 9973 + 0.3) };
    spots[f].set(key, spot);
    return spot;
  };
  return {
    kind,
    charts: faces.length,
    W,
    count,
    least: (found.lo / mean) * (kind === "cube" ? CUBE_LEAST : 1),
    uneven: found.uneven,
    stretch: found.stretch,
    size: () => here / mean,
    apart,
    planes,
    aim,
    chart,
    place: (f) => placeOf(way, f),
    beside: (plane) => dot(way, planes[plane]) * here,
    within: () => inEnds(arc),
    withinAt: (f, u, v) => spotAt(f, u, v).within,
    from: (f, u, v) => {
      const spot = spotAt(f, u, v);
      return { du: dot(way, spot.right) * spot.round, dv: dot(way, spot.up) * spot.long, i: spot.i, j: spot.j };
    },
  };
}
