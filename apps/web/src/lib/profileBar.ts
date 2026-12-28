import * as THREE from "three";
import { extrudeOutlineGeometry, type OutlinePoint } from "@/lib/outlineExtrusion";
import type { ProfileBarFill, ShapeCustomization, WorkplaneShape } from "@/types/layerling";

/**
 * The profile bar (Discussion #3039): a straight bar with the section of a rolled or extruded profile - an I or H beam,
 * a T bar, a U channel, a C purlin (Discussion #3082), a Z purlin, an angle, an omega (the DIN rail, Discussion #1959), a
 * slotted extrusion with a T-slot on each side, or the insert that slides into such a slot and closes it.
 *
 * The section stands in the front view (x across, z up from 0) and is pushed along the depth, like the wedge and the
 * cove: width and height are the section, the depth is the bar's length. The T has its flange below and the U opens
 * upwards, so both print without supports, and a T made a hole leaves a slot that is open at the top. The omega stands on
 * its two flanges, so only its crown is bridged; crown down, both flanges would hang in the air. The C stands on its two
 * lips for the same reason: open at the top, both lips would hang in the air.
 *
 * One outline, straight lines and true arcs, gives both the display mesh here and the exact CAD body
 * (cadProfileExtrusion.ts).
 *
 * As a hole the section grows by the clearance all round, its length stays: a copy of the bar set to "hole" in another
 * part is the slot the bar slides in. The bores and the cavity of a slotted profile are closed in a hole, or they would
 * leave pins.
 *
 * The insert is a T as a solid, its wide side below so it prints without supports. Its measures are those of the slot less
 * the clearance on every side; as a hole it grows by the same clearance and is the slot again.
 */
export const PROFILE_BAR_TYPES = ["i", "t", "u", "c", "z", "l", "omega", "slotted", "insert"] as const;
export type ProfileBarType = (typeof PROFILE_BAR_TYPES)[number];
/** The types with a measure in profileBarSlot: the slot, the hat of the omega, the lips of the C purlin. */
export const PROFILE_BAR_SLOT_TYPES: ReadonlySet<ProfileBarType> = new Set(["slotted", "omega", "c"]);

export const DEFAULT_PROFILE_BAR_TYPE: ProfileBarType = "i";
export const DEFAULT_PROFILE_BAR_SIZE = 20;
export const DEFAULT_PROFILE_BAR_LENGTH = 60;
export const DEFAULT_PROFILE_BAR_WALL = 3;
export const DEFAULT_PROFILE_BAR_RADIUS = 2;
export const DEFAULT_PROFILE_BAR_CLEARANCE = 0.2;
/** How far each lip of a C purlin reaches in, measured from the outside of its side as steel tables do. */
export const DEFAULT_PROFILE_BAR_LIP = 6;
export const MAX_PROFILE_BAR_CLEARANCE = 2;
export const MIN_PROFILE_BAR_WALL = 0.4;
export const MIN_PROFILE_BAR_SLOT = 0.5;

/** The usual slotted profiles: slot opening, lip beside the opening, diagonal web, bore and outer corner radius in mm. */
export const PROFILE_BAR_SLOTTED_SIZES = [20, 30, 40] as const;
export type ProfileBarSlottedSize = (typeof PROFILE_BAR_SLOTTED_SIZES)[number];
type SlottedMeasures = { slot: number; lip: number; web: number; bore: number; radius: number };
const SLOTTED_MEASURES: Record<ProfileBarSlottedSize, SlottedMeasures> = {
  20: { slot: 6.2, lip: 1.8, web: 1.5, bore: 5, radius: 1.5 },
  30: { slot: 8.2, lip: 2, web: 2, bore: 6.8, radius: 1.5 },
  40: { slot: 10, lip: 4, web: 2.4, bore: 10, radius: 1.5 },
};
/** The slotted profile of two cells, one above the other: two slots on each high side, one below and above. */
export const PROFILE_BAR_DOUBLE_SIZE = 20;
/** How thick the insert's flange behind the lips is: within the straight part of the slot's chamber, before its diagonals. */
const INSERT_FLANGE: Record<ProfileBarSlottedSize, number> = { 20: 1.2, 30: 2.4, 40: 3.2 };

/**
 * The 35 mm DIN rail (EN 60715) by its height: 35 mm over the flanges, 27 mm over the raised part, rolled from sheet of
 * 1 mm, the high one of 1.5 mm. Clips grip the flanges, so these measures decide whether they fit.
 */
export const PROFILE_BAR_OMEGA_HEIGHTS = [7.5, 15] as const;
export type ProfileBarOmegaHeight = (typeof PROFILE_BAR_OMEGA_HEIGHTS)[number];
export const PROFILE_BAR_OMEGA_WIDTH = 35;
const OMEGA_HAT = 27;
const OMEGA_SHEET: Record<ProfileBarOmegaHeight, number> = { 7.5: 1, 15: 1.5 };
/** Small enough to stay clear of the hooks that reach behind the flanges. */
const OMEGA_RADIUS = 0.5;

/** What a gap in the section must keep to stay a gap; below it a hole's section is closed there. */
const MIN_GAP = 0.1;
/** A straight piece left beside a rounding, so no two arcs run into each other. */
const EDGE_REST = 0.05;
/** The largest share of a side one wall may take, and each of two walls facing each other. */
const ONE_WALL_SHARE = 0.9;
const TWO_WALL_SHARE = 0.45;
/** Half the core of a slotted profile, as a share of its side: the slots are 0.3 of the side deep. */
const CORE_SHARE = 0.2;
/** How much of the solid beside the slot's chamber the lip may take, so the diagonal web still meets it. */
const LIP_SHARE = 0.6;
const MIN_BORE_WALL = 0.8;

export type ProfileBarFields = Pick<WorkplaneShape, "profileBarType" | "profileBarWeb" | "profileBarFlange" | "profileBarRadius" | "profileBarSlot" | "profileBarBore" | "profileBarDouble" | "profileBarClearance" | "profileBarFill">;
export type ProfileBarSection = ProfileBarFields & { width: number; height: number; hole?: boolean };

/** A piece of the outline in the front view: a corner, or an arc of a circle. */
export type ProfileBarPiece =
  | { kind: "point"; x: number; z: number }
  | { kind: "arc"; cx: number; cz: number; r: number; start: number; end: number };

