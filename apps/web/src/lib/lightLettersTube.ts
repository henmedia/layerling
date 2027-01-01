import type { LightRing } from "@/lib/lightLetters";
import { letterPath, lineLength, simplifiedLine } from "@/lib/lightLettersPath";

/*
 * The way of an LED tube - the flexible silicone kind sold as neon flex - through a letter or along a drawn line. The strip
 * in a housing only needs its way shown; a tube lies in a channel exactly as wide as it is, so here the line itself is what
 * the walls are made from. It is found in three steps:
 *
 * 1. The line: the middle of a letter's strokes (strokeLines), or the outline or the line as it was drawn.
 * 2. The bends: a tube kinks below its least bend radius. Corners are rounded to that radius, or the tube is cut there.
 * 3. The pieces: a tube has no branches and cannot cross itself. Where strokes meet one runs through and the other ends, with
 *    room for the wires between the two.
 *
 * Lines are in mm, a closed one ends where it starts.
 */

type Point = { x: number; z: number };

/** Whether a line ends where it starts. */
export const isClosedLine = (line: LightRing) => line.length > 3 && Math.hypot(line[0][0] - line[line.length - 1][0], line[0][1] - line[line.length - 1][1]) < 1e-6;

/** A line with points evenly `step` apart, its ends where they are. */
function resampled(line: LightRing, step: number): LightRing {
  const total = lineLength(line);
  const count = Math.max(1, Math.round(total / step));
  const points: LightRing = [line[0]];
  let index = 1;
  let before = 0;
  for (let number = 1; number < count; number += 1) {
    const at = (total * number) / count;
    while (index < line.length - 1) {
      const length = Math.hypot(line[index][0] - line[index - 1][0], line[index][1] - line[index - 1][1]);
      if (before + length >= at) break;
      before += length;
      index += 1;
    }
    const [ax, az] = line[index - 1];
    const [bx, bz] = line[index];
    const share = (at - before) / (Math.hypot(bx - ax, bz - az) || 1);
    points.push([ax + (bx - ax) * share, az + (bz - az) * share]);
  }
  points.push(line[line.length - 1]);
  return points;
}

/* ---- 1. The middle of the strokes ---- */

function pointAlong(line: LightRing, at: number): [number, number] {
  let before = 0;
  for (let index = 1; index < line.length; index += 1) {
    const length = Math.hypot(line[index][0] - line[index - 1][0], line[index][1] - line[index - 1][1]);
    if (before + length >= at && length > 0) {
      const share = (at - before) / length;
      return [line[index - 1][0] + share * (line[index][0] - line[index - 1][0]), line[index - 1][1] + share * (line[index][1] - line[index - 1][1])];
    }
    before += length;
  }
  return line[line.length - 1];
}

/** How far a ray from a point runs until it meets an outline. */
function rayTo(rings: readonly LightRing[], [x, z]: readonly [number, number], ux: number, uz: number): number {
  let nearest = Infinity;
  for (const ring of rings) {
    for (let index = 0, before = ring.length - 1; index < ring.length; before = index, index += 1) {
      const [ax, az] = ring[before];
      const [bx, bz] = ring[index];
      const [ex, ez] = [bx - ax, bz - az];
      const cross = ux * ez - uz * ex;
      if (Math.abs(cross) < 1e-12) continue;
      const along = ((ax - x) * ez - (az - z) * ex) / cross;
      const share = ((ax - x) * uz - (az - z) * ux) / cross;
      if (along > 0 && share >= 0 && share <= 1 && along < nearest) nearest = along;
    }
  }
  return nearest;
}

function distanceTo(rings: readonly LightRing[], [x, z]: readonly [number, number]): number {
  let nearest = Infinity;
  for (const ring of rings) {
    for (let index = 0, before = ring.length - 1; index < ring.length; before = index, index += 1) {
      const [ax, az] = ring[before];
      const [bx, bz] = ring[index];
      const length = (bx - ax) ** 2 + (bz - az) ** 2;
      const share = length > 0 ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / length)) : 0;
      nearest = Math.min(nearest, Math.hypot(ax + share * (bx - ax) - x, az + share * (bz - az) - z));
    }
  }
  return nearest;
}

