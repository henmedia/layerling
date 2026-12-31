import { monotoneCubic, monotoneSlopes } from "@/lib/monotoneCubic";

/**
 * The smooth loft through more than two sketches (Discussions #1073, #3164): every outline as cubic pieces, all of
 * them cut into the same number of pieces that belong together, and the pieces led up the height by a monotone
 * cubic. Every outline is met exactly where its sketch stands, and between two of them nothing swings out past them.
 *
 * Which piece belongs to which is read off the outlines' features - their corners and tight rounds. A feature that
 * clearly has a partner on the next outline goes to it; one that has none, or two that suit it alike (the keel of a V
 * between the two bilges of a U), runs out on the next outline at its share of the way between its neighbours.
 */
export type LoftPoint = { x: number; z: number };
export type LoftCubic = readonly [LoftPoint, LoftPoint, LoftPoint, LoftPoint];

const TURN = 2 * Math.PI;
/** Steps the length of a cubic is measured in. */
const LENGTH_STEPS = 32;
/** Points an outline is compared at with the next to find where it starts. */
const COMPARED = 240;
/** Two outlines turning by more than this between two pieces have a corner there. */
const CORNER = (10 * Math.PI) / 180;
/** A round turning at least so far is a feature, as a corner is. */
const ROUND = (40 * Math.PI) / 180;
/** Cuts of two outlines closer than this share of the way round are one: each keeps its own point there. */
const SAME_CUT = 3e-3;

const mix = (a: LoftPoint, b: LoftPoint, t: number): LoftPoint => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
const wrap = (value: number) => ((value % 1) + 1) % 1;

export const straightCubic = (a: LoftPoint, b: LoftPoint): LoftCubic => [a, mix(a, b, 1 / 3), mix(a, b, 2 / 3), b];

export function cubicPoint([a, b, c, d]: LoftCubic, t: number): LoftPoint {
  const s = 1 - t;
  const [wa, wb, wc, wd] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
  return { x: wa * a.x + wb * b.x + wc * c.x + wd * d.x, z: wa * a.z + wb * b.z + wc * c.z + wd * d.z };
}

function splitCubic([a, b, c, d]: LoftCubic, t: number): [LoftCubic, LoftCubic] {
  const ab = mix(a, b, t);
  const bc = mix(b, c, t);
  const cd = mix(c, d, t);
  const abc = mix(ab, bc, t);
  const bcd = mix(bc, cd, t);
  const middle = mix(abc, bcd, t);
  return [[a, ab, abc, middle], [middle, bcd, cd, d]];
}

/** The part of a cubic between two of its parameters. */
function cubicPart(cubic: LoftCubic, from: number, to: number): LoftCubic {
  if (to <= from) {
    const p = cubicPoint(cubic, Math.min(1, Math.max(0, from)));
    return [p, p, p, p];
  }
  const upTo = to >= 1 ? cubic : splitCubic(cubic, to)[0];
  return from <= 0 ? upTo : splitCubic(upTo, from / to)[1];
}

/** The area a closed outline of cubics encloses, positive one way round and negative the other; exact. */
export function cubicLoopArea(loop: readonly LoftCubic[]) {
  // x dz is of degree five along a cubic, which three Gauss points integrate exactly.
  const nodes = [[0.5 - Math.sqrt(0.15), 5 / 18], [0.5, 8 / 18], [0.5 + Math.sqrt(0.15), 5 / 18]];
  let area = 0;
  for (const cubic of loop) {
    const [a, b, c, d] = cubic;
    for (const [t, weight] of nodes) {
      const s = 1 - t;
      const dx = 3 * (s * s * (b.x - a.x) + 2 * s * t * (c.x - b.x) + t * t * (d.x - c.x));
      const dz = 3 * (s * s * (b.z - a.z) + 2 * s * t * (c.z - b.z) + t * t * (d.z - c.z));
      const point = cubicPoint(cubic, t);
      area += (weight * (point.x * dz - point.z * dx)) / 2;
    }
  }
  return area;
}

type Feature = { share: number; at: LoftPoint };
type Outline = {
  cubics: LoftCubic[];
  /** The share of the way round at which each cubic starts. */
  starts: number[];
  /** Along each cubic, the share of the whole length covered at every LENGTH_STEPS-th of its parameter. */
  tables: number[][];
  features: Feature[];
  /** The outline's own box, in which it is compared with the next one. */
  middle: LoftPoint;
  half: LoftPoint;
};