export type ProfileBarLayout = {
  type: ProfileBarType;
  width: number;
  height: number;
  /** The measures the body is built with: those stored, within what the section takes. */
  web: number;
  flange: number;
  radius: number;
  slot: number;
  bore: number;
  /** A slotted profile of two cells, each half the height. */
  double: boolean;
  /** The clearance the section has grown by: 0 for a solid. */
  clearance: number;
  limits: { web: number; flange: number; radius: number; slot: number; bore: number };
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function normalizeProfileBarType(value: unknown): ProfileBarType {
  return (PROFILE_BAR_TYPES as readonly unknown[]).includes(value) ? (value as ProfileBarType) : DEFAULT_PROFILE_BAR_TYPE;
}

export function normalizeProfileBarClearance(value: unknown) {
  return clamp(finiteOr(value, DEFAULT_PROFILE_BAR_CLEARANCE), 0, MAX_PROFILE_BAR_CLEARANCE);
}

/** The slotted profile of this list a section of one cell has the size of, or null for a size of its own. */
export function profileBarSlottedSize(width: number, height: number): ProfileBarSlottedSize | null {
  return PROFILE_BAR_SLOTTED_SIZES.find((size) => Math.abs(width - size) < 1e-6 && Math.abs(height - size) < 1e-6) ?? null;
}

/** The height of the DIN rail a section has the size of, or null for a size of its own. */
export function profileBarOmegaHeight(width: number, height: number): ProfileBarOmegaHeight | null {
  if (Math.abs(width - PROFILE_BAR_OMEGA_WIDTH) >= 1e-6) return null;
  return PROFILE_BAR_OMEGA_HEIGHTS.find((entry) => Math.abs(height - entry) < 1e-6) ?? null;
}

function nearestSlottedSize(size: number): ProfileBarSlottedSize {
  return PROFILE_BAR_SLOTTED_SIZES.reduce((best, entry) => (Math.abs(entry - size) < Math.abs(best - size) ? entry : best));
}

/** Rid of the last digits a subtraction leaves, so 10.6 is not shown as 10.600000000000001. */
const tidy = (value: number) => Math.round(value * 1e6) / 1e6;

/** The insert for the slots of a slotted profile of this size, its outside flush with the profile's while its flange has the clearance below the lips too. */
function insertMeasures(size: ProfileBarSlottedSize, clearance: number) {
  const { slot, lip } = SLOTTED_MEASURES[size];
  const flange = INSERT_FLANGE[size];
  return { width: tidy(2 * chamberHalf(size) - 2 * clearance), height: tidy(lip + clearance + flange), web: tidy(slot - 2 * clearance), flange };
}

function nearestInsertSize(width: number, clearance: number): ProfileBarSlottedSize {
  const off = (size: ProfileBarSlottedSize) => Math.abs(insertMeasures(size, clearance).width - width);
  return PROFILE_BAR_SLOTTED_SIZES.reduce((best, entry) => (off(entry) < off(best) ? entry : best));
}

/** The slotted profile whose slots an insert of this size and clearance closes, or null for a size of its own. */
export function profileBarInsertSize(width: number, height: number, clearance: unknown): ProfileBarSlottedSize | null {
  return PROFILE_BAR_SLOTTED_SIZES.find((size) => {
    const insert = insertMeasures(size, normalizeProfileBarClearance(clearance));
    return Math.abs(width - insert.width) < 1e-5 && Math.abs(height - insert.height) < 1e-5;
  }) ?? null;
}

/** What the measures a bar starts with follow from beside its type and size: the slotted profile's second cell, and the insert's clearance. */
export type ProfileBarStart = { double?: unknown; clearance?: unknown };

/** The measures a profile of this type and size starts with. A slotted size not on the list takes the nearest one's, in proportion. */
export function profileBarStartFields(type: ProfileBarType, width: number, height: number, start: ProfileBarStart = {}) {
  return { profileBarDouble: type === "slotted" && start.double === true ? true : undefined, ...startMeasures(type, width, height, start) };
}

function startMeasures(type: ProfileBarType, width: number, height: number, start: ProfileBarStart) {
  if (type === "insert") {
    const clearance = normalizeProfileBarClearance(start.clearance);
    const insert = insertMeasures(nearestInsertSize(width, clearance), clearance);
    const factor = width / insert.width;
    return { profileBarType: type, profileBarWeb: insert.web * factor, profileBarFlange: insert.flange * factor, profileBarRadius: 0, profileBarSlot: undefined, profileBarBore: undefined };
  }
  const side = Math.max(0.01, Math.min(width, start.double === true ? height / 2 : height));
  const nearest = nearestSlottedSize(side);
  const slotted = SLOTTED_MEASURES[nearest];
  if (type === "slotted") {
    const factor = side / nearest;
    return { profileBarType: type, profileBarWeb: slotted.web * factor, profileBarFlange: slotted.lip * factor, profileBarRadius: slotted.radius * factor, profileBarSlot: slotted.slot * factor, profileBarBore: slotted.bore * factor };
  }
  if (type === "omega") {
    const sheet = OMEGA_SHEET[profileBarOmegaHeight(width, height) ?? 7.5];
    return { profileBarType: type, profileBarWeb: sheet, profileBarFlange: sheet, profileBarRadius: OMEGA_RADIUS, profileBarSlot: (width * OMEGA_HAT) / PROFILE_BAR_OMEGA_WIDTH, profileBarBore: undefined };
  }
  return { profileBarType: type, profileBarWeb: DEFAULT_PROFILE_BAR_WALL, profileBarFlange: DEFAULT_PROFILE_BAR_WALL, profileBarRadius: DEFAULT_PROFILE_BAR_RADIUS, profileBarSlot: type === "c" ? DEFAULT_PROFILE_BAR_LIP : undefined, profileBarBore: undefined };
}

/** Half the width of a slot's chamber behind the lips: 11, 16.5 and 20 mm wide on the 20, 30 and 40 mm profiles. */
function chamberHalf(side: number) {
  const width = side <= 30 ? side * 0.55 : side >= 40 ? side * 0.5 : 16.5 + (side - 30) * 0.35;
  return width / 2;
}

/** The parts of a slotted section that follow from its two sides. */
function slottedFrame(width: number, height: number) {
  const cx = chamberHalf(width);
  const cz = chamberHalf(height);
  const kx = width * CORE_SHARE;
  const kz = height * CORE_SHARE;
  const e = cx - kx;
  const g = cz - kz;
  return { cx, cz, kx, kz, e, g, length: Math.hypot(e, g) };
}

/** The section's measures within what its two sides take, and the largest of each. The stored values are left as they are. */
export function profileBarLayout(shape: ProfileBarSection): ProfileBarLayout {
  const type = normalizeProfileBarType(shape.profileBarType);
  const width = Math.max(0.01, finiteOr(shape.width, DEFAULT_PROFILE_BAR_SIZE));
  const height = Math.max(0.01, finiteOr(shape.height, DEFAULT_PROFILE_BAR_SIZE));
  const double = type === "slotted" && shape.profileBarDouble === true;
  const start = profileBarStartFields(type, width, height, { double, clearance: shape.profileBarClearance });
  const wall = (value: unknown, fallback: number, max: number) => clamp(finiteOr(value, fallback), Math.min(MIN_PROFILE_BAR_WALL, max), max);
  const clearance = shape.hole ? normalizeProfileBarClearance(shape.profileBarClearance) : 0;

  if (type === "slotted") {
    const cell = double ? height / 2 : height;
    const { cx, cz, kx, kz, e, g, length } = slottedFrame(width, cell);
    const maxFlange = LIP_SHARE * Math.min(width / 2 - cx, cell / 2 - cz);
    const flange = wall(shape.profileBarFlange, start.profileBarFlange, maxFlange);
    // The diagonal web meets the lips' solid above the chamber and leaves the chamber a bottom.
    const maxWeb = 2 * ONE_WALL_SHARE * Math.min(
      ((cell / 2 - flange - cz) * e) / length,
      ((width / 2 - flange - cx) * g) / length,
      (kx * g) / length,
      (kz * e) / length,
    );
    const web = wall(shape.profileBarWeb, start.profileBarWeb, maxWeb);
    const maxSlot = 2 * ONE_WALL_SHARE * Math.min(cx, cz);
    const slot = clamp(finiteOr(shape.profileBarSlot, start.profileBarSlot ?? MIN_PROFILE_BAR_SLOT), Math.min(MIN_PROFILE_BAR_SLOT, maxSlot), maxSlot);
    const core = 2 * Math.min(kx, kz);
    const maxBore = Math.max(core * 0.5, core - 2 * MIN_BORE_WALL);
    const bore = clamp(finiteOr(shape.profileBarBore, start.profileBarBore ?? 0), 0, maxBore);
    // The outer corners' rounding stays within the solid square beside the chambers.
    const maxRadius = ONE_WALL_SHARE * Math.min(width / 2 - cx, cell / 2 - cz);
    const radius = clamp(finiteOr(shape.profileBarRadius, start.profileBarRadius), 0, maxRadius);
    return { type, width, height, web, flange, radius, slot, bore: bore < 0.1 ? 0 : bore, double, clearance, limits: { web: maxWeb, flange: maxFlange, radius: maxRadius, slot: maxSlot, bore: maxBore } };
  }

  if (type === "omega") {
    // The slot is the raised part's width outside; the web is its crown and its two sides.
    const maxSlot = width * ONE_WALL_SHARE;
    const slot = clamp(finiteOr(shape.profileBarSlot, start.profileBarSlot ?? maxSlot), Math.min(MIN_PROFILE_BAR_SLOT, maxSlot), maxSlot);
    const maxWeb = Math.min(slot * TWO_WALL_SHARE, height * ONE_WALL_SHARE);
    const web = wall(shape.profileBarWeb, start.profileBarWeb, maxWeb);
    const maxFlange = height * ONE_WALL_SHARE;
    const flange = wall(shape.profileBarFlange, start.profileBarFlange, maxFlange);
    // Two roundings below the crown, two between the sides and the flanges.
    const maxRadius = Math.max(0, Math.min(slot / 2 - web, height - web, (width - slot) / 2, height - flange) - EDGE_REST);
    const radius = clamp(finiteOr(shape.profileBarRadius, start.profileBarRadius), 0, maxRadius);
    return { type, width, height, web, flange, radius, slot, bore: 0, double, clearance, limits: { web: maxWeb, flange: maxFlange, radius: maxRadius, slot: maxSlot, bore: 0 } };
  }

  if (type === "c") {
    // The web is the top, the flanges are the two sides, and the lips below are as thick as they are. The slot is the lips' length.
    const maxWeb = height * TWO_WALL_SHARE;
    const web = wall(shape.profileBarWeb, start.profileBarWeb, maxWeb);
    const maxFlange = Math.min(width, height) * TWO_WALL_SHARE;
    const flange = wall(shape.profileBarFlange, start.profileBarFlange, maxFlange);
    // From the outside, so a lip is at least as long as its side is thick; then nothing of it reaches in.
    const maxSlot = width * TWO_WALL_SHARE;
    const slot = clamp(finiteOr(shape.profileBarSlot, start.profileBarSlot ?? maxSlot), flange, maxSlot);
    // Two roundings below the web, and one above each lip on the same side.
    const maxRadius = Math.max(0, Math.min((width - 2 * flange) / 2, (height - web - flange) / 2) - EDGE_REST);
    const radius = clamp(finiteOr(shape.profileBarRadius, start.profileBarRadius), 0, maxRadius);
    return { type, width, height, web, flange, radius, slot, bore: 0, double, clearance, limits: { web: maxWeb, flange: maxFlange, radius: maxRadius, slot: maxSlot, bore: 0 } };
  }

  // The web stands upright, except on the U, whose web is its floor and whose flanges are its two sides.
  const maxWeb = (type === "u" ? height : width) * ONE_WALL_SHARE;
  const maxFlange = type === "u" ? width * TWO_WALL_SHARE : height * (type === "i" || type === "z" ? TWO_WALL_SHARE : ONE_WALL_SHARE);
  const web = wall(shape.profileBarWeb, start.profileBarWeb, maxWeb);
  const flange = wall(shape.profileBarFlange, start.profileBarFlange, maxFlange);
  const room = type === "i" ? Math.min((width - web) / 2, (height - 2 * flange) / 2)
    : type === "t" || type === "insert" ? Math.min((width - web) / 2, height - flange)
      : type === "u" ? Math.min((width - 2 * flange) / 2, height - web)
        : type === "z" ? Math.min((width - web) / 2, height - flange)
          : Math.min(width - web, height - flange);
  const maxRadius = Math.max(0, room - EDGE_REST);
  const radius = clamp(finiteOr(shape.profileBarRadius, start.profileBarRadius), 0, maxRadius);
  return { type, width, height, web, flange, radius, slot: 0, bore: 0, double, clearance, limits: { web: maxWeb, flange: maxFlange, radius: maxRadius, slot: 0, bore: 0 } };
}

type Corner = { x: number; z: number; r?: number };

/** The corners once round, a right angle with a radius as the quarter circle that touches both its sides. */
function piecesFromCorners(corners: Corner[]): ProfileBarPiece[] {
  return corners.map((corner, index): ProfileBarPiece => {
    const r = corner.r ?? 0;
    if (r <= 1e-4) return { kind: "point", x: corner.x, z: corner.z };
    const before = corners[(index - 1 + corners.length) % corners.length];
    const after = corners[(index + 1) % corners.length];
    const unit = (to: Corner) => {
      const length = Math.hypot(to.x - corner.x, to.z - corner.z) || 1;
      return { x: (to.x - corner.x) / length, z: (to.z - corner.z) / length };
    };
    const u = unit(before);
    const v = unit(after);
    // From the middle of the circle the arc starts opposite the next side and ends opposite the one before.
    const start = Math.atan2(-v.z, -v.x);
    let sweep = Math.atan2(-u.z, -u.x) - start;
    if (sweep > Math.PI) sweep -= Math.PI * 2;
    if (sweep < -Math.PI) sweep += Math.PI * 2;
    return { kind: "arc", cx: corner.x + r * (u.x + v.x), cz: corner.z + r * (u.z + v.z), r, start, end: start + sweep };
  });
}

function rectangle(left: number, right: number, bottom: number, top: number, r = 0): Corner[] {
  return [{ x: left, z: bottom, r }, { x: right, z: bottom, r }, { x: right, z: top, r }, { x: left, z: top, r }];
}

/** The slots of a slotted section whose sides all moved out by `c`: half their opening, and the corners of the ones above and beside, or null where they have no room. */
function slotSides(layout: Pick<ProfileBarLayout, "width" | "height" | "double" | "web" | "flange" | "slot">, c: number) {
  const cell = layout.double ? layout.height / 2 : layout.height;
  const { cx, cz, kx, kz, e, g, length } = slottedFrame(layout.width, cell);
  const halfX = layout.width / 2;
  const halfZ = cell / 2;
  const a = layout.slot / 2 - c;
  // Every side of the section moves out by the clearance, the diagonal web's too, square to it.
  const h = layout.web / 2 + c;
  const top = { wall: cx - c, lip: halfZ - layout.flange - c, turn: cz + (h * length) / e - (c * g) / e, floor: kz + c, foot: kx - (h * length) / g + (c * e) / g };
  const side = { wall: cz - c, lip: halfX - layout.flange - c, turn: cx + (h * length) / g - (c * e) / g, floor: kx + c, foot: kz - (h * length) / e + (c * g) / e };
  if (a < MIN_GAP / 2) return null;
  for (const chamber of [top, side]) {
    if (chamber.wall - a < 1e-3 || chamber.lip - chamber.turn < 1e-3 || chamber.turn - chamber.floor < 1e-3 || chamber.foot < 1e-3 || chamber.wall - chamber.foot < 1e-3) return null;
  }
  return { a, halfX, halfZ, top, side };
}

/**
 * The slotted section's corners about its middle and those of the cavity between its two cells, or null where the clearance
 * leaves its slots no room. Where the cells meet, their slots facing each other are the cavity, without the lips.
 */
function slottedCorners(layout: ProfileBarLayout): { outline: Corner[]; cavity: Corner[] | null } | null {
  const c = layout.clearance;
  const slots = slotSides(layout, c);
  if (!slots) return null;
  const { a, halfX, halfZ, top, side } = slots;
  const x = halfX + c;
  const z = halfZ + c;
  const r = layout.radius > 0 ? layout.radius + c : 0;
  const slot: Corner[] = [{ x: side.floor, z: side.foot }, { x: side.turn, z: side.wall }, { x: side.lip, z: side.wall }, { x: side.lip, z: a }, { x, z: a }];
  // A quarter from the middle of the right side to the middle of the top, counter-clockwise; the others are its mirror images.
  // Of two cells it is the right half of the upper one, whose slot on the right is whole.
  const quarter: Corner[] = [
    ...(layout.double ? slot.map((corner) => ({ ...corner, z: -corner.z })).reverse() : []),
    ...slot,
    { x, z, r },
    { x: a, z }, { x: a, z: top.lip }, { x: top.wall, z: top.lip }, { x: top.wall, z: top.turn }, { x: top.foot, z: top.floor },
  ].map((corner) => (layout.double ? { ...corner, z: corner.z + halfZ } : corner));
  const mirrored = (sx: number, sz: number) => quarter.map((corner) => ({ ...corner, x: corner.x * sx, z: corner.z * sz }));
  const turn = halfZ - top.turn;
  const floor = halfZ - top.floor;
  return {
    outline: [...quarter, ...mirrored(-1, 1).reverse(), ...mirrored(-1, -1), ...mirrored(1, -1).reverse()],
    cavity: layout.double
      ? [
          { x: top.wall, z: -turn }, { x: top.wall, z: turn }, { x: top.foot, z: floor }, { x: -top.foot, z: floor },
          { x: -top.wall, z: turn }, { x: -top.wall, z: -turn }, { x: -top.foot, z: -floor }, { x: top.foot, z: -floor },
        ]
      : null,
  };
}

/** The largest gap a fill keeps to its slot, on every side. */
export const MAX_PROFILE_BAR_FILL_PLAY = 0.5;
/** What the lips must reach over a fill to hold it, and the thinnest neck it may have. */
const MIN_FILL_GRIP = 0.3;

/** The upper slot of the bar a fill was made for, less `play` on every side, or null for a slot that takes none. */
function fillSection(bar: ProfileBarFill["bar"], play: number) {
  const layout = profileBarLayout({ profileBarType: "slotted", width: bar.width, height: bar.height, profileBarDouble: bar.double, profileBarWeb: bar.web, profileBarFlange: bar.flange, profileBarSlot: bar.slot });
  const slots = slotSides(layout, play);
  if (!slots || slots.a * 2 < MIN_PROFILE_BAR_WALL || slots.top.wall - slots.a < MIN_FILL_GRIP) return null;
  return { neck: slots.a, outside: slots.halfZ, ...slots.top };
}

/** The least and the most a snap-in strip may reach behind a lip: less does not hold in print, more strains its cover too far. */
export const MIN_PROFILE_BAR_SNAP = 0.1;
export const MAX_PROFILE_BAR_SNAP = 0.8;
const SNAP_STEP = 0.05;
/** The ridge's sides, as length along the leg for each mm it stands out: the one behind the lip lets go again when pulled. */
const SNAP_BACK = Math.sqrt(3);
const SNAP_FRONT = 2;
const SNAP_LAND = 0.2;

/**
 * A snap-in strip's cover, which is what bends when it is pressed in. `springy` is the thickness that gives every slot about
 * the same grip for each mm of length: bending goes with the cube of the thickness, and against the square of the lip's and
 * the first power of the slot's size. The cover is 1 mm at least where the lip leaves room, so it does not dent.
 */
function snapCover(bar: ProfileBarFill["bar"]) {
  const grip = Math.max(0, bar.flange - 0.3);
  const reach = clamp(bar.slot * 0.04, MIN_PROFILE_BAR_SNAP, 0.5);
  const springy = clamp(Math.cbrt((0.005 * grip * grip * (bar.slot - 1.4)) / reach) || 0, 0.4, 2);
  const tenth = (value: number) => Math.round(value * 10) / 10;
  return { springy: tenth(springy), cover: tenth(Math.max(springy, Math.min(1, bar.flange * 0.6))), reach };
}

/** What a snap-in strip for this slot reaches behind each lip unless asked otherwise: less where the cover is stiffer. */
export function defaultProfileBarSnap(bar: ProfileBarFill["bar"]) {
  const { springy, cover, reach } = snapCover(bar);
  return tidy(Math.max(MIN_PROFILE_BAR_SNAP, Math.round((reach * springy) / cover / SNAP_STEP) * SNAP_STEP));
}

/**
 * The right half of a snap-in strip's section, or null where the slot takes none. `z` runs from its outside, flush with the
 * bar, into the slot: a thin cover, and at each side a leg down to the slot's floor with a ridge that catches behind the lip.
 */
function snapSection(bar: ProfileBarFill["bar"], play: number, snap: number) {
  const slot = fillSection(bar, 0);
  if (!slot) return null;
  const neck = slot.neck - play;
  // Up and down half the play is enough: the legs' spring takes up the rest on the ridge's slant.
  const rest = play / 2;
  const lip = slot.outside - slot.lip;
  const { springy, cover } = snapCover(bar);
  const leg = springy + 0.4;
  const out = play + snap;
  const caught = lip + rest - play * SNAP_BACK;
  const widest = caught + out * SNAP_BACK;
  // How deep the chamber still is `x` wide on each side of its middle, along the slant towards its floor.
  const deep = (x: number) => slot.outside - (x <= slot.foot ? slot.floor : slot.turn - ((slot.wall - x) / (slot.wall - slot.foot)) * (slot.turn - slot.floor));
  const end = Math.min(deep(0) - rest, deep(neck + rest * Math.SQRT2));
  const front = Math.min(out * SNAP_FRONT, end - widest - SNAP_LAND);
  const edge = Math.min(cover / 2, 0.4);
  const reach = neck + out;
  if (neck - leg < 0.6 || caught < cover + 0.1 || caught < edge + 0.1 || front < out || reach + play > slot.wall - 1e-6 || deep(reach + rest * Math.SQRT2) < widest + SNAP_LAND) return null;
  return { neck, reach, cover, inner: neck - leg, edge, caught, widest, front, end };
}

/** The most a strip with this play can reach behind this slot's lips, or null where the slot takes none. */
export function maxProfileBarSnap(bar: ProfileBarFill["bar"], play: number): number | null {
  // Twice what it starts with bends the cover by about 3.5 %, as much as printed PETG takes again and again.
  const most = Math.min(MAX_PROFILE_BAR_SNAP, 2 * defaultProfileBarSnap(bar));
  for (let step = Math.round(most / SNAP_STEP); step * SNAP_STEP >= MIN_PROFILE_BAR_SNAP - 1e-9; step -= 1) if (snapSection(bar, play, step * SNAP_STEP)) return tidy(step * SNAP_STEP);
  return null;
}

/** The most play a fill of this bar's slot can have, or a snap-in strip for it, or null where the slot takes none at all. */
export function maxProfileBarFillPlay(bar: ProfileBarFill["bar"], snapsIn = false): number | null {
  for (let step = Math.round(MAX_PROFILE_BAR_FILL_PLAY / 0.05); step >= 0; step -= 1) if (snapsIn ? maxProfileBarSnap(bar, step * 0.05) !== null : fillSection(bar, step * 0.05)) return tidy(step * 0.05);
  return null;
}

/** The section of a slotted bar as built, which a fill keeps. */
export function profileBarFillBar(shape: ProfileBarSection): ProfileBarFill["bar"] {
  const { width, height, double, web, flange, slot } = profileBarLayout({ ...shape, hole: false });
  return { width, height, ...(double ? { double } : {}), web, flange, slot };
}

/**
 * The width and height a fill has: it lies on its narrow side, whose slants rise at 45 degrees, so it prints without
 * supports. A snap-in strip lies on its cover, legs up.
 */
export function profileBarFillSize(fill: ProfileBarFill): { width: number; height: number } | null {
  if (fill.snap !== undefined) {
    const strip = snapSection(fill.bar, fill.play, fill.snap);
    return strip && { width: tidy(2 * strip.reach), height: tidy(strip.end) };
  }
  const section = fillSection(fill.bar, fill.play);
  return section && { width: tidy(2 * section.wall), height: tidy(section.outside - section.floor) };
}

/**
 * The fill's corners, stretched with its box: the slot of its bar less its play, from the floor to flush with the bar's
 * outside. As a hole it grows back by its clearance and reaches that much over the outside. A snap-in strip stays as it is.
 */
function fillCorners(shape: ProfileBarSection, fill: ProfileBarFill, clearance: number): Corner[] | null {
  if (fill.snap !== undefined) {
    const strip = snapSection(fill.bar, fill.play, fill.snap);
    if (!strip) return null;
    const { neck, reach, cover, inner, edge, caught, widest, front, end } = strip;
    const [toX, toZ] = [shape.width / (2 * reach), shape.height / end];
    const half: Corner[] = [
      // The slanted edge leaves room for a small screwdriver between the cover and the lip.
      { x: neck - edge, z: 0 }, { x: neck, z: edge }, { x: neck, z: caught }, { x: reach, z: widest }, { x: reach, z: widest + SNAP_LAND },
      { x: neck, z: widest + SNAP_LAND + front }, ...(end - widest - SNAP_LAND - front > 1e-3 ? [{ x: neck, z: end }] : []),
      { x: inner, z: end }, { x: inner, z: cover, r: Math.min(0.4, inner / 2) },
    ].map((corner) => ({ x: corner.x * toX, z: corner.z * toZ, ...("r" in corner ? { r: corner.r! * Math.min(toX, toZ) } : {}) }));
    return [...half, ...half.map((corner) => ({ ...corner, x: -corner.x })).reverse()];
  }
  const solid = fillSection(fill.bar, fill.play);
  const section = clearance > 0 ? fillSection(fill.bar, fill.play - clearance) : solid;
  if (!solid || !section) return null;
  const scaleX = shape.width / (2 * solid.wall);
  const scaleZ = shape.height / (solid.outside - solid.floor);
  const right: Corner[] = [
    { x: section.foot, z: section.floor }, { x: section.wall, z: section.turn }, { x: section.wall, z: section.lip },
    { x: section.neck, z: section.lip }, { x: section.neck, z: section.outside + clearance },
  ].map(({ x, z }) => ({ x: x * scaleX, z: (z - solid.floor) * scaleZ }));
  return [...right, ...right.map(({ x, z }) => ({ x: -x, z })).reverse()];
}

export type ProfileBarOutline = {
  outline: ProfileBarPiece[];
  /** The bores through a slotted profile, one in each cell. */
  bores: { x: number; z: number; r: number }[];
  /** The hollow between the two cells of a slotted profile. */
  cavity: ProfileBarPiece[] | null;
};

/** The outline once round, counter-clockwise in the front view, and what goes through a slotted profile. */
export function profileBarOutline(shape: ProfileBarSection): ProfileBarOutline {
  const layout = profileBarLayout(shape);
  const c = layout.clearance;
  const left = -layout.width / 2 - c;
  const right = layout.width / 2 + c;
  const bottom = -c;
  const top = layout.height + c;
  if (layout.type === "slotted") {
    const corners = slottedCorners(layout);
    const middle = layout.height / 2;
    const raised = (loop: Corner[]) => piecesFromCorners(loop.map((corner) => ({ ...corner, z: corner.z + middle })));
    const outline = corners ? raised(corners.outline) : piecesFromCorners(rectangle(left, right, bottom, top, layout.radius > 0 ? layout.radius + c : 0));
    if (shape.hole) return { outline, bores: [], cavity: null };
    const centers = layout.double ? [layout.height / 4, (layout.height * 3) / 4] : [middle];
    return { outline, bores: layout.bore > 0 ? centers.map((z) => ({ x: 0, z, r: layout.bore / 2 })) : [], cavity: corners?.cavity ? raised(corners.cavity) : null };
  }
  if (layout.type === "insert" && shape.profileBarFill) {
    const corners = fillCorners({ ...shape, width: layout.width, height: layout.height }, shape.profileBarFill, c);
    return { outline: piecesFromCorners(corners ?? rectangle(left, right, bottom, top)), bores: [], cavity: null };
  }
  const web = layout.web + 2 * c;
  const flange = layout.flange + 2 * c;
  // The inner corners are hollow: a section that grows takes from their radius.
  const r = Math.max(0, layout.radius - c);
  const s = web / 2;
  const low = bottom + flange;
  const high = top - flange;
  let corners: Corner[];
  switch (layout.type) {
    case "t":
    case "insert":
      corners = [{ x: left, z: bottom }, { x: right, z: bottom }, { x: right, z: low }, { x: s, z: low, r }, { x: s, z: top }, { x: -s, z: top }, { x: -s, z: low, r }, { x: left, z: low }];
      break;
    case "u": {
      const inner = right - flange;
      const floor = bottom + web;
      corners = inner * 2 < MIN_GAP
        ? rectangle(left, right, bottom, top)
        : [{ x: left, z: bottom }, { x: right, z: bottom }, { x: right, z: top }, { x: inner, z: top }, { x: inner, z: floor, r }, { x: -inner, z: floor, r }, { x: -inner, z: top }, { x: left, z: top }];
      break;
    }
    case "c": {
      const inner = right - flange;
      const ceiling = top - web;
      const tip = right - layout.slot - 2 * c;
      const reach = layout.slot - layout.flange;
      if (inner * 2 < MIN_GAP) {
        corners = rectangle(left, right, bottom, top);
      } else if (reach < EDGE_REST) {
        corners = [{ x: left, z: bottom }, { x: -inner, z: bottom }, { x: -inner, z: ceiling, r }, { x: inner, z: ceiling, r }, { x: inner, z: bottom }, { x: right, z: bottom }, { x: right, z: top }, { x: left, z: top }];
      } else if (tip * 2 < MIN_GAP || ceiling - low < MIN_GAP) {
        // The clearance closes the opening or takes the room above the lips: what is left inside would be a loose core.
        corners = rectangle(left, right, bottom, top);
      } else {
        // A short lip has no room for the whole radius; the corners below the web keep it.
        const lip = Math.max(0, Math.min(layout.radius, reach - EDGE_REST) - c);
        corners = [
          { x: left, z: bottom }, { x: -tip, z: bottom }, { x: -tip, z: low }, { x: -inner, z: low, r: lip }, { x: -inner, z: ceiling, r }, { x: inner, z: ceiling, r },
          { x: inner, z: low, r: lip }, { x: tip, z: low }, { x: tip, z: bottom }, { x: right, z: bottom }, { x: right, z: top }, { x: left, z: top },
        ];
      }
      break;
    }
    case "z":
      // The lower flange reaches to the left, the upper one to the right, the web stands in the middle.
      corners = [{ x: left, z: bottom }, { x: s, z: bottom }, { x: s, z: high, r }, { x: right, z: high }, { x: right, z: top }, { x: -s, z: top }, { x: -s, z: low, r }, { x: left, z: low }];
      break;
    case "omega": {
      const outer = layout.slot / 2 + c;
      const inner = outer - web;
      const hat: Corner[] = [{ x: right, z: bottom }, { x: right, z: low }, { x: outer, z: low, r }, { x: outer, z: top }, { x: -outer, z: top }, { x: -outer, z: low, r }, { x: left, z: low }, { x: left, z: bottom }];
      // Below the crown a hole keeps the room for the bar's inside, unless the clearance takes all of it.
      corners = inner * 2 < MIN_GAP ? hat : [...hat, { x: -inner, z: bottom }, { x: -inner, z: top - web, r }, { x: inner, z: top - web, r }, { x: inner, z: bottom }];
      break;
    }
    case "l":
      corners = [{ x: left, z: bottom }, { x: right, z: bottom }, { x: right, z: low }, { x: left + web, z: low, r }, { x: left + web, z: top }, { x: left, z: top }];
      break;
    default:
      corners = high - low < MIN_GAP
        ? rectangle(left, right, bottom, top)
        : [
            { x: left, z: bottom }, { x: right, z: bottom }, { x: right, z: low }, { x: s, z: low, r }, { x: s, z: high, r }, { x: right, z: high },
            { x: right, z: top }, { x: left, z: top }, { x: left, z: high }, { x: -s, z: high, r }, { x: -s, z: low, r }, { x: left, z: low },
          ];
  }
  return { outline: piecesFromCorners(corners), bores: [], cavity: null };
}

/** How many straight pieces draw an arc: the gap to the true circle stays below 0.005 mm. */
function arcSteps(radius: number, sweep: number) {
  const step = 2 * Math.acos(clamp(1 - 0.005 / Math.max(radius, 0.01), -1, 1));
  return clamp(Math.ceil(Math.abs(sweep) / Math.max(step, 1e-4)), 4, 128);
}

function pointsOfPieces(pieces: ProfileBarPiece[]): OutlinePoint[] {
  const points: OutlinePoint[] = [];
  for (const piece of pieces) {
    if (piece.kind === "point") {
      points.push({ x: piece.x, y: piece.z });
      continue;
    }
    const steps = arcSteps(piece.r, piece.end - piece.start);
    for (let i = 0; i <= steps; i += 1) {
      const angle = piece.start + ((piece.end - piece.start) * i) / steps;
      points.push({ x: piece.cx + piece.r * Math.cos(angle), y: piece.cz + piece.r * Math.sin(angle) });
    }
  }
  return points;
}

/** The section's loops as points (x across, y up), arcs walked in small steps; the bores and the cavity, if any, after the outline. */
export function profileBarLoops(shape: ProfileBarSection): OutlinePoint[][] {
  const { outline, bores, cavity } = profileBarOutline(shape);
  return [
    pointsOfPieces(outline),
    ...bores.map((bore) => {
      const steps = Math.max(24, arcSteps(bore.r, Math.PI * 2));
      return Array.from({ length: steps }, (_, i) => {
        const angle = (i / steps) * Math.PI * 2;
        return { x: bore.x + bore.r * Math.cos(angle), y: bore.z + bore.r * Math.sin(angle) };
      });
    }),
    ...(cavity ? [pointsOfPieces(cavity)] : []),
  ];
}

/** The bar as a closed mesh: the section x across and y up from 0, its length along z about the middle. */
export function createProfileBarGeometry(shape: ProfileBarSection & { depth: number }): THREE.BufferGeometry {
  const depth = Math.max(0.01, finiteOr(shape.depth, DEFAULT_PROFILE_BAR_LENGTH));
  const geometry = extrudeOutlineGeometry(profileBarLoops(shape), depth);
  // (x, e, section y) -> (x, section y, depth / 2 - e), the frame the exact body is laid in too.
  geometry.applyMatrix4(new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, depth / 2, 0, 0, 0, 1));
  geometry.computeBoundingBox();
  // A hole reaches below 0 by its clearance and stays there: set down on the plate, it had no room below and twice as much above.
  if (shape.hole) geometry.userData.keepsItsHeight = true;
  return geometry;
}

