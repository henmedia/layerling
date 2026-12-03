import type { CrossSection, ManifoldToplevel } from "manifold-3d";

/**
 * A hook clasp for a lid (`latchStyle` "hook"), as on an old jewellery box or a small chest (Discussion #2348): a flat
 * hook hangs on a pin standing out of a boss on the box's wall below the rim, and swings in front of the wall like the
 * hand of a clock. Swung up, the slot near its top goes round a stud standing out of a nose that hangs from the lid's
 * edge, and the lid cannot lift: pulling the lid up pulls the stud straight out from the hook's pin, so the hook does not
 * turn. Swung to the left, the slot lets the stud go and the hook hangs down.
 *
 * The slot is part of a circle round the hook's pin, open to the right, so the stud runs out of it as the hook turns. A
 * small tab to the right of the slot is there to push the hook by and keeps the hook's weight to the right of its pin:
 * standing up, it leans to the right onto a rest on the wall under its foot, which stops it there, so it stays shut by
 * itself and only falls open when pushed to the left.
 *
 * The hook prints in place, upright and shut, `HOOK_CLASP_PLAY` above the rest and round its pin. Its hole widens at 45
 * degrees at the front into a countersink, round which the pin's head widens at 45 degrees too, the same play off it, as
 * the turn button's: the head keeps the hook on. The lid's nose and stud print with the lid (turned over, the nose stands
 * up from the plate), the boss, the pin and the rest with the box; the boss's and the rest's undersides fall back to the
 * wall at 45 degrees.
 *
 * Seen from the front, the hook's foot below its pin is flat at the bottom right of the pin and falls at 45 degrees on
 * the left, so that no point of it left of the pin is further from the pin than that flat bottom is below it: turned to
 * the left, the right side rises and the left side goes no lower than the bottom was, so it clears the rest, which is
 * under the right side only; turned to the right it stands on the rest at once.
 *
 * In the frame used here x runs along the wall (to the right as seen from the front), o out from the wall's face and z up
 * from the lid's top as it lies closed on the rim; the latch's middle, the hook's pin and the lid's stud are at x 0.
 */

export const DEFAULT_LID_HOOK_LENGTH = 16;
export const MIN_LID_HOOK_LENGTH = 12;
export const MAX_LID_HOOK_LENGTH = 30;
/** The play round the hook's pin, in its slot round the stud, over the rest and off the parts behind it, mm. */
export const HOOK_CLASP_PLAY = 0.3;
/** How far the lid's nose keeps off the box's wall, mm. */
const WALL_GAP = 0.4;
/** How far the lid's nose and the box's boss stand out, from there and from the wall, mm. */
const NOSE = 3;
/**
 * The hook's thickness, and how far its arm reaches to the left and to the right of its pin, mm: further to the right,
 * so that its weight is to the right of the pin.
 */
const THICKNESS = 2.4;
const ARM_LEFT = 3;
const ARM_RIGHT = 5;
/** The radius of the hook's pin and of the lid's stud, mm. */
const PIN = 1.5;
const STUD = 1.5;
/** How thick the hook is round its pin, and over the slot (its lip), mm. */
const RING_WALL = 2;
const LIP = 2.4;
/** How far the tab reaches to the right of the hook's arm, mm. */
const TAB = 3.5;
/** How far the nose reaches over and under the stud, mm. */
const NOSE_OVER = 1.2;
const NOSE_UNDER = 1.6;
/** How deep the countersink at the front of the hook's hole is, and how far the pin's head stands out past the hook, mm. */
const COUNTERSINK = 1;
const HEAD_OVER = 0.6;
/** How far the boss, the rest and the nose reach into the wall or the lid's plate, so they join it. */
const EMBED = 0.4;
/** The slot's arc is drawn every so many degrees. */
const SLOT_STEP = 3;

type Point = [number, number];

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export type LidHookClaspMeasures = {
  /** From the hook's pin to the lid's stud, mm. */
  length: number;
  play: number;
  thickness: number;
  /** The pin's radius, the hook's hole's and the stud's. */
  pin: number;
  hole: number;
  stud: number;
  /** The front of the lid's nose and of the box's boss, and the hook's back and front, out from the wall. */
  face: number;
  back: number;
  front: number;
  wallGap: number;
  /** Heights below the lid's top: the stud's middle, the nose's bottom and the hook's pin. */
  studZ: number;
  noseBottom: number;
  pivotZ: number;
  /**
   * The hook: the radius of its ring round the pin, how far its arm reaches left and right of the pin, its top, the tab's
   * right end, and how far the hook reaches left of the pin at all (the ring or the arm).
   */
  ring: number;
  armLeft: number;
  armRight: number;
  armTop: number;
  tabEnd: number;
  left: number;
  /** The foot's flat bottom (from x 0 to `ring`) and the rest's top under it. */
  footBottom: number;
  restTop: number;
  /** Half the boss's width along the wall, round the pin. */
  bossHalf: number;
  /** Where the pin's head starts, its radius growing at 45 degrees from the pin's, and where it ends. */
  headStart: number;
  headEnd: number;
  countersink: number;
  /** How far the hook turns to the left before its slot lets the stud go, degrees. */
  release: number;
  /** The lowest point of what goes on the box, below the lid's top. */
  lowest: number;
  /**
   * How far apart two clasps need to be along the wall: one's hook swung down to the left must keep off its neighbour's
   * tab, so its reach to the left and the tab's to the right, and 1 mm.
   */
  span: number;
};

