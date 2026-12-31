/**
 * Smoothing the borders between a body's painted colours (Discussion #3232): a border that runs in steps along the
 * triangles of a mesh, along the pixels of a picture or along a shaky line becomes a smooth one. The body's surface
 * stays as it is: only where the colours meet changes.
 *
 * - The borders are found on the painted mesh: the edges between two faces of different colours, joined to lines that
 *   run from one place where three colours meet (or the border ends) to the next, or round to themselves.
 * - Each line is smoothed in space as a springy rod would lie (a smoothing spline): waves shorter than the `strength`
 *   go, longer ones stay, and a line is not drawn together as plain averaging would, so a small spot keeps its size.
 *   A line shorter than the strength is smoothed by its own measure instead: a spot or a thin line does not vanish.
 * - What is meant stays: a place where three colours meet; a corner of the border that turns by `angle` degrees or
 *   more, found on the line with its steps evened out, so the steps themselves are no corners; and a border that runs
 *   along an edge of the body at least that sharp, or crosses one.
 * - The new line is then laid into the mesh: from corner to corner over the faces, each face it crosses divided where
 *   it enters and leaves, so the line consists of edges of the mesh and every new corner lies on the surface as it was.
 *   The faces between the old line and the new one take the colour of the side they are on now. A mesh that was closed
 *   stays closed, and no face is left without a colour or with two.
 * - A line that cannot be laid (the mesh is torn there) keeps its old course; the others are laid all the same.
 *
 * With `weight`, only where it says (the brush of the tool): the line moves by that share of its way.
 */

export type SmoothMesh = { positions: number[]; faces: number[]; colors: (string | null)[] };

export type PaintSmoothOptions = {
  /** Waves and steps of a border up to about this long, in mm, are evened out. */
  strength: number;
  /** A corner of a border that turns by this many degrees or more stays, and so does a border along an edge of the body that sharp. */
  angle: number;
  /** Where to smooth, 0 (not) to 1 (fully), for a point of the mesh; left out, everywhere. */
  weight?: ((x: number, y: number, z: number) => number) | null;
  /** At most this many faces are added; borders left over when it is reached keep their course. */
  maxNewFaces?: number;
  /** false leaves in the corners the mesh no longer needs once the lines are laid (for tests: every face then knows where it came from). */
  tidy?: boolean;
};

export type PaintSmoothResult = {
  mesh: SmoothMesh;
  /** For each face, the face of the mesh given that it is a part of; null once corners were taken out and faces grew together. */
  source: Int32Array | null;
  /** How much border was laid anew, in mm. */
  moved: number;
  /** Whether the limit of new faces was reached, so some borders kept their course. */
  limited: boolean;
};

/** A border's new course before it is laid: the lines to show in the view, as pairs of points (six numbers each). */
export type PaintSmoothLines = { lines: Float32Array; moved: number };

export const PAINT_SMOOTH_MIN_STRENGTH = 0.1;
export const PAINT_SMOOTH_MAX_STRENGTH = 50;
export const PAINT_SMOOTH_DEFAULT_STRENGTH = 2;
export const PAINT_SMOOTH_MIN_ANGLE = 5;
export const PAINT_SMOOTH_MAX_ANGLE = 180;
export const PAINT_SMOOTH_DEFAULT_ANGLE = 45;

/**
 * A wave as long as the strength, from one crest to the next, is brought down to about a tenth: the spline's half-way
 * length is this many times the strength. Not more: a corner is told from a wave over that length either side of it
 * (CORNER_SPAN), and with twice as much a star whose sides are four times the strength lost its inner corners. Paint in
 * steps along triangles is a zigzag two triangles long, so the length to set for it is about twice the triangles'.
 */
const CUT_SHARE = 1.45;
/** A line is taken at this many points per half-way length. */
const SAMPLES_PER_CUT = 8;
/** A corner's turn is measured between the points half this many and this many either side: half and the whole half-way length off. */
const CORNER_SPAN = 8;
/** A new line is kept within this many mm when its points are thinned out, and a line that moves less is left alone. */
const KEEP = 0.02;
/**
 * ... and a border that moves by less than this at its most, in mm, is smooth enough: a tenth of the line a common
 * nozzle lays, nothing a print shows. Not more for a greater strength: fine steps are to go whatever the strength.
 */
const WORTH = 0.04;
/**
 * ... and a stretch whose new course is not at least this share shorter than its old one was smooth already. A line that
 * runs in steps or shakes is longer than the smooth line through it; one that is smooth would only be moved a little, the
 * same again by every further pass, and is left where it lies.
 */
const SHORTER = 0.01;
/** Two corners of the mesh closer than this, in mm, are one: well over what a later cut welds (PAINT_WELD). */
const SNAP = 1e-3;
/** A line of the mesh is taken with at most this many points. */
const MAX_SAMPLES = 200_000;
/** The faces round a corner are gone through up to this many; a corner with more is left as it is. */
const MAX_FAN = 4096;

type Vec = [number, number, number];

/** A line through points in space, measured along itself: a point at a length, the mean over a stretch, the nearest point. */
class Polyline {
  readonly count: number;
  /** The length up to each point. */
  readonly at: Float64Array;
  readonly length: number;
  /** The integral of the line up to each point, for the mean over a stretch. */
  private readonly sum: Float64Array;
  private cursor = 0;

  constructor(readonly points: Float64Array) {
    this.count = points.length / 3;
    this.at = new Float64Array(this.count);
    this.sum = new Float64Array(this.count * 3);
    for (let index = 1; index < this.count; index += 1) {
      const a = (index - 1) * 3;
      const b = index * 3;
      const step = Math.hypot(points[b] - points[a], points[b + 1] - points[a + 1], points[b + 2] - points[a + 2]);
      this.at[index] = this.at[index - 1] + step;
      for (let axis = 0; axis < 3; axis += 1) this.sum[b + axis] = this.sum[a + axis] + ((points[a + axis] + points[b + axis]) / 2) * step;
    }
    this.length = this.count ? this.at[this.count - 1] : 0;
  }

  /** The stretch the length `s` lies in: the point before it. Asked for lengths in rising order mostly. */
  private segment(s: number) {
    let index = this.cursor;
    if (index > this.count - 2) index = Math.max(0, this.count - 2);
    while (index > 0 && this.at[index] > s) index -= 1;
    while (index < this.count - 2 && this.at[index + 1] < s) index += 1;
    this.cursor = index;
    return index;
  }

  pointAt(s: number, out: Float64Array | number[], offset = 0) {
    const clamped = Math.min(this.length, Math.max(0, s));
    const index = this.segment(clamped);
    const span = this.at[index + 1] - this.at[index];
    const t = span > 1e-300 ? (clamped - this.at[index]) / span : 0;
    for (let axis = 0; axis < 3; axis += 1) out[offset + axis] = this.points[index * 3 + axis] + (this.points[index * 3 + 3 + axis] - this.points[index * 3 + axis]) * t;
  }

  private integralAt(s: number, out: Vec) {
    const index = this.segment(s);
    const span = this.at[index + 1] - this.at[index];
    const t = s - this.at[index];
    for (let axis = 0; axis < 3; axis += 1) {
      const from = this.points[index * 3 + axis];
      const slope = span > 1e-300 ? (this.points[index * 3 + 3 + axis] - from) / span : 0;
      out[axis] = this.sum[index * 3 + axis] + from * t + (slope * t * t) / 2;
    }
  }

  /** The mean of the line between two lengths: what a point stands for when the line is taken at even steps. */
  meanOver(from: number, to: number, out: Float64Array, offset: number) {
    const low = Math.min(this.length, Math.max(0, from));
    const high = Math.min(this.length, Math.max(0, to));
    if (high - low < 1e-12) {
      this.pointAt((low + high) / 2, out, offset);
      return;
    }
    const a: Vec = [0, 0, 0];
    const b: Vec = [0, 0, 0];
    this.integralAt(low, a);
    this.integralAt(high, b);
    for (let axis = 0; axis < 3; axis += 1) out[offset + axis] = (b[axis] - a[axis]) / (high - low);
  }

  /** The point of the line between two lengths nearest to a point: its length along the line and how far it is. */
  nearest(x: number, y: number, z: number, from = 0, to = this.length) {
    let best = Math.min(this.length, Math.max(0, from));
    let bestDistance = Number.POSITIVE_INFINITY;
    const first = this.segment(Math.min(this.length, Math.max(0, from)));
    for (let index = first; index < this.count - 1 && this.at[index] <= to; index += 1) {
      const a = index * 3;
      const dx = this.points[a + 3] - this.points[a], dy = this.points[a + 4] - this.points[a + 1], dz = this.points[a + 5] - this.points[a + 2];
      const span = dx * dx + dy * dy + dz * dz;
      let t = span > 1e-300 ? ((x - this.points[a]) * dx + (y - this.points[a + 1]) * dy + (z - this.points[a + 2]) * dz) / span : 0;
      const length = this.at[index + 1] - this.at[index];
      t = Math.min(1, Math.max(0, t));
      // Kept between the two lengths asked for.
      const s = Math.min(to, Math.max(from, this.at[index] + t * length));
      const share = length > 1e-300 ? (s - this.at[index]) / length : 0;
      const distance = Math.hypot(this.points[a] + dx * share - x, this.points[a + 1] + dy * share - y, this.points[a + 2] + dz * share - z);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = s;
      }
    }
    return { s: best, distance: bestDistance };
  }
}

/** What the smoothing holds small: how each point differs from its neighbours three times over (the third difference). */
const BEND = [-1, 3, -3, 1];

/**
 * The points `y` (three numbers each) smoothed as a springy rod through them lies (a smoothing spline): the least sum
 * of how far each point is moved, squared, and `alpha` times how unevenly the line bends at it, squared. Holding the
 * change of the bend small, not the bend itself, cuts short waves off sharply and leaves long ones nearly as they are:
 * an arc stays an arc. With `fixed` the two ends stay where they are. One set of seven-banded equations for all three
 * directions, solved as it is (no rounds of averaging).
 */