/**
 * The box a new bar of this type starts in: a slotted profile is square, so one side asked for is both, and twice as high
 * with two cells; an omega is the usual DIN rail; an insert closes the slot of the profile whose insert is nearest in width.
 */
export function profileBarStartSize(asked: { profileBarType?: string; profileBarDouble?: boolean; profileBarClearance?: number; width?: number; height?: number }) {
  const type = normalizeProfileBarType(asked.profileBarType);
  const depth = DEFAULT_PROFILE_BAR_LENGTH;
  if (type === "omega") return { width: PROFILE_BAR_OMEGA_WIDTH, depth, height: PROFILE_BAR_OMEGA_HEIGHTS[0] };
  if (type === "insert") {
    const clearance = normalizeProfileBarClearance(asked.profileBarClearance);
    const { width, height } = insertMeasures(asked.width === undefined ? PROFILE_BAR_SLOTTED_SIZES[0] : nearestInsertSize(asked.width, clearance), clearance);
    return { width, depth, height };
  }
  if (type !== "slotted") return { width: DEFAULT_PROFILE_BAR_SIZE, depth, height: DEFAULT_PROFILE_BAR_SIZE };
  const cells = asked.profileBarDouble === true ? 2 : 1;
  const side = asked.width ?? (asked.height === undefined ? DEFAULT_PROFILE_BAR_SIZE : asked.height / cells);
  return { width: side, depth, height: side * cells };
}