/** The directions a cubic leaves and arrives in; handles lying on their point are passed over. */
function cubicEnds(cubic: LoftCubic) {
  const direction = (from: LoftPoint, to: LoftPoint) => ({ x: to.x - from.x, z: to.z - from.z });
  const apart = (d: LoftPoint) => Math.hypot(d.x, d.z) > 1e-7;
  const leaving = [cubic[1], cubic[2], cubic[3]].map((point) => direction(cubic[0], point)).find(apart) ?? { x: 0, z: 0 };
  const arriving = [cubic[2], cubic[1], cubic[0]].map((point) => direction(point, cubic[3])).find(apart) ?? { x: 0, z: 0 };
  return { leaving, arriving };
}

const turnBetween = (a: LoftPoint, b: LoftPoint) => Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z);

/** How far a cubic turns along its way, with its sign. */
function cubicTurn(cubic: LoftCubic) {
  let turned = 0;
  let before: LoftPoint | null = null;
  let last = cubic[0];
  for (let step = 1; step <= 16; step += 1) {
    const point = cubicPoint(cubic, step / 16);
    const direction = { x: point.x - last.x, z: point.z - last.z };
    if (before) turned += turnBetween(before, direction);
    before = direction;
    last = point;
  }
  return turned;
}

function outlineOf(drawn: readonly LoftCubic[]): Outline {
  const cubics = cubicLoopArea(drawn) < 0 ? drawn.map(([a, b, c, d]): LoftCubic => [d, c, b, a]).reverse() : [...drawn];
  const lengths = cubics.map((cubic) => {
    const along = [0];
    let last = cubic[0];
    for (let step = 1; step <= LENGTH_STEPS; step += 1) {
      const point = cubicPoint(cubic, step / LENGTH_STEPS);
      along.push(along[step - 1] + Math.hypot(point.x - last.x, point.z - last.z));
      last = point;
    }
    return along;
  });
  const total = lengths.reduce((sum, along) => sum + along[LENGTH_STEPS], 0);
  const starts: number[] = [];
  const tables: number[][] = [];
  let run = 0;
  lengths.forEach((along, index) => {
    if (total > 0) {
      starts.push(run / total);
      tables.push(along.map((length) => (run + length) / total));
      run += along[LENGTH_STEPS];
    } else {
      const s0 = index / lengths.length;
      const s1 = (index + 1) / lengths.length;
      starts.push(s0);
      tables.push(along.map((_, step) => s0 + ((s1 - s0) * step) / LENGTH_STEPS));
    }
  });
  const xs: number[] = [];
  const zs: number[] = [];
  for (const cubic of cubics) for (let step = 0; step < 16; step += 1) {
    const point = cubicPoint(cubic, step / 16);
    xs.push(point.x);
    zs.push(point.z);
  }
  const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const outline: Outline = {
    cubics, starts, tables, features: [],
    middle: { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 },
    half: { x: Math.max(1e-6, (maxX - minX) / 2), z: Math.max(1e-6, (maxZ - minZ) / 2) },
  };
  outline.features = featuresOf(outline);
  return outline;
}

/** The corners of an outline and its tight rounds, each round at its middle, in the order they come. */
function featuresOf(outline: Outline): Feature[] {
  const { cubics, starts } = outline;
  const count = cubics.length;
  const ends = cubics.map(cubicEnds);
  const turns = cubics.map(cubicTurn);
  const sharp = cubics.map((_, index) => Math.abs(turnBetween(ends[(index + count - 1) % count].arriving, ends[index].leaving)) > CORNER);
  const shares = new Set<number>();
  sharp.forEach((corner, index) => {
    if (corner) shares.add(starts[index]);
  });
  const curved = (index: number) => Math.abs(turns[index]) > 1e-3;
  /** Whether the piece goes on with the bend of the one before it. */
  const goesOn = (index: number) => !sharp[index] && curved(index) && curved((index + count - 1) % count) && turns[index] * turns[(index + count - 1) % count] > 0;
  for (let first = 0; first < count; first += 1) {
    if (!curved(first) || goesOn(first)) continue;
    let turned = 0;
    let length = 0;
    for (let step = 0; step < count; step += 1) {
      const index = (first + step) % count;
      if (step > 0 && !goesOn(index)) break;
      turned += Math.abs(turns[index]);
      length += outline.tables[index][LENGTH_STEPS] - starts[index];
    }
    // Tight: its radius is at most half that of a circle as long as the whole outline.
    if (turned >= ROUND && turned <= Math.PI * 0.9 && length / turned <= 0.5 / TURN) shares.add(wrap(starts[first] + length / 2));
  }
  return [...shares].sort((a, b) => a - b).map((share) => ({ share, at: inBox(outline, pointAt(outline, share)) }));
}