function smoothingSpline(y: Float64Array, alpha: number, fixed: boolean): Float64Array {
  const points = y.length / 3;
  const out = Float64Array.from(y);
  const first = fixed ? 1 : 0;
  const unknowns = points - (fixed ? 2 : 0);
  const width = BEND.length - 1;
  if (unknowns < 1 || points <= width) return out;
  // The equations' diagonal and the bands above it (the bands below are their mirror).
  const band = Array.from({ length: width + 1 }, () => new Float64Array(unknowns));
  band[0].fill(1);
  const rhs = new Float64Array(unknowns * 3);
  for (let index = 0; index < unknowns; index += 1) for (let axis = 0; axis < 3; axis += 1) rhs[index * 3 + axis] = y[(index + first) * 3 + axis];
  for (let start = 0; start + width < points; start += 1) {
    for (let left = 0; left <= width; left += 1) {
      const row = start + left - first;
      if (row < 0 || row >= unknowns) continue;
      for (let right = 0; right <= width; right += 1) {
        const column = start + right - first;
        const value = alpha * BEND[left] * BEND[right];
        if (column < 0 || column >= unknowns) {
          // An end that stays: its share goes to the other side of the equation.
          const known = (start + right) * 3;
          for (let axis = 0; axis < 3; axis += 1) rhs[row * 3 + axis] -= value * y[known + axis];
        } else if (column >= row) {
          band[column - row][row] += value;
        }
      }
    }
  }
  // Split into a lower band, a diagonal and the band's mirror (LDLᵀ), then solved forwards and back.
  // lower[k][i] is the entry k rows below the diagonal in column i.
  const diagonal = new Float64Array(unknowns);
  const lower = Array.from({ length: width + 1 }, () => new Float64Array(unknowns));
  for (let column = 0; column < unknowns; column += 1) {
    let value = band[0][column];
    for (let back = 1; back <= width && back <= column; back += 1) value -= lower[back][column - back] ** 2 * diagonal[column - back];
    diagonal[column] = value;
    for (let below = 1; below <= width && column + below < unknowns; below += 1) {
      let entry = band[below][column];
      for (let back = 1; back + below <= width && back <= column; back += 1) entry -= lower[below + back][column - back] * lower[back][column - back] * diagonal[column - back];
      lower[below][column] = entry / value;
    }
  }
  for (let axis = 0; axis < 3; axis += 1) {
    for (let index = 0; index < unknowns; index += 1) {
      let value = rhs[index * 3 + axis];
      for (let back = 1; back <= width && back <= index; back += 1) value -= lower[back][index - back] * rhs[(index - back) * 3 + axis];
      rhs[index * 3 + axis] = value;
    }
    for (let index = 0; index < unknowns; index += 1) rhs[index * 3 + axis] /= diagonal[index];
    for (let index = unknowns - 1; index >= 0; index -= 1) {
      let value = rhs[index * 3 + axis];
      for (let below = 1; below <= width && index + below < unknowns; below += 1) value -= lower[below][index] * rhs[(index + below) * 3 + axis];
      rhs[index * 3 + axis] = value;
    }
  }
  for (let index = 0; index < unknowns; index += 1) for (let axis = 0; axis < 3; axis += 1) out[(index + first) * 3 + axis] = rhs[index * 3 + axis];
  return out;
}

/** How strongly the rod resists so that a wave `cut` long is halved, for points `step` apart. */
function splineStiffness(cut: number, step: number) {
  return (cut / (2 * Math.PI * step)) ** (2 * (BEND.length - 1));
}

/** The mean of a line between two lengths, which may reach past the ends of a line that runs round to itself (`ring`). */
function meanBetween(line: Polyline, from: number, to: number, ring: boolean, out: Float64Array, offset: number) {
  if (!ring || (from >= 0 && to <= line.length)) {
    line.meanOver(from, to, out, offset);
    return;
  }
  // Round the place where the line closes: the two parts of the stretch, each weighed by its length.
  const before = new Float64Array(3);
  const after = new Float64Array(3);
  const low = from < 0 ? from + line.length : from;
  const high = to > line.length ? to - line.length : to;
  line.meanOver(low, line.length, before, 0);
  line.meanOver(0, high, after, 0);
  const first = line.length - low;
  const total = first + high;
  for (let axis = 0; axis < 3; axis += 1) out[offset + axis] = total > 1e-12 ? (before[axis] * first + after[axis] * high) / total : before[axis];
}

/**
 * A line taken at the lengths `at` along it (rising; a ring's begin anywhere and run once round), each point the mean of
 * the line from half way to the point before to half way to the next: steps finer than the points taken do not show as
 * waves then. The two ends of a line that does not close are taken as they are.
 */
function sampled(line: Polyline, at: Float64Array, ring: boolean): Float64Array {
  const count = at.length;
  const out = new Float64Array(count * 3);
  for (let index = 0; index < count; index += 1) {
    if (!ring && (index === 0 || index === count - 1)) {
      line.pointAt(at[index], out, index * 3);
      continue;
    }
    const before = index > 0 ? at[index - 1] : at[count - 1] - line.length;
    const after = index + 1 < count ? at[index + 1] : at[0] + line.length;
    meanBetween(line, (before + at[index]) / 2, (at[index] + after) / 2, ring, out, index * 3);
  }
  return out;
}

/** A line as it is smoothed: the lengths along it its points were taken at, the points as taken and as smoothed, and how far apart they lie now. */
type Settled = { at: Float64Array; taken: Float64Array; smooth: Float64Array; step: number };

/**
 * A line smoothed: waves shorter than about `cutFull` go. The length of a wave is measured along the smooth line, not
 * along the line as it zigzags: a saw's teeth one millimetre apart are one millimetre long however deep they are cut.
 * So the line is first smoothed at even steps along itself; where that draws it much shorter, its points are taken
 * again at even steps along the smoothed line, and the line as it was is smoothed anew at those, until the length
 * settles. With `ring` it runs round to itself; else its two ends stay where they are.
 */
function settle(line: Polyline, cutFull: number, ring: boolean): Settled | null {
  const length = line.length;
  if (length < 1e-9) return null;
  const pointsFor = (along: number) => {
    // A line shorter than the smoothing's length is smoothed by its own measure: a ring by a third of its way round, so
    // it keeps its roundness and its size; a line between two points that stay, by its length.
    const cut = Math.min(cutFull, ring ? along / 3 : along);
    const steps = Math.min(MAX_SAMPLES, Math.max(ring ? 8 : 2, Math.round(along / (cut / SAMPLES_PER_CUT))));
    return { cut, steps };
  };
  const solve = (taken: Float64Array, cut: number, step: number) => {
    if (!ring) return smoothingSpline(taken, splineStiffness(cut, step), true);
    // Round and round: the line is taken a little further at both ends, so its ends do not show where it closes.
    const count = taken.length / 3;
    const lap = Math.min(count, 6 * SAMPLES_PER_CUT);
    const long = new Float64Array((count + 2 * lap) * 3);
    for (let index = 0; index < count + 2 * lap; index += 1) {
      const from = (((index - lap) % count) + count) % count;
      long.set(taken.subarray(from * 3, from * 3 + 3), index * 3);
    }
    return smoothingSpline(long, splineStiffness(cut, step), false).slice(lap * 3, (lap + count) * 3);
  };
  let { cut, steps } = pointsFor(length);
  let count = ring ? steps : steps + 1;
  let at = new Float64Array(count);
  for (let index = 0; index < count; index += 1) at[index] = (length * index) / steps;
  let taken = sampled(line, at, ring);
  let step = length / steps;
  let smooth = !ring && steps < 3 ? taken : solve(taken, cut, step);
  let along = length;
  for (let pass = 0; pass < 8; pass += 1) {
    // How long the smoothed line is, up to each of its points.
    const run = new Float64Array(count + 1);
    for (let index = 1; index <= count; index += 1) {
      const a = (index - 1) * 3;
      const b = (index % count) * 3;
      if (!ring && index === count) {
        run[index] = run[index - 1];
        break;
      }
      run[index] = run[index - 1] + Math.hypot(smooth[b] - smooth[a], smooth[b + 1] - smooth[a + 1], smooth[b + 2] - smooth[a + 2]);
    }
    const now = ring ? run[count] : run[count - 1];
    if (now >= along * 0.9 || now < 1e-9) break;
    along = now;
    ({ cut, steps } = pointsFor(now));
    const nextCount = ring ? steps : steps + 1;
    const next = new Float64Array(nextCount);
    let place = 0;
    for (let index = 0; index < nextCount; index += 1) {
      const want = (now * index) / steps;
      while (place + 1 < (ring ? count : count - 1) && run[place + 1] < want) place += 1;
      const span = run[place + 1] - run[place];
      const share = span > 1e-12 ? Math.min(1, Math.max(0, (want - run[place]) / span)) : 0;
      const from = at[place];
      const to = place + 1 < count ? at[place + 1] : at[0] + length;
      next[index] = from + (to - from) * share;
    }
    if (!ring) next[nextCount - 1] = length;
    at = next;
    count = nextCount;
    step = now / steps;
    taken = sampled(line, at, ring);
    smooth = !ring && steps < 3 ? taken : solve(taken, cut, step);
  }
  return { at, taken, smooth, step };
}

type Corner = { s: number; x: number; y: number; z: number };

/**
 * The corners of a line as it settled, smoothed with no corner kept: where the way the smooth line runs a little before
 * a point differs from the way it runs a little after it by `turn` (radians) or more than the line bends anyway, at the
 * sharpest point of each such place. The two ways are taken where the smoothing no longer rounds the corner off, half the smoothing's length away,
 * and on the smooth line, so the steps of a jagged line are no corners. Each corner is put where the two ways meet,
 * but no further from the line itself than the line is rough there: a clean corner stays the very point it was, a
 * rounded one is not made pointed, and one made of steps gets the point the steps hide.
 */
