import type { EggRound } from "@/lib/eggCrack";

/*
 * The hinge of an egg that opens (Discussion #3161): knuckles on both halves that take turns along one axis behind the
 * egg, a piece of filament as the pin, a ridge on the front of the neck that snaps shut, and a tab there to open it by.
 *
 * Each half is printed standing on the side it closes with: the upper one on its seam, the lower one on the tip of its
 * neck. So the axis lies half way up the neck, and the neck is just as long as it takes for the knuckles of both to reach
 * the plate. They are cut flat there where their round side leans 45 degrees, so nothing of them needs supports.
 *
 * With the axis half way up the neck, a neck this short also swings out of its socket: at the far side it moves out by
 * the square of half its length over twice the distance to the axis, and the gap is never less (eggHingeLeastGap); at the
 * hinge it moves in.
 *
 * Along the axis is `y`, across is `x` from the egg's own axis, and `z` counts from the seam, up in the closed egg.
 * No three.js here: canonicalizeShape reads it through eggPlan.ts.
 */

/** A knuckle's outside radius. */
const KNUCKLE = 3.5;
/** The room between knuckles, and from a knuckle to the other half. */
const ROOM = 0.4;
/** The pin: a piece of filament. It turns in the upper half's knuckle and sits tight in the lower half's two. */
export const EGG_PIN = 1.75;
const TURNS = 0.3;
const HOLDS = 0.15;
/** The longest knuckle, and how much of the egg's radius the whole hinge takes. */
const LONGEST = 15;
const SPAN_SHARE = 0.9;
/** How far below the seam the lower half's knuckles hold on to it. */
export const EGG_HINGE_HOLD = 6;
const HOLD = EGG_HINGE_HOLD;
/** The tab: how far it stands out, how thick its edge is, how high it runs up the egg and how long it is. */
const TAB = { out: 1.8, edge: 0.8, longest: 14, share: 0.6 } as const;
/** How high above the seam the pull tab reaches on the upper half. */
export const EGG_TAB_TOP = TAB.edge + TAB.out;
/** How deep knuckles and tab reach into the shell. */
export const EGG_HINGE_INSET = 0.4;
/** The ridge runs this far to both sides of the front, and fades out over the last part of it. */
const CATCH_HALF = Math.PI / 7;
const CATCH_FADE = Math.PI / 60;

/** How far the axis lies from the plate, and so half the neck. */
const AXIS = KNUCKLE / Math.SQRT2;
export const EGG_HINGE_NECK = 2 * AXIS;
export const EGG_CATCH = { half: CATCH_HALF, fade: CATCH_FADE } as const;

export type EggHinge = {
  /** The axis: how far from the egg's own, and how high above the seam. */
  x: number;
  axis: number;
  radius: number;
  /** The bore in the lower half's knuckles, which hold the pin, and in the upper half's. */
  tight: number;
  loose: number;
  /** Along the axis: the lower half has the outer two, the upper one the middle. */
  knuckles: Array<{ half: "lower" | "upper"; from: number; to: number }>;
  /** How long a piece of filament goes in. */
  pin: number;
  tab: { reach: number; from: number; to: number };
};

/** How far the hinge stands out behind the egg and the tab before it; the box needs both before anything else is known. */
export const EGG_HINGE_REACH = ROOM + 2 * KNUCKLE;
export const EGG_TAB_REACH = TAB.out;

export function eggHinge(radius: number): EggHinge {
  const each = Math.min(LONGEST, (SPAN_SHARE * radius - 2 * ROOM) / 3);
  const whole = 3 * each + 2 * ROOM;
  const tab = Math.min(TAB.longest, TAB.share * radius) / 2;
  return {
    x: radius + ROOM + KNUCKLE, axis: AXIS, radius: KNUCKLE, tight: EGG_PIN / 2 + HOLDS, loose: EGG_PIN / 2 + TURNS,
    knuckles: [0, 1, 2].map((index) => {
      const from = -whole / 2 + index * (each + ROOM);
      return { half: index === 1 ? "upper" : "lower", from, to: from + each };
    }),
    pin: whole,
    tab: { reach: radius + TAB.out, from: -tab, to: tab },
  };
}