/** Where on which cubic a share of the way round lies. */
function placeAt(outline: Outline, share: number) {
  const at = wrap(share);
  let index = outline.starts.length - 1;
  while (index > 0 && outline.starts[index] > at) index -= 1;
  const table = outline.tables[index];
  let step = 0;
  while (step < LENGTH_STEPS - 1 && table[step + 1] < at) step += 1;
  const span = table[step + 1] - table[step];
  return { index, t: Math.min(1, Math.max(0, (step + (span > 0 ? (at - table[step]) / span : 0)) / LENGTH_STEPS)) };
}

function pointAt(outline: Outline, share: number) {
  const { index, t } = placeAt(outline, share);
  return cubicPoint(outline.cubics[index], t);
}

/** A point as seen in the outline's own box: a deck edge is at the top right whatever the rib's size. */
const inBox = (outline: Outline, point: LoftPoint): LoftPoint => ({ x: (point.x - outline.middle.x) / outline.half.x, z: (point.z - outline.middle.z) / outline.half.z });

const apart = (a: LoftPoint, b: LoftPoint) => Math.hypot(a.x - b.x, a.z - b.z);

/** How much further along `next` the point lies that belongs to the start of `outline`: where the two lie closest all the way round. */
function bestStart(outline: Outline, next: Outline) {
  const sampled = (of: Outline) => Array.from({ length: COMPARED }, (_, index) => inBox(of, pointAt(of, index / COMPARED)));
  const here = sampled(outline);
  const there = sampled(next);
  let best = 0;
  let least = Number.POSITIVE_INFINITY;
  for (let shift = 0; shift < COMPARED; shift += 1) {
    let sum = 0;
    for (let index = 0; index < COMPARED; index += 1) sum += apart(here[index], there[(index + shift) % COMPARED]) ** 2;
    if (sum < least - 1e-9) {
      least = sum;
      best = shift;
    }
  }
  // Found in steps of the comparison; where two joints meet within a step of it, they are what belongs together.
  const found = best / COMPARED;
  let kept = found;
  let nearest = 1 / COMPARED;
  for (const a of outline.starts) for (const b of next.starts) {
    const off = wrap(b - a - found + 0.5) - 0.5;
    if (Math.abs(off) < nearest) {
      nearest = Math.abs(off);
      kept = found + off;
    }
  }
  return kept;
}

/** Which feature of `outline` goes to which of `next`, as pairs of their numbers in the order they come round. */
function featurePairs(outline: Outline, next: Outline): Array<[number, number]> {
  const a = outline.features;
  const b = next.features;
  if (!a.length || !b.length) return [];
  if (a.length === b.length) {
    // As many on both: they go one to one, turned against each other the way they lie closest.
    const sums = a.map((_, turn) => a.reduce((sum, feature, index) => sum + apart(feature.at, b[(index + turn) % b.length].at) ** 2, 0));
    const best = sums.indexOf(Math.min(...sums));
    const second = Math.min(...sums.filter((_, turn) => turn !== best), Number.POSITIVE_INFINITY);
    // Two turns as good as each other (a square over one standing on its corner) would twist the body one way: neither is taken.
    if (sums[best] < 0.8 * second && sums[best] / a.length <= 1) return a.map((_, index) => [index, (index + best) % b.length]);
  }
  const clear = (from: Feature, others: readonly Feature[]) => {
    const order = others.map((other, index) => ({ index, distance: apart(from.at, other.at) })).sort((x, y) => x.distance - y.distance);
    return order[0].distance <= 0.8 && (order.length < 2 || order[0].distance <= 0.75 * order[1].distance) ? order[0].index : -1;
  };
  const pairs = a.flatMap((feature, index): Array<[number, number]> => {
    const partner = clear(feature, b);
    return partner >= 0 && clear(b[partner], a) === index ? [[index, partner]] : [];
  });
  // Round both outlines the pairs come in the same order; one that crosses another is let go, the furthest apart first.
  const crossed = () => pairs.filter(([, partner], index) => pairs[(index + 1) % pairs.length][1] < partner).length > 1;
  while (pairs.length > 2 && crossed()) {
    const distances = pairs.map(([i, j]) => apart(a[i].at, b[j].at));
    pairs.splice(distances.indexOf(Math.max(...distances)), 1);
  }
  return pairs;
}