function findCorners(line: Polyline, settled: Settled, closed: boolean, turn: number): Corner[] {
  const { smooth, taken } = settled;
  const count = smooth.length / 3;
  const near = CORNER_SPAN / 2;
  const far = CORNER_SPAN;
  if (count < (closed ? 4 * far : 2 * far + 1)) return [];
  const wrap = (index: number) => (closed ? ((index % count) + count) % count : index);
  const at = (index: number) => wrap(index) * 3;
  /** The length along the line of a point, one of a closed line's past its end or before its start too. */
  const lengthAt = (index: number) => settled.at[wrap(index)] + (closed ? Math.floor(index / count) * line.length : 0);
  const way = (from: number, to: number): Vec => [smooth[at(to)] - smooth[at(from)], smooth[at(to) + 1] - smooth[at(from) + 1], smooth[at(to) + 2] - smooth[at(from) + 2]];
  const turns = new Float64Array(count).fill(-1);
  const first = closed ? 0 : far;
  const last = closed ? count - 1 : count - 1 - far;
  for (let index = first; index <= last; index += 1) {
    const before = way(index - far, index - near);
    const after = way(index + near, index + far);
    const lengths = Math.hypot(...before) * Math.hypot(...after);
    turns[index] = lengths > 1e-18 ? Math.acos(Math.max(-1, Math.min(1, (before[0] * after[0] + before[1] * after[1] + before[2] * after[2]) / lengths))) : 0;
  }
  // A line that bends evenly turns as much everywhere (a circle): only what a place turns more than the line does a
  // little before or after it is a corner's turn. The lesser of the two counts, so a corner beside a sharper one stays one.
  const bend = (index: number) => {
    let least = Number.POSITIVE_INFINITY;
    for (const other of [index - far, index + far]) {
      if (!closed && (other < first || other > last)) continue;
      least = Math.min(least, turns[wrap(other)]);
    }
    return Number.isFinite(least) ? least : 0;
  };
  const corners: Corner[] = [];
  for (let index = first; index <= last; index += 1) {
    if (turns[index] < turn || turns[index] - bend(index) < turn) continue;
    let sharpest = true;
    for (let other = index - far; other <= index + far && sharpest; other += 1) {
      if (other === index || (!closed && (other < first || other > last))) continue;
      const beside = wrap(other);
      if (turns[beside] > turns[index] || (turns[beside] === turns[index] && beside < index)) sharpest = false;
    }
    if (!sharpest) continue;
    const before = way(index - far, index - near);
    const after = way(index + near, index + far);
    const from: Vec = [smooth[at(index - near)], smooth[at(index - near) + 1], smooth[at(index - near) + 2]];
    const to: Vec = [smooth[at(index + near)], smooth[at(index + near) + 1], smooth[at(index + near) + 2]];
    const here: Vec = [smooth[at(index)], smooth[at(index) + 1], smooth[at(index) + 2]];
    // Where the two ways come nearest to each other: the middle between the nearest points of the two straight lines.
    const bb = before[0] * before[0] + before[1] * before[1] + before[2] * before[2];
    const aa = after[0] * after[0] + after[1] * after[1] + after[2] * after[2];
    const ba = before[0] * after[0] + before[1] * after[1] + before[2] * after[2];
    const w: Vec = [from[0] - to[0], from[1] - to[1], from[2] - to[2]];
    const bw = before[0] * w[0] + before[1] * w[1] + before[2] * w[2];
    const aw = after[0] * w[0] + after[1] * w[1] + after[2] * w[2];
    const denominator = bb * aa - ba * ba;
    let apex = here;
    if (denominator > 1e-9 * bb * aa) {
      const t = (ba * aw - aa * bw) / denominator;
      const u = (bb * aw - ba * bw) / denominator;
      const meet: Vec = [
        (from[0] + before[0] * t + to[0] + after[0] * u) / 2,
        (from[1] + before[1] * t + to[1] + after[1] * u) / 2,
        (from[2] + before[2] * t + to[2] + after[2] * u) / 2,
      ];
      // Ahead of the one way and behind the other, and no further than the ways were taken from.
      if (t >= 0 && u <= 0 && Math.hypot(meet[0] - here[0], meet[1] - here[1], meet[2] - here[2]) <= far * settled.step) apex = meet;
    }
    // How rough the line is beside the corner: how far its points lie from the smooth line.
    let rough = 0;
    let measured = 0;
    for (let other = index - far; other <= index + far; other += 1) {
      if (Math.abs(other - index) < near || (!closed && (other < 0 || other >= count))) continue;
      const a = at(other);
      rough += (taken[a] - smooth[a]) ** 2 + (taken[a + 1] - smooth[a + 1]) ** 2 + (taken[a + 2] - smooth[a + 2]) ** 2;
      measured += 1;
    }
    rough = Math.sqrt(rough / Math.max(1, measured));
    const low = lengthAt(Math.max(closed ? index - far : 0, index - far));
    const high = lengthAt(Math.min(closed ? index + far : count - 1, index + far));
    let found: { s: number; distance: number };
    if (closed && (low < 0 || high > line.length)) {
      // Round the place where the line closes: looked for on both sides of it.
      const one = line.nearest(apex[0], apex[1], apex[2], Math.max(0, low), Math.min(line.length, high));
      const other = low < 0 ? line.nearest(apex[0], apex[1], apex[2], low + line.length, line.length) : line.nearest(apex[0], apex[1], apex[2], 0, high - line.length);
      found = other.distance < one.distance ? other : one;
    } else {
      found = line.nearest(apex[0], apex[1], apex[2], Math.max(0, low), Math.min(line.length, high));
    }
    const on: Vec = [0, 0, 0];
    line.pointAt(found.s, on);
    const reach = found.distance > 1e-12 ? Math.min(1, (2 * rough) / found.distance) : 0;
    corners.push({ s: found.s, x: on[0] + (apex[0] - on[0]) * reach, y: on[1] + (apex[1] - on[1]) * reach, z: on[2] + (apex[2] - on[2]) * reach });
  }
  return corners;
}

/** A border's new course: its points in order, each with the length along the old line it belongs to and where the old line is there. */
type Course = { s: number[]; points: number[]; old: number[]; kept: boolean[] };

function pushCourse(course: Course, line: Polyline, s: number, x: number, y: number, z: number, kept: boolean) {
  const old: Vec = [0, 0, 0];
  line.pointAt(s, old);
  course.s.push(s);
  course.points.push(x, y, z);
  course.old.push(old[0], old[1], old[2]);
  course.kept.push(kept);
}

/**
 * A stretch of a border smoothed between two points that stay (its ends, given by `start` and `end`, which may lie
 * a little off the old line: a corner). `line` is the old line, the stretch runs from `from` to `to` along it.
 */
function smoothStretch(line: Polyline, from: number, to: number, start: Vec, end: Vec, cut: number, course: Course) {
  const length = to - from;
  if (!course.s.length) pushCourse(course, line, from, start[0], start[1], start[2], true);
  if (length > 1e-9) {
    // The stretch alone, with the points that stay at its ends.
    const inner: number[] = [];
    for (let index = 0; index < line.count; index += 1) if (line.at[index] > from + 1e-9 && line.at[index] < to - 1e-9) inner.push(index);
    const points = new Float64Array((inner.length + 2) * 3);
    points.set(start, 0);
    inner.forEach((index, place) => points.set(line.points.subarray(index * 3, index * 3 + 3), (place + 1) * 3));
    points.set(end, (inner.length + 1) * 3);
    const part = new Polyline(points);
    const settled = settle(part, cut, false);
    if (settled && settled.at.length > 2) {
      for (let index = 1; index < settled.at.length - 1; index += 1) {
        pushCourse(course, line, from + (length * settled.at[index]) / part.length, settled.smooth[index * 3], settled.smooth[index * 3 + 1], settled.smooth[index * 3 + 2], false);
      }
    }
  }
  pushCourse(course, line, to, end[0], end[1], end[2], true);
}

/**
 * Beside a sharp corner the two sides of a line lie close together, and smoothed each on its own they can cross a little
 * before the corner: the tip of a star drawn with a shaky hand. The points of both sides between such a crossing and
 * the corner go, so the line runs straight into the corner's point from where its sides are still apart.
 */