/** The patch that makes a slotted profile one of the usual sizes, or two cells of it one above the other. */
export function profileBarSlottedPatch(size: ProfileBarSlottedSize, double = false): Partial<WorkplaneShape> {
  const height = double ? size * 2 : size;
  return { width: size, height, ...profileBarStartFields("slotted", size, height, { double }) };
}

/** The patch that makes an insert fit the slots of a slotted profile of this size. */
export function profileBarInsertPatch(size: ProfileBarSlottedSize, clearance: unknown): Partial<WorkplaneShape> {
  const { width, height } = insertMeasures(size, normalizeProfileBarClearance(clearance));
  return { width, height, ...profileBarStartFields("insert", width, height, { clearance }) };
}

/**
 * Another clearance. On an insert it is the gap to the slot, so the insert changes with it: narrower by it on both sides,
 * and higher by it, as its flange lies that much deeper below the lips while its outside stays flush. As a hole every bar
 * grows by it instead.
 */
export function profileBarClearancePatch(shape: ProfileBarSection, value: unknown): Partial<WorkplaneShape> {
  const next = normalizeProfileBarClearance(value);
  const layout = profileBarLayout(shape);
  if (layout.type !== "insert" || shape.hole) return { profileBarClearance: next };
  const before = normalizeProfileBarClearance(shape.profileBarClearance);
  // The neck keeps its least thickness, and the lips something to hold.
  const profileBarClearance = tidy(clamp(next, 0, Math.max(before, before + (layout.web - MIN_PROFILE_BAR_WALL) / 2)));
  const change = profileBarClearance - before;
  if (Math.abs(change) <= 1e-9) return { profileBarClearance };
  return {
    profileBarClearance,
    width: tidy(layout.width - 2 * change),
    height: tidy(Math.max(layout.flange + MIN_PROFILE_BAR_WALL, layout.height + change)),
    profileBarWeb: tidy(layout.web - 2 * change),
    profileBarFlange: layout.flange,
  };
}