const inside = (rings: readonly LightRing[], [x, z]: readonly [number, number]) => rings.reduce((sum, ring) => sum + ring.filter(([bx, bz], index) => {
  const [ax, az] = ring[(index + ring.length - 1) % ring.length];
  return (az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax;
}).length, 0) % 2 === 1;

/** Each point the mean of those within about `reach` mm of it along the line; open ends stay. */
function evened(line: LightRing, reach: number, closed: boolean): LightRing {
  const step = lineLength(line) / Math.max(1, line.length - 1);
  const rounds = Math.min(200, Math.ceil(2 * (reach / Math.max(step, 1e-6)) ** 2));
  let points = closed ? line.slice(0, -1) : line;
  for (let round = 0; round < rounds; round += 1) {
    points = points.map(([x, z], index): [number, number] => {
      if (!closed && (index === 0 || index === points.length - 1)) return [x, z];
      const [ax, az] = points[(index + points.length - 1) % points.length];
      const [bx, bz] = points[(index + 1) % points.length];
      return [(ax + 2 * x + bx) / 4, (az + 2 * z + bz) / 4];
    });
  }
  return closed ? [...points, points[0]] : points;
}

/** A line moved into the middle between the two sides of its stroke, where both are about as near as the stroke is wide. */
function centred(line: LightRing, rings: readonly LightRing[], half: number, closed: boolean): LightRing {
  const last = line.length - 1;
  return line.map((point, index): [number, number] => {
    const before = line[index > 0 ? index - 1 : closed ? last - 1 : 0];
    const after = line[index < last ? index + 1 : closed ? 1 : last];
    const length = Math.hypot(after[0] - before[0], after[1] - before[1]);
    if (!length) return point;
    const [nx, nz] = [-(after[1] - before[1]) / length, (after[0] - before[0]) / length];
    const one = rayTo(rings, point, nx, nz);
    const other = rayTo(rings, point, -nx, -nz);
    if (!(one + other < 2.9 * half)) return point;
    return [point[0] + ((one - other) / 2) * nx, point[1] + ((one - other) / 2) * nz];
  });
}

/** Where the line from `a` along `da` and the one from `b` along `db` meet, as the way along each; null when they run side by side. */
function meeting(a: readonly [number, number], da: readonly [number, number], b: readonly [number, number], db: readonly [number, number]): { a: number; b: number } | null {
  const cross = da[0] * db[1] - da[1] * db[0];
  if (Math.abs(cross) < 1e-4) return null;
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  return { a: (dx * db[1] - dz * db[0]) / cross, b: (dx * da[1] - dz * da[0]) / cross };
}

/** The letters are looked at this high, in mm, and divided into so many cells, whatever their size: a line found once holds for every size. */
const LOOK = 100;
const LOOK_CELLS = 240;
const LOOK_CELL = LOOK / LOOK_CELLS;
/** Lines found for letters seen before: a slider dragged, or a letter that comes twice, looks for none again. */
const seen = new Map<string, LightRing[]>();
const MOST_SEEN = 400;

/** One stretch between two places where strokes meet or end. */
type Edge = { from: number; to: number; line: LightRing };

/**
 * The lines down the middle of a letter's strokes as one would draw them with a pen: straight on where strokes cross, sharp
 * where two meet in a corner, each going as near to the end of its stroke as it is to its sides. A dot gives a very short one.
 */
export function strokeLines(rings: readonly LightRing[]): LightRing[] {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const ring of rings) for (const [x, z] of ring) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  const size = Math.max(maxX - minX, maxZ - minZ);
  if (!(size > 1e-6)) return [];
  const scale = LOOK / size;
  const looked = rings.map((ring) => ring.map(([x, z]): [number, number] => [Math.round((x - minX) * scale * 100) / 100, Math.round((z - minZ) * scale * 100) / 100]));
  const key = JSON.stringify(looked);
  let found = seen.get(key);
  if (!found) {
    found = lookedLines(looked);
    if (seen.size >= MOST_SEEN) seen.delete(seen.keys().next().value!);
    seen.set(key, found);
  }
  return found.map((line) => line.map(([x, z]): [number, number] => [x / scale + minX, z / scale + minZ]));
}