function uncrossed(course: Course, closed: boolean): Course {
  const count = course.s.length;
  if (count < 5) return course;
  const p = course.points;
  const drop = new Uint8Array(count);
  const reach = 2 * CORNER_SPAN;
  for (let corner = 0; corner < count; corner += 1) {
    if (!course.kept[corner] || (!closed && (corner === 0 || corner === count - 1))) continue;
    // The points before the corner, going back, and after it, going on: as far as the next point that stays.
    const side = (direction: number) => {
      const points = [corner];
      for (let step = 1; step <= reach; step += 1) {
        const index = closed ? (((corner + direction * step) % count) + count) % count : corner + direction * step;
        if (index < 0 || index >= count || index === corner) break;
        points.push(index);
        if (course.kept[index]) break;
      }
      return points;
    };
    let back = side(-1);
    let on = side(1);
    // A closed line with one corner alone meets itself the other way round.
    if (back.length < 3 || on.length < 3 || back[back.length - 1] === on[1] || on[on.length - 1] === back[1]) continue;
    // The plane the corner lies in: the one its two sides span.
    const cx = p[corner * 3], cy = p[corner * 3 + 1], cz = p[corner * 3 + 2];
    const far = (points: number[]): Vec => {
      const index = points[points.length - 1] * 3;
      return [p[index] - cx, p[index + 1] - cy, p[index + 2] - cz];
    };
    const u = far(back);
    const w = far(on);
    const ul = Math.hypot(u[0], u[1], u[2]);
    const normal: Vec = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const nl = Math.hypot(normal[0], normal[1], normal[2]);
    if (ul < 1e-12 || nl < 1e-9 * ul * Math.hypot(w[0], w[1], w[2])) continue;
    const ux = u[0] / ul, uy = u[1] / ul, uz = u[2] / ul;
    const vx = (normal[1] * uz - normal[2] * uy) / nl, vy = (normal[2] * ux - normal[0] * uz) / nl, vz = (normal[0] * uy - normal[1] * ux) / nl;
    const flat = (index: number): [number, number] => {
      const x = p[index * 3] - cx, y = p[index * 3 + 1] - cy, z = p[index * 3 + 2] - cz;
      return [x * ux + y * uy + z * uz, x * vx + y * vy + z * vz];
    };
    const turn = (a: [number, number], b: [number, number], c: [number, number]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (let guard = 0; guard < reach; guard += 1) {
      const backFlat = back.map(flat);
      const onFlat = on.map(flat);
      let furthestBack = 0;
      let furthestOn = 0;
      for (let i = 0; i + 1 < back.length; i += 1) {
        for (let j = i ? 0 : 1; j + 1 < on.length; j += 1) {
          const [a, b, c, d] = [backFlat[i], backFlat[i + 1], onFlat[j], onFlat[j + 1]];
          if (turn(a, b, c) * turn(a, b, d) >= 0 || turn(c, d, a) * turn(c, d, b) >= 0) continue;
          furthestBack = Math.max(furthestBack, i);
          furthestOn = Math.max(furthestOn, j);
        }
      }
      if (!furthestBack && !furthestOn) break;
      for (let i = 1; i <= furthestBack; i += 1) drop[back[i]] = 1;
      for (let j = 1; j <= furthestOn; j += 1) drop[on[j]] = 1;
      back = [corner, ...back.slice(furthestBack + 1)];
      on = [corner, ...on.slice(furthestOn + 1)];
      if (back.length < 3 || on.length < 3) break;
    }
  }
  if (!drop.some(Boolean)) return course;
  const left: Course = { s: [], points: [], old: [], kept: [] };
  for (let index = 0; index < count; index += 1) {
    if (drop[index]) continue;
    left.s.push(course.s[index]);
    left.points.push(p[index * 3], p[index * 3 + 1], p[index * 3 + 2]);
    left.old.push(course.old[index * 3], course.old[index * 3 + 1], course.old[index * 3 + 2]);
    left.kept.push(course.kept[index]);
  }
  return left;
}

/**
 * A border's line between two points that stay, or round to itself (`closed`, with no point that stays), smoothed:
 * its corners found and kept, the stretches between them smoothed each on its own.
 */
function smoothLine(points: Float64Array, closed: boolean, strength: number, turn: number): Course {
  const course: Course = { s: [], points: [], old: [], kept: [] };
  const cut = strength * CUT_SHARE;
  const ring = closed ? (() => {
    const all = new Float64Array(points.length + 3);
    all.set(points);
    all.set(points.subarray(0, 3), points.length);
    return all;
  })() : points;
  const line = new Polyline(ring);
  const length = line.length;
  const settled = settle(line, cut, closed);
  if (!settled) return course;
  const corners = findCorners(line, settled, closed, turn).sort((a, b) => a.s - b.s)
    // Not at the ends, which stay anyway, and not two at one place.
    .filter((corner, index, all) => (closed || (corner.s > 2 * settled.step && corner.s < length - 2 * settled.step)) && (index === 0 || corner.s - all[index - 1].s > 2 * settled.step));
  const point = (s: number): Vec => {
    const out: Vec = [0, 0, 0];
    line.pointAt(s, out);
    return out;
  };
  if (!corners.length) {
    // No corner: the line as it settled.
    for (let index = 0; index < settled.at.length; index += 1) {
      const fixed = !closed && (index === 0 || index === settled.at.length - 1);
      pushCourse(course, line, settled.at[index], settled.smooth[index * 3], settled.smooth[index * 3 + 1], settled.smooth[index * 3 + 2], fixed);
    }
    return course;
  }
  if (!closed) {
    const stops = [{ s: 0, at: point(0) }, ...corners.map((corner) => ({ s: corner.s, at: [corner.x, corner.y, corner.z] as Vec })), { s: length, at: point(length) }];
    for (let index = 0; index + 1 < stops.length; index += 1) smoothStretch(line, stops[index].s, stops[index + 1].s, stops[index].at, stops[index + 1].at, cut, course);
    return uncrossed(course, false);
  }
  // From the first corner round to itself, as stretches between corners; the line is laid out twice to run past its end.
  const twice = new Float64Array(points.length * 2 + 3);
  twice.set(points);
  twice.set(points, points.length);
  twice.set(points.subarray(0, 3), points.length * 2);
  const double = new Polyline(twice);
  const stops = [...corners, { ...corners[0], s: corners[0].s + length }];
  for (let index = 0; index + 1 < stops.length; index += 1) {
    smoothStretch(double, stops[index].s, stops[index + 1].s, [stops[index].x, stops[index].y, stops[index].z], [stops[index + 1].x, stops[index + 1].y, stops[index + 1].z], cut, course);
  }
  // The lengths run on from the first corner, past the line's own length; the last point is the first again.
  course.s.pop();
  course.points.length -= 3;
  course.old.length -= 3;
  course.kept.pop();
  return uncrossed(course, true);
}

/** For each face, the faces across its three edges, -1 where there is none (see paintMesh.ts, faceNeighbours). */
export type FaceNeighbours = ArrayLike<number>;

type Chain = {
  /** The colours either side: `a` on the left of the way the line runs, seen from outside, `b` on the right. */
  a: number;
  b: number;
  /** The corners of the mesh the line runs through; a closed one does not name its first corner again. */
  corners: number[];
  closed: boolean;
  /** Whether each edge of the line (from corner i to the next) runs along an edge of the body. */
  sharp: Uint8Array;
  /** The surface's outward direction at each edge of the line: between those of the two faces it parts, of length 1. */
  normals: Float64Array;
};

type Borders = { chains: Chain[]; colorOf: Int32Array; palette: (string | null)[]; normals: Float64Array; onEdge: Uint8Array };

function faceNormalsOf(positions: ArrayLike<number>, faces: ArrayLike<number>) {
  const count = faces.length / 3;
  const normals = new Float64Array(count * 3);
  for (let face = 0; face < count; face += 1) {
    const a = faces[face * 3] * 3, b = faces[face * 3 + 1] * 3, c = faces[face * 3 + 2] * 3;
    const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    if (length > 1e-14) {
      normals[face * 3] = nx / length;
      normals[face * 3 + 1] = ny / length;
      normals[face * 3 + 2] = nz / length;
    }
  }
  return normals;
}

/** The borders between the colours of a painted mesh, as lines along its edges (see the top of the file). */
function findBorders(mesh: SmoothMesh, neighbours: FaceNeighbours, angle: number): Borders {
  const faceCount = mesh.faces.length / 3;
  const cornerCount = mesh.positions.length / 3;
  const palette: (string | null)[] = [];
  const ids = new Map<string | null, number>();
  const colorOf = new Int32Array(faceCount);
  for (let face = 0; face < faceCount; face += 1) {
    const color = mesh.colors[face] ?? null;
    let id = ids.get(color);
    if (id === undefined) {
      id = palette.length;
      palette.push(color);
      ids.set(color, id);
    }
    colorOf[face] = id;
  }
  const normals = faceNormalsOf(mesh.positions, mesh.faces);
  const limit = Math.cos((Math.min(180, Math.max(0, angle)) * Math.PI) / 180) + 1e-9;
  const sharpBetween = (one: number, other: number) => {
    const a = one * 3, b = other * 3;
    const lengths = (normals[a] !== 0 || normals[a + 1] !== 0 || normals[a + 2] !== 0) && (normals[b] !== 0 || normals[b + 1] !== 0 || normals[b + 2] !== 0);
    return lengths && normals[a] * normals[b] + normals[a + 1] * normals[b + 1] + normals[a + 2] * normals[b + 2] < limit;
  };
  // The corners that lie on an edge of the body, and the border's edges, each once, the way it runs in the face of the lower colour.
  const onEdge = new Uint8Array(cornerCount);
  const from: number[] = [];
  const to: number[] = [];
  const left: number[] = [];
  const right: number[] = [];
  for (let face = 0; face < faceCount; face += 1) {
    for (let corner = 0; corner < 3; corner += 1) {
      const across = neighbours[face * 3 + corner];
      if (across < 0) continue;
      const a = mesh.faces[face * 3 + corner];
      const b = mesh.faces[face * 3 + ((corner + 1) % 3)];
      if (across > face && sharpBetween(face, across)) {
        onEdge[a] = 1;
        onEdge[b] = 1;
      }
      if (colorOf[face] >= colorOf[across]) continue;
      from.push(a);
      to.push(b);
      left.push(face);
      right.push(across);
    }
  }
  const edges = from.length;
  const outCount = new Uint8Array(cornerCount);
  const inCount = new Uint8Array(cornerCount);
  const outEdge = new Int32Array(cornerCount).fill(-1);
  const inEdge = new Int32Array(cornerCount).fill(-1);
  for (let edge = 0; edge < edges; edge += 1) {
    if (outCount[from[edge]] < 255) outCount[from[edge]] += 1;
    if (inCount[to[edge]] < 255) inCount[to[edge]] += 1;
    outEdge[from[edge]] = edge;
    inEdge[to[edge]] = edge;
  }
  // A line runs on through a corner where one edge of the border comes in and one goes out, between the same two colours.
  const runsOn = (corner: number) => {
    if (outCount[corner] !== 1 || inCount[corner] !== 1) return false;
    const coming = inEdge[corner], going = outEdge[corner];
    return colorOf[left[coming]] === colorOf[left[going]] && colorOf[right[coming]] === colorOf[right[going]];
  };
  const done = new Uint8Array(edges);
  const chains: Chain[] = [];
  for (let seed = 0; seed < edges; seed += 1) {
    if (done[seed]) continue;
    // Back to where the line begins, or once round.
    let first = seed;
    let closed = false;
    for (let guard = 0; guard <= edges; guard += 1) {
      if (!runsOn(from[first])) break;
      const before = inEdge[from[first]];
      if (before === seed) {
        closed = true;
        break;
      }
      first = before;
    }
    const corners: number[] = [];
    const sharp: number[] = [];
    const out: number[] = [];
    let edge = first;
    for (let guard = 0; guard <= edges; guard += 1) {
      done[edge] = 1;
      corners.push(from[edge]);
      sharp.push(sharpBetween(left[edge], right[edge]) ? 1 : 0);
      const one = left[edge] * 3, other = right[edge] * 3;
      const nx = normals[one] + normals[other], ny = normals[one + 1] + normals[other + 1], nz = normals[one + 2] + normals[other + 2];
      const length = Math.hypot(nx, ny, nz);
      // Two faces back to back have no direction between them: the left one's then.
      if (length > 1e-9) out.push(nx / length, ny / length, nz / length);
      else out.push(normals[one], normals[one + 1], normals[one + 2]);
      const next = to[edge];
      if (!runsOn(next)) {
        corners.push(next);
        break;
      }
      edge = outEdge[next];
      if (edge === first) break;
    }
    chains.push({ a: colorOf[left[first]], b: colorOf[right[first]], corners, closed, sharp: Uint8Array.from(sharp), normals: Float64Array.from(out) });
  }
  return { chains, colorOf, palette, normals, onEdge };
}

/** A stretch of a border that takes a new course: from one corner of the mesh to another, through the points given. */
type Stretch = {
  a: number;
  b: number;
  /** The corners of the mesh it starts and ends at; the same one for a line that runs round to itself. */
  from: number;
  to: number;
  closed: boolean;
  /** The points of the new course between them, three numbers each. */
  targets: number[];
  /** About how much surface lies between the old course and the new one, in mm². */
  area: number;
  /** How long the new course is, in mm. */
  length: number;
};

/**
 * A course with fewer points: none of those left out lies further than KEEP beside the straight piece that takes its
 * place, measured along the surface (`normals`: the surface's outward direction at each point). How far it lies above
 * or below that piece does not count as long as it is little against the piece's length: the line is laid over the
 * faces whatever their bend, and a round body would ask for a point at every facet otherwise. Points that stay as
 * they are (`kept`), stay.
 */
function thinned(points: number[], kept: boolean[], normals: number[]): number[] {
  const count = points.length / 3;
  if (count <= 2) return Array.from({ length: count }, (_, index) => index);
  const keep = new Uint8Array(count);
  keep[0] = 1;
  keep[count - 1] = 1;
  for (let index = 0; index < count; index += 1) if (kept[index]) keep[index] = 1;
  const stack: Array<[number, number]> = [];
  let last = 0;
  for (let index = 1; index < count; index += 1) {
    if (!keep[index]) continue;
    stack.push([last, index]);
    last = index;
  }
  while (stack.length) {
    const [low, high] = stack.pop()!;
    const a = low * 3, b = high * 3;
    const dx = points[b] - points[a], dy = points[b + 1] - points[a + 1], dz = points[b + 2] - points[a + 2];
    const span = dx * dx + dy * dy + dz * dz;
    const lift = Math.sqrt(span) * 0.1;
    let farthest = -1;
    let most = 1;
    for (let index = low + 1; index < high; index += 1) {
      const q = index * 3;
      const px = points[q] - points[a], py = points[q + 1] - points[a + 1], pz = points[q + 2] - points[a + 2];
      const t = span > 1e-300 ? Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / span)) : 0;
      const ox = px - dx * t, oy = py - dy * t, oz = pz - dz * t;
      const up = ox * normals[q] + oy * normals[q + 1] + oz * normals[q + 2];
      const beside = Math.hypot(ox - normals[q] * up, oy - normals[q + 1] * up, oz - normals[q + 2] * up);
      // How many times too far it lies, beside the piece or off it.
      const off = Math.max(beside / KEEP, lift > 1e-12 ? Math.abs(up) / Math.max(lift, KEEP) : 0);
      if (off > most) {
        most = off;
        farthest = index;
      }
    }
    if (farthest < 0) continue;
    keep[farthest] = 1;
    stack.push([low, farthest], [farthest, high]);
  }
  const out: number[] = [];
  for (let index = 0; index < count; index += 1) if (keep[index]) out.push(index);
  return out;
}

