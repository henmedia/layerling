import { bentTubeStraightEndLengths, type BellEndMode } from "@/lib/tubeBell";
import type { BentTubeSegment } from "@/types/layerling";

/*
 * The U channel's dovetail ends (Discussions #2929, #3236): the start of the channel holds a socket in its floor, the
 * end carries a tail, so a run of channels too long for the print bed goes together from pieces. The tail drops into
 * the next channel's socket from above: its sloped foot lands on the socket's stop, which keeps it from being pushed
 * through, and a wedge in the socket's sides clicks into the groove round the tail. The outside stays smooth and the
 * lid fits as before. Both ends print lying on their floor without support.
 *
 * Every measure is the one of the printed pieces the joint was tried with. No three.js here: the end is described
 * once, as flat faces, and both the display mesh and the exact body are made from them.
 */

export type ChannelDovetailMode = BellEndMode;

export const CHANNEL_DOVETAIL_MODES: readonly ChannelDovetailMode[] = ["none", "start", "end", "both"];
/** Room per side between the tail and the socket. Only the socket takes it, so any tail fits any socket of its size. */
export const DEFAULT_CHANNEL_DOVETAIL_GAP = 0.12;
export const MIN_CHANNEL_DOVETAIL_GAP = 0;
export const MAX_CHANNEL_DOVETAIL_GAP = 0.3;

/** How far the tail stands out past the end of the channel. */
export const CHANNEL_DOVETAIL_LENGTH = 10;
/** The floor at the joint, thick enough for the wedge and the stop; a thicker floor stays as it is. */
export const CHANNEL_DOVETAIL_FLOOR = 3;
/** The thick floor's level part behind a socket and before a tail, and the slope from it down to the channel's floor. */
const SOCKET_FLAT = 15.5;
const TAIL_FLAT = 6;
const RAMP = 10;
const MIN_RAMP = 3;

/** The tail's plan: its sides stay this far inside the channel's inner sides, and its neck is this much narrower per side. */
const SIDE_INSET = 0.9;
const FLANK = 3.3;
const FLANK_RUN = 4.71;
const CORNER = 0.7;
const FLANK_SLOPE = FLANK / FLANK_RUN;
/** A move square to the flank, measured across the channel. */
const FLANK_ACROSS = Math.hypot(1, FLANK_SLOPE);
/** The narrowest neck, per side of the middle: below it the foot leaves too little to hold. */
const MIN_NECK = 1.5;

const EPS = 1e-6;

const ceil2 = (value: number) => Math.ceil(value * 100 - 1e-9) / 100;

export function isChannelDovetailMode(value: unknown): value is ChannelDovetailMode {
  return CHANNEL_DOVETAIL_MODES.includes(value as ChannelDovetailMode);
}

/** A name this version does not know is no dovetail. */
export function normalizeChannelDovetail(value: unknown): ChannelDovetailMode {
  return isChannelDovetailMode(value) ? value : "none";
}

export function normalizeChannelDovetailGap(value: unknown) {
  const gap = typeof value === "number" && Number.isFinite(value) ? value : DEFAULT_CHANNEL_DOVETAIL_GAP;
  return Math.min(MAX_CHANNEL_DOVETAIL_GAP, Math.max(MIN_CHANNEL_DOVETAIL_GAP, gap));
}

export type ChannelDovetailSettings = {
  profile: string;
  size: number;
  width: number;
  wall: number;
  segments: readonly BentTubeSegment[];
  lidPlay: number | null;
  channelDovetail?: ChannelDovetailMode;
  channelDovetailGap?: number;
};

export type ChannelDovetailPlan = {
  /** Whether this tube can have dovetail ends at all: a U channel that is not a lid. */
  eligible: boolean;
  /** What was asked for, and what the channel has room for. */
  asked: ChannelDovetailMode;
  mode: ChannelDovetailMode;
  gap: number;
  /** The width and height the joint needs at this wall, and whether the channel has them. */
  minWidth: number;
  minHeight: number;
  wideEnough: boolean;
  highEnough: boolean;
  canStart: boolean;
  canEnd: boolean;
  canBoth: boolean;
  startStraightLength: number;
  endStraightLength: number;
  sharedStraight: boolean;
  /** The straight run a socket and a tail each need at this wall. */
  needStart: number;
  needEnd: number;
  /** The straight run each end needs while its dovetail is on; 0 without one. */
  minStartLength: number;
  minEndLength: number;
  /** The end pieces' lengths along the path: the thick floor and its slope. */
  startLength: number;
  endLength: number;
  startRamp: number;
  endRamp: number;
  floor: number;
};

