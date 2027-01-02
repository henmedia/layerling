import { cadSketchRegions } from "@/lib/sketchCadProfile";
import type { SketchProfile } from "@/types/layerling";

/**
 * The cross-section of a moulding (Discussion #3106) in (p, q): p stands out of the wall it lies against, q runs along
 * the wall away from the edge, down from the edge of a roof, measured from the other face there. (0, 0) lies on the edge.
 */
export type MouldingPoint = [p: number, q: number];
export type MouldingSide =
  | { kind: "line"; to: MouldingPoint }
  /** A circle's arc over its middle. */
  | { kind: "arc"; via: MouldingPoint; to: MouldingPoint };
export type MouldingProfile = { start: MouldingPoint; sides: MouldingSide[] };

export const MOULDING_PROFILES = ["quarterRound", "cove", "ogee", "skirting", "bead", "batten", "chamfer"] as const;
export type MouldingProfileId = (typeof MOULDING_PROFILES)[number];

/** What the worker needs for a moulding besides the picked edges. */
export type CadMouldingRequest = { profile: MouldingProfile; otherFace: boolean; level?: boolean; trim?: number };

export const MOULDING_NO_OUTLINE_MESSAGE = "This sketch has no closed outline to use as a profile";

/** How wide the flat lips of a cove and an ogee are, as a share of the size: without them they would end in a knife edge. */
const LIP = 0.15;

const line = (p: number, q: number): MouldingSide => ({ kind: "line", to: [p, q] });

/**
 * An arc of a circle from one point to the other that sets out square to `flat` there: a quarter where the two lie
 * equally far apart both ways. Always a circle, as its mitres are then true ellipses; those of an ellipse are not, and
 * the kernel drew them with thousands of slivers.
 */
function arcTo(from: MouldingPoint, to: MouldingPoint, flat: "p" | "q"): MouldingSide {
  const axis = flat === "p" ? 0 : 1, other = 1 - axis;
  const across = to[axis] - from[axis], along = to[other] - from[other];
  // The centre lies on the line through `from` along `flat`, as far from the one point as from the other.
  const reach = (across * across + along * along) / (2 * across);
  const centre: MouldingPoint = [from[0], from[1]];
  centre[axis] += reach;
  const begin = Math.atan2(from[1] - centre[1], from[0] - centre[0]);
  const end = Math.atan2(to[1] - centre[1], to[0] - centre[0]);
  const middle = begin + Math.atan2(Math.sin(end - begin), Math.cos(end - begin)) / 2;
  return { kind: "arc", via: [centre[0] + Math.abs(reach) * Math.cos(middle), centre[1] + Math.abs(reach) * Math.sin(middle)], to };
}

/** The same arc the other way round. */
const arcFrom = (from: MouldingPoint, to: MouldingPoint, flat: "p" | "q"): MouldingSide => ({ ...arcTo(to, from, flat), to });

/** A ready-made profile that stands `width` out of the wall and is `height` high. */
export function mouldingProfile(id: MouldingProfileId, width: number, height: number): MouldingProfile {
  const w = width, h = height;
  const a = w * LIP, b = h * LIP;
  const start: MouldingPoint = [0, 0];
  switch (id) {
    case "quarterRound":
      return { start, sides: [line(w, 0), w <= h ? arcTo([w, 0], [0, h], "p") : arcFrom([w, 0], [0, h], "q"), line(0, 0)] };
    case "cove":
      return { start, sides: [line(w, 0), line(w, b), w - a <= h - b ? arcFrom([w, b], [a, h], "p") : arcTo([w, b], [a, h], "q"), line(0, h), line(0, 0)] };
    case "ogee": {
      const turn: MouldingPoint = [(w + a) / 2, (h + b) / 2];
      const [bow, hollow] = w - a <= h - b
        ? [arcTo([w, b], turn, "p"), arcFrom(turn, [a, h], "p")]
        : [arcFrom([w, b], turn, "q"), arcTo(turn, [a, h], "q")];
      return { start, sides: [line(w, 0), line(w, b), bow, hollow, line(0, h), line(0, 0)] };
    }
    case "skirting":
      return { start, sides: [line(w, 0), line(w, h * 0.78), line(w * 0.6, h), line(0, h), line(0, 0)] };
    case "bead":
      // Flatter than half a circle one arc, further out a half circle on straight sides.
      if (w > h / 2) return { start, sides: [line(w - h / 2, 0), { kind: "arc", via: [w, h / 2], to: [w - h / 2, h] }, line(0, h), line(0, 0)] };
      return { start, sides: [{ kind: "arc", via: [w, h / 2], to: [0, h] }, line(0, 0)] };
    case "batten":
      return { start, sides: [line(w, 0), line(w, h), line(0, h), line(0, 0)] };
    case "chamfer":
      return { start, sides: [line(w, 0), line(0, h), line(0, 0)] };
  }
}