/** The stretches of the borders that take a new course, each ready to be laid into the mesh. */
function plannedStretches(mesh: SmoothMesh, borders: Borders, options: PaintSmoothOptions): Stretch[] {
  const strength = Math.min(PAINT_SMOOTH_MAX_STRENGTH, Math.max(PAINT_SMOOTH_MIN_STRENGTH, options.strength));
  const turn = (Math.min(PAINT_SMOOTH_MAX_ANGLE, Math.max(PAINT_SMOOTH_MIN_ANGLE, options.angle)) * Math.PI) / 180;
  const weight = options.weight ?? null;
  // A border is laid anew only where it moves by this much, in mm: one that is smooth already is left as it is.
  const worth = Math.min(WORTH, Math.max(KEEP, strength * 0.05));
  const p = mesh.positions;
  const stretches: Stretch[] = [];
  for (const chain of borders.chains) {
    const count = chain.corners.length;
    const edgeCount = chain.closed ? count : count - 1;
    if (edgeCount < 2) continue;
    // The corners that stay: the line's ends, those on an edge of the body and those of a stretch that runs along one.
    const stays = new Uint8Array(count);
    if (!chain.closed) {
      stays[0] = 1;
      stays[count - 1] = 1;
    }
    for (let index = 0; index < count; index += 1) if (borders.onEdge[chain.corners[index]]) stays[index] = 1;
    for (let edge = 0; edge < edgeCount; edge += 1) {
      if (!chain.sharp[edge]) continue;
      stays[edge] = 1;
      stays[(edge + 1) % count] = 1;
    }
    // The lengths along the line up to each corner (one more for a closed line: back at its first corner).
    const at = new Float64Array(edgeCount + 1);
    for (let edge = 0; edge < edgeCount; edge += 1) {
      const a = chain.corners[edge] * 3, b = chain.corners[(edge + 1) % count] * 3;
      at[edge + 1] = at[edge] + Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]);
    }
    const whole = at[edgeCount];
    // The free runs: from one corner that stays to the next, over edges that do not run along an edge of the body.
    const firstStay = stays.indexOf(1);
    type Run = { start: number; edges: number; closed: boolean };
    const runs: Run[] = [];
    if (firstStay < 0) {
      runs.push({ start: 0, edges: edgeCount, closed: true });
    } else {
      const begin = chain.closed ? firstStay : 0;
      let start = -1;
      for (let step = 0; step < edgeCount; step += 1) {
        const edge = (begin + step) % edgeCount;
        if (chain.sharp[edge]) {
          start = -1;
          continue;
        }
        if (start < 0) start = step;
        if (stays[(edge + 1) % count]) {
          runs.push({ start: (begin + start) % edgeCount, edges: step - start + 1, closed: false });
          start = -1;
        }
      }
    }
    for (const run of runs) {
      const points = new Float64Array((run.closed ? run.edges : run.edges + 1) * 3);
      for (let index = 0; index < points.length / 3; index += 1) points.set([p[chain.corners[(run.start + index) % count] * 3], p[chain.corners[(run.start + index) % count] * 3 + 1], p[chain.corners[(run.start + index) % count] * 3 + 2]], index * 3);
      const course = smoothLine(points, run.closed, strength, turn);
      const samples = course.s.length;
      if (samples < 2) continue;
      // Only where the brush went: each point by its share of the way.
      if (weight) {
        for (let index = 0; index < samples; index += 1) {
          const share = Math.min(1, Math.max(0, weight(course.old[index * 3], course.old[index * 3 + 1], course.old[index * 3 + 2])));
          for (let axis = 0; axis < 3; axis += 1) course.points[index * 3 + axis] = course.old[index * 3 + axis] + (course.points[index * 3 + axis] - course.old[index * 3 + axis]) * share;
          // Where the brush did not go, the line stays as it is, its corners too.
          if (share <= 0) course.kept[index] = false;
        }
      }
      // The lengths of the run's own corners along it: a stretch that moves begins and ends at one of them.
      const runAt = new Float64Array(run.edges + 1);
      const base = at[run.start];
      for (let index = 0; index <= run.edges; index += 1) {
        const edge = run.start + index;
        runAt[index] = edge <= edgeCount ? at[edge] - base : whole - base + at[edge - edgeCount];
      }
      const runLength = runAt[run.edges];
      // The surface's outward direction at each point of the course: that of the edge of the old line it belongs to.
      const out = new Float64Array(samples * 3);
      for (let index = 0; index < samples; index += 1) {
        const s = run.closed ? ((course.s[index] % runLength) + runLength) % runLength : course.s[index];
        let low = 0;
        let high = run.edges - 1;
        while (low < high) {
          const middle = (low + high + 1) >> 1;
          if (runAt[middle] <= s) low = middle;
          else high = middle - 1;
        }
        const edge = ((run.start + low) % edgeCount) * 3;
        out[index * 3] = chain.normals[edge];
        out[index * 3 + 1] = chain.normals[edge + 1];
        out[index * 3 + 2] = chain.normals[edge + 2];
      }
      /** How far a point lies from another along the surface there: what of the way stands off the surface does not count. */
      const beside = (x: number, y: number, z: number, index: number) => {
        const up = x * out[index * 3] + y * out[index * 3 + 1] + z * out[index * 3 + 2];
        return Math.hypot(x - out[index * 3] * up, y - out[index * 3 + 1] * up, z - out[index * 3 + 2] * up);
      };
      const off = new Float64Array(samples);
      for (let index = 0; index < samples; index += 1) {
        off[index] = beside(course.points[index * 3] - course.old[index * 3], course.points[index * 3 + 1] - course.old[index * 3 + 1], course.points[index * 3 + 2] - course.old[index * 3 + 2], index);
      }
      const cornerId = (place: number) => chain.corners[(run.start + place) % count];
      // How far along the run each point of the course lies, from the run's first corner on. A closed run's course
      // begins where it likes (at its first corner of the border): `lowest` is the point of it that lies first along the run.
      const along = new Float64Array(samples);
      for (let index = 0; index < samples; index += 1) along[index] = run.closed ? ((course.s[index] % runLength) + runLength) % runLength : course.s[index];
      let lowest = 0;
      for (let index = 1; index < samples; index += 1) if (along[index] < along[lowest]) lowest = index;
      // Where the new course is at a length along the run: between the two points of the course either side of it.
      const courseAt = (s: number, there: Vec) => {
        let low = -1;
        let high = samples - 1;
        while (low < high) {
          const middle = (low + high + 1) >> 1;
          if (along[(lowest + middle) % samples] <= s + 1e-12) low = middle;
          else high = middle - 1;
        }
        // Before the first point of a closed run's course lies its last one, a round earlier.
        const before = low < 0 ? (run.closed ? samples - 1 : 0) : low;
        const after = low + 1 < samples ? low + 1 : run.closed ? 0 : low;
        const one = (lowest + before) % samples;
        const other = (lowest + after) % samples;
        const from = low < 0 && run.closed ? along[one] - runLength : along[one];
        const to = low + 1 >= samples && run.closed ? along[other] + runLength : along[other];
        const share = to - from > 1e-12 ? Math.min(1, Math.max(0, (s - from) / (to - from))) : 0;
        for (let axis = 0; axis < 3; axis += 1) there[axis] = course.points[one * 3 + axis] + (course.points[other * 3 + axis] - course.points[one * 3 + axis]) * share;
        return [one, other];
      };
      // A stretch begins and ends at a corner of the mesh that the new course still runs through.
      const places = run.closed ? run.edges : run.edges + 1;
      const still: number[] = [];
      const there: Vec = [0, 0, 0];
      // How far each corner of the old line lies from the new course. The points of the course alone do not tell: with
      // a great strength they lie far apart, and fine steps between two of them were taken for a line that does not move.
      const away = new Float64Array(places);
      let any = false;
      for (let place = 0; place < places; place += 1) {
        const id = cornerId(place) * 3;
        const [one, other] = courseAt(runAt[place], there);
        away[place] = beside(there[0] - p[id], there[1] - p[id + 1], there[2] - p[id + 2], one);
        // Between two points of the course that did not move, the course is the old line, though the straight piece
        // between them cuts the old line's corners: a border the brush did not reach is left exactly as it was.
        if ((off[one] <= KEEP / 4 && off[other] <= KEEP / 4) || away[place] <= KEEP) still.push(place);
        else if (away[place] > worth) any = true;
      }
      if (!any && !off.some((value) => value > worth)) continue;
      /** The old line's corners from one place on to another, for a closed run round to it: what they add to the room between the two courses. */
      const cornersBetween = (fromPlace: number, steps: number) => {
        let moves = false;
        let area = 0;
        for (let step = 1; step < steps; step += 1) {
          const place = run.closed ? (fromPlace + step) % places : fromPlace + step;
          if (away[place] > worth) moves = true;
          const before = place > 0 ? runAt[place] - runAt[place - 1] : run.closed ? runLength - runAt[run.edges - 1] : 0;
          const after = place < run.edges ? runAt[place + 1] - runAt[place] : 0;
          area += (away[place] * (before + after)) / 2;
        }
        return { moves, area };
      };
      const stretchOf = (points: number[], kept: boolean[], offs: number[], ups: number[], from: number, to: number, closed: boolean, old: number, room: number) => {
        const order = thinned(points, kept, ups);
        const targets: number[] = [];
        (closed ? order : order.slice(1, -1)).forEach((place) => targets.push(points[place * 3], points[place * 3 + 1], points[place * 3 + 2]));
        let area = 0;
        let length = 0;
        const total = points.length / 3;
        for (let place = 0; place + (closed ? 0 : 1) < total; place += 1) {
          const next = (place + 1) % total;
          const step = Math.hypot(points[next * 3] - points[place * 3], points[next * 3 + 1] - points[place * 3 + 1], points[next * 3 + 2] - points[place * 3 + 2]);
          area += ((offs[place] + offs[next]) / 2) * step;
          length += step;
        }
        // Smooth already: the new course would be the old one moved a little, not a shorter one.
        if (old - length < SHORTER * old) return;
        // Between two corners the new course may be the straight way from one to the other, with no point between.
        if (targets.length || !closed) stretches.push({ a: chain.a, b: chain.b, from, to, closed, targets, area: area + room, length });
      };
      if (!still.length) {
        // Round to itself with no corner left where it was: the whole line takes a new course.
        stretchOf(course.points, course.kept, Array.from(off), Array.from(out), chain.corners[run.start], chain.corners[run.start], true, runLength, cornersBetween(0, places + 1).area);
        continue;
      }
      const spans = run.closed ? still.length : still.length - 1;
      for (let index = 0; index < spans; index += 1) {
        const fromPlace = still[index];
        const toPlace = still[(index + 1) % still.length];
        const fromLength = runAt[fromPlace];
        // Once round and back to the same corner, for a closed run with only one that is still.
        const span = toPlace > fromPlace ? runAt[toPlace] - fromLength : runLength - fromLength + runAt[toPlace];
        const fromId = cornerId(fromPlace);
        const toId = cornerId(toPlace);
        const points = [p[fromId * 3], p[fromId * 3 + 1], p[fromId * 3 + 2]];
        const kept = [true];
        const offs = [0];
        const ups: number[] = [];
        // The old line's own corners between the two, and how far the new course leaves them.
        const between = cornersBetween(fromPlace, toPlace > fromPlace ? toPlace - fromPlace : places - fromPlace + toPlace);
        let moves = between.moves;
        // The points of the course between the two corners, in order: from the first one past the corner it begins at.
        let low = 0;
        let high = samples;
        while (low < high) {
          const middle = (low + high) >> 1;
          if (along[(lowest + middle) % samples] > fromLength + 1e-9) high = middle;
          else low = middle + 1;
        }
        for (let taken = 0; taken < samples; taken += 1) {
          const place = low + taken;
          if (!run.closed && place >= samples) break;
          const sample = (lowest + place) % samples;
          const gone = run.closed ? (along[sample] - fromLength + runLength) % runLength : along[sample] - fromLength;
          if (gone <= 1e-9 || gone >= span - 1e-9) break;
          points.push(course.points[sample * 3], course.points[sample * 3 + 1], course.points[sample * 3 + 2]);
          kept.push(course.kept[sample]);
          offs.push(off[sample]);
          // The two corners at the ends take the direction of the point next to them.
          if (!ups.length) ups.push(out[sample * 3], out[sample * 3 + 1], out[sample * 3 + 2]);
          ups.push(out[sample * 3], out[sample * 3 + 1], out[sample * 3 + 2]);
          if (off[sample] > worth) moves = true;
        }
        if (!moves) continue;
        if (!ups.length) {
          // No point of the course between the two: the direction there is that of the course's point before them.
          const [beside] = courseAt(fromLength, there);
          ups.push(out[beside * 3], out[beside * 3 + 1], out[beside * 3 + 2]);
        }
        points.push(p[toId * 3], p[toId * 3 + 1], p[toId * 3 + 2]);
        kept.push(true);
        offs.push(0);
        ups.push(ups[ups.length - 3], ups[ups.length - 2], ups[ups.length - 1]);
        stretchOf(points, kept, offs, ups, fromId, toId, false, span, between.area);
      }
    }
  }
  return stretches;
}