export function channelDovetailPlan(settings: ChannelDovetailSettings): ChannelDovetailPlan {
  const eligible = settings.profile === "uChannel" && settings.lidPlay === null;
  const asked = normalizeChannelDovetail(settings.channelDovetail);
  const gap = normalizeChannelDovetailGap(settings.channelDovetailGap);
  const floor = Math.max(CHANNEL_DOVETAIL_FLOOR, settings.wall);
  const minWidth = 2 * (settings.wall + SIDE_INSET + FLANK + MIN_NECK);
  const minHeight = floor + 1;
  const wideEnough = settings.width >= minWidth - EPS;
  const highEnough = settings.size >= minHeight - EPS;
  const { startStraightLength, endStraightLength, sharedStraight } = bentTubeStraightEndLengths(settings.segments);
  // A floor as thick as the joint needs has no slope.
  const minRamp = floor > settings.wall + EPS ? MIN_RAMP : 0;
  const needStart = SOCKET_FLAT + minRamp;
  const needEnd = TAIL_FLAT + minRamp;
  const fits = eligible && wideEnough && highEnough;
  const canStart = fits && startStraightLength >= needStart - EPS;
  const canEnd = fits && endStraightLength >= needEnd - EPS;
  const canBoth = canStart && canEnd && (!sharedStraight || startStraightLength >= needStart + needEnd - EPS);
  const mode = (asked === "start" && canStart) || (asked === "end" && canEnd) || (asked === "both" && canBoth) ? asked : "none";
  const start = mode === "start" || mode === "both";
  const end = mode === "end" || mode === "both";
  const both = start && end && sharedStraight;
  const rampOf = (straight: number, flat: number, ends: number) => (minRamp === 0 ? 0 : Math.min(RAMP, Math.max(MIN_RAMP, (straight - flat) / ends)));
  const startRamp = start ? rampOf(startStraightLength, SOCKET_FLAT + (both ? TAIL_FLAT : 0), both ? 2 : 1) : 0;
  const endRamp = end ? rampOf(endStraightLength, TAIL_FLAT + (both ? SOCKET_FLAT : 0), both ? 2 : 1) : 0;
  return {
    eligible,
    asked,
    mode,
    gap,
    minWidth: ceil2(minWidth),
    minHeight: ceil2(minHeight),
    wideEnough,
    highEnough,
    canStart,
    canEnd,
    canBoth,
    startStraightLength,
    endStraightLength,
    sharedStraight,
    needStart,
    needEnd,
    minStartLength: start ? needStart + (both ? needEnd : 0) : 0,
    minEndLength: end ? needEnd + (both ? needStart : 0) : 0,
    startLength: start ? SOCKET_FLAT + startRamp : 0,
    endLength: end ? TAIL_FLAT + endRamp : 0,
    startRamp,
    endRamp,
    floor,
  };
}

/** A point of an end piece: `s` along the path, `u` across the channel, `z` up from its underside. */
type EndPoint = [s: number, u: number, z: number];
/** A flat face of an end piece, counter-clockwise seen from outside the body. */
export type ChannelEndFace = EndPoint[];

/** Half the outline of a tail or socket at one height: the neck, the side's two ends and the corner's end at the nose. */
type Outline = { z: number; points: Array<[s: number, u: number]> };

/**
 * The outline at height `z`, from the neck round the nose to the neck on the other side; `s` runs from the channel's
 * end into the tail. The sides are given as they stand: each of its edges stays parallel to itself from one height
 * to the next, so the face between two heights is flat.
 */
function outlineAt(z: number, neck: number, side: number, nose: number, cornerSum: number): Outline {
  const half: Array<[number, number]> = [
    [0, neck],
    [(side - neck) / FLANK_SLOPE, side],
    [cornerSum - side, side],
    [nose, cornerSum - nose],
  ];
  return { z, points: [...half, ...half.map(([s, u]) => [s, -u] as [number, number]).reverse()] };
}

/** The outlines of the tail, bottom to top: the sloped foot, the straight side with the groove in it, and a small step at the top. */
function tailOutlines(inner: number, floor: number): Outline[] {
  const side = inner - SIDE_INSET;
  // The tail's own outline moved in by `inset`, square to each edge.
  const at = (z: number, inset: number) => outlineAt(
    z, side - FLANK - inset * FLANK_ACROSS, side - inset, CHANNEL_DOVETAIL_LENGTH - inset,
    CHANNEL_DOVETAIL_LENGTH + side - CORNER - inset * Math.SQRT2,
  );
  return [at(0, 0.8), at(0.8, 0), at(0.95, 0), at(1.5, 0.55), at(2.05, 0), at(floor - 0.4, 0), at(floor - 0.4, 0.3), at(floor, 0.3)];
}