/** The patch that makes an omega the DIN rail of this height. */
export function profileBarOmegaPatch(height: ProfileBarOmegaHeight): Partial<WorkplaneShape> {
  return { width: PROFILE_BAR_OMEGA_WIDTH, height, ...profileBarStartFields("omega", PROFILE_BAR_OMEGA_WIDTH, height) };
}

/**
 * What changing the type does: to and from the slotted profile, its insert and the omega the measures mean something else,
 * so they start anew; the slotted one takes the usual size nearest to the bar, the insert the one that closes its slots,
 * the omega the usual DIN rail. The other types share theirs; only the C purlin has lips.
 */
export function profileBarTypePatch(shape: ProfileBarSection, type: ProfileBarType): Partial<WorkplaneShape> {
  const current = normalizeProfileBarType(shape.profileBarType);
  if (current === type) return {};
  const usual = current === "insert"
    ? nearestInsertSize(shape.width, normalizeProfileBarClearance(shape.profileBarClearance))
    : nearestSlottedSize(Math.min(shape.width, profileBarLayout(shape).double ? shape.height / 2 : shape.height));
  if (type === "slotted") return profileBarSlottedPatch(usual);
  if (type === "insert") return profileBarInsertPatch(usual, shape.profileBarClearance);
  if (type === "omega") return profileBarOmegaPatch(PROFILE_BAR_OMEGA_HEIGHTS[0]);
  // An insert is too small for the walls of the others.
  if (current === "insert") return { width: DEFAULT_PROFILE_BAR_SIZE, height: DEFAULT_PROFILE_BAR_SIZE, ...profileBarStartFields(type, DEFAULT_PROFILE_BAR_SIZE, DEFAULT_PROFILE_BAR_SIZE) };
  if (current === "slotted" || current === "omega") return profileBarStartFields(type, shape.width, shape.height);
  if (type === "c" || current === "c") return { profileBarType: type, profileBarSlot: type === "c" ? DEFAULT_PROFILE_BAR_LIP : undefined };
  return { profileBarType: type };
}