/**
 * The mesh while new lines are laid into it: its faces with the faces across their edges, so a face or an edge can be
 * divided in place and the faces round a corner gone through.
 */
class LaidMesh {
  readonly positions: number[];
  readonly faces: number[];
  readonly across: number[];
  readonly color: number[];
  readonly source: number[];
  /** A face at each corner, to go round it from. */
  readonly faceAt: number[];
  /** The edges of the line being laid, as numbers made of their two corners: one of them divided means the line crossed itself. */
  laying: Set<number> | null = null;
  crossedItself = false;
  /** The corners of the faces that were divided or took another colour: where the mesh is looked over once the lines are laid. */
  readonly touched = new Set<number>();
  /** The faces taken out again when the mesh is tidied. */
  private readonly gone: number[] = [];
  private removed = 0;

  constructor(mesh: SmoothMesh, neighbours: FaceNeighbours, colorOf: Int32Array) {
    this.positions = mesh.positions.slice();
    this.faces = mesh.faces.slice();
    this.across = Array.from(neighbours);
    this.color = Array.from(colorOf);
    const count = this.faces.length / 3;
    this.source = Array.from({ length: count }, (_, face) => face);
    this.faceAt = new Array(this.positions.length / 3).fill(-1);
    for (let face = 0; face < count; face += 1) for (let corner = 0; corner < 3; corner += 1) this.faceAt[this.faces[face * 3 + corner]] = face;
  }

  get faceCount() {
    return this.faces.length / 3;
  }

  key(a: number, b: number) {
    return a < b ? a * 67108864 + b : b * 67108864 + a;
  }

  /** The place (0 to 2) of a corner in a face, -1 when the face does not have it. */
  placeIn(face: number, corner: number) {
    const f = face * 3;
    return this.faces[f] === corner ? 0 : this.faces[f + 1] === corner ? 1 : this.faces[f + 2] === corner ? 2 : -1;
  }

  /** The faces round a corner, each once, both ways round from the one kept for it (a corner on the rim of an open mesh has no full round). */
  around(corner: number): number[] {
    const start = this.faceAt[corner];
    if (start < 0) return [];
    const found = [start];
    let face = start;
    for (let guard = 0; guard < 100000; guard += 1) {
      const place = this.placeIn(face, corner);
      if (place < 0) break;
      const next = this.across[face * 3 + ((place + 2) % 3)];
      if (next < 0 || next === start) {
        if (next < 0) {
          // The other way round from the start, up to the rim.
          let back = start;
          for (let guardBack = 0; guardBack < 100000; guardBack += 1) {
            const backPlace = this.placeIn(back, corner);
            if (backPlace < 0) break;
            const before = this.across[back * 3 + backPlace];
            if (before < 0 || before === start || found.includes(before)) break;
            found.push(before);
            back = before;
          }
        }
        break;
      }
      if (found.length > MAX_FAN) break;
      found.push(next);
      face = next;
    }
    return found;
  }

  /** The face in which the edge runs from `a` to `b`, -1 when there is none. */
  faceWithEdge(a: number, b: number) {
    for (const face of this.around(a)) {
      const place = this.placeIn(face, a);
      if (place >= 0 && this.faces[face * 3 + ((place + 1) % 3)] === b) return face;
    }
    return -1;
  }

  private setFace(face: number, a: number, b: number, c: number, ab: number, bc: number, ca: number) {
    const f = face * 3;
    this.faces[f] = a;
    this.faces[f + 1] = b;
    this.faces[f + 2] = c;
    this.across[f] = ab;
    this.across[f + 1] = bc;
    this.across[f + 2] = ca;
  }

  private addFace(like: number) {
    const face = this.faceCount;
    this.faces.push(0, 0, 0);
    this.across.push(-1, -1, -1);
    this.color.push(this.color[like]);
    this.source.push(this.source[like]);
    return face;
  }

  /** In `face`, the face `was` across one of its edges is now `now`. */
  private relink(face: number, was: number, now: number) {
    if (face < 0) return;
    const f = face * 3;
    if (this.across[f] === was) this.across[f] = now;
    else if (this.across[f + 1] === was) this.across[f + 1] = now;
    else if (this.across[f + 2] === was) this.across[f + 2] = now;
  }

  private addCorner(x: number, y: number, z: number, face: number) {
    this.positions.push(x, y, z);
    this.faceAt.push(face);
    return this.positions.length / 3 - 1;
  }

  /**
   * Divides the edge of `face` that begins at its corner number `place`, at the share `t` of its way: the face and the
   * one across become two each, and the new corner lies on the edge. The new corner is given back.
   */
  splitEdge(face: number, place: number, t: number) {
    const f = face * 3;
    const a = this.faces[f + place];
    const b = this.faces[f + ((place + 1) % 3)];
    const c = this.faces[f + ((place + 2) % 3)];
    const other = this.across[f + place];
    const bc = this.across[f + ((place + 1) % 3)];
    const ca = this.across[f + ((place + 2) % 3)];
    const p = this.positions;
    const m = this.addCorner(p[a * 3] + (p[b * 3] - p[a * 3]) * t, p[a * 3 + 1] + (p[b * 3 + 1] - p[a * 3 + 1]) * t, p[a * 3 + 2] + (p[b * 3 + 2] - p[a * 3 + 2]) * t, face);
    this.touched.add(a).add(b).add(c).add(m);
    if (this.laying?.has(this.key(a, b))) this.crossedItself = true;
    const second = this.addFace(face);
    let otherSecond = -1;
    let d = -1, ad = -1, db = -1;
    if (other >= 0) {
      const o = other * 3;
      const otherPlace = this.placeIn(other, b);
      d = this.faces[o + ((otherPlace + 2) % 3)];
      this.touched.add(d);
      ad = this.across[o + ((otherPlace + 1) % 3)];
      db = this.across[o + ((otherPlace + 2) % 3)];
      otherSecond = this.addFace(other);
    }
    // (a, b, c) becomes (a, m, c) and (m, b, c).
    this.setFace(face, a, m, c, otherSecond, second, ca);
    this.setFace(second, m, b, c, other, bc, face);
    this.relink(bc, face, second);
    if (this.faceAt[b] === face) this.faceAt[b] = second;
    if (other >= 0) {
      // (b, a, d) becomes (b, m, d) and (m, a, d).
      this.setFace(other, b, m, d, second, otherSecond, db);
      this.setFace(otherSecond, m, a, d, face, ad, other);
      this.relink(ad, other, otherSecond);
      if (this.faceAt[a] === other) this.faceAt[a] = otherSecond;
    }
    return m;
  }

  /** Divides `face` into three at a point in it; the new corner is given back. */
  splitFace(face: number, x: number, y: number, z: number) {
    const f = face * 3;
    const a = this.faces[f], b = this.faces[f + 1], c = this.faces[f + 2];
    const bc = this.across[f + 1];
    const ca = this.across[f + 2];
    const ab = this.across[f];
    const m = this.addCorner(x, y, z, face);
    this.touched.add(a).add(b).add(c).add(m);
    const second = this.addFace(face);
    const third = this.addFace(face);
    this.setFace(face, a, b, m, ab, second, third);
    this.setFace(second, b, c, m, bc, third, face);
    this.setFace(third, c, a, m, ca, face, second);
    this.relink(bc, face, second);
    this.relink(ca, face, third);
    if (this.faceAt[c] === face) this.faceAt[c] = second;
    return m;
  }