function lookedLines(rings: readonly LightRing[]): LightRing[] {
  const raw = letterPath(rings, rings, LOOK_CELL, LOOK_CELLS);
  // A bowl, as of a P, comes back to where it left its stem: only a ring that nothing else meets is one on its own.
  const open = raw.filter((line) => !isClosedLine(line));
  const alone = (line: LightRing) => isClosedLine(line) && !open.some((other) => [other[0], other[other.length - 1]].some((end) => Math.hypot(end[0] - line[0][0], end[1] - line[0][1]) < 6 * LOOK_CELL));
  const rounds = raw.filter(alone);
  // Ends that lie within a few cells of each other are one place where strokes meet.
  const places: { x: number; z: number; count: number }[] = [];
  const placeOf = ([x, z]: readonly [number, number]) => {
    const near = places.findIndex((place) => Math.hypot(place.x - x, place.z - z) < 6 * LOOK_CELL);
    if (near < 0) return places.push({ x, z, count: 1 }) - 1;
    const place = places[near];
    place.x = (place.x * place.count + x) / (place.count + 1);
    place.z = (place.z * place.count + z) / (place.count + 1);
    place.count += 1;
    return near;
  };
  let edges = raw.filter((line) => !alone(line)).map((line): Edge => ({ from: placeOf(line[0]), to: placeOf(line[line.length - 1]), line }));
  edges = edges.filter((edge) => edge.from !== edge.to || lineLength(edge.line) > 8 * LOOK_CELL);
  const half = places.map(({ x, z }) => distanceTo(rings, [x, z]));
  const degree = (place: number) => edges.reduce((sum, edge) => sum + Number(edge.from === place) + Number(edge.to === place), 0);
  // The thinned line runs into every corner of a stroke's end and of a serif: no longer than the stroke is wide, no stroke.
  for (;;) {
    const spurs = edges.filter((edge) => {
      const [one, other] = [degree(edge.from), degree(edge.to)];
      const joint = one === 1 && other > 2 ? edge.to : other === 1 && one > 2 ? edge.from : null;
      if (joint === null) return false;
      const length = lineLength(edge.line);
      // On its way into a corner it gets nearer to the sides all along; a short arm, as on a t, keeps its distance first.
      const middle = distanceTo(rings, pointAlong(edge.line, length / 2)) / half[joint];
      // Into a rounded corner it is still far from them half way, but then it nears them quickly all the same.
      const late = distanceTo(rings, pointAlong(edge.line, (one === 1 ? 0.25 : 0.75) * length)) / half[joint];
      return length < 0.9 * half[joint] || (length < 2.4 * half[joint] && (middle < 0.57 || late < 0.79 * middle));
    });
    // Both sides of a serif go, or both corners of a stroke's end, and never all there is.
    if (!spurs.length || spurs.length === edges.length) break;
    edges = edges.filter((edge) => !spurs.includes(edge));
  }
  // Two strokes that cross meet in two places beside each other: one.
  for (;;) {
    const link = edges.find((edge) => edge.from !== edge.to && degree(edge.from) > 2 && degree(edge.to) > 2 && lineLength(edge.line) < 1.5 * Math.max(half[edge.from], half[edge.to]));
    if (!link) break;
    const { from, to } = link;
    places[from] = { x: (places[from].x + places[to].x) / 2, z: (places[from].z + places[to].z) / 2, count: 1 };
    half[from] = Math.max(half[from], half[to]);
    edges = edges.filter((edge) => edge !== link).map((edge) => ({ ...edge, from: edge.from === to ? from : edge.from, to: edge.to === to ? from : edge.to }));
  }

  // Each stretch evened out in the middle of its stroke, without the ends that the meeting of the strokes bends.
  type Arm = { edge: number; end: "from" | "to"; at: [number, number]; away: [number, number] };
  /** What was left out at either end of a stretch, as the line ran there, from the meeting outwards. */
  const left: { from: LightRing; to: LightRing }[] = [];
  const trimmed = edges.map((edge, number) => {
    left[number] = { from: [], to: [] };
    const even = resampled(edge.line, LOOK_CELL);
    const length = lineLength(even);
    const sides = even.map((point) => distanceTo(rings, point));
    const stroke = median(sides);
    const calm = evened(even, 1.5, false);
    const window = Math.round(3 / LOOK_CELL);
    const turns = calm.map((point, index) => (index < window || index >= calm.length - window ? 0 : turnBetween(towards(calm[index - window], point), towards(point, calm[index + window])) / (window * LOOK_CELL)));
    const most = Math.floor(0.42 * even.length);
    const margin = Math.round((0.3 * stroke) / (length / (even.length - 1)));
    /** Up to where the line keeps the middle: at an end it turns into a corner, at a meeting the letter is wider than the stroke. */
    const cut = (place: number, side: (index: number) => number, bends: (index: number) => number) => {
      const meets = degree(place) > 1;
      // As wide as the stroke is at this end: the arm of an E is thinner than its stem, and no end that narrows.
      const reach = Math.min(even.length, Math.max(3, Math.round((4 * stroke) / (length / (even.length - 1)))));
      const wide = median(Array.from({ length: reach }, (_, at) => side(at)));
      let index = meets ? Math.round((0.7 * half[place]) / (length / (even.length - 1))) : 0;
      while (index < most && (meets ? side(index) > 1.12 * wide : side(index) < 0.93 * wide)) index += 1;
      index += margin;
      // In a sharp corner, as of an N, it swings over to the other stroke first: tighter than a stroke of this width ever bends.
      if (degree(place) === 2) for (let at = index; at < Math.min(most, index + (3 * stroke) / (length / (even.length - 1))); at += 1) if (bends(at) > 1 / (1.6 * stroke)) index = at + 1;
      return Math.min(most, index);
    };
    const first = cut(edge.from, (index) => sides[index], (index) => turns[index]);
    const last = even.length - cut(edge.to, (index) => sides[sides.length - 1 - index], (index) => turns[turns.length - 1 - index]);
    const kept = even.slice(first, last);
    if (kept.length < 3) return even;
    left[number] = { from: calm.slice(0, first), to: calm.slice(last).reverse() };
    const width = median(kept.map((point) => distanceTo(rings, point)));
    const smooth = evened(centred(evened(kept, 1.5, false), rings, width, false), 1.5, false);
    return smooth;
  });
  const arm = (edge: number, end: "from" | "to"): Arm => {
    const line = end === "from" ? trimmed[edge] : [...trimmed[edge]].reverse();
    const back = Math.min(line.length - 1, Math.max(2, Math.round(4 / LOOK_CELL)));
    const length = Math.hypot(line[0][0] - line[back][0], line[0][1] - line[back][1]) || 1;
    return { edge, end, at: line[0], away: [(line[0][0] - line[back][0]) / length, (line[0][1] - line[back][1]) / length] };
  };
  /** What the end of each stretch goes on to: another one, or a point where it ends. */
  const next = new Map<string, { edge: number; end: "from" | "to"; via: LightRing }>();
  const finish = new Map<string, [number, number]>();
  const name = (one: Pick<Arm, "edge" | "end">) => `${one.edge}:${one.end}`;
  places.forEach((place, index) => {
    const arms = edges.flatMap((edge, number): Arm[] => [...(edge.from === index ? [arm(number, "from")] : []), ...(edge.to === index ? [arm(number, "to")] : [])]);
    if (!arms.length) return;
    if (arms.length === 1) {
      const [only] = arms;
      // On to where the end of the stroke is as far as its sides are.
      const ahead = rayTo(rings, only.at, only.away[0], only.away[1]);
      const ending = only.end === "from" ? trimmed[only.edge] : [...trimmed[only.edge]].reverse();
      const side = median(ending.slice(0, Math.max(3, Math.round((3 * half[index]) / LOOK_CELL))).map((point) => distanceTo(rings, point)));
      const on = Number.isFinite(ahead) ? Math.max(0, ahead - side) : 0;
      finish.set(name(only), [only.at[0] + on * only.away[0], only.at[1] + on * only.away[1]]);
      return;
    }
    // The two that go on the straightest are one stroke: a tube runs through there, and the others end at it.
    let best: { a: Arm; b: Arm; turn: number; cost: number } | null = null;
    for (let a = 0; a < arms.length; a += 1) for (let b = a + 1; b < arms.length; b += 1) {
      const turn = Math.acos(Math.min(1, Math.max(-1, -(arms[a].away[0] * arms[b].away[0] + arms[a].away[1] * arms[b].away[1]))));
      // Where two strokes cross, both go straight on: the longer one is the one that stays whole.
      const cost = Math.max(turn, 0.35) - 1e-4 * (lineLength(trimmed[arms[a].edge]) + lineLength(trimmed[arms[b].edge]));
      if (!best || cost < best.cost) best = { a: arms[a], b: arms[b], turn, cost };
    }
    const { a, b, turn } = best!;
    const cross = meeting(a.at, a.away, b.at, b.away);
    const near = 4 * half[index] + 2;
    const tip: [number, number] | null = turn > 0.15 && cross && cross.a > 0 && cross.b > 0 && cross.a < near && cross.b < near ? [a.at[0] + cross.a * a.away[0], a.at[1] + cross.a * a.away[1]] : null;
    // In a sharp point, as of an N, the two would meet outside the letter: there they meet where the letter is as wide as they are.
    const joint: LightRing = !tip ? [] : inside(rings, tip) && distanceTo(rings, tip) > 0.6 * half[index] ? [tip] : [[place.x, place.z]];
    const straight = resampled([a.at, ...joint, b.at], LOOK_CELL);
    // Straight on only where the letter is: from the stem of an n to its arch it goes as the strokes do, not through what is open between them.
    const corner: LightRing = arms.length > 2 || straight.every((point) => inside(rings, point)) ? joint : [...[...left[a.edge][a.end]].reverse(), ...left[b.edge][b.end]];
    next.set(name(a), { edge: b.edge, end: b.end, via: corner });
    next.set(name(b), { edge: a.edge, end: a.end, via: [...corner].reverse() });
    const through: LightRing = [a.at, ...corner, b.at];
    for (const other of arms) {
      if (other === a || other === b) continue;
      let reach = Infinity;
      for (let step = 1; step < through.length; step += 1) {
        const [from, to] = [through[step - 1], through[step]];
        const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
        const met = meeting(other.at, other.away, from, [(to[0] - from[0]) / length, (to[1] - from[1]) / length]);
        if (met && met.a > 0 && met.b > -half[index] && met.b < length + half[index]) reach = Math.min(reach, met.a);
      }
      finish.set(name(other), reach < near ? [other.at[0] + reach * other.away[0], other.at[1] + reach * other.away[1]] : [place.x, place.z]);
    }
  });

  const used = new Set<number>();
  const lines: LightRing[] = [];
  /** Follows a stroke from one end of a stretch over every place it runs through. */
  const walk = (edge: number, end: "from" | "to"): LightRing => {
    const line: LightRing = [];
    let at: { edge: number; end: "from" | "to" } | null = { edge, end };
    const start = finish.get(`${edge}:${end}`);
    if (start) line.push(start);
    while (at && !used.has(at.edge)) {
      used.add(at.edge);
      line.push(...(at.end === "from" ? trimmed[at.edge] : [...trimmed[at.edge]].reverse()));
      const far: string = `${at.edge}:${at.end === "from" ? "to" : "from"}`;
      const on = next.get(far);
      if (!on) {
        const stop = finish.get(far);
        if (stop) line.push(stop);
        return line;
      }
      line.push(...on.via);
      if (used.has(on.edge)) return on.edge === edge && on.end === end ? [...line, line[0]] : line;
      at = on;
    }
    return line;
  };
  edges.forEach((_, edge) => {
    for (const end of ["from", "to"] as const) if (!used.has(edge) && !next.has(`${edge}:${end}`)) lines.push(walk(edge, end));
  });
  edges.forEach((_, edge) => { if (!used.has(edge)) lines.push(walk(edge, "from")); });
  for (const round of rounds) {
    const even = resampled(round, LOOK_CELL);
    const width = median(even.map((point) => distanceTo(rings, point)));
    lines.push(evened(centred(evened(even, 1.5, true), rings, width, true), 1.5, true));
  }
  if (!lines.length) {
    // A dot: its middle.
    const all = rings.flat();
    const [x, z] = [0, 1].map((axis) => (Math.min(...all.map((point) => point[axis])) + Math.max(...all.map((point) => point[axis]))) / 2);
    lines.push([[x, z - 0.05], [x, z + 0.05]]);
  }
  return lines.map((line) => line.filter((point, index) => !index || Math.hypot(point[0] - line[index - 1][0], point[1] - line[index - 1][1]) > 1e-6)).filter((line) => line.length > 1);
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/* ---- 2. The bends ---- */

export type TubeCorners = "round" | "cut";
export type TubeSettings = {
  /** The tube's width, in mm. */
  width: number;
  /** The least radius it bends to, measured at its middle, in mm. */
  bend: number;
  corners: TubeCorners;
  /** The room for the wires at every end of a piece, in mm. */
  endRoom: number;
  /** A tube can be cut only every so many mm; 0 for anywhere. */
  cutStep: number;
};

/** A bend this much tighter than the least one is still taken: what a hand-held tube and a drawn curve are exact to. */
const BEND_SLACK = 1.1;
/** So many bends beside one that has no room are taken into one arc with it. */
const MOST_JOINED = 4;
/** A stretch of a line that is too tight, by the first and last of its points; or a corner where the tube is cut. */
type Bent = { line: LightRing; tight: [number, number][]; cuts: { at: number; turn: number }[] };

const towards = (from: readonly [number, number], to: readonly [number, number]): [number, number] => {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  return [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
};
const turnBetween = (a: readonly [number, number], b: readonly [number, number]) => Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));