const hasOwnMeasures = (type: ProfileBarType) => type === "slotted" || type === "omega" || type === "insert";

/**
 * The saved defaults of the profile bar for a bar of this type. The slotted profile, its insert and the omega have a size
 * and measures of their own: what was saved for another type says nothing about them, nor theirs about the others. The
 * other types share their walls, but only the C purlin has lips.
 */
export function profileBarDefaultsForType(saved: ShapeCustomization | undefined, type: ProfileBarType): ShapeCustomization {
  const before = normalizeProfileBarType(saved?.profileBarType);
  const kept = { ...saved, profileBarType: type };
  if (before === type) return kept;
  if (!hasOwnMeasures(before) && !hasOwnMeasures(type)) return { ...kept, profileBarSlot: undefined };
  return { ...kept, width: undefined, height: undefined, profileBarWeb: undefined, profileBarFlange: undefined, profileBarRadius: undefined, profileBarSlot: undefined, profileBarBore: undefined, profileBarDouble: undefined };
}

/**
 * Whether the bar `next` is the body `shape` is drawn as once it is stretched to the size of `next`. A slotted profile's
 * slots and bore have one size for both ways, its chambers a share of their own for each size, and a hole's clearance stays
 * in mm. An inner corner's rounding that stays round does not count, as on the other shapes (groupOpensAsDrawn), but one
 * the bar has no room for does: cut short, up to a quarter of the drawn bar was missing.
 */