/** How far the arcs may lie off a sketched curve, mm. */
const CURVE_TOLERANCE = 0.01;
const between = (from: MouldingPoint, to: MouldingPoint): MouldingPoint => [to[0] - from[0], to[1] - from[1]];
const dot = (a: MouldingPoint, b: MouldingPoint) => a[0] * b[0] + a[1] * b[1];

/** The arc that sets out from `from` along `heading` (of length 1) and ends at `to`; a line where it hardly bends, null where degenerate or turning back past square. */
function headedArc(from: MouldingPoint, heading: MouldingPoint, to: MouldingPoint): MouldingSide | null {
  const chord = between(from, to), length = Math.hypot(...chord);
  if (length < 1e-6) return null;
  const along = dot(heading, chord) / length, side = (chord[0] * heading[1] - chord[1] * heading[0]) / length;
  if (along <= 1e-3) return null;
  const rise = (length / 2) * Math.tan(Math.atan2(side, along) / 2);
  if (Math.abs(rise) < 1e-5) return line(...to);
  return { kind: "arc", via: [(from[0] + to[0]) / 2 - (chord[1] / length) * rise, (from[1] + to[1]) / 2 + (chord[0] / length) * rise], to };
}

/** A sketched curve as arcs that run smoothly into each other: two for a piece, halved until they lie on it. */
function curveAsArcs(p0: MouldingPoint, p1: MouldingPoint, p2: MouldingPoint, p3: MouldingPoint, depth = 0): MouldingSide[] {
  const chord = between(p0, p3);
  if (Math.hypot(...chord) < 1e-6 && Math.hypot(...between(p0, p1)) < 1e-6 && Math.hypot(...between(p0, p2)) < 1e-6) return [];
  const heading = (...ways: MouldingPoint[]) => {
    const way = ways.find((candidate) => Math.hypot(...candidate) > 1e-9) ?? [1, 0];
    return [way[0] / (Math.hypot(...way) || 1), way[1] / (Math.hypot(...way) || 1)] as MouldingPoint;
  };
  const out = heading(between(p0, p1), between(p0, p2), chord), into = heading(between(p2, p3), between(p1, p3), chord);
  const sum = dot(chord, out) + dot(chord, into), open = 2 * (1 - dot(out, into));
  const proj = dot(chord, into);
  const reach = open > 1e-9 ? (Math.sqrt(sum * sum + open * dot(chord, chord)) - sum) / open : proj > 1e-9 ? dot(chord, chord) / (4 * proj) : 0;
  let arcs: MouldingSide[] | null = null;
  if (reach > 0) {
    const joint: MouldingPoint = [0, 1].map((k) => (p0[k] + p3[k] + reach * (out[k] - into[k])) / 2) as MouldingPoint;
    // The second arc is laid from its end back to the joint.
    const first = headedArc(p0, out, joint);
    const back = headedArc(p3, [-into[0], -into[1]], joint);
    if (first && back) arcs = [first, back.kind === "arc" ? { ...back, to: p3 } : line(...p3)];
  }
  const mid = (a: MouldingPoint, b: MouldingPoint): MouldingPoint => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const a = mid(p0, p1), b = mid(p1, p2), c = mid(p2, p3), d = mid(a, b), e = mid(b, c), half = mid(d, e);
  if (arcs) {
    const laid = [p0, ...mouldingProfilePoints({ start: p0, sides: arcs })];
    const off = (point: MouldingPoint) => Math.min(...laid.slice(1).map((next, index) => {
      const from = laid[index], way = between(from, next), size = dot(way, way) || 1;
      const share = Math.min(1, Math.max(0, dot(between(from, point), way) / size));
      return Math.hypot(point[0] - from[0] - way[0] * share, point[1] - from[1] - way[1] * share);
    }));
    const on = [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875].every((t) => {
      const s = 1 - t;
      return off([0, 1].map((k) => s ** 3 * p0[k] + 3 * s * s * t * p1[k] + 3 * s * t * t * p2[k] + t ** 3 * p3[k]) as MouldingPoint) < CURVE_TOLERANCE;
    });
    if (on || depth === 5) return arcs;
  }
  if (depth === 5) return Math.hypot(...chord) >= 1e-6 ? [line(...p3)] : [];
  return [...curveAsArcs(p0, a, d, half, depth + 1), ...curveAsArcs(half, e, c, p3, depth + 1)];
}