/** Bends no tighter than asked: each corner an arc of the least radius between its two sides, or marked as a cut. */
function bentLine(drawn: LightRing, { bend, corners, width }: TubeSettings, step: number): Bent {
  let line = resampled(drawn, step);
  if (!(bend > 0) && corners === "round") return { line, tight: [], cuts: [] };
  const closed = isClosedLine(line);
  const spacing = lineLength(line) / (line.length - 1);
  const window = Math.max(1, Math.round(Math.max(0.35 * bend, 1.5) / spacing));
  const sharp = (points: LightRing, round: boolean) => {
    const count = round ? points.length - 1 : points.length;
    return points.map((point, index) => {
      if (round) {
        const before = points[(((index - window) % count) + count) % count];
        const after = points[(index + window) % count];
        return turnBetween(towards(before, point), towards(point, after)) / (window * spacing);
      }
      const reach = Math.min(window, index, count - 1 - index);
      return reach < 1 ? 0 : turnBetween(towards(points[index - reach], point), towards(point, points[index + reach])) / (Math.max(reach, window) * spacing);
    });
  };
  // Cutting needs a corner; with no least radius only what looks like one is cut.
  const most = BEND_SLACK / Math.max(bend, 1.5);
  let over = sharp(line, closed).map((curve) => curve > most);
  if (!over.some(Boolean)) return { line, tight: [], cuts: [] };
  if (closed) {
    if (over.every(Boolean)) return { line, tight: [[0, line.length - 1]], cuts: [] };
    // It starts in the middle of its longest easy stretch, so no corner lies across its ends.
    const count = line.length - 1;
    let best = { at: 0, length: 0 };
    for (let start = 0; start < count; start += 1) {
      if (over[start] || !over[(start + count - 1) % count]) continue;
      let length = 0;
      while (!over[(start + length) % count]) length += 1;
      if (length > best.length) best = { at: (start + Math.floor(length / 2)) % count, length };
    }
    line = [...line.slice(best.at, count), ...line.slice(0, best.at), line[best.at]];
    over = [...over.slice(best.at, count), ...over.slice(0, best.at), over[best.at]];
  }
  const runs: [number, number][] = [];
  over.forEach((is, index) => {
    if (!is) return;
    const run = runs[runs.length - 1];
    if (run && index - run[1] <= Math.max(1, Math.round(window / 2))) run[1] = index;
    else runs.push([index, index]);
  });
  if (corners === "cut") {
    const cuts: Bent["cuts"] = [];
    const tight: Bent["tight"] = [];
    // Two corners with no room for a piece of tube between them, as at the flat tip of an A, are one: where their sides
    // meet, or from the middle between them when that lies far out.
    const side = (start: readonly [number, number], end: readonly [number, number]) => resampled([[...start], [...end]], spacing);
    /** How far a side goes on straight from its corner, and so may turn a little towards the tip. */
    const straight = (corner: number, step: 1 | -1, end: number) => {
      const way = towards(line[corner], line[corner + step * window]);
      let at = corner;
      while (at !== end && Math.abs(at - corner) * spacing < 6 * width) {
        const [dx, dz] = [line[at + step][0] - line[corner][0], line[at + step][1] - line[corner][1]];
        if (Math.abs(dx * way[1] - dz * way[0]) > 0.35 * width) break;
        at += step;
      }
      return at;
    };
    for (let last = runs.length - 1; last >= 0; last -= 1) {
      let first = last;
      while (first > 0 && (runs[first][0] - runs[first - 1][1]) * spacing < 2 * width) first -= 1;
      let [from, to] = [runs[first][0] - 1, runs[last][1] + 1];
      const flat = (to - from) * spacing;
      if (first < last || flat - 2 * window * spacing > width) {
        const low = first > 0 ? runs[first - 1][1] + window : 0;
        const high = last < runs.length - 1 ? runs[last + 1][0] - window : line.length - 1;
        if (flat <= 5 * width && from - window >= low && to + window <= high) {
          const [into, out] = [towards(line[from - window], line[from]), towards(line[to], line[to + window])];
          const met = turnBetween(into, out) < 2.9 ? meeting(line[from], into, line[to], out) : null;
          let tip = line[Math.round((from + to) / 2)];
          if (met && met.a >= 0 && met.b <= 0 && Math.max(met.a, -met.b) <= Math.max(width, 0.75 * flat)) tip = [line[from][0] + met.a * into[0], line[from][1] + met.a * into[1]];
          else [from, to] = [straight(from, -1, low), straight(to, 1, high)];
          const before = side(line[from], tip);
          const made = [...before.slice(0, -1), ...side(tip, line[to])];
          const more = made.length - (to - from + 1);
          line = [...line.slice(0, from), ...made, ...line.slice(to + 1)];
          const corner = from + before.length - 1;
          runs.splice(first, last - first + 1, [corner, corner]);
          for (let later = first + 1; later < runs.length; later += 1) runs[later] = [runs[later][0] + more, runs[later][1] + more];
        }
      }
      last = Math.min(first, last);
    }
    for (const [from, to] of runs) {
      const before = line[Math.max(0, from - window)];
      const after = line[Math.min(line.length - 1, to + window)];
      const turn = turnBetween(towards(before, line[from]), towards(line[to], after));
      // The bend itself is as long as what the window does not add: a long one is no corner that one cut takes away.
      if ((to - from) * spacing - 2 * window * spacing <= width) cuts.push({ at: Math.round((from + to) / 2), turn });
      else tight.push([from, to]);
    }
    return { line, tight, cuts };
  }

  // A bend with less than the tube's width of line behind it is the end of the line: no tube goes round it, so the line ends before it.
  if (!closed) {
    const least = Math.ceil(width / spacing);
    // A bend shows from `window` before it on, less where the line ends sooner.
    while (runs.length) {
      const [first, last] = runs[runs.length - 1];
      const at = Math.min(first + window, Math.round((first + last) / 2));
      if (line.length - 1 - at >= least || at < 2 * least) break;
      line = line.slice(0, at + 1);
      runs.pop();
    }
    while (runs.length) {
      const [first, last] = runs[0];
      const at = Math.max(last - window, Math.round((first + last) / 2));
      if (at >= least || line.length - 1 - at < 2 * least) break;
      line = line.slice(at);
      runs.shift();
      runs.forEach((run) => { run[0] -= at; run[1] -= at; });
    }
  }
  const back = Math.max(1, Math.round(window / 2));
  /** An arc of the least radius in place of the stretch, between the nearest points from which both sides run into it; null when they are too short for one. */
  const rounded = ([first, last]: readonly [number, number], low: number, high: number): { from: number; to: number; arc: LightRing } | null => {
    let from = Math.max(low, first - 1);
    let to = Math.min(high, last + 1);
    for (;;) {
      // A side is known as far as it is not bent away already by the corner before or after.
      const into = from > low ? towards(line[Math.max(low, from - back)], line[from]) : null;
      const out = to < high ? towards(line[to], line[Math.min(high, to + back)]) : null;
      let [left, right] = [true, true];
      if (into && out) {
        const turn = turnBetween(into, out);
        // Both sides run the same way: straight on, unless they lie beside each other, as the two stems of an N do.
        if (turn < 0.03 && turnBetween(into, towards(line[from], line[to])) < 0.1) return { from, to, arc: [line[from], line[to]] };
        const met = meeting(line[from], into, line[to], out);
        const [a, b] = met ? [met.a, -met.b] : [-1, -1];
        if (turn < 2.9 && a > 0 && b > 0) {
          const side = bend * Math.tan(turn / 2);
          if (a >= side && b >= side) {
            const corner: [number, number] = [line[from][0] + a * into[0], line[from][1] + a * into[1]];
            const start: [number, number] = [corner[0] - side * into[0], corner[1] - side * into[1]];
            const way = into[0] * out[1] - into[1] * out[0] > 0 ? 1 : -1;
            const middle = [start[0] - way * into[1] * bend, start[1] + way * into[0] * bend];
            const angle = Math.atan2(start[1] - middle[1], start[0] - middle[0]);
            const steps = Math.max(2, Math.ceil((turn * bend) / spacing));
            return { from, to, arc: [line[from], ...Array.from({ length: steps + 1 }, (_, index): [number, number] => {
              const at = angle + (way * turn * index) / steps;
              return [middle[0] + bend * Math.cos(at), middle[1] + bend * Math.sin(at)];
            }), line[to]] };
          }
          [left, right] = [a < side, b < side];
        }
      }
      if (left && from > low) from -= 1;
      else left = false;
      if (right && to < high) to += 1;
      else right = false;
      if (!left && !right) return null;
    }
  };
  /** How far the arc of a corner may reach: halfway to the corners before and after it. */
  const between = (all: readonly [number, number][], from: number, to: number): [number, number] => [from > 0 ? Math.ceil((all[from - 1][1] + all[from][0]) / 2) : 0, to < all.length - 1 ? Math.floor((all[to][1] + all[to + 1][0]) / 2) : line.length - 1];
  /** How far a bend turns, and which way. */
  const turnOf = ([first, last]: readonly [number, number]) => {
    const into = towards(line[Math.max(0, first - back)], line[first]);
    const out = towards(line[last], line[Math.min(line.length - 1, last + back)]);
    return Math.atan2(into[0] * out[1] - into[1] * out[0], into[0] * out[0] + into[1] * out[1]);
  };
  /** A small jog, as where the bowl of a P leaves its stem a little beside it, lies flat in a real tube: evened out where that stays within the tube's width of the line. */
  const eased = ([first, last]: readonly [number, number], low: number, high: number): { from: number; to: number; arc: LightRing } | null => {
    const around = Math.round((3 * bend) / spacing);
    const [from, to] = [Math.max(low, first - around), Math.min(high, last + around)];
    const stretch = resampled(line.slice(from, to + 1), bend / 6);
    for (const reach of [0.4, 0.7, 1, 1.4]) {
      const arc = evened(stretch, reach * bend, false);
      const joined = resampled([...line.slice(Math.max(0, from - 2 * window), from), ...arc, ...line.slice(to + 1, to + 1 + 2 * window)], spacing);
      if (sharp(joined, false).every((curve) => curve <= most) && arc.every((point) => distanceToLine(line, point) < width) && line.slice(from, to + 1).every((point) => distanceToLine(arc, point) < width)) return { from, to, arc };
    }
    return null;
  };
  let corner = 0;
  while (corner < runs.length) {
    if (rounded(runs[corner], ...between(runs, corner, corner))) {
      corner += 1;
      continue;
    }
    // Corners too close together for an arc each may have room for one round all of them: a rounded corner is often several small bends.
    let joined: [number, number] | null = null;
    for (let more = 1; more <= MOST_JOINED && !joined; more += 1) {
      for (let first = Math.max(0, corner - more); first <= corner && first + more < runs.length && !joined; first += 1) {
        const last = first + more;
        const near = runs.slice(first, last).every((run, index) => (runs[first + index + 1][0] - run[1]) * spacing < 4 * bend);
        if (!near) continue;
        const found = rounded([runs[first][0], runs[last][1]], ...between(runs, first, last));
        // More than two only when they turn much the same way, or the arc stays by the line: it must not cut across the steps of a zigzag.
        const turns = runs.slice(first, last + 1).map(turnOf);
        const oneWay = Math.abs(turns.reduce((sum, turn) => sum + turn, 0)) >= 0.6 * turns.reduce((sum, turn) => sum + Math.abs(turn), 0);
        if (found && (more === 1 || oneWay || line.slice(found.from, found.to + 1).every((point) => distanceToLine(found.arc, point) < width))) joined = [first, last];
      }
    }
    for (let more = 1; more <= MOST_JOINED && !joined; more += 1) {
      for (let first = Math.max(0, corner - more); first <= corner && first + more < runs.length && !joined; first += 1) {
        const last = first + more;
        if ((runs[last][0] - runs[first][1]) * spacing < 4 * bend && !eased(runs[corner], ...between(runs, corner, corner)) && eased([runs[first][0], runs[last][1]], ...between(runs, first, last))) joined = [first, last];
      }
    }
    if (!joined) corner += 1;
    else {
      const [first, last] = joined;
      runs.splice(first, last - first + 1, [runs[first][0], runs[last][1]]);
      corner = Math.max(0, first - 1);
    }
  }
  const made: LightRing = [];
  let done = 0;
  runs.forEach((run, number) => {
    const [first, last] = run;
    const bounds = between(runs, number, number);
    const found = rounded(run, ...bounds) ?? eased(run, ...bounds);
    made.push(...line.slice(done, found ? found.from : first));
    made.push(...(found ? found.arc : line.slice(first, last + 1)));
    done = (found ? found.to : last) + 1;
  });
  made.push(...line.slice(done));
  if (closed && Math.hypot(made[0][0] - made[made.length - 1][0], made[0][1] - made[made.length - 1][1]) > 1e-9) made.push(made[0]);
  // What counts is the line as it is now: an arc that did not take a bend away is none, whatever was tried.
  const even = resampled(made, spacing);
  const tight: Bent["tight"] = [];
  sharp(even, closed).forEach((curve, index) => {
    if (curve <= most) return;
    const run = tight[tight.length - 1];
    if (run && index - run[1] <= window) run[1] = index;
    else tight.push([index, index]);
  });
  return { line: even, tight, cuts: [] };
}