export function profileBarIsStretched(shape: ProfileBarSection, next: ProfileBarSection): boolean {
  // A fill is drawn stretched with its box, as a hole with its clearance too.
  if (shape.profileBarFill || next.profileBarFill) return JSON.stringify(shape.profileBarFill) === JSON.stringify(next.profileBarFill);
  const scaleX = next.width / shape.width;
  const scaleY = next.height / shape.height;
  const nearX = 1e-3 * Math.max(1, next.width);
  const nearY = 1e-3 * Math.max(1, next.height);
  const sameX = (a: number, b: number) => Math.abs(a - b) <= nearX;
  const sameY = (a: number, b: number) => Math.abs(a - b) <= nearY;
  const drawn = profileBarOutline({ ...shape, profileBarRadius: 0 });
  const built = profileBarOutline({ ...next, profileBarRadius: 0 });
  if (drawn.bores.length !== built.bores.length || drawn.outline.length !== built.outline.length || drawn.cavity?.length !== built.cavity?.length) return false;
  const drawnLayout = profileBarLayout(shape);
  const builtLayout = profileBarLayout(next);
  // The straight piece beside a rounding is as long on a bar of any size.
  if (builtLayout.radius < drawnLayout.radius * Math.sqrt(scaleX * scaleY) - EDGE_REST - Math.min(nearX, nearY)) return false;
  // A thin wall or slot clamped at its minimum thickness (or limit) is thicker than drawn even when small beside the bar's box.
  const even = Math.sqrt(Math.max(1e-6, scaleX * scaleY));
  const wallScale = (axis: "x" | "y" | "even") => (axis === "x" ? scaleX : axis === "y" ? scaleY : even);
  const wallKept = (before: number, after: number, scale: number) => Math.abs(before * scale - after) <= 1e-3 * Math.max(MIN_PROFILE_BAR_WALL, after);
  const [webAxis, flangeAxis] = drawnLayout.type === "slotted" ? (["even", "even"] as const)
    : drawnLayout.type === "omega" ? (["even", "y"] as const)
      : drawnLayout.type === "c" ? (["y", "even"] as const)
        : drawnLayout.type === "u" ? (["y", "x"] as const) : (["x", "y"] as const);
  if (!wallKept(drawnLayout.web, builtLayout.web, wallScale(webAxis)) || !wallKept(drawnLayout.flange, builtLayout.flange, wallScale(flangeAxis))) return false;
  if (drawnLayout.slot > 0 && !wallKept(drawnLayout.slot, builtLayout.slot, drawnLayout.type === "slotted" ? even : scaleX)) return false;
  const boresKept = drawn.bores.every((bore, index) => {
    const other = built.bores[index];
    return sameX(bore.r * scaleX, other.r) && sameY(bore.r * scaleY, other.r) && sameY(bore.z * scaleY, other.z);
  });
  if (!boresKept) return false;
  return [...drawn.outline, ...(drawn.cavity ?? [])].every((piece, index) => {
    const other = index < built.outline.length ? built.outline[index] : built.cavity![index - built.outline.length];
    return piece.kind === "point" && other.kind === "point" && sameX(piece.x * scaleX, other.x) && sameY(piece.z * scaleY, other.z);
  });
}

