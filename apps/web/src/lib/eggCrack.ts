/*
 * The jagged crack round an egg: where its zigzag runs, and what the two broken shells measure.
 *
 * Every flank of the zigzag is a plane through one point on the axis. So along any direction from the axis the crack is a
 * straight line, z = middle + slope * radius: the mesh meets each ellipse on it in closed form, the exact body is cut
 * with flat faces only, and the two rims fit each other all over.
 *
 * A one-piece egg has it as a groove, between the same zigzag moved down and up; its flanks are all equally steep, so
 * the groove is equally wide everywhere. Two broken shells have it as their rim, there with its tips and notches cut off
 * level: planes through the axis alone would touch the plate with the wall's outer edge only.
 *
 * No three.js here: canonicalizeShape reads it through eggPlan.ts.
 */

/** How many tips the crack has round the egg. */
export const DEFAULT_EGG_TEETH = 9;
export const MIN_EGG_TEETH = 3;
export const MAX_EGG_TEETH = 24;
/** From the notches to the tips, as a share of the egg's height. */
export const DEFAULT_EGG_TOOTH_HEIGHT = 0.18;
export const MIN_EGG_TOOTH_HEIGHT = 0.02;
export const MAX_EGG_TOOTH_HEIGHT = 0.6;
/** How high the middle of the crack lies, as a share of the egg's height. */
export const DEFAULT_EGG_CRACK_AT = 0.52;
export const MIN_EGG_CRACK_AT = 0.1;
export const MAX_EGG_CRACK_AT = 0.9;
/** The groove's width and depth in mm. */
export const DEFAULT_EGG_CRACK_WIDTH = 1.2;
export const MIN_EGG_CRACK_WIDTH = 0.2;
export const MAX_EGG_CRACK_WIDTH = 10;
export const DEFAULT_EGG_CRACK_DEPTH = 0.8;
export const MIN_EGG_CRACK_DEPTH = 0.2;
export const MAX_EGG_CRACK_DEPTH = 10;

/** The deepest groove as a share of the egg's smallest half axis. */
const DEPTH_SHARE = 0.15;
/** The level flat on each tip of a broken shell where it is narrowest, inside the wall: in mm, and as a share of the tooth. */
const TIP_FLAT = 0.6;
const TIP_FLAT_SHARE = 0.12;
/** How much steeper the inside may make the flanks: where the wall is thick for its radius the flat then ends within it. */
const FLAT_STEEPER = 1.5;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const within = (value: unknown, fallback: number, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value) ? clamp(value, min, max) : fallback;

export const normalizeEggTeeth = (value: unknown) => Math.round(within(value, DEFAULT_EGG_TEETH, MIN_EGG_TEETH, MAX_EGG_TEETH));
export const normalizeEggToothHeight = (value: unknown) => within(value, DEFAULT_EGG_TOOTH_HEIGHT, MIN_EGG_TOOTH_HEIGHT, MAX_EGG_TOOTH_HEIGHT);
export const normalizeEggCrackAt = (value: unknown) => within(value, DEFAULT_EGG_CRACK_AT, MIN_EGG_CRACK_AT, MAX_EGG_CRACK_AT);
export const normalizeEggCrackWidth = (value: unknown) => within(value, DEFAULT_EGG_CRACK_WIDTH, MIN_EGG_CRACK_WIDTH, MAX_EGG_CRACK_WIDTH);
export const normalizeEggCrackDepth = (value: unknown) => within(value, DEFAULT_EGG_CRACK_DEPTH, MIN_EGG_CRACK_DEPTH, MAX_EGG_CRACK_DEPTH);

export type EggCrackFields = {
  eggTeeth?: number;
  eggToothHeight?: number;
  eggCrackAt?: number;
  eggCrackWidth?: number;
  eggCrackDepth?: number;
};

/** Two quarter ellipses round the axis, meeting at `seam`: the egg's outside, or the same moved in by a wall. */
export type EggRound = { radius: number; lowerAxis: number; upperAxis: number; seam: number };

export const eggInset = (round: EggRound, by: number): EggRound => ({ radius: round.radius - by, lowerAxis: round.lowerAxis - by, upperAxis: round.upperAxis - by, seam: round.seam });

/** How far the round is from the axis at height `z`. */
export function eggRoundRadius(round: EggRound, z: number) {
  const up = z - round.seam;
  return round.radius * Math.sqrt(Math.max(0, 1 - (up / (up > 0 ? round.upperAxis : round.lowerAxis)) ** 2));
}

/** How high the round is `x` from the axis, above its widest point. */
export const eggRoundTop = (round: EggRound, x: number) => round.seam + round.upperAxis * Math.sqrt(Math.max(0, 1 - (x / round.radius) ** 2));