/* ---- 3. The pieces ---- */

export type TubeWay = {
  /** The middle of the channel. */
  lines: LightRing[];
  /** The pieces of tube that lie in it, and how long each has to be cut, in mm. */
  pieces: { line: LightRing; length: number }[];
  /** Where wires come out of a piece, in the order of the pieces. */
  ends: Point[];
  /** Where the tube would kink, and where two lines run closer together than it is wide. */
  tight: LightRing[];
  crowded: LightRing[];
  /** Stretches too short for a piece of tube. */
  short: number;
};

/** The most points a line is looked at with. */
const MOST_POINTS = 3000;
/** A piece shorter than this many widths is none. */
const SHORTEST = 1.5;
/** Two lines beside each other for this many widths do not only meet there. */
const BESIDE = 6;

/** The tube laid along these lines: bent, cut where it has to be, and never two in one place. `seams` says where closed lines start. */
export function tubeWay(given: readonly LightRing[], settings: TubeSettings, seams: readonly Point[] = []): TubeWay {
  // A dot in a drawing is a line without a length: no tube goes along it.
  const drawn = given.filter((line) => lineLength(line) > 1e-3);
  const { width, endRoom, cutStep } = settings;
  const way: TubeWay = { lines: [], pieces: [], ends: [], tight: [], crowded: [], short: 0 };
  const longest = Math.max(1, ...drawn.map(lineLength));
  const step = Math.max(Math.min(0.5, width / 8), longest / MOST_POINTS);
  const reach = width + 0.2;
  // The tube laid so far, in squares as large as two tubes have to be apart.
  const laid = new Map<string, { x: number; z: number; path: number; along: number }[]>();
  const square = (value: number) => Math.floor(value / reach);
  layingOrder(drawn, reach).forEach(({ line: source }, path) => {
    const bent = bentLine(source, settings, step);
    let { line } = bent;
    const closed = isClosedLine(line);
    let cuts = bent.cuts;
    bent.tight.forEach(([from, to]) => way.tight.push(line.slice(from, to + 1)));
    if (closed && !cuts.length) {
      // The two ends of a ring meet where it was asked for, or at its foot.
      const middle = line.reduce((sum, [x]) => sum + x, 0) / line.length;
      const cost = ([x, z]: readonly [number, number]) => (seams.length ? Math.min(...seams.map((seam) => Math.hypot(seam.x - x, seam.z - z))) : -z + 0.02 * Math.abs(x - middle));
      let at = 0;
      for (let index = 1; index < line.length - 1; index += 1) if (cost(line[index]) < cost(line[at])) at = index;
      line = [...line.slice(at, -1), ...line.slice(0, at), line[at]];
    } else if (closed) {
      const at = cuts[0].at;
      const count = line.length - 1;
      line = [...line.slice(at, -1), ...line.slice(0, at), line[at]];
      cuts = [...cuts.slice(1).map((cut) => ({ ...cut, at: (cut.at - at + count) % count })), { at: count, turn: cuts[0].turn }];
    }
    way.lines.push(simplifiedLine(line, 0.01));
    const along = [0];
    for (let index = 1; index < line.length; index += 1) along.push(along[index - 1] + Math.hypot(line[index][0] - line[index - 1][0], line[index][1] - line[index - 1][1]));
    const total = along[along.length - 1];
    const own = 3 * width;
    /** Where the line lies beside a stretch of itself: at a sharp corner, where its two sides have only just parted. */
    const besideItself = new Set<number>();
    const free = line.map(([x, z], index) => {
      const [column, row] = [square(x), square(z)];
      let clear = true;
      for (let dx = -1; dx <= 1 && clear; dx += 1) for (let dz = -1; dz <= 1 && clear; dz += 1) {
        for (const other of laid.get(`${column + dx}:${row + dz}`) ?? []) {
          if (Math.hypot(other.x - x, other.z - z) >= reach) continue;
          const apart = Math.abs(along[index] - other.along);
          if (other.path === path && (closed ? Math.min(apart, total - apart) : apart) < own) continue;
          clear = false;
          if (other.path === path) besideItself.add(index);
          break;
        }
      }
      if (clear) {
        const name = `${column}:${row}`;
        const list = laid.get(name);
        const point = { x, z, path, along: along[index] };
        if (list) list.push(point);
        else laid.set(name, [point]);
      }
      return clear;
    });
    /** How much of the tube is missing before a cut, so that the two flat ends do not run into each other. */
    const mitre = (turn: number) => Math.min(1.5 * width, (width / 2) * Math.tan(Math.min(turn, 2.6) / 2)) + endRoom / 2;
    const atCut = new Map(cuts.map((cut) => [cut.at, cut.turn]));
    type End = { at: number; trim: number; hole: number };
    const stretch = (from: number, to: number, start: End["trim"], end: End["trim"], holes: [number, number]) => {
      const usable = along[to] - along[from] - start - end;
      const length = cutStep > 0 ? Math.floor((usable + 1e-6) / cutStep) * cutStep : usable;
      if (length < Math.max(SHORTEST * width, 1e-6)) {
        // The bit between a sharp corner and where its second side is clear of the first is no stretch without a tube: that side's piece only starts later.
        const isCut = (at: number) => atCut.has(at) || (closed && at === 0 && atCut.has(line.length - 1));
        if (!((isCut(from) && besideItself.has(to + 1)) || (isCut(to) && besideItself.has(from - 1)))) way.short += 1;
        return;
      }
      way.pieces.push({ line: part(line, along, along[from] + start, along[from] + start + length), length });
      holes.forEach((hole) => way.ends.push(pointAt(line, along, hole)));
    };
    let from = -1;
    for (let index = 0; index <= line.length; index += 1) {
      const open = index < line.length && free[index];
      if (open && from < 0) {
        from = index;
        continue;
      }
      if (from < 0) continue;
      const last = line.length - 1;
      const cut = open && atCut.has(index) && index > from;
      if (open && !cut) continue;
      const to = open ? index : index - 1;
      const side = (at: number, blocked: boolean, before: boolean): [number, number] => {
        if (atCut.has(at) || (closed && at === 0 && atCut.has(last))) return [mitre(atCut.get(at) ?? atCut.get(last)!), along[at]];
        if (blocked) return [endRoom, along[at] + (before ? 1 : -1) * Math.min(endRoom / 2, total)];
        return closed ? [endRoom / 2, along[at]] : [endRoom, along[at]];
      };
      const [start, holeStart] = side(from, from > 0, true);
      const [end, holeEnd] = side(to, to < last, false);
      if (to > from) stretch(from, to, start, end, [Math.max(0, holeStart), Math.min(total, holeEnd)]);
      from = cut ? index : -1;
    }
    let blocked = -1;
    free.concat(true).forEach((is, index) => {
      if (!is && blocked < 0) blocked = index;
      if (is && blocked >= 0) {
        if (along[index - 1] - along[blocked] > BESIDE * width) way.crowded.push(line.slice(blocked, index));
        blocked = -1;
      }
    });
  });
  return way;
}