  /**
   * Lays a line from the corner `from` to the point given, over the faces between: the corner it arrives at is given
   * back (a corner that was there, or a new one on an edge or in a face), -1 where the mesh does not let it through.
   * Every corner the line passes is added to `path`.
   */
  layTo(from: number, x: number, y: number, z: number, path: number[]): number {
    const p = this.positions;
    let corner = from;
    let before = Number.POSITIVE_INFINITY;
    let stalled = 0;
    for (let guard = 0; guard < 200000; guard += 1) {
      const cx = p[corner * 3], cy = p[corner * 3 + 1], cz = p[corner * 3 + 2];
      const dx = x - cx, dy = y - cy, dz = z - cz;
      const distance = Math.hypot(dx, dy, dz);
      if (distance <= SNAP) return corner;
      // Each step brings the line nearer (a corner it is drawn to may lie a hair further); one that does not has lost its way.
      stalled = distance >= before ? stalled + 1 : 0;
      if (stalled > 2 || distance > before + 4 * SNAP) return -1;
      before = distance;
      // The face round the corner that the way to the point leads into: the one it lies in most nearly.
      let best = -1;
      let bestScore = Number.NEGATIVE_INFINITY;
      for (const face of this.around(corner)) {
        const place = this.placeIn(face, corner);
        if (place < 0) continue;
        const q1 = this.faces[face * 3 + ((place + 1) % 3)] * 3;
        const q2 = this.faces[face * 3 + ((place + 2) % 3)] * 3;
        const e1x = p[q1] - cx, e1y = p[q1 + 1] - cy, e1z = p[q1 + 2] - cz;
        const e2x = p[q2] - cx, e2y = p[q2 + 1] - cy, e2z = p[q2 + 2] - cz;
        const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
        const nn = nx * nx + ny * ny + nz * nz;
        if (nn < 1e-24) continue;
        const lift = (dx * nx + dy * ny + dz * nz) / nn;
        const fx = dx - nx * lift, fy = dy - ny * lift, fz = dz - nz * lift;
        const flat = Math.hypot(fx, fy, fz);
        // How far the way lies inside the face's angle at the corner, as sines: both not negative means inside.
        const n = Math.sqrt(nn);
        const s1 = ((e1y * fz - e1z * fy) * nx + (e1z * fx - e1x * fz) * ny + (e1x * fy - e1y * fx) * nz) / n;
        const s2 = ((fy * e2z - fz * e2y) * nx + (fz * e2x - fx * e2z) * ny + (fx * e2y - fy * e2x) * nz) / n;
        const l1 = Math.hypot(e1x, e1y, e1z), l2 = Math.hypot(e2x, e2y, e2z);
        const inside = flat > 1e-12 ? Math.min(s1 / (l1 * flat), s2 / (l2 * flat)) : -1;
        const isInside = inside >= -1e-9;
        const score = isInside ? flat / distance : inside - 2;
        if (score > bestScore) {
          bestScore = score;
          best = face;
        }
      }
      if (best < 0) return -1;
      const place = this.placeIn(best, corner);
      const i1 = this.faces[best * 3 + ((place + 1) % 3)];
      const i2 = this.faces[best * 3 + ((place + 2) % 3)];
      const e1x = p[i1 * 3] - cx, e1y = p[i1 * 3 + 1] - cy, e1z = p[i1 * 3 + 2] - cz;
      const e2x = p[i2 * 3] - cx, e2y = p[i2 * 3 + 1] - cy, e2z = p[i2 * 3 + 2] - cz;
      const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      const nn = nx * nx + ny * ny + nz * nz;
      const n = Math.sqrt(nn);
      const lift = (dx * nx + dy * ny + dz * nz) / nn;
      const fx = dx - nx * lift, fy = dy - ny * lift, fz = dz - nz * lift;
      // Twice the areas of the triangles the way makes with the face's two edges at the corner, and of the face.
      const s1 = Math.max(0, ((e1y * fz - e1z * fy) * nx + (e1z * fx - e1x * fz) * ny + (e1x * fy - e1y * fx) * nz) / n);
      const s2 = Math.max(0, ((fy * e2z - fz * e2y) * nx + (fz * e2x - fx * e2z) * ny + (fx * e2y - fy * e2x) * nz) / n);
      const l1 = Math.hypot(e1x, e1y, e1z), l2 = Math.hypot(e2x, e2y, e2z);
      const far = Math.hypot(p[i2 * 3] - p[i1 * 3], p[i2 * 3 + 1] - p[i1 * 3 + 1], p[i2 * 3 + 2] - p[i1 * 3 + 2]);
      if (s1 + s2 < 1e-18) return -1;
      // Where the way meets the edge across from the corner, as a share of that edge, and how many times the way to the point that is.
      const u = s1 / (s1 + s2);
      const reach = n / (s1 + s2);
      const tx = cx + fx, ty = cy + fy, tz = cz + fz;
      let next: number;
      if (reach >= 1 - 1e-12) {
        // The point lies in this face (or on its far edge): the line ends here.
        const off1 = s1 / l1;
        const off2 = s2 / l2;
        const along = Math.hypot(fx, fy, fz);
        let arrived = true;
        if (Math.hypot(tx - p[i1 * 3], ty - p[i1 * 3 + 1], tz - p[i1 * 3 + 2]) <= SNAP) next = i1;
        else if (Math.hypot(tx - p[i2 * 3], ty - p[i2 * 3 + 1], tz - p[i2 * 3 + 2]) <= SNAP) next = i2;
        // An edge is not divided at its end, or a face without area would be left: the way ends at the corner there, or goes on from it.
        else if (off1 <= SNAP / 4 || off2 <= SNAP / 4) {
          const first = off1 <= SNAP / 4;
          const length = first ? l1 : l2;
          if (along <= SNAP) return corner;
          if (along >= length - SNAP) {
            next = first ? i1 : i2;
            arrived = along <= length + SNAP;
          } else next = first ? this.splitEdge(best, place, along / l1) : this.splitEdge(best, (place + 2) % 3, 1 - along / l2);
        } else if ((1 - 1 / reach) * (n / far) <= SNAP / 4) next = u * far <= SNAP ? i1 : (1 - u) * far <= SNAP ? i2 : this.splitEdge(best, (place + 1) % 3, u);
        else next = this.splitFace(best, tx, ty, tz);
        path.push(next);
        this.laying?.add(this.key(corner, next));
        if (arrived) return next;
        corner = next;
        continue;
      }
      if (u * far <= SNAP) next = i1;
      else if ((1 - u) * far <= SNAP) next = i2;
      else next = this.splitEdge(best, (place + 1) % 3, u);
      path.push(next);
      this.laying?.add(this.key(corner, next));
      corner = next;
    }
    return -1;
  }

  /**
   * The faces between the old course and the line just laid (`path`, its corners in order) take the colour of their
   * side: `a` on its left, `b` on its right. Only faces of the other of the two colours change, and no more of them
   * than `most` mm² in all; with more, the line does not close them in, and nothing is changed (false).
   */
  recolor(path: number[], a: number, b: number, most: number) {
    const barrier = new Set<number>();
    for (let index = 0; index + 1 < path.length; index += 1) barrier.add(this.key(path[index], path[index + 1]));
    const changed: number[] = [];
    const was: number[] = [];
    let area = 0;
    const p = this.positions;
    const flood = (seed: number, to: number, fromColor: number) => {
      if (seed < 0 || this.color[seed] !== fromColor) return true;
      const queue = [seed];
      this.color[seed] = to;
      changed.push(seed);
      was.push(fromColor);
      while (queue.length) {
        const face = queue.pop()!;
        const f = face * 3;
        const i = this.faces[f] * 3, j = this.faces[f + 1] * 3, k = this.faces[f + 2] * 3;
        const ux = p[j] - p[i], uy = p[j + 1] - p[i + 1], uz = p[j + 2] - p[i + 2];
        const vx = p[k] - p[i], vy = p[k + 1] - p[i + 1], vz = p[k + 2] - p[i + 2];
        area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
        if (area > most) return false;
        for (let place = 0; place < 3; place += 1) {
          const next = this.across[f + place];
          if (next < 0 || this.color[next] !== fromColor) continue;
          if (barrier.has(this.key(this.faces[f + place], this.faces[f + ((place + 1) % 3)]))) continue;
          this.color[next] = to;
          changed.push(next);
          was.push(fromColor);
          queue.push(next);
        }
      }
      return true;
    };
    let ok = true;
    for (let index = 0; index + 1 < path.length && ok; index += 1) {
      ok = flood(this.faceWithEdge(path[index], path[index + 1]), a, b) && flood(this.faceWithEdge(path[index + 1], path[index]), b, a);
    }
    if (!ok) changed.forEach((face, index) => {
      this.color[face] = was[index];
    });
    else changed.forEach((face) => this.touched.add(this.faces[face * 3]).add(this.faces[face * 3 + 1]).add(this.faces[face * 3 + 2]));
    return ok;
  }