export type EggCrack = {
  teeth: number;
  /** The point on the axis every flank runs through, and the least and most it can be. */
  middle: number;
  lowest: number;
  highest: number;
  toothHeight: number;
  /** The highest teeth there is room for at this height. */
  toothHeightLimit: number;
  /** The heights of the tips and the notches on the egg's outside. */
  top: number;
  bottom: number;
  /** The slopes along the middle of a tip and of a notch, where the flanks beside it meet. */
  tipSlope: number;
  notchSlope: number;
  /** Whether the flanks end level at `top` and `bottom`, as the rims of broken shells do. */
  level: boolean;
  /** The groove of a one-piece egg; `lift` is how far its two sides lie above and below the zigzag. */
  groove: { width: number; widthLimit: number; depth: number; depthLimit: number; lift: number } | null;
};

/**
 * The crack on an egg: a groove without `wall`, the rims of two shells with one. The teeth keep clear of the bottom and
 * the floor inside, of the tip and of the string hole.
 */
export function eggCrackPlan(round: EggRound, eggHeight: number, holeRadius: number, wall: number | null, fields: EggCrackFields): EggCrack {
  const teeth = normalizeEggTeeth(fields.eggTeeth);
  const depthLimit = DEPTH_SHARE * Math.min(round.radius, round.seam, eggHeight - round.seam);
  const depth = Math.min(normalizeEggCrackDepth(fields.eggCrackDepth), depthLimit);
  const inset = wall ?? depth;
  const low = Math.max(0.04 * eggHeight, inset + 0.02 * eggHeight);
  const high = Math.min(0.96 * eggHeight, eggRoundTop(eggInset(round, inset), holeRadius + 0.04 * round.radius));
  const lowest = low + 0.15 * (high - low);
  const highest = high - 0.15 * (high - low);
  const middle = clamp(normalizeEggCrackAt(fields.eggCrackAt) * eggHeight, lowest, highest);
  const room = Math.min(middle - low, high - middle);
  // A groove needs some of the room for its own width.
  const toothHeightLimit = Math.min(MAX_EGG_TOOTH_HEIGHT * eggHeight, 2 * room * (wall === null ? 0.8 : 1));
  const toothHeight = Math.min(normalizeEggToothHeight(fields.eggToothHeight) * eggHeight, toothHeightLimit);
  const top = middle + toothHeight / 2;
  const bottom = middle - toothHeight / 2;
  const crack: EggCrack = {
    teeth, middle, lowest, highest, toothHeight, toothHeightLimit, top, bottom,
    tipSlope: toothHeight / 2 / eggRoundRadius(round, top),
    notchSlope: -toothHeight / 2 / eggRoundRadius(round, bottom),
    level: wall !== null,
    groove: null,
  };
  if (wall !== null) {
    // The flanks reach the level of the tips and the notches beside a flat of its own width on the inside of the wall.
    const inside = eggInset(round, wall);
    const half = Math.PI / teeth;
    const edge = (z: number) => {
      const radius = Math.max(eggRoundRadius(inside, z), eggRoundRadius(round, z) / FLAT_STEEPER);
      return { slope: toothHeight / 2 / radius, off: Math.min(TIP_FLAT / 2 / radius, TIP_FLAT_SHARE * half) };
    };
    const [tip, notch] = [edge(top), edge(bottom)];
    const span = Math.sin(half - tip.off - notch.off);
    crack.tipSlope = (tip.slope * Math.sin(half - notch.off) + notch.slope * Math.sin(tip.off)) / span;
    crack.notchSlope = -(tip.slope * Math.sin(notch.off) + notch.slope * Math.sin(half - tip.off)) / span;
    return crack;
  }
  const around = eggRoundRadius(round, middle);
  // Across a flank the groove is thinner than it is high, by the flank's steepness.
  const across = 1 / Math.hypot(1, toothHeight / ((Math.PI * around) / teeth));
  const widthLimit = 2 * Math.min(toothHeight / 2, room - toothHeight / 2) * across;
  const width = Math.min(normalizeEggCrackWidth(fields.eggCrackWidth), widthLimit);
  crack.groove = { width, widthLimit, depth, depthLimit, lift: width / 2 / across };
  return crack;
}

/** The angle between two tips. */
const pitchAngle = (crack: EggCrack) => (2 * Math.PI) / crack.teeth;

/** The flanks' rise for each mm out from the axis, in the direction `angle`; a tip lies at angle 0. */
export function eggCrackSlope(crack: EggCrack, angle: number) {
  const pitch = pitchAngle(crack);
  // Every tip looks the same to both sides, so half a tooth is enough.
  const off = Math.abs(angle - Math.round(angle / pitch) * pitch);
  // Between two directions a plane through the axis point rises as a sine, not in proportion to the angle.
  return (crack.tipSlope * Math.sin(pitch / 2 - off) + crack.notchSlope * Math.sin(off)) / Math.sin(pitch / 2);
}