/** The lines in the order the tube is laid: one that ends at another comes after it, so that one runs through; else the longer first. */
function layingOrder(drawn: readonly LightRing[], reach: number): { line: LightRing }[] {
  const waiting = drawn.map((line) => ({ line, length: lineLength(line), closed: isClosedLine(line) })).sort((a, b) => b.length - a.length);
  const endsAt = (line: LightRing, other: LightRing) => [line[0], line[line.length - 1]].some((end) => {
    // Two lines that only touch with their ends wait for neither.
    if ([other[0], other[other.length - 1]].some((far) => Math.hypot(far[0] - end[0], far[1] - end[1]) < reach)) return isClosedLine(other);
    return distanceToLine(other, end) < reach / 2;
  });
  const after = waiting.map((one) => new Set(one.closed ? [] : waiting.filter((other) => other !== one && endsAt(one.line, other.line))));
  const order: typeof waiting = [];
  const left = new Set(waiting);
  while (left.size) {
    const next = [...left].find((one) => [...after[waiting.indexOf(one)]].every((other) => !left.has(other))) ?? [...left][0];
    left.delete(next);
    order.push(next);
  }
  return order;
}

function distanceToLine(line: LightRing, [x, z]: readonly [number, number]): number {
  let nearest = Infinity;
  for (let index = 1; index < line.length; index += 1) {
    const [ax, az] = line[index - 1];
    const [bx, bz] = line[index];
    const length = (bx - ax) ** 2 + (bz - az) ** 2;
    const share = length > 0 ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / length)) : 0;
    nearest = Math.min(nearest, Math.hypot(ax + share * (bx - ax) - x, az + share * (bz - az) - z));
  }
  return nearest;
}