/**
 * The outer outline of a sketch as a profile, stretched to `width` and `height`: the wall is on the left of the sketch and
 * the edge at its top, as the moulding hangs under a roof's edge seen from its end.
 */
export function mouldingProfileFromSketch(sketch: SketchProfile, width: number, height: number): MouldingProfile {
  const steps = (() => {
    try {
      return cadSketchRegions(sketch)[0]?.outer.steps ?? [];
    } catch {
      return [];
    }
  })();
  if (steps.length < 2) throw new Error(MOULDING_NO_OUTLINE_MESSAGE);
  const outline = (placed: (point: { x: number; z: number }) => MouldingPoint): MouldingProfile => {
    const start = placed(steps[0].from);
    const raw = steps.flatMap(({ segment, from, to }) => {
      const forward = segment.startId === from.id;
      const first = forward ? from.handleOut : from.handleIn;
      const second = forward ? to.handleIn : to.handleOut;
      if ((segment.kind ?? "line") === "line" || !first || !second) return [line(...placed(to))];
      return curveAsArcs(placed(from), placed(first), placed(second), placed(to));
    });
    const sides: MouldingSide[] = [];
    let prev = start;
    for (const side of raw) {
      if (Math.hypot(...between(prev, side.to)) < 1e-6) continue;
      sides.push(side);
      prev = side.to;
    }
    if (sides.length >= 2 && Math.hypot(...between(prev, start)) > 0 && Math.hypot(...between(prev, start)) < 1e-5) {
      const last = sides[sides.length - 1];
      sides[sides.length - 1] = { ...last, to: start };
    }
    return { start, sides };
  };
  const base = outline(({ x, z }) => [x, z]);
  if (base.sides.length < 2) throw new Error(MOULDING_NO_OUTLINE_MESSAGE);
  const points = mouldingProfilePoints(base);
  const low = [0, 1].map((axis) => Math.min(...points.map((point) => point[axis])));
  const size = [0, 1].map((axis) => Math.max(...points.map((point) => point[axis])) - low[axis]);
  if (!(size[0] > 1e-6) || !(size[1] > 1e-6)) throw new Error(MOULDING_NO_OUTLINE_MESSAGE);
  return outline(({ x, z }) => [((x - low[0]) * width) / size[0], ((z - low[1]) * height) / size[1]]);
}

/** The circle of an arc: its middle, its radius, the angle it starts at and how far it turns. `via` is the middle of the arc. */
export function mouldingArc(from: MouldingPoint, via: MouldingPoint, to: MouldingPoint) {
  const middle: MouldingPoint = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  const rise = between(middle, via), sag = Math.hypot(...rise) || 1;
  const chord = Math.hypot(...between(from, to)) / 2;
  const radius = (chord * chord + sag * sag) / (2 * sag);
  const centre: MouldingPoint = [via[0] - (rise[0] / sag) * radius, via[1] - (rise[1] / sag) * radius];
  const angle = (point: MouldingPoint) => Math.atan2(point[1] - centre[1], point[0] - centre[0]);
  const begin = angle(from), half = angle(via) - begin;
  return { centre, radius, begin, turn: 2 * Math.atan2(Math.sin(half), Math.cos(half)) };
}

/** Points along the outline, the ends of every side among them; close enough to tell how far it reaches. */
export function mouldingProfilePoints(profile: MouldingProfile): MouldingPoint[] {
  const points: MouldingPoint[] = [];
  let from = profile.start;
  for (const side of profile.sides) {
    if (side.kind === "arc") {
      const { centre, radius, begin, turn } = mouldingArc(from, side.via, side.to);
      for (let step = 1; step < 16; step += 1) points.push([centre[0] + radius * Math.cos(begin + (turn * step) / 16), centre[1] + radius * Math.sin(begin + (turn * step) / 16)]);
    }
    points.push(side.to);
    from = side.to;
  }
  return points;
}