type ShareMap = (share: number) => number;

/** The share on `outline` that belongs to a share on `next`; one turn further on one is one turn further on the other. */
function mapBack(outline: Outline, next: Outline): ShareMap {
  const pairs = featurePairs(outline, next);
  if (!pairs.length) {
    const shift = bestStart(outline, next);
    return (share) => share - shift;
  }
  const knots = pairs.map(([i, j]) => ({ from: next.features[j].share, to: outline.features[i].share })).sort((x, y) => x.from - y.from);
  for (let index = 1; index < knots.length; index += 1) while (knots[index].to < knots[index - 1].to) knots[index].to += 1;
  if (knots.length === 1) return (share) => share - knots[0].from + knots[0].to;
  // Led on past both ends, so the curve is the same every turn; a curve without kinks keeps rounds round.
  const rows = [-2, -1, 0, 1, 2].flatMap((turn) => knots.map(({ from, to }) => ({ from: from + turn, to: to + turn })));
  const curve = monotoneCubic(rows.map(({ from }) => from), rows.map(({ to }) => to));
  return (share) => {
    const turn = Math.floor(share);
    return curve(share - turn) + turn;
  };
}

/** The share a rising map gives `value` at. */
function inverted(map: ShareMap, value: number) {
  let low = value - map(0) - 1.5;
  let high = low + 3;
  for (let step = 0; step < 48; step += 1) {
    const middle = (low + high) / 2;
    if (map(middle) < value) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/**
 * The outlines cut into the same number of cubics, the first of each belonging together, and so on. An outline is
 * only cut, never moved: its pieces are the curves it was drawn with.
 */
export function matchedLoftOutlines(drawn: ReadonlyArray<readonly LoftCubic[]>): LoftCubic[][] {
  const outlines = drawn.map(outlineOf);
  // A share of every outline as a share of the first.
  const maps: ShareMap[] = [(share) => share];
  for (let index = 1; index < outlines.length; index += 1) {
    const back = mapBack(outlines[index - 1], outlines[index]);
    const before = maps[index - 1];
    maps.push((share) => before(back(share)));
  }
  const cuts = outlines.flatMap((outline, section) => outline.starts.map((start) => ({ section, start, at: wrap(maps[section](start)) }))).sort((a, b) => a.at - b.at);
  // Begun after the widest gap, so no group of cuts lies across the start.
  let first = 0;
  let widest = -1;
  cuts.forEach((cut, index) => {
    const gap = index ? cut.at - cuts[index - 1].at : cut.at + 1 - cuts[cuts.length - 1].at;
    if (gap > widest) {
      widest = gap;
      first = index;
    }
  });
  type Group = { from: number; at: number; own: Map<number, number> };
  const groups: Group[] = [];
  cuts.forEach((_, step) => {
    const index = (first + step) % cuts.length;
    const at = cuts[index].at + (index < first ? 1 : 0);
    const last = groups[groups.length - 1];
    const { section, start } = cuts[index];
    if (last && at - last.from <= SAME_CUT && !last.own.has(section)) {
      last.own.set(section, start);
      last.at = (last.from + at) / 2;
    } else groups.push({ from: at, at, own: new Map([[section, start]]) });
  });
  return outlines.map((outline, section) => {
    const shares = groups.map((group) => group.own.get(section) ?? inverted(maps[section], group.at));
    // One turn on from the first, each further along than the one before.
    const rising = (values: number[]) => values.every((value, index) => index === 0 || (value > values[index - 1] + 1e-7 && value < values[0] + 1 - 1e-7));
    const unwrapped = (values: number[]) => values.map((value) => values[0] + wrap(value - values[0]));
    let stops = unwrapped(shares);
    if (!rising(stops)) {
      // A cut that fell on the wrong side of the outline's own one beside it: spread between its own ones instead.
      const own = groups.flatMap((group, index) => (group.own.has(section) ? [index] : []));
      const base = groups[own[0]].own.get(section)!;
      stops = groups.map(() => 0);
      own.forEach((from, order) => {
        const to = own[(order + 1) % own.length];
        const steps = (to - from + groups.length - 1) % groups.length + 1;
        const start = wrap(groups[from].own.get(section)! - base);
        const end = order === own.length - 1 ? 1 : wrap(groups[to].own.get(section)! - base);
        for (let step = 0; step < steps; step += 1) stops[(from + step) % groups.length] = base + start + ((end - start) * step) / steps;
      });
      stops = unwrapped(stops);
    }
    let last: LoftPoint | null = null;
    const pieces = stops.map((from, index): LoftCubic => {
      const to = index + 1 < stops.length ? stops[index + 1] : stops[0] + 1;
      const middle = (from + to) / 2;
      const { index: cubic } = placeAt(outline, middle);
      const table = outline.tables[cubic];
      const within = (share: number) => {
        const near = share - Math.floor(middle);
        if (near <= table[0] + 1e-9) return 0;
        if (near >= table[LENGTH_STEPS] - 1e-9) return 1;
        return placeAt(outline, near).t;
      };
      const [a, b, c, d] = cubicPart(outline.cubics[cubic], within(from), within(to));
      const piece: LoftCubic = [last ?? a, b, c, d];
      last = d;
      return piece;
    });
    const [, b, c, d] = pieces[0];
    pieces[0] = [last!, b, c, d];
    return pieces;
  });
}

/** The matched outlines led up through their heights: the loop of cubics at any height. */
export function smoothLoftLoops(matched: ReadonlyArray<readonly LoftCubic[]>, heights: readonly number[]) {
  const ys = [...heights];
  // The end of a piece is the start of the next, so each piece keeps its first three points.
  const curves = matched[0].map((_, piece) => [0, 1, 2].map((point) => ({
    x: monotoneCubic(ys, matched.map((loop) => loop[piece][point].x)),
    z: monotoneCubic(ys, matched.map((loop) => loop[piece][point].z)),
  })));
  return (y: number): LoftCubic[] => {
    const points = curves.map((piece) => piece.map(({ x, z }) => ({ x: x(y), z: z(y) })));
    return points.map((piece, index) => [piece[0], piece[1], piece[2], points[(index + 1) % points.length][0]]);
  };
}

/**
 * The poles of the wall one piece makes on its way up: a surface of degree three both ways, the same curve as
 * `smoothLoftLoops` and so exact. `poles[i][j]` is the i-th along the piece and the j-th up the height; the height is
 * the parameter that way, each inner sketch a knot of multiplicity two, so the wall runs on without a kink there.
 */
export function smoothLoftWall(matched: ReadonlyArray<readonly LoftCubic[]>, piece: number, heights: readonly number[]) {
  const up = (values: number[]) => {
    const slopes = monotoneSlopes(heights, values);
    const last = heights.length - 1;
    return heights.flatMap((y, index) => [
      index === 0 ? values[0] : values[index] - (slopes[index] * (y - heights[index - 1])) / 3,
      index === last ? values[last] : values[index] + (slopes[index] * (heights[index + 1] - y)) / 3,
    ]);
  };
  const ys = up([...heights]);
  return [0, 1, 2, 3].map((point) => {
    const xs = up(matched.map((loop) => loop[piece][point].x));
    const zs = up(matched.map((loop) => loop[piece][point].z));
    return ys.map((y, index) => ({ x: xs[index], y, z: zs[index] }));
  });
}

/** What a smooth loft holds: its area summed over the height. Between two sketches the area is a curve of degree six, which four Gauss points sum exactly. */
export function smoothLoftVolume(loopAt: (y: number) => LoftCubic[], heights: readonly number[]) {
  const inner = Math.sqrt(3 / 7 - (2 / 7) * Math.sqrt(6 / 5));
  const outer = Math.sqrt(3 / 7 + (2 / 7) * Math.sqrt(6 / 5));
  const nodes = [[-outer, (18 - Math.sqrt(30)) / 72], [-inner, (18 + Math.sqrt(30)) / 72], [inner, (18 + Math.sqrt(30)) / 72], [outer, (18 - Math.sqrt(30)) / 72]];
  let volume = 0;
  for (let index = 0; index + 1 < heights.length; index += 1) {
    const span = heights[index + 1] - heights[index];
    for (const [node, weight] of nodes) volume += span * weight * cubicLoopArea(loopAt(heights[index] + (span * (node + 1)) / 2));
  }
  return Math.abs(volume);
}