/** The measures of a bar that is stretched: its walls grow with the side they lie across, so it stays the section it is drawn as. */
export function profileBarScaledPatch(shape: ProfileBarSection, scaleX: number, scaleY: number): Partial<WorkplaneShape> {
  if (shape.profileBarFill) return {};
  const layout = profileBarLayout(shape);
  const even = Math.sqrt(Math.max(1e-6, scaleX * scaleY));
  if (layout.type === "slotted") {
    return { profileBarWeb: layout.web * even, profileBarFlange: layout.flange * even, profileBarRadius: layout.radius * even, profileBarSlot: layout.slot * even, profileBarBore: layout.bore * even };
  }
  if (layout.type === "omega") {
    return { profileBarWeb: layout.web * even, profileBarFlange: layout.flange * scaleY, profileBarRadius: layout.radius * even, profileBarSlot: layout.slot * scaleX };
  }
  if (layout.type === "c") {
    // The sides lie across the width and the lips, as thick, across the height.
    return { profileBarWeb: layout.web * scaleY, profileBarFlange: layout.flange * even, profileBarRadius: layout.radius * even, profileBarSlot: layout.slot * scaleX };
  }
  const flat = layout.type === "u";
  return { profileBarWeb: layout.web * (flat ? scaleY : scaleX), profileBarFlange: layout.flange * (flat ? scaleX : scaleY), profileBarRadius: layout.radius * even };
}