/** The outlines of the socket, bottom to top: the stop sloping in under the tail, and the wedge that clicks into its groove. */
function socketOutlines(inner: number, floor: number, gap: number): Outline[] {
  const side = inner - SIDE_INSET + gap;
  const neck = side - FLANK;
  const nose = CHANNEL_DOVETAIL_LENGTH + 1.25 * gap;
  const corner = CHANNEL_DOVETAIL_LENGTH + inner - SIDE_INSET - CORNER + Math.SQRT2 * gap;
  const open = (z: number) => outlineAt(z, neck, side, nose, corner);
  return [
    outlineAt(0, neck - 0.75 * FLANK_ACROSS, side - 0.75, nose - 0.75, corner - 0.75 * Math.SQRT2),
    open(0.75),
    open(1),
    outlineAt(1.5, neck - 0.61, side - 0.35, nose - 0.5, corner - 0.17),
    open(2),
    open(floor),
  ];
}

/** A face turned so that it is counter-clockwise seen from the side `out` points to. */
function facing(points: ChannelEndFace, out: EndPoint): ChannelEndFace {
  let nx = 0, ny = 0, nz = 0;
  points.forEach((a, index) => {
    const b = points[(index + 1) % points.length];
    nx += (a[1] - b[1]) * (a[2] + b[2]);
    ny += (a[2] - b[2]) * (a[0] + b[0]);
    nz += (a[0] - b[0]) * (a[1] + b[1]);
  });
  return nx * out[0] + ny * out[1] + nz * out[2] < 0 ? [...points].reverse() : points;
}

const samePoint = (a: EndPoint, b: EndPoint) => Math.abs(a[0] - b[0]) < EPS && Math.abs(a[1] - b[1]) < EPS && Math.abs(a[2] - b[2]) < EPS;

/** The section's outside on one side, bottom to top: the side's foot, the ridge the lid clicks under, the top. */
type ChannelEndSection = { size: number; width: number; wall: number; ridge: number };

/**
 * One end of the channel as flat faces, open towards the rest of it: everything but the section where the two meet.
 * `s` runs from the channel's own end (0) into it (`length`). `"socket"` is cut into the floor, `"tail"` stands out of
 * it to negative `s`. Neighbouring faces share whole edges, so the faces close into one body with the channel.
 * `closed` adds the plain section at `length`: the end piece is the whole channel then, with nothing to go on to.
 */
export function channelEndFaces(kind: "socket" | "tail", section: ChannelEndSection, plan: Pick<ChannelDovetailPlan, "floor" | "gap">, ramp: number, closed = false): ChannelEndFace[] {
  const { size, width, wall, ridge } = section;
  const w = width / 2;
  const inner = w - wall;
  const { floor } = plan;
  const flat = kind === "socket" ? SOCKET_FLAT : TAIL_FLAT;
  const length = flat + ramp;
  const outlines = kind === "socket" ? socketOutlines(inner, floor, plan.gap) : tailOutlines(inner, floor);
  // Into the channel for a socket, out of it for a tail.
  const way = kind === "socket" ? 1 : -1;
  const faces: ChannelEndFace[] = [];
  const add = (points: ChannelEndFace, out: EndPoint) => {
    const clean = points.filter((point, index) => !samePoint(point, points[(index + points.length - 1) % points.length]));
    if (clean.length >= 3) faces.push(facing(clean, out));
  };
  const outside: Array<[u: number, z: number]> = [[w, 0], [w, size - 3 * ridge], [w + ridge, size - 2 * ridge], [w, size - ridge], [w, size]];
  for (const side of [1, -1]) {
    for (let index = 0; index + 1 < outside.length; index += 1) {
      const [u0, z0] = outside[index];
      const [u1, z1] = outside[index + 1];
      add([[0, side * u0, z0], [length, side * u0, z0], [length, side * u1, z1], [0, side * u1, z1]], [0, side, u0 === u1 ? 0 : Math.sign(u0 - u1)]);
    }
    add([[0, side * w, size], [length, side * w, size], [length, side * inner, size], [0, side * inner, size]], [0, 0, 1]);
    add([
      [0, side * inner, floor], ...(ramp > 0 ? [[flat, side * inner, floor] as EndPoint] : []), [length, side * inner, ramp > 0 ? wall : floor],
      [length, side * inner, size], [0, side * inner, size],
    ], [0, -side, 0]);
    // The channel's end face on this side of the neck, down the neck's edge.
    add([
      ...outside.map(([u, z]) => [0, side * u, z] as EndPoint),
      [0, side * inner, size], [0, side * inner, floor],
      ...[...outlines].reverse().map(({ z, points }) => [0, side * points[0][1], z] as EndPoint),
    ], [-1, 0, 0]);
  }
  // The underside and the thick floor, with the socket's or the tail's outline in their end.
  const level = (outline: Outline, half: number, to: number, out: EndPoint) => add([
    [0, half, outline.z], [to, half, outline.z], [to, -half, outline.z], [0, -half, outline.z],
    ...[...outline.points].reverse().map(([s, u]) => [way * s, u, outline.z] as EndPoint),
  ], out);
  level(outlines[0], w, length, [0, 0, -1]);
  level(outlines[outlines.length - 1], inner, flat, [0, 0, 1]);
  if (ramp > 0) add([[flat, inner, floor], [length, inner, wall], [length, -inner, wall], [flat, -inner, floor]], [0, 0, 1]);
  // Round the socket or the tail, from one height to the next.
  for (let index = 0; index + 1 < outlines.length; index += 1) {
    const [lower, upper] = [outlines[index], outlines[index + 1]];
    for (let edge = 0; edge + 1 < lower.points.length; edge += 1) {
      const [a, b, c, d] = [lower.points[edge], lower.points[edge + 1], upper.points[edge + 1], upper.points[edge]];
      // Square to the edge and towards the middle of the plan, which is where a socket's sides face; a tail's, mirrored in s, face away.
      const across: [number, number] = [-(b[1] - a[1]), b[0] - a[0]];
      const towards = across[0] * (CHANNEL_DOVETAIL_LENGTH / 2 - a[0]) - across[1] * a[1] > 0 ? 1 : -1;
      const out: EndPoint = upper.z - lower.z < EPS ? [0, 0, 1] : [towards * across[0], way * towards * across[1], 0];
      add([[way * a[0], a[1], lower.z], [way * b[0], b[1], lower.z], [way * c[0], c[1], upper.z], [way * d[0], d[1], upper.z]], out);
    }
  }
  if (closed) {
    const half: Array<[u: number, z: number]> = [...outside, [inner, size], [inner, ramp > 0 ? wall : floor]];
    add([...half, ...half.map(([u, z]) => [-u, z] as [number, number]).reverse()].map(([u, z]) => [length, u, z] as EndPoint), [1, 0, 0]);
  }
  return faces;
}