function pointAt(line: LightRing, along: readonly number[], at: number): Point {
  let index = 1;
  while (index < line.length - 1 && along[index] < at) index += 1;
  const share = Math.min(1, Math.max(0, (at - along[index - 1]) / (along[index] - along[index - 1] || 1)));
  return { x: line[index - 1][0] + share * (line[index][0] - line[index - 1][0]), z: line[index - 1][1] + share * (line[index][1] - line[index - 1][1]) };
}

/** The stretch of a line between two places along it. */
function part(line: LightRing, along: readonly number[], from: number, to: number): LightRing {
  const [first, last] = [pointAt(line, along, from), pointAt(line, along, to)];
  return simplifiedLine([[first.x, first.z], ...line.filter((_, index) => along[index] > from + 1e-6 && along[index] < to - 1e-6), [last.x, last.z]], 0.01);
}

/** Places every `apart` mm along a line with the direction it runs there, its ends left out. */
export function placesAlong(line: LightRing, apart: number): (Point & { way: [number, number] })[] {
  const even = resampled(line, 1);
  const length = lineLength(even);
  const count = Math.max(1, Math.round(length / apart));
  return Array.from({ length: count }, (_, number) => {
    const index = Math.min(even.length - 1, Math.max(0, Math.round(((number + 0.5) / count) * (even.length - 1))));
    const [before, after] = [even[Math.max(0, index - 1)], even[Math.min(even.length - 1, index + 1)]];
    return { x: even[index][0], z: even[index][1], way: towards(before, after) };
  });
}