/** How far beside a tip the flank has this slope, or null where it is not as steep anywhere. */
function offOfSlope(crack: EggCrack, slope: number) {
  if (slope > crack.tipSlope || slope < crack.notchSlope) return null;
  const half = pitchAngle(crack) / 2;
  const across = (crack.notchSlope - crack.tipSlope * Math.cos(half)) / Math.sin(half);
  return Math.atan2(across, crack.tipSlope) + Math.acos(slope / Math.hypot(across, crack.tipSlope));
}

/** The directions of the zigzag's corners on these rounds, once round and in order, each with whether a long flank follows it. */
export function eggCrackCorners(crack: EggCrack, rounds: readonly EggRound[]): Array<{ angle: number; flank: boolean }> {
  const pitch = pitchAngle(crack);
  // Beside one tip: the ends of its flat on each round, then those of the notch's.
  const beside = (z: number) => rounds.map((round) => offOfSlope(crack, (z - crack.middle) / eggRoundRadius(round, z)));
  const tips = crack.level ? beside(crack.top) : [null];
  const notches = crack.level ? beside(crack.bottom) : [null];
  const known = (off: number | null): off is number => off !== null;
  // Where the flat does not reach a round, the two flanks meet there on the middle of the tooth.
  const offs = [...(tips.includes(null) ? [0] : []), ...tips.filter(known).sort((a, b) => a - b)];
  const last = offs.length - 1;
  offs.push(...notches.filter(known).sort((a, b) => a - b), ...(notches.includes(null) ? [pitch / 2] : []));
  const corners: Array<{ angle: number; flank: boolean }> = [];
  for (let tooth = 0; tooth < crack.teeth; tooth += 1) {
    offs.forEach((off, index) => corners.push({ angle: tooth * pitch + off, flank: index === last }));
    // The other half of the tooth mirrors it, without a second corner on its middle.
    for (let index = offs.length - 1; index >= 0; index -= 1) {
      if (offs[index] > 0 && offs[index] < pitch / 2) corners.push({ angle: (tooth + 1) * pitch - offs[index], flank: index === last + 1 });
      else if (offs[index] === pitch / 2) corners[corners.length - 1].flank = index === last + 1;
    }
  }
  return corners;
}

/** The height at which the straight line from the axis at `middle` with this slope leaves the round. */
export function eggCrackHeight(round: EggRound, middle: number, slope: number) {
  if (slope === 0) return middle;
  const from = middle - round.seam;
  const reach = slope * round.radius;
  const axis = from + reach > 0 ? round.upperAxis : round.lowerAxis;
  const [a, g] = [axis * axis, reach * reach];
  const root = Math.sqrt(Math.max(0, a * g * (a + g - from * from)));
  return round.seam + (from * a + Math.sign(slope) * root) / (a + g);
}

/** The height at which the crack, moved up by `lift`, leaves the round in the direction `angle`. */
export function eggCrackOn(round: EggRound, crack: EggCrack, angle: number, lift = 0) {
  const z = eggCrackHeight(round, crack.middle + lift, eggCrackSlope(crack, angle));
  return crack.level ? clamp(z, crack.bottom, crack.top) : z;
}

/** How far a broken shell reaches along x to one side (1 or -1): its widest circle, or where the crack leaves less of it. */
function shellReach(round: EggRound, crack: EggCrack, upper: boolean, side: 1 | -1) {
  const start = side > 0 ? 0 : Math.PI;
  const along = (off: number) => {
    const z = eggCrackOn(round, crack, start + off);
    const widest = upper ? z <= round.seam : z >= round.seam;
    return (widest ? round.radius : eggRoundRadius(round, z)) * Math.cos(off);
  };
  if (along(0) >= round.radius) return round.radius;
  // The other side of x is the same again. Fine steps find the spot, halving what is around it makes it exact.
  const steps = crack.teeth * 16;
  let best = 0;
  let reach = along(0);
  for (let index = 1; index <= steps; index += 1) {
    const value = along(((Math.PI / 2) * index) / steps);
    if (value > reach) { reach = value; best = index; }
  }
  const golden = (Math.sqrt(5) - 1) / 2;
  let low = ((Math.PI / 2) * Math.max(0, best - 1)) / steps;
  let high = ((Math.PI / 2) * Math.min(steps, best + 1)) / steps;
  for (let step = 0; step < 48; step += 1) {
    const [a, b] = [high - golden * (high - low), low + golden * (high - low)];
    if (along(a) > along(b)) high = b;
    else low = a;
  }
  return Math.max(reach, along((low + high) / 2));
}

/** How far the two broken shells reach from their own axis, to the left and to the right. */
export function eggShellReaches(round: EggRound, crack: EggCrack) {
  const of = (upper: boolean) => ({ left: shellReach(round, crack, upper, -1), right: shellReach(round, crack, upper, 1) });
  return { lower: of(false), upper: of(true) };
}