  /**
   * Takes out the corners the mesh no longer needs where lines were laid: one that lies in the flat of the faces round
   * it, all of one colour, or on a straight line between two neighbours that is the only border or the only bend there.
   * Each is drawn onto a neighbour (onto one of those two, on a line), which leaves the surface and the colours exactly
   * as they are and the mesh closed: the corners of the old jagged border go, and those where the new one crossed the
   * edges they held up. How many went is given back.
   */
  tidy() {
    const p = this.positions;
    const queue = [...this.touched];
    const waiting = new Uint8Array(p.length / 3);
    for (const corner of queue) waiting[corner] = 1;
    const normal = (a: number, b: number, c: number, out: Vec) => {
      const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2];
      const vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
      out[0] = uy * vz - uz * vy;
      out[1] = uz * vx - ux * vz;
      out[2] = ux * vy - uy * vx;
      return Math.hypot(out[0], out[1], out[2]);
    };
    const n1: Vec = [0, 0, 0];
    const n2: Vec = [0, 0, 0];
    let guard = queue.length * 8 + 1000;
    while (queue.length && guard > 0) {
      guard -= 1;
      const v = queue.pop()!;
      waiting[v] = 0;
      if (this.faceAt[v] < 0) continue;
      const fan = this.around(v);
      // A corner with all its faces round it, in order; one on the rim of an open mesh stays, and so does one with more
      // faces than are gone round (around): taken with part of them only, the mesh would tear.
      if (fan.length < 3 || fan.length > MAX_FAN) continue;
      let whole = true;
      const ring: number[] = [];
      /** For each neighbour in the ring, whether the edge to it is a border of colours or a bend of the surface. */
      const marked: number[] = [];
      for (const face of fan) {
        const place = this.placeIn(face, v);
        const next = this.across[face * 3 + place];
        if (place < 0 || next < 0 || this.across[face * 3 + ((place + 2) % 3)] < 0) {
          whole = false;
          break;
        }
        const to = this.faces[face * 3 + ((place + 1) % 3)];
        ring.push(to);
        // The face across the edge from v to this neighbour.
        const l1 = normal(this.faces[face * 3], this.faces[face * 3 + 1], this.faces[face * 3 + 2], n1);
        const l2 = normal(this.faces[next * 3], this.faces[next * 3 + 1], this.faces[next * 3 + 2], n2);
        const bent = l1 < 1e-18 || l2 < 1e-18 || (n1[0] * n2[0] + n1[1] * n2[1] + n1[2] * n2[2]) / (l1 * l2) < 1 - 1e-9;
        marked.push((this.color[face] !== this.color[next] ? 1 : 0) | (bent ? 2 : 0));
      }
      if (!whole || new Set(ring).size !== ring.length) continue;
      const lines = marked.filter((mark) => mark !== 0).length;
      let onto: number[];
      if (lines === 0) {
        onto = ring;
      } else if (lines === 2) {
        // On a line: straight through the corner, or it is a corner of that line and stays.
        const ends = ring.filter((_, index) => marked[index] !== 0);
        const kinds = marked.filter((mark) => mark !== 0);
        if (kinds[0] !== kinds[1]) continue;
        const [a, b] = ends;
        const ax = p[a * 3] - p[v * 3], ay = p[a * 3 + 1] - p[v * 3 + 1], az = p[a * 3 + 2] - p[v * 3 + 2];
        const bx = p[b * 3] - p[v * 3], by = p[b * 3 + 1] - p[v * 3 + 1], bz = p[b * 3 + 2] - p[v * 3 + 2];
        const la = Math.hypot(ax, ay, az), lb = Math.hypot(bx, by, bz);
        if (la < 1e-12 || lb < 1e-12 || ax * bx + ay * by + az * bz > 0) continue;
        const off = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / Math.hypot(bx - ax, by - ay, bz - az);
        if (off > 1e-7) continue;
        onto = ends;
      } else {
        continue;
      }
      // The neighbour it is best drawn onto: every face it leaves keeps its side up and none becomes a sliver for it.
      let best = -1;
      let bestScore = 1e-7;
      for (const u of onto) {
        let score = Number.POSITIVE_INFINITY;
        for (const face of fan) {
          const f = face * 3;
          const [i, j, k] = [this.faces[f], this.faces[f + 1], this.faces[f + 2]];
          if (i === u || j === u || k === u) continue;
          const before = normal(i, j, k, n1);
          const after = normal(i === v ? u : i, j === v ? u : j, k === v ? u : k, n2);
          const [x, y, z] = [i === v ? u : i, j === v ? u : j, k === v ? u : k];
          const longest = Math.max(
            (p[y * 3] - p[x * 3]) ** 2 + (p[y * 3 + 1] - p[x * 3 + 1]) ** 2 + (p[y * 3 + 2] - p[x * 3 + 2]) ** 2,
            (p[z * 3] - p[y * 3]) ** 2 + (p[z * 3 + 1] - p[y * 3 + 1]) ** 2 + (p[z * 3 + 2] - p[y * 3 + 2]) ** 2,
            (p[x * 3] - p[z * 3]) ** 2 + (p[x * 3 + 1] - p[z * 3 + 1]) ** 2 + (p[x * 3 + 2] - p[z * 3 + 2]) ** 2,
          );
          const turned = before > 1e-18 && after > 1e-18 ? (n1[0] * n2[0] + n1[1] * n2[1] + n1[2] * n2[2]) / (before * after) : -1;
          score = Math.min(score, turned < 1 - 1e-9 ? -1 : after / longest);
          if (score <= bestScore) break;
        }
        if (score <= bestScore || !Number.isFinite(score)) continue;
        // Drawn together, the two corners may share no neighbour but the two across their edge, or the mesh folds onto itself.
        const others = new Set<number>();
        const beside = this.around(u);
        if (beside.length > MAX_FAN) continue;
        for (const face of beside) for (let place = 0; place < 3; place += 1) others.add(this.faces[face * 3 + place]);
        let shared = 0;
        for (const corner of ring) if (corner !== u && others.has(corner)) shared += 1;
        if (shared !== 2) continue;
        best = u;
        bestScore = score;
      }
      if (best < 0) continue;
      this.collapse(v, best, fan);
      // Its neighbours may be free to go now; only those where lines were laid are looked at, not the whole flat side of a body.
      for (const corner of ring) {
        if (waiting[corner] || !this.touched.has(corner)) continue;
        waiting[corner] = 1;
        queue.push(corner);
      }
    }
    return this.removed;
  }

  /** Draws the corner `v` onto its neighbour `u`: the two faces between them go, the others of `v` (`fan`) take `u` in its place. */
  private collapse(v: number, u: number, fan: number[]) {
    const one = this.faceWithEdge(v, u);
    const other = this.faceWithEdge(u, v);
    if (one < 0 || other < 0) return;
    for (const face of [one, other]) {
      const f = face * 3;
      const third = this.placeIn(face, face === one ? u : v);
      // The corner across from the edge that goes, and the two faces beyond the edges to it.
      const apex = this.faces[f + ((third + 1) % 3)];
      const first = this.across[f + third];
      const second = this.across[f + ((third + 1) % 3)];
      this.relink(first, face, second);
      this.relink(second, face, first);
      if (this.faceAt[apex] === face) this.faceAt[apex] = first >= 0 ? first : second;
      this.gone[face] = 1;
    }
    let kept = -1;
    for (const face of fan) {
      if (face === one || face === other) continue;
      const place = this.placeIn(face, v);
      if (place >= 0) this.faces[face * 3 + place] = u;
      kept = face;
    }
    if (this.faceAt[u] === one || this.faceAt[u] === other) this.faceAt[u] = kept;
    this.faceAt[v] = -1;
    this.removed += 1;
  }

  /** The mesh as it is now, the faces and corners that went left out: the corners, the faces, each face's colour and where it came from. */
  finished() {
    const cornerId = new Int32Array(this.positions.length / 3).fill(-1);
    const positions: number[] = [];
    const faces: number[] = [];
    const color: number[] = [];
    const source: number[] = [];
    for (let face = 0; face < this.faceCount; face += 1) {
      if (this.gone[face]) continue;
      for (let place = 0; place < 3; place += 1) {
        const corner = this.faces[face * 3 + place];
        if (cornerId[corner] < 0) {
          cornerId[corner] = positions.length / 3;
          positions.push(this.positions[corner * 3], this.positions[corner * 3 + 1], this.positions[corner * 3 + 2]);
        }
        faces.push(cornerId[corner]);
      }
      color.push(this.color[face]);
      source.push(this.source[face]);
    }
    return { positions, faces, color, source };
  }
}

function prepared(mesh: SmoothMesh, neighbours: FaceNeighbours, options: PaintSmoothOptions) {
  if (!mesh.faces.length || !(options.strength > 0)) return null;
  const borders = findBorders(mesh, neighbours, Math.min(PAINT_SMOOTH_MAX_ANGLE, Math.max(PAINT_SMOOTH_MIN_ANGLE, options.angle)));
  if (!borders.chains.length) return null;
  const stretches = plannedStretches(mesh, borders, options);
  return stretches.length ? { borders, stretches } : null;
}

/**
 * The new courses the borders of a painted mesh would take, to show before they are laid: straight pieces from point to
 * point, as pairs of points. Null where no border would move.
 */
export function paintSmoothLines(mesh: SmoothMesh, neighbours: FaceNeighbours, options: PaintSmoothOptions): PaintSmoothLines | null {
  const plan = prepared(mesh, neighbours, options);
  if (!plan) return null;
  const lines: number[] = [];
  let moved = 0;
  const p = mesh.positions;
  for (const stretch of plan.stretches) {
    const points = stretch.closed
      ? [...stretch.targets, stretch.targets[0], stretch.targets[1], stretch.targets[2]]
      : [p[stretch.from * 3], p[stretch.from * 3 + 1], p[stretch.from * 3 + 2], ...stretch.targets, p[stretch.to * 3], p[stretch.to * 3 + 1], p[stretch.to * 3 + 2]];
    for (let index = 0; index + 5 < points.length; index += 3) lines.push(points[index], points[index + 1], points[index + 2], points[index + 3], points[index + 4], points[index + 5]);
    moved += stretch.length;
  }
  return { lines: Float32Array.from(lines), moved };
}

/**
 * A painted mesh with the borders between its colours smoothed (see the top of the file). `neighbours`: for each face
 * the faces across its edges. Null where no border moves: the mesh is as smooth as this makes it.
 */
export function smoothPaintBorders(mesh: SmoothMesh, neighbours: FaceNeighbours, options: PaintSmoothOptions): PaintSmoothResult | null {
  const plan = prepared(mesh, neighbours, options);
  if (!plan) return null;
  const laid = new LaidMesh(mesh, neighbours, plan.borders.colorOf);
  const startFaces = laid.faceCount;
  const most = options.maxNewFaces ?? Math.max(40_000, startFaces);
  let moved = 0;
  let limited = false;
  for (const stretch of plan.stretches) {
    if (laid.faceCount - startFaces > most) {
      limited = true;
      break;
    }
    const path: number[] = [];
    laid.laying = new Set();
    laid.crossedItself = false;
    let corner = stretch.from;
    let ok = true;
    let begin = stretch.from;
    const targets = stretch.targets;
    let first = 0;
    if (stretch.closed) {
      // Round to itself: the line begins at its first point, reached from the old line by a way that is no border.
      const reached = laid.layTo(stretch.from, targets[0], targets[1], targets[2], []);
      laid.laying.clear();
      laid.crossedItself = false;
      if (reached < 0) continue;
      begin = reached;
      corner = reached;
      first = 3;
    }
    path.push(begin);
    for (let index = first; index < targets.length && ok; index += 3) {
      const reached = laid.layTo(corner, targets[index], targets[index + 1], targets[index + 2], path);
      if (reached < 0) ok = false;
      else corner = reached;
    }
    if (ok) {
      const end = stretch.closed ? begin : stretch.to;
      const reached = laid.layTo(corner, laid.positions[end * 3], laid.positions[end * 3 + 1], laid.positions[end * 3 + 2], path);
      ok = reached === end;
    }
    laid.laying = null;
    if (!ok || laid.crossedItself || path.length < 2) continue;
    // What lies between the two courses, and some more for the faces the line only touches.
    if (laid.recolor(path, stretch.a, stretch.b, stretch.area * 4 + stretch.length * 0.05 + 1e-3)) moved += stretch.length;
  }
  if (moved <= 0) return null;
  const tidied = options.tidy === false ? 0 : laid.tidy();
  const done = laid.finished();
  return {
    mesh: { positions: done.positions, faces: done.faces, colors: done.color.map((id) => plan.borders.palette[id]) },
    // A face left after corners went may lie over several of the faces given: it no longer says which one it came from.
    source: tidied ? null : Int32Array.from(done.source),
    moved,
    limited,
  };
}