/** Checks the dovetail settings of an MCP call: an unknown name or a gap out of range is refused. */
export function validateChannelDovetailMcpParams(params: Record<string, unknown>): void {
  if (params.channelDovetail !== undefined && !isChannelDovetailMode(params.channelDovetail)) {
    throw new Error(`channelDovetail must be one of ${CHANNEL_DOVETAIL_MODES.join(", ")}`);
  }
  const gap = params.channelDovetailGap;
  if (gap !== undefined && (typeof gap !== "number" || !Number.isFinite(gap) || gap < MIN_CHANNEL_DOVETAIL_GAP || gap > MAX_CHANNEL_DOVETAIL_GAP)) {
    throw new Error(`channelDovetailGap must be between ${MIN_CHANNEL_DOVETAIL_GAP} and ${MAX_CHANNEL_DOVETAIL_GAP} mm`);
  }
}

/** An MCP call never drops a dovetail in silence: one asked for, or one the channel had, that no longer fits is refused. */
export function assertMcpChannelDovetailResult(prev: ChannelDovetailPlan | null, next: ChannelDovetailPlan, params: Record<string, unknown>): void {
  const requested = params.channelDovetail !== undefined && params.channelDovetail !== "none";
  const kept = Boolean(prev && prev.mode !== "none") && params.channelDovetail !== "none" && next.eligible;
  if ((requested || kept) && next.mode === "none") {
    const asked = requested ? params.channelDovetail as ChannelDovetailMode : next.asked;
    if (!next.eligible) throw new Error(`channelDovetail "${asked}" needs a bentTube with bentTubeProfile uChannel that is not a lid`);
    if (!next.wideEnough || !next.highEnough) {
      throw new Error(`channelDovetail "${asked}" needs a channel at least ${next.minWidth} mm wide (bentTubeProfileWidth) and ${next.minHeight} mm high (bentTubeSize) at this wall; make it larger or set channelDovetail to "none"`);
    }
    const both = asked === "both" && next.sharedStraight ? `, together ${ceil2(next.needStart + next.needEnd)} mm on a channel without a bend` : "";
    throw new Error(`channelDovetail "${asked}" needs a straight run of ${ceil2(next.needStart)} mm at the start for a socket and ${ceil2(next.needEnd)} mm at the end for a tail${both}; lengthen the straight segment or set channelDovetail to "none"`);
  }
  if (params.channelDovetailGap !== undefined && next.mode !== "start" && next.mode !== "both") {
    throw new Error("channelDovetailGap needs a socket: channelDovetail start or both");
  }
}