/** The least gap the neck swings out of its socket with. `tip`: how far below the neck's end its chamfer starts. */
export function eggHingeLeastGap(radius: number, tip: number) {
  // The front of the neck is at least half the egg's radius from its axis.
  return (AXIS - tip) ** 2 / (2 * (radius + ROOM + KNUCKLE + radius / 2));
}

/** A corner of a section across the axis. `inside`: it lies in the shell, as far from the egg's axis as that is there. */
export type EggHingePoint = { x: number; z: number; inside?: boolean };
/** A section: its corners counter-clockwise, seen with x to the right and z up; from corner `arc` to the next it runs round the axis. */
export type EggHingeSection = { points: EggHingePoint[]; arcs: Array<{ after: number; start: number; end: number }> };

/** The upper half's knuckle: flat on the seam, up to its top and level into the shell. */
export function eggUpperKnuckle(hinge: EggHinge): EggHingeSection {
  const { x, axis, radius } = hinge;
  return {
    points: [{ x: 0, z: 0, inside: true }, { x: x + axis, z: 0 }, { x, z: axis + radius }, { x: 0, z: axis + radius, inside: true }],
    arcs: [{ after: 1, start: -Math.PI / 4, end: Math.PI / 2 }],
  };
}

/** The lower half's: flat at the neck's tip, down past the seam and into the shell below it. */
export function eggLowerKnuckle(hinge: EggHinge, seam: number): EggHingeSection {
  const { x, axis, radius } = hinge;
  const hold = -Math.min(HOLD, seam / 2);
  // From the shell's outside at the lowest point the underside runs up to touch the round.
  const [dx, dz] = [-(ROOM + radius), hold - axis];
  const away = Math.hypot(dx, dz);
  const touch = Math.atan2(dz, dx) + Math.acos(radius / away);
  return {
    points: [
      { x: 0, z: hold, inside: true }, { x: x + dx, z: hold }, { x: x + radius * Math.cos(touch), z: axis + radius * Math.sin(touch) },
      { x: x + axis, z: 2 * axis }, { x: x - axis, z: 2 * axis }, { x: x - radius, z: axis }, { x: x - radius, z: 0 }, { x: 0, z: 0, inside: true },
    ],
    arcs: [{ after: 2, start: touch, end: Math.PI / 4 }, { after: 4, start: (3 * Math.PI) / 4, end: Math.PI }],
  };
}

/** The tab on the upper half's front, seen as the knuckles are, with x away from the egg. */
export function eggTab(hinge: EggHinge): EggHingeSection {
  const { reach } = hinge.tab;
  const top = TAB.edge + TAB.out;
  return { points: [{ x: 0, z: 0, inside: true }, { x: reach, z: 0 }, { x: reach, z: TAB.edge }, { x: reach - TAB.out, z: top }, { x: 0, z: top, inside: true }], arcs: [] };
}

/** How far a point of the section lies from the egg's axis, `y` along the hinge: on the shell's inner line where it is inside, no further out than `most`. */
export function eggHingeInner(round: EggRound, z: number, y: number, most = Infinity) {
  const up = z / (z > 0 ? round.upperAxis : round.lowerAxis);
  return Math.sqrt(Math.max(0, Math.min(round.radius ** 2 * (1 - up ** 2), most ** 2) - y ** 2));
}

/** How much of the ridge there is at this angle round the egg, 0 to 1; the hinge lies at angle 0, the front at half a turn. */
export function eggCatchShare(angle: number) {
  const off = Math.abs(Math.PI - (((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)));
  return off <= CATCH_HALF - CATCH_FADE ? 1 : off >= CATCH_HALF ? 0 : (CATCH_HALF - off) / CATCH_FADE;
}