/** The hook clasp's measures from its length (pin to stud, held within its limits) and the lid's plate's thickness. */
export function lidHookClaspMeasures(length: number, rim: number): LidHookClaspMeasures {
  const l = clamp(Number.isFinite(length) ? length : DEFAULT_LID_HOOK_LENGTH, MIN_LID_HOOK_LENGTH, MAX_LID_HOOK_LENGTH);
  const g = HOOK_CLASP_PLAY;
  const face = WALL_GAP + NOSE;
  const back = face + g;
  const front = back + THICKNESS;
  // The stud just under the lid's plate, the nose round it; the hook's pin `length` straight below it.
  const studZ = -Math.max(rim, 0) - NOSE_OVER - STUD;
  const noseBottom = studZ - STUD - NOSE_UNDER;
  const pivotZ = studZ - l;
  const hole = PIN + g;
  const ring = hole + RING_WALL;
  const footBottom = pivotZ - ring - 1;
  const restTop = footBottom - g;
  const armTop = studZ + STUD + g + LIP;
  const tabEnd = ARM_RIGHT + TAB;
  // The head's 45 degree face the play (square to it) off the countersink's, as the turn button's.
  const sink = front - COUNTERSINK;
  const headStart = sink + g * Math.SQRT2 - (hole - PIN);
  // The stud is clear of the slot's open end once its far side is past the tab's end.
  const release = 90 - (Math.acos(Math.min(1, (tabEnd + STUD + g) / l)) * 180) / Math.PI;
  // The rest reaches out under the hook, 1 mm thick, and falls back to the wall at 45 degrees.
  const lowest = restTop - 1 - (front + EMBED);
  // Swung down to the left the hook reaches as far as its tab's top corner is from its pin; standing, as far right as
  // its tab.
  const swing = Math.hypot(tabEnd, armTop - pivotZ);
  const span = swing + tabEnd + 1;
  return {
    length: l, play: g, thickness: THICKNESS, pin: PIN, hole, stud: STUD, face, back, front, wallGap: WALL_GAP,
    studZ, noseBottom, pivotZ, ring, armLeft: ARM_LEFT, armRight: ARM_RIGHT, armTop, tabEnd, left: Math.max(ring, ARM_LEFT), footBottom, restTop, bossHalf: hole + 1.6,
    headStart, headEnd: front + HEAD_OVER, countersink: COUNTERSINK, release, lowest,
    span,
  };
}

/**
 * The hook seen from the front, in (x, z): its arm round the pin and up past the stud, its foot, its tab, the slot round
 * the stud and the hole for the pin, as plain points: the parts to join, and the middles of the slot's circles.
 */
export function lidHookClaspFace(measures: LidHookClaspMeasures) {
  const { pivotZ, ring, armLeft, armRight, armTop, tabEnd, footBottom, studZ, stud, play: g } = measures;
  const arm: Point[] = [[-armLeft, pivotZ], [armRight, pivotZ], [armRight, armTop], [-armLeft, armTop]];
  const foot: Point[] = [[0, footBottom], [ring, footBottom], [ring, pivotZ], [-ring, pivotZ], [-ring, footBottom + ring]];
  const tab: Point[] = [[armRight - 1, studZ + stud + g], [tabEnd, studZ + stud + g], [tabEnd, armTop], [armRight - 1, armTop]];
  // The slot: circles of the stud's radius and the play along the arc round the pin, from the stud to past the tab.
  const slot: Point[] = [];
  const last = 90 - measures.release - SLOT_STEP;
  for (let degrees = 90; degrees > last; degrees -= SLOT_STEP) {
    const angle = (degrees * Math.PI) / 180;
    slot.push([Math.cos(angle) * measures.length, pivotZ + Math.sin(angle) * measures.length]);
  }
  return { arm, foot, tab, slot, slotRadius: stud + g };
}

const SIDES = 48;

/** The hook's front view as a cross-section, ready to be drawn out along o by its thickness. */
export function lidHookClaspSection(runtime: ManifoldToplevel, measures: LidHookClaspMeasures, created: { delete?: () => void }[]) {
  const keep = <T extends { delete?: () => void }>(value: T) => (created.push(value), value);
  const circle = ([x, z]: Point, radius: number) => keep(keep(runtime.CrossSection.circle(radius, SIDES)).translate([x, z]));
  const polygon = (points: Point[]) => keep(new runtime.CrossSection([points], "NonZero"));
  const face = lidHookClaspFace(measures);
  const pivot: Point = [0, measures.pivotZ];
  const body = keep(runtime.CrossSection.union([keep(runtime.CrossSection.hull([circle(pivot, measures.ring), polygon(face.arm)])), polygon(face.foot), polygon(face.tab)]));
  const slotParts: CrossSection[] = face.slot.slice(1).map((point, index) => keep(runtime.CrossSection.hull([circle(face.slot[index], face.slotRadius), circle(point, face.slotRadius)])));
  const slot = keep(runtime.CrossSection.union(slotParts));
  return keep(keep(body.subtract(slot)).subtract(circle(pivot, measures.hole)));
}
