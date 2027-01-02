import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import type { ManifoldToplevel } from "manifold-3d";
import { freeManifold, loadedManifoldRuntime, requestManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";
import { normalizeSkadisBoardPattern, skadisPatternCells, skadisPatternRing, SKADIS_PATTERN_CORNER, SKADIS_PATTERN_MIN_OPENING } from "@/lib/skadisBoardPattern";
import { MIN_SKADIS_ARM, MAX_SKADIS_ARM, MIN_SKADIS_ARM_THICKNESS, MAX_SKADIS_ARM_THICKNESS, MAX_SKADIS_TIP, MIN_SKADIS_OPENING, MAX_SKADIS_OPENING, MIN_SKADIS_FORK_GAP, MAX_SKADIS_FORK_GAP, MIN_SKADIS_LABEL, MIN_SKADIS_LABEL_THICKNESS, MAX_SKADIS_LABEL_THICKNESS, MAX_SKADIS_LABEL, MIN_SKADIS_NOTCH_WIDTH, MAX_SKADIS_NOTCH_WIDTH, MIN_SKADIS_NOTCH_DEPTH, MAX_SKADIS_NOTCH_DEPTH, MAX_SKADIS_SLOT_CHAMFER, MAX_SKADIS_SPLIT_BED, MIN_SKADIS_SCREW_SPACING, MAX_SKADIS_SCREW_SPACING, MIN_SKADIS_SCREW_SIZE, MAX_SKADIS_SCREW_SIZE, MAX_SKADIS_DIVIDERS, MIN_SKADIS_DIVIDER_THICKNESS, MAX_SKADIS_DIVIDER_THICKNESS, MIN_SKADIS_DIVIDER_HEIGHT } from "@/lib/shapeSettingLimits";
import { MAX_SKADIS_COMPARTMENT_SHARE, MAX_SKADIS_FILLET, normalizeSkadisCompartmentWidths, normalizeSkadisHookMarks, normalizeSkadisHookCount, MAX_SKADIS_HOOK_MARK_ROWS, MAX_SKADIS_HOOK_MARK_COLUMNS, MAX_T_CLIP_SEAT_WALL, T_CLIP_SEAT_THICKNESS, SKADIS_SLOT_WIDTH, SKADIS_LIP_THICKNESS, SKADIS_TAB_HEIGHT, SKADIS_TOP_MARGIN } from "@/lib/shapeSettingLimits";

export { MAX_SKADIS_FILLET, MAX_SKADIS_ROUND, SKADIS_SLOT_WIDTH, normalizeSkadisHookMarks, normalizeSkadisHookCount, normalizeSkadisCompartmentWidths, MAX_SKADIS_HOOK_MARK_ROWS, MAX_SKADIS_HOOK_MARK_COLUMNS } from "@/lib/shapeSettingLimits";
export { MIN_SKADIS_ARM, MAX_SKADIS_ARM, MIN_SKADIS_ARM_THICKNESS, MAX_SKADIS_ARM_THICKNESS, MAX_SKADIS_TIP, MIN_SKADIS_OPENING, MAX_SKADIS_OPENING, MIN_SKADIS_FORK_GAP, MAX_SKADIS_FORK_GAP, MIN_SKADIS_LABEL, MIN_SKADIS_LABEL_THICKNESS, MAX_SKADIS_LABEL_THICKNESS, MAX_SKADIS_LABEL, MIN_SKADIS_NOTCH_WIDTH, MAX_SKADIS_NOTCH_WIDTH, MIN_SKADIS_NOTCH_DEPTH, MAX_SKADIS_NOTCH_DEPTH, MAX_SKADIS_SLOT_CHAMFER, MAX_SKADIS_SPLIT_BED, MIN_SKADIS_SCREW_SPACING, MAX_SKADIS_SCREW_SPACING, MIN_SKADIS_SCREW_SIZE, MAX_SKADIS_SCREW_SIZE, MAX_SKADIS_DIVIDERS, MIN_SKADIS_DIVIDER_THICKNESS, MAX_SKADIS_DIVIDER_THICKNESS, MIN_SKADIS_DIVIDER_HEIGHT } from "@/lib/shapeSettingLimits";

/*
 * The Skådis hook (Discussion #1427): a plate with hooks on its back that hang in the slots of an IKEA Skådis
 * pegboard. The board has slots 5 mm wide and 15 mm tall on a 40 mm grid, with a second, staggered grid 20 mm across
 * and 20 mm down in between, and it is about 5 mm thick.
 *
 * The shape stands as it hangs on the wall: width (x) and height (y) are the plate's, the back (-z) faces the board.
 * Its depth is the whole depth, plate and hooks together, so the box the editor shows is the body's. Along the top of
 * the plate sits a row of hooks 40 mm apart, as many as the width holds, centred: each a tab that goes through a slot
 * and a lip that drops behind the board. Every 40 mm further down that the plate reaches, a row of straight pegs in
 * the slots below keeps the plate from tilting. Hook and lip together are shorter than the slot, so the hook goes in
 * straight and drops down; lifting it takes it off again.
 *
 * Something to hold - a cup, a shelf, a box - is drawn on the plate's front and combined with it.
 *
 * The inner corner above each tab and peg, where it leaves the plate, can be rounded (skadisFillet) so a load on the
 * plate does not pull on a sharp notch there. Only the top side is rounded: the bottom of a tab rests on the slot's
 * lower edge and the lip's front face lies against the back of the board, so material in those corners would hold the
 * plate off the board. The radius stays within the room the slot has above hook and lip while the hook goes in, before
 * it drops down (skadisMaxFillet), and within the plate above the top row.
 *
 * The outer edges of the hooks can be rounded too (skadisRound, Discussion #1427): the convex edges and corners of the
 * tabs, lips and pegs that go into the slots, and the arm of a hook style. The plate, bin and cup keep their edges, and
 * the concave corners where a tab meets the plate stay as they are; they are the inner rounding's. Rounding only takes
 * material off the hooks, so they still pass the slot, and the radius is held to half the thinnest piece that hangs in
 * it (skadisMaxRound), so every tab and lip keeps a flat face to rest on. Rounded hooks are built by Manifold, like the
 * bin and the cup.
 *
 * The hook plate can carry a holder of its own in front (skadisHookStyle): a J-shaped arm that curves up, two straight
 * arms with a raised tip, a fork of two prongs, a small shelf with a raised front edge, or a row of pins with knobs.
 * They all hang on the same tabs, lips and pegs; the standard style has none and is the plate as it always was. The arm
 * reaches `skadisArm` in front of the plate and that reach is part of the shape's depth, so the plate keeps its
 * thickness; thickness, tip and opening are held to the plate's height and width, so the box the editor shows stays
 * the body's.
 *
 * With the snap lock (skadisSnapLock, Discussion #2921) the hook clicks in and is not lifted off by accident. The top
 * row then sits lower on the plate, so that the plate covers the whole slot, and a tongue is cut free in the plate's
 * back over every top hook: two legs beside the tab, joined above it, with a catch that stands behind the plate. While
 * the hook goes in, 6 mm raised, the catch lies on the board above the slot and bends the tongue into the room in front
 * of it; when the hook drops, the catch springs into the slot's upper end, which the tab leaves empty. The tongue's top
 * edge is bevelled at the back, so a fingernail gets behind it and pulls the catch out of the slot. Without that, held off
 * the board as far as the lip lets it and lifted firmly, the hook presses the catch out by its sloped faces. The load
 * stays on tab and lip; the tongue only keeps the hook down.
 *
 * The bin and the cup take the same snap lock: their back carries the tongues as the hook's plate does. It is then at
 * least as thick as the hook's plate must be, whatever the other walls are, so the room inside gets a little shorter
 * and the size outside stays; the cup's back also reaches past the cuts beside its outermost tongues.
 */

/*
 * The snap lock's measures, in mm. The catch reaches SNAP_CATCH further back than the plate can stand off the board,
 * and the tongue has SNAP_ROOM to bend into, a little more than that, so it meets the plate's front before it bends too
 * far. The legs are SNAP_TONGUE_ROOT thick where they leave the plate and thin out to SNAP_TONGUE below the catch: near
 * the root the tongue hardly moves, so it needs little room there, and the plate need not get thicker for it. As thick as
 * at the catch all the way down, the tongue was too soft to hold in the first prints. 2.2 mm at the root and legs 3.2 mm
 * wide held in PETG, but in PLA a firm push from below still freed the hook. A thicker tongue bends with more strain, a
 * wider one does not, so most of the added strength is in the legs' width (SNAP_LEG): where the plate has room for it,
 * the tongue is almost half as stiff again, and with 16 mm from its root to the catch the strain stays about 1 percent,
 * little enough for PLA and for a part printed standing. The room in front of the root is as wide as the cuts, so it
 * does not close in the print.
 */
const SNAP_TONGUE = 1.2;
const SNAP_TONGUE_ROOT = 2.3;
const SNAP_ROOM = 1.7;
const SNAP_SKIN = 1.1;
const SNAP_CATCH = 1.2;
/** How much shorter than the slot's upper end the catch is, so that it springs in, and how far its faces slope. */
const SNAP_PLAY = 0.4;
const SNAP_SLOPE = 0.6;
/** The bevel at the back of the tongue's top edge, for a fingernail: how deep it goes in and how far down it starts. */
const SNAP_BEVEL = 0.7;
const SNAP_BEVEL_HEIGHT = 1.8;
/** The legs beside the tab: the part of the plate that carries the tab, the cut beside it, the leg, and the cut outside. */
const SNAP_CARRIER = 2.5;
const SNAP_CUT = 0.6;
const SNAP_LEG = 4.2;
/** A rim left beside the outer cut narrower than this is cut away with it. */
const SNAP_RIM = 2;
/** How far a cup's back reaches beside the middle of its outermost tongue: legs, cuts and rim, and a hair to spare. */
const SNAP_CUP_MARGIN = SNAP_CARRIER + 2 * SNAP_CUT + SNAP_LEG + SNAP_RIM + 0.1;
/** The catch's height at most, from its round top down. */
const SNAP_CATCH_HEIGHT = 5.2;
/** The plate above the tab: over the slot's upper end, wherever the tab's room and rounding let it rest (skadisHookSeat). */
const SNAP_TOP_MARGIN = 11;
/** From the plate's top down to the tongue's root, and how much of the plate stays below that at least. */
const SNAP_TONGUE_LENGTH = 23.5;
const SNAP_FOOT = 2.5;
/** The least plate that carries the snap lock: a leg of 2.4 mm on both sides of the tab, the tongue with its foot, and tongue, room and front. */
export const MIN_SKADIS_SNAP_WIDTH = 2 * (SNAP_CARRIER + SNAP_CUT + 2.4);
export const MIN_SKADIS_SNAP_HEIGHT = SNAP_TONGUE_LENGTH + SNAP_FOOT;
export const MIN_SKADIS_SNAP_PLATE = SNAP_TONGUE + SNAP_ROOM + SNAP_SKIN;

/** The IKEA Skådis board: its slots, their grid and its thickness, in mm. */
export const SKADIS_SLOT_HEIGHT = 15;
export const SKADIS_PITCH = 40;
export const SKADIS_BOARD_THICKNESS = 5;

export const DEFAULT_SKADIS_WIDTH = 30;
export const DEFAULT_SKADIS_HEIGHT = 30;
export const DEFAULT_SKADIS_PLATE = 4;
export const DEFAULT_SKADIS_CLEARANCE = 0.2;
export const MAX_SKADIS_CLEARANCE = 1;
export const MIN_SKADIS_PLATE = 1;

/** How tall the tab through the slot is, and how far the lip reaches below it and how thick it is. */
const TAB_HEIGHT = SKADIS_TAB_HEIGHT;
const LIP_DROP = 6;
const LIP_THICKNESS = SKADIS_LIP_THICKNESS;
/** Room left between the top of the plate and the top of the hooks. */
const TOP_MARGIN = SKADIS_TOP_MARGIN;
/** Room left between an outer hook and the side of the plate. */
const SIDE_MARGIN = 1;

/** A new hook rounds its inner corners by 1 mm; a hook saved without the setting keeps its sharp corners. */
export const DEFAULT_SKADIS_FILLET = 1;
/** Grid stops closer than this are one stop (sortedStops), so a radius below it is no rounding. */
const STOP_TOLERANCE = 1e-6;
/** How many straight pieces draw a quarter circle of a rounded corner. */
const FILLET_SEGMENTS = 8;
/** How many pieces draw a quarter circle of an outer rounding. */
const ROUND_SEGMENTS = 6;

/** The holders the hook plate can carry in front: none (standard, the plate as before), or one of these. */
export type SkadisHookStyle = "standard" | "j" | "double" | "fork" | "shelf" | "pins";
export const SKADIS_HOOK_STYLES: readonly SkadisHookStyle[] = ["standard", "j", "double", "fork", "shelf", "pins"];
/** How far the holder reaches in front of the plate (the pins' length), in mm. */
export const DEFAULT_SKADIS_ARM = 40;
/** The arm's thickness, top to bottom (the pins' diameter), in mm. */
export const DEFAULT_SKADIS_ARM_THICKNESS = 5;
/** How far the arm's end rises above it (J, double, shelf), in mm; held to the plate's height. */
export const DEFAULT_SKADIS_TIP = 8;
/** The J's curve: its inner width, twice the radius inside the bend, in mm. */
export const DEFAULT_SKADIS_OPENING = 16;
/** The room between the fork's two prongs, in mm. */
export const DEFAULT_SKADIS_FORK_GAP = 8;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function normalizeSkadisClearance(value?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SKADIS_CLEARANCE, 0, MAX_SKADIS_CLEARANCE);
}

/**
 * How much taller than hook and lip the slot is where the tab's corners pass it: the slot's ends are half circles, so
 * it is shorter at the sides of the tab than in its middle. Below 0 the hook itself is too tall for the slot.
 */
function slotRoomAboveHook(clearance?: number) {
  const gap = normalizeSkadisClearance(clearance);
  const end = SKADIS_SLOT_WIDTH / 2;
  const half = Math.min(end, SKADIS_SLOT_WIDTH / 2 - gap);
  const usable = SKADIS_SLOT_HEIGHT - 2 * (end - Math.sqrt(end ** 2 - half ** 2));
  return usable - TAB_HEIGHT - LIP_DROP;
}

/**
 * How far a rounded corner of this radius reaches above the tab where the board's front face is. The hook goes in
 * until the lip is behind the board - the plate is then twice the room in the slot away from the board - and only then
 * drops; up to that moment hook and lip are in the slot together, so only this part of the rounding passes with them.
 */
export function skadisFilletRiseAtBoard(radius: number, clearance?: number) {
  const behindPlate = 2 * normalizeSkadisClearance(clearance);
  if (radius <= behindPlate) return 0;
  return radius - Math.sqrt(radius ** 2 - (radius - behindPlate) ** 2);
}

/** The largest rounding that still lets hook and lip pass the slot together with this much room in it. */
export function skadisMaxFillet(clearance?: number) {
  const room = slotRoomAboveHook(clearance);
  if (room <= 0) return 0;
  if (skadisFilletRiseAtBoard(MAX_SKADIS_FILLET, clearance) <= room) return MAX_SKADIS_FILLET;
  // The rise grows with the radius, so the largest radius that fits is found by halving the range.
  let low = 0;
  let high = MAX_SKADIS_FILLET;
  for (let step = 0; step < 40; step += 1) {
    const middle = (low + high) / 2;
    if (skadisFilletRiseAtBoard(middle, clearance) <= room) low = middle;
    else high = middle;
  }
  return Math.floor(low * 100) / 100;
}

/**
 * The radius of the rounded inner corners above the tabs and pegs; a missing or broken value is no rounding. It is
 * held to what still passes the slot with this much room in it.
 */
export function normalizeSkadisFillet(value?: number, clearance?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : 0, 0, skadisMaxFillet(clearance));
}

/**
 * The largest outer rounding: half the thinnest piece in the slot - the lip's thickness, the tab's height or its width
 * across the slot, which shrinks with the room - so each keeps a flat face where it rests on the board.
 */
export function skadisMaxRound(clearance?: number) {
  const tabWidth = SKADIS_SLOT_WIDTH - 2 * normalizeSkadisClearance(clearance);
  return Math.floor((Math.min(LIP_THICKNESS, TAB_HEIGHT, tabWidth) / 2) * 100) / 100;
}

/** The radius of the rounded outer edges; a missing or broken value is none, the sharp look of before. */
export function normalizeSkadisRound(value?: number, clearance?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : 0, 0, skadisMaxRound(clearance));
}

export function normalizeSkadisHookStyle(value?: string | null): SkadisHookStyle {
  return SKADIS_HOOK_STYLES.includes(value as SkadisHookStyle) ? (value as SkadisHookStyle) : "standard";
}

const numberOr = (value: number | undefined, fallback: number) => (Number.isFinite(value) ? (value as number) : fallback);

export function normalizeSkadisArm(value?: number) {
  return clamp(numberOr(value, DEFAULT_SKADIS_ARM), MIN_SKADIS_ARM, MAX_SKADIS_ARM);
}

export function normalizeSkadisArmThickness(value?: number) {
  return clamp(numberOr(value, DEFAULT_SKADIS_ARM_THICKNESS), MIN_SKADIS_ARM_THICKNESS, MAX_SKADIS_ARM_THICKNESS);
}

export function normalizeSkadisTip(value?: number) {
  return clamp(numberOr(value, DEFAULT_SKADIS_TIP), 0, MAX_SKADIS_TIP);
}

export function normalizeSkadisOpening(value?: number) {
  return clamp(numberOr(value, DEFAULT_SKADIS_OPENING), MIN_SKADIS_OPENING, MAX_SKADIS_OPENING);
}

export function normalizeSkadisForkGap(value?: number) {
  return clamp(numberOr(value, DEFAULT_SKADIS_FORK_GAP), MIN_SKADIS_FORK_GAP, MAX_SKADIS_FORK_GAP);
}

/** How far the hook plate's holder reaches in front of it: nothing for the standard style and for the other parts. */
export function skadisArmReach(shape: Pick<WorkplaneShape, "skadisPart" | "skadisHookStyle" | "skadisArm">) {
  if (normalizeSkadisPart(shape.skadisPart) !== "hook" || normalizeSkadisHookStyle(shape.skadisHookStyle) === "standard") return 0;
  return normalizeSkadisArm(shape.skadisArm);
}

/** How deep the hooks reach behind the plate: through the board, with room, and the lip behind it. */
export function skadisHookDepth(clearance?: number) {
  return SKADIS_BOARD_THICKNESS + 2 * normalizeSkadisClearance(clearance) + LIP_THICKNESS;
}

/**
 * How far the tab's underside stays above the slot's lower end when the hook hangs: the slot's ends are half circles, so
 * the tab rests on them with its lower corners, rounded by `round`, and not with its middle.
 */
export function skadisHookSeat(clearance?: number, round = 0) {
  const end = SKADIS_SLOT_WIDTH / 2;
  const half = end - normalizeSkadisClearance(clearance);
  return end - round - Math.sqrt(Math.max(0, (end - round) ** 2 - (half - round) ** 2));
}

/** Whether a part can have the snap lock: the hook plate, the bin and the cup, which hang on the same hooks. */
export function skadisTakesSnapLock(part?: string | null) {
  const value = normalizeSkadisPart(part);
  return value === "hook" || value === "bin" || value === "cup";
}

/** Whether a part with these settings has the snap lock: only a part that can, and only when asked for. */
export function skadisHasSnapLock(shape: Partial<Pick<WorkplaneShape, "skadisPart" | "skadisSnapLock">>) {
  return skadisTakesSnapLock(shape.skadisPart) && shape.skadisSnapLock === true;
}

/** The hook plate's least size: enough for one hook, or for the snap lock's tongue (skadisSnapLock). */
export function skadisHookMinimum(snapLock = false) {
  return snapLock
    ? { width: MIN_SKADIS_SNAP_WIDTH, height: MIN_SKADIS_SNAP_HEIGHT, plate: MIN_SKADIS_SNAP_PLATE }
    : { width: MIN_SKADIS_WIDTH, height: MIN_SKADIS_HEIGHT, plate: MIN_SKADIS_PLATE };
}

/** The plate's thickness: the shape's depth less the hooks behind it and the holder's reach in front, at least 1 mm. */
export function skadisPlateThickness(depth: number, clearance?: number, reach = 0, snapLock = false) {
  return Math.max(skadisHookMinimum(snapLock).plate, depth - skadisHookDepth(clearance) - reach);
}

/** The shape's depth for a plate of this thickness, with a holder reaching this far in front. */
export function skadisDepthForPlate(plate: number, clearance?: number, reach = 0, snapLock = false) {
  return Math.max(skadisHookMinimum(snapLock).plate, plate) + skadisHookDepth(clearance) + reach;
}

/** The smallest plate that still carries one hook: as wide as the tab, as tall as the lip below the top margin. */
export const MIN_SKADIS_WIDTH = SKADIS_SLOT_WIDTH;
export const MIN_SKADIS_HEIGHT = TAB_HEIGHT + LIP_DROP + TOP_MARGIN;

export type SkadisLayout = {
  /** The centres of the hook columns along x. */
  columns: number[];
  /** Where the tab of the top row starts and ends in y. */
  tabBottom: number;
  tabTop: number;
  /** The bottoms of the tabs of the peg rows further down (y), 40 mm apart. */
  pegRows: number[];
  /** The tab's width across the slot. */
  tabWidth: number;
};

/**
 * How the hooks are placed when the part does not do it alone: the marks set by hand (skadisHookMarks), or how many
 * hooks sit side by side (skadisHookCount).
 */
export type SkadisHookPlacing = string | number;

/**
 * This many hooks spread over that many slots side by side: how many there are, never more than slots, and how many
 * slots lie from one to the next, as far apart as fits.
 */
function skadisHookSpread(slots: number, count: number) {
  const hooks = Math.min(slots, normalizeSkadisHookCount(count) || slots);
  return { hooks, step: hooks > 1 ? Math.floor((slots - 1) / (hooks - 1)) : 1 };
}

/**
 * Where the hooks and pegs sit on a plate of this size; with the snap lock lower, and only where its tongue fits beside.
 * A number as `placing` is how many columns there are at most: they stay centred and evenly spaced, a whole number of
 * slots apart, so they fit the board. Marks set by hand need every slot as a column, so they change nothing here.
 */
export function skadisLayout(width: number, height: number, clearance?: number, snapLock = false, placing?: SkadisHookPlacing): SkadisLayout {
  const gap = normalizeSkadisClearance(clearance);
  const tabWidth = SKADIS_SLOT_WIDTH - 2 * gap;
  const minimum = skadisHookMinimum(snapLock);
  const safeWidth = Math.max(minimum.width, width);
  const safeHeight = Math.max(minimum.height, height);
  const reach = Math.max(0, safeWidth - (snapLock ? MIN_SKADIS_SNAP_WIDTH : tabWidth + 2 * SIDE_MARGIN));
  const slots = Math.floor(reach / SKADIS_PITCH + 1e-9) + 1;
  const { hooks, step } = skadisHookSpread(slots, typeof placing === "number" ? placing : 0);
  const columns = Array.from({ length: hooks }, (_, index) => (index - (hooks - 1) / 2) * step * SKADIS_PITCH);
  const tabTop = safeHeight - (snapLock ? SNAP_TOP_MARGIN : TOP_MARGIN);
  const tabBottom = tabTop - TAB_HEIGHT;
  const pegRows: number[] = [];
  for (let bottom = tabBottom - SKADIS_PITCH; bottom >= 0; bottom -= SKADIS_PITCH) pegRows.push(bottom);
  return { columns, tabBottom, tabTop, pegRows, tabWidth };
}

/** The least width that has room for this many hooks side by side. */
export function skadisWidthForHooks(count: number, clearance?: number, snapLock = false) {
  const beside = snapLock ? MIN_SKADIS_SNAP_WIDTH : SKADIS_SLOT_WIDTH - 2 * normalizeSkadisClearance(clearance) + 2 * SIDE_MARGIN;
  return (Math.max(1, normalizeSkadisHookCount(count)) - 1) * SKADIS_PITCH + beside;
}

export type SkadisBox = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };
/**
 * A rounded inner corner along x, from x0 to x1: below it a body whose top is at y, in front of it a body whose back is
 * at z. It fills the corner up to a quarter circle of radius r whose middle is at (y + r, z - r).
 */
export type SkadisFillet = { x0: number; x1: number; y: number; z: number; r: number };

type SkadisBodyOptions = Pick<WorkplaneShape, "width" | "height" | "depth" | "skadisClearance" | "skadisFillet"> &
  Partial<Pick<WorkplaneShape, "skadisPart" | "skadisHookStyle" | "skadisArm" | "skadisArmThickness" | "skadisTip" | "skadisOpening" | "skadisForkGap" | "skadisSnapLock" | "skadisHookMarks" | "skadisHookCount">>;

/** The body as boxes: the plate, and per column the hook's tab and lip and the pegs below. */
export function skadisBoxes(shape: SkadisBodyOptions): SkadisBox[] {
  return skadisBody(shape).boxes;
}

/** The rounded inner corners above every tab and peg, where they leave the plate; none for a radius of 0. */
export function skadisFillets(shape: SkadisBodyOptions): SkadisFillet[] {
  return skadisBody(shape).fillets;
}

/**
 * The hook plate's measures: its size held to the least, the room, the plate, where its front and back lie, and the
 * holder in front of it (reach 0 for the standard style).
 */
function skadisHookPlan(shape: SkadisBodyOptions) {
  const snapLock = skadisHasSnapLock(shape);
  const minimum = skadisHookMinimum(snapLock);
  const width = Math.max(minimum.width, Number.isFinite(shape.width) ? shape.width : minimum.width);
  const height = Math.max(minimum.height, Number.isFinite(shape.height) ? shape.height : minimum.height);
  const gap = normalizeSkadisClearance(shape.skadisClearance);
  const style = normalizeSkadisHookStyle(shape.skadisHookStyle);
  const reach = skadisArmReach({ skadisHookStyle: style, skadisArm: shape.skadisArm });
  const plate = skadisPlateThickness(Number.isFinite(shape.depth) ? shape.depth! : DEFAULT_SKADIS_PLATE, gap, reach, snapLock);
  const depth = plate + skadisHookDepth(gap) + reach;
  const front = depth / 2 - reach;
  return { width, height, gap, plate, depth, front, plateBack: front - plate, style, reach, snapLock };
}

type SkadisHookPlan = ReturnType<typeof skadisHookPlan>;

/** The box a hook, bin or cup with the snap lock is built in: its own size, but never too small for the tongue. */
export function skadisSnapLockBox(shape: SkadisBodyOptions & Partial<Pick<WorkplaneShape, "skadisWall" | "skadisCornerRadius" | "skadisLabel" | "skadisLabelWidth" | "skadisLabelHeight" | "skadisLabelThickness">>) {
  if (normalizeSkadisPart(shape.skadisPart) !== "hook") return skadisBoxSize(shape as SkadisGeometryOptions);
  const { width, height, depth } = skadisHookPlan(shape);
  return { width, height, depth };
}

/**
 * The snap lock's tongues: per hook of the top row where its legs, its cuts and its catch lie, or none without the lock.
 * A top place that carries a peg or nothing (skadisHookMarks) gets no tongue, and with no hook in the top row at all
 * there is no lock to cut.
 * `legs` are the two legs' sides, `cut` how far the cut-out reaches to both sides (over the plate's edge where no rim
 * would stay), `split` the height of the cut over the tab, `root` where the tongue leaves the plate; the catch is round
 * at its top like the slot's end, round `catchMiddle`, goes down to `catchBottom` and stands `catchReach` behind the plate.
 * The tongue's front runs from `rootFront` at its root to `tongueFront` at `catchBottom` and is upright from there on. The
 * bevel at its back begins at `bevelBottom` and is `bevel` deep at the top.
 */
export function skadisSnapLockPlan(shape: SkadisBodyOptions & Partial<Pick<WorkplaneShape, "skadisRound" | "skadisWall">>) {
  if (!skadisHasSnapLock(shape)) return null;
  // The plate the tongues are cut into: the hook's own, or the bin's or cup's back.
  const holder = normalizeSkadisPart(shape.skadisPart) === "hook" ? null : skadisPartPlan(shape as SkadisGeometryOptions);
  const plan = holder ? { ...holder, front: holder.plateBack + holder.back } : skadisHookPlan(shape);
  const { width, height, gap, plateBack, front } = plan;
  const plateWidth = holder ? holder.backWidth : width;
  const placing = skadisHookPlacing(shape);
  const layout = skadisLayout(width, height, gap, true, placing);
  const inner = SNAP_CARRIER + SNAP_CUT;
  const seat = skadisHookSeat(gap, normalizeSkadisRound(shape.skadisRound, gap));
  const split = layout.tabTop + TOP_MARGIN + 0.2;
  const catchMiddle = layout.tabBottom - seat + SKADIS_SLOT_HEIGHT - SKADIS_SLOT_WIDTH / 2;
  const catchRadius = SKADIS_SLOT_WIDTH / 2 - SNAP_PLAY;
  const hooked = skadisHookCells(layout, false, placing).filter((cell) => cell.row === 0 && cell.mark === "hook");
  if (hooked.length === 0) return null;
  const tongues = hooked.map(({ x }) => {
    const side = (sign: number) => {
      const beyond = plateWidth / 2 - sign * x;
      const leg = Math.min(inner + SNAP_LEG, beyond);
      return { leg, cut: beyond >= inner + SNAP_LEG + SNAP_CUT + SNAP_RIM ? inner + SNAP_LEG + SNAP_CUT : beyond + 1 };
    };
    const left = side(-1);
    const right = side(1);
    return { x, inner, left, right };
  });
  return {
    tongues,
    root: height - SNAP_TONGUE_LENGTH,
    split,
    seat,
    height,
    plateBack,
    tongueFront: plateBack + SNAP_TONGUE,
    rootFront: plateBack + SNAP_TONGUE_ROOT,
    bevelBottom: height - SNAP_BEVEL_HEIGHT,
    bevel: SNAP_BEVEL,
    // A thicker plate keeps all it has over in front of the room.
    roomFront: Math.min(front - SNAP_SKIN, plateBack + SNAP_TONGUE + SNAP_ROOM),
    // The slot's end is a half circle; the catch is one too, smaller by its play all round.
    catchRadius,
    catchMiddle,
    // Its lower end stays on the tongue's bridge over the tab.
    catchBottom: Math.max(split + SNAP_CUT + 0.1, catchMiddle + catchRadius - SNAP_CATCH_HEIGHT),
    catchReach: 2 * gap + SNAP_CATCH,
  };
}

export type SkadisSnapLockPlan = NonNullable<ReturnType<typeof skadisSnapLockPlan>>;

/**
 * Two triangles seen from the side, as [0, y, z]: the wedge in front of the tongue that thickens its legs towards the root,
 * which stays out of the room, and the bevel at the back of its top edge, which is cut away. Both reach a little past the
 * faces they start from. The mesh and the exact body cut with the same two.
 */
export function skadisSnapLockSides(lock: SkadisSnapLockPlan): { wedge: Vec3[]; bevel: Vec3[] } {
  const { root, height, plateBack, tongueFront, rootFront, catchBottom, bevelBottom, bevel } = lock;
  const lean = (rootFront - tongueFront) / (catchBottom - root);
  const steep = bevel / (height - bevelBottom);
  const past = 1;
  return {
    wedge: [[0, root - past, tongueFront - past], [0, catchBottom + past / lean, tongueFront - past], [0, root - past, rootFront + past * lean]],
    bevel: [[0, bevelBottom - past / steep, plateBack - past], [0, height + past, plateBack - past], [0, height + past, plateBack + bevel + past * steep]],
  };
}

/**
 * The holder's measures, held to the plate: the arm's thickness below the plate's height and the reach, the tip above
 * it within the height, the J's bend within reach and height, the fork's gap within the width, the pins' knobs within
 * the plate.
 */
export function skadisArmPlan(shape: SkadisBodyOptions) {
  const plan = skadisHookPlan(shape);
  const { width, height, reach } = plan;
  // A pin is a round shaft and its knob stays within the width, so on a narrow plate a pin is no thicker than the plate is wide.
  const thickness = Math.min(normalizeSkadisArmThickness(shape.skadisArmThickness), height - 1, Math.max(1, reach - 1), plan.style === "pins" ? width : Infinity);
  const inner = clamp(normalizeSkadisOpening(shape.skadisOpening) / 2, 0.5, Math.max(0.5, Math.min(reach - thickness, height - thickness)));
  const tipRoom = plan.style === "j" ? height - thickness - inner : height - thickness;
  const tip = clamp(normalizeSkadisTip(shape.skadisTip), 0, Math.max(0, tipRoom));
  const gap = clamp(normalizeSkadisForkGap(shape.skadisForkGap), MIN_SKADIS_FORK_GAP, Math.max(MIN_SKADIS_FORK_GAP, width - 4));
  const prong = clamp((width - gap) / 2, 1.5, 12);
  // Pins: a knob a little wider than the pin, as many as the width holds with room for a key between them.
  const knob = Math.min(thickness * 1.8, height, width);
  const pins = Math.max(1, Math.floor((width - knob) / (2 * knob) + 1e-9) + 1);
  const pinY = clamp(height * 0.35, knob / 2, height - knob / 2);
  const knobLength = Math.min(3, reach * 0.3);
  const pinXs = pins === 1 ? [0] : Array.from({ length: pins }, (_, index) => -(width - knob - 1) / 2 + (index * (width - knob - 1)) / (pins - 1));
  return { ...plan, thickness, inner, tip, gap, prong, knob, pinXs, pinY, knobLength };
}

/** Where along x the holder's arms run: one arm, two side by side, two prongs round the gap, the shelf across. */
function armRanges(arm: ReturnType<typeof skadisArmPlan>): Array<[number, number]> {
  const { width, style } = arm;
  if (style === "j") {
    const half = Math.min(width, Math.max(4, width / 3)) / 2;
    return [[-half, half]];
  }
  if (style === "double") {
    const half = Math.min(width / 2 - 1, Math.max(3, width / 5)) / 2;
    return [-1, 1].map((side) => [side * (width / 4) - half, side * (width / 4) + half] as [number, number]);
  }
  if (style === "fork") {
    return [-1, 1].map((side) => {
      const inner = side * (arm.gap / 2);
      const outer = side * (arm.gap / 2 + arm.prong);
      return [Math.min(inner, outer), Math.max(inner, outer)] as [number, number];
    });
  }
  if (style === "shelf") return [[-width / 2, width / 2]];
  return [];
}

/** The holder drawn plain from boxes, while Manifold is not there yet: square arms, tips and pins. */
function skadisArmBoxes(shape: SkadisBodyOptions): SkadisBox[] {
  const arm = skadisArmPlan(shape);
  if (arm.style === "standard") return [];
  const { front, reach, thickness: t } = arm;
  const end = front + reach;
  if (arm.style === "pins") {
    const half = t / 2;
    const knob = arm.knob / 2;
    return arm.pinXs.flatMap((x) => [
      { x0: x - half, x1: x + half, y0: arm.pinY - half, y1: arm.pinY + half, z0: front, z1: end },
      { x0: x - knob, x1: x + knob, y0: arm.pinY - knob, y1: arm.pinY + knob, z0: end - arm.knobLength, z1: end },
    ]);
  }
  const top = arm.style === "j" ? t + arm.inner + arm.tip : t + arm.tip;
  return armRanges(arm).flatMap(([x0, x1]) => {
    const boxes: SkadisBox[] = [{ x0, x1, y0: 0, y1: t, z0: front, z1: end }];
    if (arm.style !== "fork" && top > t + 1e-6) boxes.push({ x0, x1, y0: 0, y1: top, z0: end - t, z1: end });
    return boxes;
  });
}

function skadisBody(shape: SkadisBodyOptions): { boxes: SkadisBox[]; fillets: SkadisFillet[] } {
  const { width, height, gap, front, plateBack, snapLock } = skadisHookPlan(shape);
  const radius = normalizeSkadisFillet(shape.skadisFillet, gap);
  const placing = skadisHookPlacing(shape);
  return {
    boxes: [{ x0: -width / 2, x1: width / 2, y0: 0, y1: height, z0: plateBack, z1: front }, ...skadisHookBoxes(width, height, plateBack, gap, 0, false, snapLock, placing), ...skadisArmBoxes(shape)],
    fillets: skadisHookFillets(width, height, plateBack, gap, radius, 0, false, snapLock, placing),
  };
}

/**
 * The bottoms of the tabs that end in a hook, with its lip behind the board, and of those that stay plain pegs. Only the
 * top row hooks, unless `everyRow` (Discussion #2533): then the rows below hook too, so that a big but light bin or cup
 * holds at every row rather than hanging on the top one alone. All rows are 40 mm apart, so every lip drops behind the
 * board together when the part is hung, as the top row's does.
 */
export function skadisHookRows(layout: SkadisLayout, everyRow = false) {
  return everyRow ? { hooks: [layout.tabBottom, ...layout.pegRows], pegs: [] as number[] } : { hooks: [layout.tabBottom], pegs: layout.pegRows };
}

/** Whether a part with these settings has hooks in every row: only the bin and the cup, and only when asked for. */
export function skadisHooksInEveryRow(shape: Pick<WorkplaneShape, "skadisPart"> & Partial<Pick<WorkplaneShape, "skadisHookEveryRow">>) {
  const part = normalizeSkadisPart(shape.skadisPart);
  return (part === "bin" || part === "cup") && shape.skadisHookEveryRow === true;
}

/** What one place on the back carries: a hook with its lip behind the board, a plain peg, or nothing. */
export type SkadisHookMark = "hook" | "peg" | "none";
/** The letters a mark is stored with in skadisHookMarks. */
export const SKADIS_HOOK_MARK_LETTERS: Readonly<Record<SkadisHookMark, string>> = { hook: "H", peg: "P", none: "-" };

/**
 * One place on the back where a slot of the board can take a tab: its column (from the left as seen from the front) and
 * row (from the top), the column's middle in x, the tab's bottom in y, and what it carries.
 */
export type SkadisHookCell = { column: number; row: number; x: number; bottom: number; mark: SkadisHookMark };

/**
 * The hooks and pegs placed by hand (skadisHookMarks), only of the parts that hang by them: the Nordic Hook, Box and
 * Cup. Unset, or a text that is no marks, is undefined: the part places its hooks itself.
 */
export function skadisHookMarksFor(shape: Partial<Pick<WorkplaneShape, "skadisPart" | "skadisHookMarks">>): string | undefined {
  const part = normalizeSkadisPart(shape.skadisPart);
  if (part !== "hook" && part !== "bin" && part !== "cup") return undefined;
  return normalizeSkadisHookMarks(shape.skadisHookMarks) ?? undefined;
}

/**
 * How the hooks of a Nordic Hook, Box or Cup are placed: by the marks set by hand, else by how many are asked for side
 * by side (Discussion #3172), else undefined, one at every slot.
 */
export function skadisHookPlacing(shape: Partial<Pick<WorkplaneShape, "skadisPart" | "skadisHookMarks" | "skadisHookCount">>): SkadisHookPlacing | undefined {
  if (!skadisTakesSnapLock(shape.skadisPart)) return undefined;
  return skadisHookMarksFor(shape) ?? (normalizeSkadisHookCount(shape.skadisHookCount) || undefined);
}

/**
 * The marks as a request sets them (create_shape, update_object): a text that is no marks is refused, so a typing error
 * does not quietly leave the part placing its hooks itself; "" takes the marks away, and a part that does not hang by
 * hooks keeps none.
 */
export function skadisHookMarksSetting(value: unknown, part?: string | null): string | undefined {
  const marks = normalizeSkadisHookMarks(value);
  if (marks === null) throw new Error(`skadisHookMarks must be rows of H (hook), P (peg) or - (nothing), from the top, split by /, each a letter per column from the left as seen from the front, at most ${MAX_SKADIS_HOOK_MARK_ROWS} rows of ${MAX_SKADIS_HOOK_MARK_COLUMNS}`);
  const kind = normalizeSkadisPart(part);
  return kind === "hook" || kind === "bin" || kind === "cup" ? marks : undefined;
}

/**
 * Every place on the back, row by row from the top and in each row from the left, and what it carries. A place the
 * marks set (skadisHookMarks) carries that; one they do not reach, because the part was drawn larger since, carries what
 * the part would place itself: a hook in the top row, or in every row with `everyRow`, and a peg below. Marks beyond the
 * part's rows and columns are left as they are, so they come back when the part is drawn larger again.
 */
export function skadisHookCells(layout: SkadisLayout, everyRow = false, placing?: SkadisHookPlacing): SkadisHookCell[] {
  // A number of hooks is in the layout's columns already (skadisLayout).
  const rows = (typeof placing === "string" ? normalizeSkadisHookMarks(placing) ?? "" : "").split("/");
  const bottoms = [layout.tabBottom, ...layout.pegRows];
  const cells: SkadisHookCell[] = [];
  layout.columns.forEach((x, column) => {
    bottoms.forEach((bottom, row) => {
      const letter = rows[row]?.[column];
      const mark: SkadisHookMark = letter === "H" ? "hook" : letter === "P" ? "peg" : letter === "-" ? "none" : row === 0 || everyRow ? "hook" : "peg";
      cells.push({ column, row, x, bottom, mark });
    });
  });
  return cells;
}

/** How many hooks, pegs and empty places the back has. */
export function skadisHookCounts(cells: readonly SkadisHookCell[]) {
  return {
    hooks: cells.filter((cell) => cell.mark === "hook").length,
    pegs: cells.filter((cell) => cell.mark === "peg").length,
    empty: cells.filter((cell) => cell.mark === "none").length,
  };
}

/**
 * The marks with one place set to `mark`: every place of the part written out as it is now (so turning the marks on
 * changes nothing until a place is clicked), the one asked for changed, and marks beyond the part's rows and columns
 * kept. Without `at` the places are only written out as they are.
 */
export function skadisHookMarksWith(layout: SkadisLayout, everyRow: boolean, marks: string | undefined, at?: { row: number; column: number; mark: SkadisHookMark }) {
  const kept = normalizeSkadisHookMarks(marks);
  const grid = (kept ?? "").split("/").map((row) => row.split(""));
  for (const cell of skadisHookCells(layout, everyRow, kept ?? undefined)) {
    // A part larger than the marks reach keeps the places beyond them as it places them itself.
    if (cell.row >= MAX_SKADIS_HOOK_MARK_ROWS || cell.column >= MAX_SKADIS_HOOK_MARK_COLUMNS) continue;
    while (grid.length <= cell.row) grid.push([]);
    const row = grid[cell.row];
    while (row.length <= cell.column) row.push(SKADIS_HOOK_MARK_LETTERS[cell.row === 0 || everyRow ? "hook" : "peg"]);
    row[cell.column] = SKADIS_HOOK_MARK_LETTERS[at && at.row === cell.row && at.column === cell.column ? at.mark : cell.mark];
  }
  return normalizeSkadisHookMarks(grid.map((row) => row.join("")).join("/")) ?? undefined;
}

/**
 * The marks to start placing by hand from a number of hooks (skadisHookCount): on `layout`, which has every slot as a
 * column, the same number just as far apart, and nothing in the slots between. Where the hooks lay between those
 * columns, they move half a step of 40 mm to the right.
 */
export function skadisHookMarksFromCount(layout: SkadisLayout, everyRow: boolean, count: number | undefined) {
  const slots = layout.columns.length;
  const { hooks, step } = skadisHookSpread(slots, normalizeSkadisHookCount(count));
  let marks = skadisHookMarksWith(layout, everyRow, undefined);
  if (hooks === slots) return marks;
  const first = Math.ceil((slots - 1 - step * (hooks - 1)) / 2);
  for (const cell of skadisHookCells(layout, everyRow)) {
    const from = cell.column - first;
    if (from < 0 || from % step !== 0 || from / step >= hooks) marks = skadisHookMarksWith(layout, everyRow, marks, { row: cell.row, column: cell.column, mark: "none" });
  }
  return marks;
}

/** One tab behind a back whose back face lies at `plateBack`, its middle at x, `half` wide to each side; a hook's lip with it. */
function tabBoxes(x: number, bottom: number, half: number, plateBack: number, gap: number, overlap: number, hook: boolean): SkadisBox[] {
  const tabBack = plateBack - (SKADIS_BOARD_THICKNESS + 2 * gap);
  const tab = { x0: x - half, x1: x + half, y0: bottom, y1: bottom + TAB_HEIGHT, z0: tabBack, z1: plateBack + overlap };
  return hook ? [tab, { ...tab, y0: Math.max(0, bottom - LIP_DROP), z0: tabBack - LIP_THICKNESS, z1: tabBack + overlap }] : [tab];
}

/**
 * The hooks and pegs alone, for a back of this width and height whose back face lies at `plateBack`: per column the
 * hook's tab and lip and the pegs below, or with `everyRow` a hook in every row, or where `placing` has them.
 * `overlap` lets each piece reach that far into the one in front of it, so that Manifold joins them as one body rather
 * than as pieces touching face to face.
 */
export function skadisHookBoxes(width: number, height: number, plateBack: number, clearance?: number, overlap = 0, everyRow = false, snapLock = false, placing?: SkadisHookPlacing): SkadisBox[] {
  const gap = normalizeSkadisClearance(clearance);
  const layout = skadisLayout(width, height, gap, snapLock, placing);
  const half = layout.tabWidth / 2;
  return skadisHookCells(layout, everyRow, placing)
    .filter((cell) => cell.mark !== "none")
    .flatMap(({ x, bottom, mark }) => tabBoxes(x, bottom, half, plateBack, gap, overlap, mark === "hook"));
}

/**
 * The rounded inner corners above every tab and peg of a back whose back face lies at `plateBack`, `radius` big; none
 * for 0, and none over a place marks leave empty. `inset` keeps them that far from the sides of the tab, where its
 * outer edges are rounded.
 */
export function skadisHookFillets(width: number, height: number, plateBack: number, clearance: number | undefined, radius: number, inset = 0, everyRow = false, snapLock = false, placing?: SkadisHookPlacing): SkadisFillet[] {
  if (radius <= STOP_TOLERANCE) return [];
  const layout = skadisLayout(width, height, clearance, snapLock, placing);
  const half = layout.tabWidth / 2 - inset;
  if (half <= 0.05) return [];
  return skadisHookCells(layout, everyRow, placing)
    .filter((cell) => cell.mark !== "none")
    .map(({ x, bottom }) => ({ x0: x - half, x1: x + half, y: bottom + TAB_HEIGHT, z: plateBack, r: radius }));
}

function sortedStops(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.filter((value, index) => index === 0 || value - sorted[index - 1] > 1e-6);
}

/**
 * A closed, watertight body from boxes that touch only face to face. The boxes are laid on one grid through all their
 * sides; a face of the grid becomes part of the surface where a filled cell meets an empty one, so the corners on the
 * grid are shared and the surface has no cracks or T-junctions.
 *
 * A rounded corner adds its far ends to the grid too, so it fills exactly one empty cell in y and z. That cell's two
 * faces against the bodies are left out and the quarter circle is drawn instead, from grid corner to grid corner, with
 * a flat end where the cell beside it in x is not rounded as well.
 */
function boxesToGeometry(boxes: SkadisBox[], fillets: SkadisFillet[] = []) {
  const xs = sortedStops(boxes.flatMap((box) => [box.x0, box.x1]).concat(fillets.flatMap((fillet) => [fillet.x0, fillet.x1])));
  const ys = sortedStops(boxes.flatMap((box) => [box.y0, box.y1]).concat(fillets.flatMap((fillet) => [fillet.y, fillet.y + fillet.r])));
  const zs = sortedStops(boxes.flatMap((box) => [box.z0, box.z1]).concat(fillets.flatMap((fillet) => [fillet.z - fillet.r, fillet.z])));
  const nx = xs.length - 1;
  const ny = ys.length - 1;
  const nz = zs.length - 1;
  const filled = new Uint8Array(Math.max(0, nx * ny * nz));
  const cell = (i: number, j: number, k: number) => (i * ny + j) * nz + k;
  for (let i = 0; i < nx; i += 1) {
    const cx = (xs[i] + xs[i + 1]) / 2;
    for (let j = 0; j < ny; j += 1) {
      const cy = (ys[j] + ys[j + 1]) / 2;
      for (let k = 0; k < nz; k += 1) {
        const cz = (zs[k] + zs[k + 1]) / 2;
        if (boxes.some((box) => cx > box.x0 && cx < box.x1 && cy > box.y0 && cy < box.y1 && cz > box.z0 && cz < box.z1)) {
          filled[cell(i, j, k)] = 1;
        }
      }
    }
  }
  const isFilled = (i: number, j: number, k: number) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && filled[cell(i, j, k)] === 1;
  // The empty cells a rounded corner fills, with its radius. A corner is only drawn where its cell is exactly the
  // corner's square in y and z and empty, with bodies below and in front, so the faces it replaces are really there.
  const rounded = new Map<number, number>();
  const stopIndex = (stops: number[], value: number) => stops.findIndex((stop) => Math.abs(stop - value) <= STOP_TOLERANCE);
  for (const fillet of fillets) {
    const j = stopIndex(ys, fillet.y);
    const k = stopIndex(zs, fillet.z - fillet.r);
    if (j < 0 || k < 0 || j + 1 >= ys.length || k + 1 >= zs.length) continue;
    if (Math.abs(ys[j + 1] - (fillet.y + fillet.r)) > STOP_TOLERANCE || Math.abs(zs[k + 1] - fillet.z) > STOP_TOLERANCE) continue;
    for (let i = 0; i < nx; i += 1) {
      const cx = (xs[i] + xs[i + 1]) / 2;
      if (cx <= fillet.x0 || cx >= fillet.x1) continue;
      if (isFilled(i, j, k) || !isFilled(i, j - 1, k) || !isFilled(i, j, k + 1)) continue;
      rounded.set(cell(i, j, k), fillet.r);
    }
  }
  const isRounded = (i: number, j: number, k: number) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && rounded.has(cell(i, j, k));

  const positions: number[] = [];
  const indices: number[] = [];
  const corners = new Map<number, number>();
  const corner = (i: number, j: number, k: number) => {
    const key = (i * (ny + 1) + j) * (nz + 1) + k;
    let index = corners.get(key);
    if (index === undefined) {
      index = positions.length / 3;
      positions.push(xs[i], ys[j], zs[k]);
      corners.set(key, index);
    }
    return index;
  };
  // One quad, its corners counter-clockwise seen from outside.
  const quad = (a: number, b: number, c: number, d: number) => indices.push(a, b, c, a, c, d);
  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < ny; j += 1) {
      for (let k = 0; k < nz; k += 1) {
        if (!isFilled(i, j, k)) continue;
        if (!isFilled(i - 1, j, k)) quad(corner(i, j, k), corner(i, j, k + 1), corner(i, j + 1, k + 1), corner(i, j + 1, k));
        if (!isFilled(i + 1, j, k)) quad(corner(i + 1, j, k), corner(i + 1, j + 1, k), corner(i + 1, j + 1, k + 1), corner(i + 1, j, k + 1));
        if (!isFilled(i, j - 1, k)) quad(corner(i, j, k), corner(i + 1, j, k), corner(i + 1, j, k + 1), corner(i, j, k + 1));
        if (!isFilled(i, j + 1, k) && !isRounded(i, j + 1, k)) quad(corner(i, j + 1, k), corner(i, j + 1, k + 1), corner(i + 1, j + 1, k + 1), corner(i + 1, j + 1, k));
        if (!isFilled(i, j, k - 1) && !isRounded(i, j, k - 1)) quad(corner(i, j, k), corner(i, j + 1, k), corner(i + 1, j + 1, k), corner(i + 1, j, k));
        if (!isFilled(i, j, k + 1)) quad(corner(i, j, k + 1), corner(i + 1, j, k + 1), corner(i + 1, j + 1, k + 1), corner(i, j + 1, k + 1));
      }
    }
  }
  // The rounded corners. The arc runs from the body below (grid corner j, k) to the body in front (j + 1, k + 1); its
  // inner points are shared between the curved strip and the flat ends beside it.
  const arcPoints = new Map<string, number>();
  const arcPoint = (i: number, j: number, k: number, step: number, radius: number) => {
    if (step === 0) return corner(i, j, k);
    if (step === FILLET_SEGMENTS) return corner(i, j + 1, k + 1);
    const key = `${i}:${j}:${k}:${step}`;
    let index = arcPoints.get(key);
    if (index === undefined) {
      const angle = (step / FILLET_SEGMENTS) * (Math.PI / 2);
      index = positions.length / 3;
      positions.push(xs[i], ys[j] + radius - radius * Math.cos(angle), zs[k] + radius * Math.sin(angle));
      arcPoints.set(key, index);
    }
    return index;
  };
  for (const [key, radius] of rounded) {
    const k = key % nz;
    const j = ((key - k) / nz) % ny;
    const i = (key - k - j * nz) / (nz * ny);
    for (let step = 0; step < FILLET_SEGMENTS; step += 1) {
      quad(arcPoint(i, j, k, step, radius), arcPoint(i, j, k, step + 1, radius), arcPoint(i + 1, j, k, step + 1, radius), arcPoint(i + 1, j, k, step, radius));
    }
    // The flat ends close the corner against the faces of the bodies, so they fan out from the corner's inside edge.
    const inside = [corner(i, j, k + 1), corner(i + 1, j, k + 1)];
    if (!isRounded(i - 1, j, k)) {
      for (let step = 0; step < FILLET_SEGMENTS; step += 1) indices.push(inside[0], arcPoint(i, j, k, step + 1, radius), arcPoint(i, j, k, step, radius));
    }
    if (!isRounded(i + 1, j, k)) {
      for (let step = 0; step < FILLET_SEGMENTS; step += 1) indices.push(inside[1], arcPoint(i + 1, j, k, step, radius), arcPoint(i + 1, j, k, step + 1, radius));
    }
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  return indexed;
}

export type SkadisGeometryOptions = Pick<
  WorkplaneShape,
  "width" | "height" | "depth" | "skadisClearance" | "skadisFillet" | "skadisRound" | "skadisPart" | "skadisWall" | "skadisFloor" | "skadisCornerRadius" | "skadisBoard" | "skadisScrewHoles"
> &
  Partial<Pick<WorkplaneShape, "skadisHookStyle" | "skadisArm" | "skadisArmThickness" | "skadisTip" | "skadisOpening" | "skadisForkGap" | "skadisSnapLock">> &
  Partial<Pick<WorkplaneShape, SkadisExtraKey>>;

/**
 * The bin's label holder and dividers, the bin's and cup's grip notches and hooks in every row, and the board's slot
 * chamfer, split and hooks.
 */
export type SkadisExtraKey = "tClipSeatCut" | "skadisLabel" | "skadisLabelWidth" | "skadisLabelHeight" | "skadisLabelThickness" | "skadisNotchLeft" | "skadisNotchFront" | "skadisNotchRight" | "skadisNotchWidth" | "skadisNotchDepth" | "skadisSlotChamfer" | "skadisSplitBed" | "skadisOpenEdges" | "skadisRailSlot" | "skadisScrewSpacing" | "skadisScrewSize" | "skadisPieceScrews" | "skadisBoardHooks" | "skadisDividersX" | "skadisDividersZ" | "skadisDividerThickness" | "skadisDividerHeight" | "skadisDividerInsert" | "skadisCompartmentWidths" | "skadisHookEveryRow" | "skadisHookMarks" | "skadisHookCount" | "skadisBoardPattern" | "skadisPatternRib";

/*
 * The parts beside the hook: a bin, a round cup and the pegboard itself, as SKÅPA and Skrädda make
 * them, but as shapes of the editor. The bin and the cup are the hook's plate grown into a holder: they stand as they
 * hang, their back against the board, and carry the same hooks and pegs on it, one column per 40 mm of their width and
 * one row of pegs per 40 mm of their height. Drawn bigger, they get more hooks, not stretched ones. Their depth is the
 * holder and the hooks behind it together, as the hook's is its plate and hooks.
 *
 * The board is the other side: a plate with the board's slots, 5 x 15 mm, in columns 20 mm apart with every second
 * column 20 mm higher, each column's slots 40 mm apart. Screw holes sit where a column has no slot, in its four corners,
 * with a boss behind each that keeps the board off the wall so the hooks' lips find room behind it; its depth is the
 * board and the bosses together.
 *
 * All three are cut and joined by Manifold. Until it has loaded they are drawn plain (the bin and the cup square, the
 * board without slots), and the viewport draws them again once it is there (manifoldRevision in the cache key).
 */

export type SkadisPart = "hook" | "bin" | "cup" | "board" | "label" | "rail" | "railPeg" | "openGrid" | "openGridSnap" | "openGridConnector" | "tClip" | "tClipSeat" | "joiner" | "edgeJoiner" | "snapPeg";
export const SKADIS_PARTS: readonly SkadisPart[] = ["hook", "bin", "cup", "board", "label", "rail", "railPeg", "openGrid", "openGridSnap", "openGridConnector", "tClip", "tClipSeat", "joiner", "edgeJoiner", "snapPeg"];

export function normalizeSkadisPart(value?: string | null): SkadisPart {
  return SKADIS_PARTS.includes(value as SkadisPart) ? (value as SkadisPart) : "hook";
}

export const DEFAULT_SKADIS_WALL = 2;
export const MIN_SKADIS_WALL = 0.8;
export const MAX_SKADIS_WALL = 10;
export const DEFAULT_SKADIS_FLOOR = 2;
export const MAX_SKADIS_FLOOR = 20;
export const DEFAULT_SKADIS_CORNER_RADIUS = 5;
export const MAX_SKADIS_CORNER_RADIUS = 50;
/** The board's thickness: IKEA's is about 5 mm, and the hooks are made for that. */
export const DEFAULT_SKADIS_BOARD = 5;
export const MIN_SKADIS_BOARD = 3;
export const MAX_SKADIS_BOARD = 10;
/** How far the bosses behind the board hold it off the wall: room for a hook's lip, 3 mm thick, with play. */
export const DEFAULT_SKADIS_SPACER = 8;
export const MAX_SKADIS_SPACER = 50;
/** A screw hole for a 4 mm wood screw with a countersunk head, and the boss round it. */
export const SKADIS_SCREW_HOLE = 4.5;
export const SKADIS_SCREW_HEAD = 9;
export const SKADIS_BOSS_DIAMETER = 12;
/**
 * More screw holes on a large board (Discussion #2533): about this far apart, in mm, across and up the board, besides
 * the four corners. 0 keeps the corners only; the first value offered puts one between every four columns of slots.
 */
export const DEFAULT_SKADIS_SCREW_SPACING = 160;

/** The screw holes' spacing, in mm: 0 for the corners only, else between the least and the greatest. */
export function normalizeSkadisScrewSpacing(value?: number) {
  if (!Number.isFinite(value) || (value as number) <= 0) return 0;
  return clamp(value as number, MIN_SKADIS_SCREW_SPACING, MAX_SKADIS_SCREW_SPACING);
}

/**
 * The wood screw the board's screw holes are made for, its thread's diameter in mm (Discussion #2674): a larger one for
 * a large board or heavy things. The usual 4 mm screw unless another is chosen.
 */
export const DEFAULT_SKADIS_SCREW_SIZE = 4;

/** The board's screw size, in mm: the usual one when unset, else between the smallest and the largest. */
export function normalizeSkadisScrewSize(value?: number) {
  if (!Number.isFinite(value)) return DEFAULT_SKADIS_SCREW_SIZE;
  return clamp(value as number, MIN_SKADIS_SCREW_SIZE, MAX_SKADIS_SCREW_SIZE);
}

/**
 * The hole and the countersink for a wood screw of this size: the hole 0.5 mm wider than the thread, and the
 * countersink at the front as wide as a flat head, twice the thread and 1 mm of play. For the usual 4 mm screw that
 * is the 4.5 mm hole and the 9 mm head the board has always had. Every size fits in the boss behind the hole.
 */
export function skadisScrewHole(size?: number) {
  const screw = normalizeSkadisScrewSize(size);
  return { hole: screw + 0.5, head: 2 * screw + 1 };
}

/** The distance of the board's columns and of its staggered rows. */
export const SKADIS_BOARD_STEP = SKADIS_PITCH / 2;
/** The least room between a slot and the board's edge. */
const BOARD_EDGE = 7.5;

/** The joiner's plate (Discussion #2533): its least thickness and the thickness a new joiner starts with, in mm. */
export const MIN_SKADIS_JOINER_PLATE = 1.5;
export const DEFAULT_SKADIS_JOINER_PLATE = 3;
/**
 * The plate beyond the outermost pegs, and the smallest joiner: two columns and two places of pegs with the plate round
 * them, so each side of a seam up the middle has a peg.
 */
export const SKADIS_JOINER_MARGIN = 4;
export const MIN_SKADIS_JOINER = 2 * SKADIS_JOINER_MARGIN + SKADIS_SLOT_HEIGHT + SKADIS_BOARD_STEP;
/**
 * The least height of a joiner for boards one above the other: three places of pegs, since the middle one is too close
 * to the seam. A wide joiner less tall than this takes the seam up its middle, so it never ends up without pegs.
 */
export const MIN_SKADIS_JOINER_ACROSS = 2 * SKADIS_JOINER_MARGIN + SKADIS_SLOT_HEIGHT + 2 * SKADIS_BOARD_STEP;

/**
 * The edge joiner (Discussion #2533): a clip that slides over the outer edge of two boards where they meet, holding
 * them without taking a single slot. Its front lip stays lower than the room a board keeps between its edge and its
 * first slots (BOARD_EDGE), so it covers none of them.
 */
export const SKADIS_EDGE_JOINER_LIP = 6;
/** The front lip's thickness, in front of the boards. */
export const SKADIS_EDGE_JOINER_FRONT = 2;
/** The least width along the edge, and the least height: the back reaching a little below the front lip. */
export const MIN_SKADIS_EDGE_JOINER_WIDTH = 20;
export const MIN_SKADIS_EDGE_JOINER_HEIGHT = 12;

/** The size a part starts with from the library. */
export const SKADIS_PART_START: Record<Exclude<SkadisPart, "hook">, { width: number; height: number; holder: number }> = {
  bin: { width: 80, height: 50, holder: 50 },
  cup: { width: 60, height: 90, holder: 60 },
  board: { width: 200, height: 200, holder: DEFAULT_SKADIS_BOARD + DEFAULT_SKADIS_SPACER },
  // The label for the label holder of a new bin: as wide and as high as its pocket takes (skadisLabelPlan), 1 mm thick,
  // lying flat, its height the shape's depth and its thickness the shape's height.
  label: { width: 64, height: 1, holder: 15 },
  // A slot back with three slots, and the peg in its one fixed size (its height is how far it stands off the wall).
  rail: { width: 75, height: 75, holder: 6.5 },
  railPeg: { width: 20, height: 3.95, holder: 20 },
  // An openGrid board of 4 x 4 cells, the full kind, and the full snap.
  openGrid: { width: 112, height: 112, holder: 6.8 },
  openGridSnap: { width: 25.6, height: 25.6, holder: 6.8 },
  // The connector lying flat as it prints: across the seam, its thickness, and along the edge.
  openGridConnector: { width: 10, height: 2.2, holder: 5 },
  // The standard T-Clip lying flat for a 5 mm board, and its seat standing as it hangs.
  tClip: { width: 28.27, height: 4.8, holder: 18.6 },
  tClipSeat: { width: 28.28, height: 28.28, holder: 5.4 },
  // A joiner for two boards side by side: two columns of slots, three slots high, behind a 5 mm board. It is 106 mm tall
  // (Discussion #2749), so it fits between the bosses behind two Nordic Boards: their screw holes lie 120 mm apart up
  // the side, and the 12 mm bosses leave 108 mm free. It still has all its pegs, as many as at 120 mm.
  joiner: { width: 60, height: 106, holder: DEFAULT_SKADIS_JOINER_PLATE + DEFAULT_SKADIS_BOARD },
  // An edge joiner 60 mm along the edge, its back reaching 25 mm down behind a 5 mm board.
  edgeJoiner: { width: 60, height: 25, holder: DEFAULT_SKADIS_JOINER_PLATE + DEFAULT_SKADIS_BOARD + DEFAULT_SKADIS_CLEARANCE + SKADIS_EDGE_JOINER_FRONT },
  // The snap peg lying flat, for a 5 mm board; its own settings set its size (snapPegSize).
  snapPeg: { width: 29, height: 4.6, holder: 52.7 },
};

export function normalizeSkadisWall(value?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SKADIS_WALL, MIN_SKADIS_WALL, MAX_SKADIS_WALL);
}

/** The floor's thickness; a cup may have none, and is then a ring open at the bottom (a spray can, a roll of tape). */
export function normalizeSkadisFloor(value: number | undefined, part: SkadisPart) {
  const floor = clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SKADIS_FLOOR, 0, MAX_SKADIS_FLOOR);
  return part === "cup" ? floor : Math.max(MIN_SKADIS_WALL, floor);
}

export function normalizeSkadisCornerRadius(value?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SKADIS_CORNER_RADIUS, 0, MAX_SKADIS_CORNER_RADIUS);
}

export function normalizeSkadisBoard(value?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SKADIS_BOARD, MIN_SKADIS_BOARD, MAX_SKADIS_BOARD);
}

/** How far the cup's back reaches beside the outermost hook and peg. */
export const SKADIS_CUP_PLATE_MARGIN = 2.5;
/** The least width of the cup's back, so that a cup with one column of hooks still sits on a sound joint. */
export const MIN_SKADIS_CUP_PLATE = 16;

/**
 * The width of the cup's back: the hooks and pegs with 2.5 mm beside the outermost ones, at least 16 mm for a sound
 * joint with the cup, and never wider than the cup. The bin's back is its back wall and stays as wide as the bin.
 * With the snap lock it also takes in the cuts beside the outermost tongues with a rim, so that they stay out of the
 * cup's round wall.
 */
export function skadisCupPlateWidth(width: number, clearance?: number, snapLock = false) {
  const layout = skadisLayout(width, MIN_SKADIS_HEIGHT, clearance, snapLock);
  const column = Math.max(...layout.columns.map((x) => Math.abs(x)));
  if (snapLock) return Math.min(Math.max(MIN_SKADIS_SNAP_WIDTH, width), 2 * (column + SNAP_CUP_MARGIN));
  const outer = column + layout.tabWidth / 2;
  return Math.min(Math.max(MIN_SKADIS_WIDTH, width), Math.max(2 * (outer + SKADIS_CUP_PLATE_MARGIN), MIN_SKADIS_CUP_PLATE));
}

/** The holder's depth, front to back, of a bin or cup: the shape's depth less the hooks behind it. */
export function skadisHolderDepth(depth: number, clearance?: number) {
  return Math.max(MIN_SKADIS_WIDTH, depth - skadisHookDepth(clearance));
}

/** The shape's depth for a bin or cup this deep. */
export function skadisDepthForHolder(holder: number, clearance?: number) {
  return Math.max(MIN_SKADIS_WIDTH, holder) + skadisHookDepth(clearance);
}

/**
 * Whether a board has its screw holes: on unless switched off, and never with hooks on its back (skadisBoardHooks),
 * whose place they would take. The setting itself stays as it was then, so the holes come back when the hooks go.
 */
export function skadisBoardHasScrews(shape: Partial<Pick<WorkplaneShape, "skadisScrewHoles" | "skadisBoardHooks">>) {
  return shape.skadisScrewHoles !== false && shape.skadisBoardHooks !== true;
}

/** How far the bosses hold the board off the wall: the depth less the board, nothing without screw holes. */
export function skadisSpacer(shape: Pick<WorkplaneShape, "depth" | "skadisBoard" | "skadisScrewHoles"> & Partial<Pick<WorkplaneShape, "skadisBoardHooks">>) {
  if (!skadisBoardHasScrews(shape)) return 0;
  return clamp((shape.depth ?? 0) - normalizeSkadisBoard(shape.skadisBoard), 0, MAX_SKADIS_SPACER);
}

/** The smallest bin or cup: room for the walls round a 1 mm inside, and the hook's height, or the snap lock's tongue. */
export function skadisMinimumSize(part: SkadisPart, wall?: number, snapLock = false) {
  if (part === "hook") return { width: MIN_SKADIS_WIDTH, height: MIN_SKADIS_HEIGHT };
  if (part === "board") return { width: 30, height: 30 };
  if (part === "label") return { width: MIN_SKADIS_LABEL, height: MIN_SKADIS_LABEL_THICKNESS };
  if (part === "rail") return { width: MIN_SKADIS_RAIL_WIDTH, height: MIN_SKADIS_RAIL_HEIGHT };
  if (part === "railPeg") return { width: SKADIS_RAIL_PEG_DIAMETER, height: SKADIS_RAIL_PEG_HEIGHT };
  if (part === "openGrid") return { width: OPEN_GRID_PITCH, height: OPEN_GRID_PITCH };
  if (part === "openGridSnap") return { width: OPEN_GRID_SNAP_OUTER, height: OPEN_GRID_SNAP_OUTER };
  if (part === "openGridConnector") return { width: OPEN_GRID_CONNECTOR_LENGTH, height: OPEN_GRID_CONNECTOR_THICKNESS };
  if (part === "tClip") return { width: T_CLIP_FLUSH_WIDTH, height: T_CLIP_THICKNESS };
  if (part === "tClipSeat") return { width: T_CLIP_SEAT_DIAMETER, height: T_CLIP_SEAT_DIAMETER };
  if (part === "joiner") return { width: MIN_SKADIS_JOINER, height: MIN_SKADIS_JOINER };
  if (part === "edgeJoiner") return { width: MIN_SKADIS_EDGE_JOINER_WIDTH, height: MIN_SKADIS_EDGE_JOINER_HEIGHT };
  if (part === "snapPeg") return SKADIS_PART_START.snapPeg;
  const across = 2 * normalizeSkadisWall(wall) + 1;
  const least = skadisHookMinimum(snapLock);
  return { width: Math.max(least.width, across), height: least.height };
}

export type SkadisBoardLayout = {
  /** The centres of the slots. */
  slots: Array<{ x: number; y: number }>;
  /** The centres of the screw holes, where a corner column has no slot. */
  screws: Array<{ x: number; y: number }>;
  /** The free places along the top that carry a hook on the back (skadisBoardHookPlaces); none unless asked for. */
  hooks: Array<{ x: number; y: number }>;
};

/*
 * Open edges (Discussion #1427): a board whose edge runs right through a column or a row of slots, so that it ends in
 * half slots and the next board holds the other half. Boards set side by side then show no border between them, and the
 * slots go on across the seam 20 mm apart as on one board, so a wall can grow in any shape and size. A board with open
 * edges on some sides only is an edge board: closed where the wall ends, open where it goes on.
 *
 * The slot grid is then laid from an open edge instead of from the middle: the edge is a column (or a row of places) of
 * the grid, and its slots are where every open edge of every board has them - on the places counted even from the
 * open edge the grid is laid from. So two boards always meet with their halves on the same places. With both sides of
 * a direction open the board must be a whole number of 40 mm long that way (the slots repeat every 40 mm), or its far
 * edge has its halves on the other places; skadisOpenBoardSize gives the nearest such size.
 */
export type SkadisBoardEdge = "left" | "right" | "top" | "bottom";
export const SKADIS_BOARD_EDGES: readonly SkadisBoardEdge[] = ["left", "right", "top", "bottom"];
export type SkadisOpenEdges = Readonly<Record<SkadisBoardEdge, boolean>>;
export const SKADIS_CLOSED_EDGES: SkadisOpenEdges = { left: false, right: false, top: false, bottom: false };
/** How often the slot pattern repeats along a column or a row: twice the grid. */
export const SKADIS_OPEN_PERIOD = SKADIS_PITCH;

/** The open edges from the shape's setting: a list such as "left,top", in any order; anything else is closed. */
export function normalizeSkadisOpenEdges(value?: string | readonly string[] | null): SkadisOpenEdges {
  const words = typeof value === "string" ? value.split(/[\s,]+/) : Array.isArray(value) ? value : [];
  const set = new Set(words.map((word) => String(word).trim().toLowerCase()));
  return { left: set.has("left"), right: set.has("right"), top: set.has("top"), bottom: set.has("bottom") };
}

/** The setting as it is stored: the open edges in a fixed order, or undefined for a board closed all round. */
export function skadisOpenEdgesValue(open: SkadisOpenEdges): string | undefined {
  const list = SKADIS_BOARD_EDGES.filter((edge) => open[edge]);
  return list.length > 0 ? list.join(",") : undefined;
}

/** The nearest size a board open on both ends of a direction fits its neighbours with: a whole number of 40 mm. */
export function skadisOpenBoardSize(size: number) {
  return Math.max(SKADIS_OPEN_PERIOD, Math.round(size / SKADIS_OPEN_PERIOD) * SKADIS_OPEN_PERIOD);
}

/**
 * The grid's lines along one direction of the board, from `low` to `high`, and each line's index counted from the edge
 * the grid is laid from. Closed at both ends, the lines are centred, each keeping BOARD_EDGE from the edges, and counted
 * from the low end; open at an end, the grid starts on that edge and goes on until a slot there would no longer reach
 * into the board.
 */
function skadisGridLines(low: number, high: number, slot: number, lowOpen: boolean, highOpen: boolean): Array<{ at: number; index: number }> {
  if (!lowOpen && !highOpen) {
    const count = Math.max(1, Math.floor((high - low - 2 * BOARD_EDGE - slot) / SKADIS_BOARD_STEP + 1e-9) + 1);
    const middle = (low + high) / 2;
    return Array.from({ length: count }, (_, index) => ({ at: middle + (index - (count - 1) / 2) * SKADIS_BOARD_STEP, index }));
  }
  // The far end: past the edge while a slot there still reaches in by more than a sliver, or inside it by BOARD_EDGE.
  const reach = (open: boolean) => (open ? slot / 2 - 0.01 : -(BOARD_EDGE + slot / 2));
  const lines: Array<{ at: number; index: number }> = [];
  if (lowOpen) {
    const last = high + reach(highOpen);
    for (let index = 0; low + index * SKADIS_BOARD_STEP <= last + 1e-6; index += 1) lines.push({ at: low + index * SKADIS_BOARD_STEP, index });
  } else {
    const first = low - reach(false);
    for (let index = 0; high - index * SKADIS_BOARD_STEP >= first - 1e-6; index += 1) lines.unshift({ at: high - index * SKADIS_BOARD_STEP, index });
  }
  return lines.length > 0 ? lines : [{ at: lowOpen ? low : high, index: 0 }];
}

/** The board's slot grid, and the columns and rows of it a screw hole may sit in. */
function skadisBoardGrid(width: number, height: number, gap: number, open: SkadisOpenEdges) {
  const columns = skadisGridLines(-width / 2, width / 2, SKADIS_SLOT_WIDTH + 2 * gap, open.left, open.right);
  const places = skadisGridLines(0, height, SKADIS_SLOT_HEIGHT + 2 * gap, open.bottom, open.top);
  // A screw hole needs its whole boss on the board: not on a column or place that an open edge cuts.
  const whole = (at: number, low: number, high: number, lowOpen: boolean, highOpen: boolean) =>
    (!lowOpen || at - low >= SKADIS_BOSS_DIAMETER / 2 + 1e-6) && (!highOpen || high - at >= SKADIS_BOSS_DIAMETER / 2 + 1e-6);
  return {
    columns,
    places,
    inner: columns.filter((column) => whole(column.at, -width / 2, width / 2, open.left, open.right)),
    rows: places.filter((place) => whole(place.at, 0, height, open.bottom, open.top)),
  };
}

/*
 * Hooks on the board's back (Discussion #3342): a board that hangs in the slots of another pegboard, or of a rail that
 * has such slots, instead of being screwed to a wall. They are the hook plate's hooks, tab, lip and rounded inner corner,
 * in the free places of the topmost row that has one: between two slots of that row, 40 mm apart as the slots they go
 * into, so none covers a slot of its own board. Each sits in its place as it hangs in a slot there, so a board hung on
 * another board keeps its slots on that board's grid.
 *
 * The bosses behind screw holes would hold the board further off than the hooks reach, so a board with hooks has no screw
 * holes, and its depth is the board and the hooks. A board with one slot only has no free place and gets no hook.
 */

/** Whether a hook's tab and rounded inner corner at `(x, y)` lie whole inside the board's rounded outline. */
function hookFitsInBoardOutline(x: number, y: number, width: number, height: number, gap: number, open: SkadisOpenEdges, corner: number) {
  const half = SKADIS_SLOT_WIDTH / 2 - gap;
  const fillet = normalizeSkadisFillet(DEFAULT_SKADIS_FILLET, gap);
  const x0 = x - half;
  const x1 = x + half;
  const y0 = boardHookBottom({ y });
  const y1 = y0 + TAB_HEIGHT + (fillet > STOP_TOLERANCE ? fillet : 0);
  if (x0 < -width / 2 - 1e-6 || x1 > width / 2 + 1e-6 || y0 < -1e-6 || y1 > height + 1e-6) return false;
  const most = Math.max(0, Math.min(width, height) / 2 - 1e-3);
  const radius = (a: SkadisBoardEdge, b: SkadisBoardEdge) => (open[a] || open[b] ? 0 : clamp(Number.isFinite(corner) ? corner : 0, 0, most));
  // Check against the same chord polygon roundedRectangle extrudes, so no sliver sticks past a rounded corner.
  const insideArc = (dx: number, dy: number, r: number) => {
    if (r <= 1e-6 || dx <= 0 || dy <= 0) return true;
    const steps = Math.max(4, Math.min(24, Math.ceil(r * 1.5)));
    const halfStep = Math.PI / (4 * steps);
    const step = Math.min(steps - 1, Math.floor((Math.atan2(dy, dx) / (Math.PI / 2)) * steps));
    const mid = (step + 0.5) * 2 * halfStep;
    return dx * Math.cos(mid) + dy * Math.sin(mid) <= r * Math.cos(halfStep) - 1e-6;
  };
  const rBL = radius("left", "bottom");
  const rBR = radius("right", "bottom");
  const rTR = radius("right", "top");
  const rTL = radius("left", "top");
  return insideArc(-width / 2 + rBL - x0, rBL - y0, rBL)
    && insideArc(x1 - (width / 2 - rBR), rBR - y0, rBR)
    && insideArc(x1 - (width / 2 - rTR), y1 - (height - rTR), rTR)
    && insideArc(-width / 2 + rTL - x0, y1 - (height - rTL), rTL);
}

/** The free places that carry the hooks: of the topmost row with any, every one whole inside the outline and open edges. */
function hookPlacesOf(
  { inner, rows }: Pick<ReturnType<typeof skadisBoardGrid>, "inner" | "rows">,
  width: number,
  height: number,
  gap: number,
  open: SkadisOpenEdges,
  corner: number,
): Array<{ x: number; y: number }> {
  for (let row = rows.length - 1; row >= 0; row -= 1) {
    const free = inner.filter((column) => (column.index + rows[row].index) % 2 === 1 && hookFitsInBoardOutline(column.at, rows[row].at, width, height, gap, open, corner));
    if (free.length > 0) return free.map((column) => ({ x: column.at, y: rows[row].at }));
  }
  return [];
}

/** Where a board of this shape has hooks on its back: the centres of their places, none without skadisBoardHooks. */
export function skadisBoardHookPlaces(shape: Pick<WorkplaneShape, "height"> & { width: number } & Partial<Pick<WorkplaneShape, "skadisPart" | "skadisClearance" | "skadisCornerRadius" | "skadisOpenEdges" | "skadisBoardHooks">>) {
  if (normalizeSkadisPart(shape.skadisPart) !== "board" || shape.skadisBoardHooks !== true) return [];
  const least = skadisMinimumSize("board");
  const width = Math.max(least.width, shape.width);
  const height = Math.max(least.height, shape.height);
  const gap = normalizeSkadisClearance(shape.skadisClearance);
  const open = normalizeSkadisOpenEdges(shape.skadisOpenEdges);
  const corner = normalizeSkadisCornerRadius(shape.skadisCornerRadius);
  return hookPlacesOf(skadisBoardGrid(width, height, gap, open), width, height, gap, open, corner);
}

/** The depth of a board with hooks: the board and the hooks behind it, or the board alone where none has room. */
export function skadisBoardHookedDepth(shape: Parameters<typeof skadisBoardHookPlaces>[0] & Partial<Pick<WorkplaneShape, "skadisBoard">>) {
  return normalizeSkadisBoard(shape.skadisBoard) + (skadisBoardHookPlaces(shape).length > 0 ? skadisHookDepth(shape.skadisClearance) : 0);
}

/** The bottom of the tab of a hook in this place: on the lower end of a slot there. */
function boardHookBottom(place: { y: number }) {
  return place.y - SKADIS_SLOT_HEIGHT / 2;
}

/** The hooks of a board whose back face lies at `plateBack`, as boxes, and the rounded inner corners above their tabs. */
function boardHookBoxes(places: SkadisBoardLayout["hooks"], plateBack: number, gap: number, overlap = 0): { boxes: SkadisBox[]; fillets: SkadisFillet[] } {
  const half = SKADIS_SLOT_WIDTH / 2 - gap;
  const radius = normalizeSkadisFillet(DEFAULT_SKADIS_FILLET, gap);
  return {
    boxes: places.flatMap((place) => tabBoxes(place.x, boardHookBottom(place), half, plateBack, gap, overlap, true)),
    fillets: radius > STOP_TOLERANCE ? places.map((place) => ({ x0: place.x - half, x1: place.x + half, y: boardHookBottom(place) + TAB_HEIGHT, z: plateBack, r: radius })) : [],
  };
}

/**
 * The board's slots: columns 20 mm apart and places 20 mm apart up each column, centred on the board, with a slot on
 * every second place, the next column's shifted by one. That is the Skådis pattern: in each column the slots are 40 mm
 * apart, and the columns beside it have theirs halfway between. The free places in the four corner columns take the
 * screw holes, as far out as they go. On a board with open edges the grid is laid from them instead (see above), the
 * slots on them are cut in half by the edge, and the screw holes keep to the columns and places inside the edges.
 *
 * With a screw spacing (Discussion #2533) a large board gets more screw holes than the four corners: the columns
 * between the outer two and the places between the lowest and the highest are shared out evenly, so that no two
 * neighbouring screw columns or screw rows are further apart than the spacing, and each screw takes the free place of
 * its column nearest to its row. Like the corners, every screw hole sits where its column has no slot, so it covers
 * none, and a hook in the slot next to it still finds room for its lip behind the board.
 */
export function skadisBoardLayout(width: number, height: number, clearance?: number, screws = true, open: SkadisOpenEdges = SKADIS_CLOSED_EDGES, spacing = 0, hooks = false, corner = 0): SkadisBoardLayout {
  const gap = normalizeSkadisClearance(clearance);
  const { columns, places, inner, rows } = skadisBoardGrid(width, height, gap, open);
  const slots: Array<{ x: number; y: number }> = [];
  for (const column of columns) {
    for (const place of places) if ((column.index + place.index) % 2 === 0) slots.push({ x: column.at, y: place.at });
  }
  const found = new Map<string, { x: number; y: number }>();
  if (screws && rows.length >= 2 && inner.length > 0) {
    const every = normalizeSkadisScrewSpacing(spacing);
    const screwColumns = every > 0 ? spreadOut(inner, every) : [inner[0], inner[inner.length - 1]];
    // The heights the screw rows aim for: the lowest and the highest place, and as many evenly between as the spacing asks.
    const targets = screwRowTargets(rows, every);
    for (const column of screwColumns) {
      const free = rows.filter((place) => (column.index + place.index) % 2 === 1);
      if (free.length === 0) continue;
      const chosen = every > 0 ? targets.map((target) => nearestLine(free, target)) : [free[0], free[free.length - 1]];
      for (const place of chosen) found.set(`${column.at}:${place.at}`, { x: column.at, y: place.at });
    }
  }
  return { slots, screws: [...found.values()], hooks: hooks ? hookPlacesOf({ inner, rows }, width, height, gap, open, corner) : [] };
}

/** The heights screw rows aim for: the lowest and the highest row, and as many evenly between as `every` asks (0: none). */
function screwRowTargets(rows: ReadonlyArray<{ at: number; index: number }>, every: number) {
  const low = rows[0].at;
  const high = rows[rows.length - 1].at;
  const gaps = every > 0 ? Math.max(1, Math.ceil((high - low) / every - 1e-6)) : 1;
  return Array.from({ length: gaps + 1 }, (_, index) => low + ((high - low) * index) / gaps);
}

/** The grid line nearest to `target`; of two as near, the first. */
function nearestLine(lines: ReadonlyArray<{ at: number; index: number }>, target: number) {
  return lines.reduce((best, line) => (Math.abs(line.at - target) < Math.abs(best.at - target) - 1e-6 ? line : best));
}

/**
 * The outermost two of the lines and as many evenly between as keep neighbours no further apart than `every`, each the
 * line nearest to its even share; never the same line twice.
 */
function spreadOut(lines: ReadonlyArray<{ at: number; index: number }>, every: number) {
  const first = lines[0];
  const last = lines[lines.length - 1];
  const gaps = Math.max(1, Math.ceil((last.at - first.at) / every - 1e-6));
  const chosen = new Map<number, { at: number; index: number }>();
  for (let index = 0; index <= gaps; index += 1) {
    const line = nearestLine(lines, first.at + ((last.at - first.at) * index) / gaps);
    chosen.set(line.index, line);
  }
  return [...chosen.values()];
}

/*
 * A board for a printer smaller than the board (Discussion #2478): it is cut into pieces that each fit the print bed,
 * and the pieces hold together with dovetail joints in the board's own plane, like the pieces of a jigsaw. Every cut
 * runs midway between two columns or two places of slots, so no slot is cut, and every joint sits where the slots
 * leave it room. The pieces stay in place with a little play between them, so the board still looks whole; Separate
 * Parts lays them out as bodies of their own for printing.
 */
/** The joint's tongue: its width at the cut, its width at its end and how far it reaches into the next piece. */
export const SKADIS_JOINT_NECK = 8;
export const SKADIS_JOINT_HEAD = 11;
export const SKADIS_JOINT_DEPTH = 6;
/** Half the room between two pieces: each piece gives up this much along its cuts and round its tongues. */
export const SKADIS_JOINT_PLAY = 0.1;
/** The print bed a board is split for, in mm: 0 is not split. */
export const MIN_SKADIS_SPLIT_BED = 100;
/** The usual bed of a Bambu Lab or Prusa Core One sized printer, the first value offered. */
export const DEFAULT_SKADIS_SPLIT_BED = 256;
/** The least material kept between a joint and a slot, a screw boss or another cut. */
const JOINT_MARGIN = 2;
/** About this far apart along a cut, the joints. */
const JOINT_SPACING = 60;

export function normalizeSkadisSplitBed(value?: number) {
  if (!Number.isFinite(value) || (value as number) <= 0) return 0;
  return clamp(value as number, MIN_SKADIS_SPLIT_BED, MAX_SKADIS_SPLIT_BED);
}

/** The chamfer on the front edges of the board's slots, in mm (Discussion #2478): 0 is none. */
export function normalizeSkadisSlotChamfer(value?: number, board?: number) {
  if (!Number.isFinite(value) || (value as number) <= 0) return 0;
  return clamp(value as number, 0, Math.min(MAX_SKADIS_SLOT_CHAMFER, normalizeSkadisBoard(board) / 2));
}

export type SkadisBoardJoint = {
  /** "x": the cut runs upwards at x = at and the tongue points to +x; "y": the cut runs across at y = at, tongue to +y. */
  axis: "x" | "y";
  at: number;
  /** Where along the cut the tongue's middle is. */
  along: number;
};

export type SkadisBoardPieces = {
  /** The cuts: x positions of the upright ones and y positions of the ones across, inside the board. */
  cutsX: number[];
  cutsY: number[];
  joints: SkadisBoardJoint[];
  /** Each piece's rectangle, the tongues it reaches into its neighbours with left out; the board's edges at the outside. */
  pieces: Array<{ x0: number; x1: number; y0: number; y1: number }>;
  /** The largest piece with its tongues, as it lies on the bed. */
  largest: { width: number; height: number };
};

/** The tongue of a joint as a ring, counter-clockwise, grown by `grow` all round. */
export function skadisJointRing(joint: SkadisBoardJoint, grow = 0): Ring {
  const neck = SKADIS_JOINT_NECK / 2 + grow;
  const head = SKADIS_JOINT_HEAD / 2 + grow;
  // The tongue starts a little inside its own piece so that it joins it without a seam.
  const from = -1;
  const to = SKADIS_JOINT_DEPTH + grow;
  const local: Ring = [[from, -neck], [0, -neck], [to, -head], [to, head], [0, neck], [from, neck]];
  return joint.axis === "x"
    ? local.map(([u, v]) => [joint.at + u, joint.along + v])
    // Across: u runs up (+y) and v along x; mirrored so that the ring stays counter-clockwise.
    : local.map(([u, v]) => [joint.along - v, joint.at + u]);
}

/** The room a joint takes, its tongue with the play round it, grown by `margin`; the tongue's own piece only by `margin`. */
function skadisJointBox(joint: SkadisBoardJoint, margin: number) {
  const reach = SKADIS_JOINT_DEPTH + SKADIS_JOINT_PLAY;
  const halfHead = SKADIS_JOINT_HEAD / 2 + SKADIS_JOINT_PLAY;
  return joint.axis === "x"
    ? { x0: joint.at - margin, x1: joint.at + reach + margin, y0: joint.along - halfHead - margin, y1: joint.along + halfHead + margin }
    : { x0: joint.along - halfHead - margin, x1: joint.along + halfHead + margin, y0: joint.at - margin, y1: joint.at + reach + margin };
}

/** Whether the boss of a screw hole at a place reaches into a box, both taken as rectangles. */
function skadisBossMeets({ x, y }: { x: number; y: number }, box: { x0: number; x1: number; y0: number; y1: number }) {
  const boss = SKADIS_BOSS_DIAMETER / 2;
  return box.x0 < x + boss && box.x1 > x - boss && box.y0 < y + boss && box.y1 > y - boss;
}

/** Where cuts go so that every piece, its tongues with it, fits `bed`: as even as the candidates allow. */
function chooseCuts(from: number, to: number, candidates: number[], bed: number): number[] | null {
  const length = to - from;
  if (length <= bed + 1e-9) return [];
  const fits = (cuts: number[]) => {
    const edges = [from, ...cuts, to];
    // Every piece but the last reaches into the next with its tongues.
    return edges.slice(1).every((edge, index) => edge - edges[index] + (index < cuts.length ? SKADIS_JOINT_DEPTH : 0) <= bed + 1e-9 && edge - edges[index] > SKADIS_JOINT_DEPTH + 2 * JOINT_MARGIN);
  };
  for (let count = Math.ceil(length / bed); count <= 64; count += 1) {
    const cuts: number[] = [];
    for (let j = 1; j < count; j += 1) {
      const target = from + (length * j) / count;
      let best: number | null = null;
      for (const candidate of candidates) {
        if (cuts.length > 0 && candidate <= cuts[cuts.length - 1] + 1e-9) continue;
        if (best === null || Math.abs(candidate - target) < Math.abs(best - target)) best = candidate;
      }
      if (best === null) break;
      cuts.push(best);
    }
    if (cuts.length === count - 1 && fits(cuts)) return cuts;
  }
  return null;
}

/**
 * How a board is cut for a print bed of `bed` mm: the cuts, the joints along them and the pieces. A bed of 0, or one
 * the board fits on as it is, gives one piece and no cuts. The cuts lie midway between columns (20 mm apart) and
 * between places (20 mm apart) of the slot grid, as evenly as those allow; the joints, about one per 60 mm of a cut
 * and at least one per piece of it, sit where they keep 2 mm from slots, screw bosses, the other cuts and the edges.
 * They also leave their places to the screw holes `holesFor` wants in the pieces, as far as a stretch of a cut holds as many joints without them.
 */
export function skadisBoardPieces(width: number, height: number, bed: number, clearance?: number, screws = true, corner = 0, open: SkadisOpenEdges = SKADIS_CLOSED_EDGES, spacing = 0, holesFor?: (pieces: SkadisBoardPieces["pieces"]) => SkadisBoardLayout["screws"], hooks = false): SkadisBoardPieces {
  const whole = { cutsX: [], cutsY: [], joints: [], pieces: [{ x0: -width / 2, x1: width / 2, y0: 0, y1: height }], largest: { width, height } };
  const size = normalizeSkadisSplitBed(bed);
  if (size <= 0 || (width <= size && height <= size)) return whole;
  const gap = normalizeSkadisClearance(clearance);
  const layout = skadisBoardLayout(width, height, gap, screws, open, spacing, hooks, corner);
  const slotWidth = SKADIS_SLOT_WIDTH + 2 * gap;
  const slotHeight = SKADIS_SLOT_HEIGHT + 2 * gap;
  const xs = [...new Set(layout.slots.map((slot) => Math.round(slot.x * 1000) / 1000))].sort((a, b) => a - b);
  const ys = [...new Set(layout.slots.map((slot) => Math.round(slot.y * 1000) / 1000))].sort((a, b) => a - b);
  // The slot grid's columns and places, the ones without a slot of their own included.
  const steps = (values: number[]) => {
    if (values.length === 0) return [];
    const all: number[] = [];
    for (let value = values[0]; value <= values[values.length - 1] + 1e-6; value += SKADIS_BOARD_STEP) all.push(value);
    return all;
  };
  const columns = steps(xs);
  const places = steps(ys);
  const between = (values: number[]) => values.slice(1).map((value, index) => (value + values[index]) / 2);
  const cutsX = chooseCuts(-width / 2, width / 2, between(columns), size);
  const cutsY = chooseCuts(0, height, between(places), size);
  if (!cutsX || !cutsY) return whole;

  const xEdges = [-width / 2, ...cutsX, width / 2];
  const yEdges = [0, ...cutsY, height];
  const pieces: SkadisBoardPieces["pieces"] = [];
  let largest = { width: 0, height: 0 };
  for (let j = 0; j + 1 < yEdges.length; j += 1) {
    for (let i = 0; i + 1 < xEdges.length; i += 1) {
      const piece = { x0: xEdges[i], x1: xEdges[i + 1], y0: yEdges[j], y1: yEdges[j + 1] };
      pieces.push(piece);
      // Its tongues reach out on its right and top cuts.
      const across = piece.x1 - piece.x0 + (i + 2 < xEdges.length ? SKADIS_JOINT_DEPTH : 0);
      const up = piece.y1 - piece.y0 + (j + 2 < yEdges.length ? SKADIS_JOINT_DEPTH : 0);
      largest = { width: Math.max(largest.width, across), height: Math.max(largest.height, up) };
    }
  }

  const wanted = holesFor?.(pieces) ?? [];
  const keepOut = [
    ...layout.slots.map(({ x, y }) => ({ x0: x - slotWidth / 2, x1: x + slotWidth / 2, y0: y - slotHeight / 2, y1: y + slotHeight / 2 })),
    ...layout.screws.map(({ x, y }) => ({ x0: x - SKADIS_BOSS_DIAMETER / 2, x1: x + SKADIS_BOSS_DIAMETER / 2, y0: y - SKADIS_BOSS_DIAMETER / 2, y1: y + SKADIS_BOSS_DIAMETER / 2 })),
    // A hook's tab, with the rounded corner above it, stays on one piece.
    ...layout.hooks.map(({ x, y }) => ({ x0: x - SKADIS_SLOT_WIDTH / 2, x1: x + SKADIS_SLOT_WIDTH / 2, y0: boardHookBottom({ y }), y1: boardHookBottom({ y }) + TAB_HEIGHT + DEFAULT_SKADIS_FILLET })),
  ];
  const reach = SKADIS_JOINT_DEPTH + SKADIS_JOINT_PLAY;
  const halfHead = SKADIS_JOINT_HEAD / 2 + SKADIS_JOINT_PLAY;
  const fits = (joint: SkadisBoardJoint, margin: number) => {
    const box = skadisJointBox(joint, margin);
    return !keepOut.some((other) => other.x0 < box.x1 && other.x1 > box.x0 && other.y0 < box.y1 && other.y1 > box.y0);
  };
  // A cut is split into stretches by the cuts across it; each stretch gets its own joints.
  const jointsAlong = (axis: "x" | "y", at: number, from: number, to: number, crossing: number[]) => {
    const edges = [from, ...crossing, to];
    const joints: SkadisBoardJoint[] = [];
    // The rounded corners are only in the way of a cut that runs close to a side of the board, and only by as much as
    // their arc has come in where the tongue is: a cut just inside a large radius loses next to nothing of its ends.
    const [side0, side1] = axis === "x" ? [-width / 2, width / 2] : [0, height];
    const into = Math.min(corner, Math.max(0, side0 + corner - at, at + reach - (side1 - corner)));
    const inset = corner - Math.sqrt(Math.max(0, corner * corner - into * into));
    for (let index = 0; index + 1 < edges.length; index += 1) {
      let low = 0;
      let high = 0;
      const free: number[] = [];
      // A short stretch of a cut can be so full of slots that no joint keeps the full distance; two pieces side by side
      // are still not left without one, so it then comes a little closer. A wide slot chamfer may then nick a tongue by a
      // few tenths on the front face, which is better than pieces with nothing to hold them.
      for (const margin of [JOINT_MARGIN, JOINT_MARGIN / 2, JOINT_MARGIN / 4]) {
        const atEdge = (edge: number) => (edge === from || edge === to ? Math.max(margin, inset > 0 ? inset + margin : 0) : reach + margin);
        low = edges[index] + atEdge(edges[index]) + halfHead;
        high = edges[index + 1] - atEdge(edges[index + 1]) - halfHead;
        // Candidates every 2.5 mm, the grid's places and half places among them, finer when they are crowded out.
        const step = margin === JOINT_MARGIN ? 2.5 : 0.5;
        for (let along = Math.ceil(low / step) * step; along <= high + 1e-9; along += step) {
          if (fits({ axis, at, along }, margin)) free.push(along);
        }
        if (free.length > 0) break;
      }
      if (free.length === 0) continue;
      const count = Math.max(1, Math.min(free.length, Math.round((high - low) / JOINT_SPACING)));
      // The joints spread evenly over `places`, beside the ones in `start`, until there are `count`.
      const spread = (places: number[], start: ReadonlySet<number> = new Set()) => {
        const taken = new Set(start);
        for (let j = 0; j < count && taken.size < count; j += 1) {
          const target = low + ((high - low) * (j + 0.5)) / count;
          let best: number | null = null;
          for (const along of places) {
            if (taken.has(along) || [...taken].some((other) => Math.abs(other - along) < SKADIS_JOINT_HEAD + 2 * JOINT_MARGIN)) continue;
            if (best === null || Math.abs(along - target) < Math.abs(best - target)) best = along;
          }
          if (best !== null) taken.add(best);
        }
        return taken;
      };
      let taken = spread(free);
      if (wanted.length > 0) {
        // First the places that leave every hole its own, then, as far as joints are still missing, the others.
        const beside = spread(free.filter((along) => !wanted.some((screw) => skadisBossMeets(screw, skadisJointBox({ axis, at, along }, JOINT_MARGIN)))));
        const filled = spread(free, beside);
        if (filled.size >= taken.size) taken = filled;
      }
      [...taken].sort((a, b) => a - b).forEach((along) => joints.push({ axis, at, along }));
    }
    return joints;
  };
  const joints = [
    ...cutsX.flatMap((at) => jointsAlong("x", at, 0, height, cutsY)),
    ...cutsY.flatMap((at) => jointsAlong("y", at, -width / 2, width / 2, cutsX)),
  ];
  return { cutsX, cutsY, joints, pieces, largest };
}

/** What a board is laid out from: its size and the settings that place its slots, screw holes and cuts. */
export type SkadisBoardPlanInput = {
  width: number;
  height: number;
  /** The print bed the board is split for; 0 is not split. */
  bed: number;
  clearance?: number;
  screws?: boolean;
  corner?: number;
  open?: SkadisOpenEdges;
  spacing?: number;
  /** Every piece of a split board gets screw holes of its own. */
  pieceScrews?: boolean;
  /** Hooks on the back along the top (skadisBoardHooks); such a board has no screw holes. */
  hooks?: boolean;
};

/**
 * The board's slots and screw holes together with its pieces.
 *
 * With `pieceScrews` (Discussion #2674) every piece of a split board gets its own screw holes, as if it were a board of
 * its own: in its four corners, and with a screw spacing also between them, counted within the piece. Two pieces then
 * have a screw hole each on either side of their cut, and every piece can be screwed to the wall by itself. The cuts stay
 * where they are without the setting, and every cut keeps as many joints, so the pieces hold together as well as before:
 * the joints make way for the holes where the cut has room for both, and where it has not, the hole goes to the nearest
 * free place of the grid in the same piece. The corners of the whole board always keep their holes. On a board in one
 * piece the setting changes nothing.
 */
export function skadisBoardPlan(board: SkadisBoardPlanInput): { layout: SkadisBoardLayout; split: SkadisBoardPieces } {
  const { width, height, bed, clearance, corner = 0, open = SKADIS_CLOSED_EDGES, spacing = 0, pieceScrews = false, hooks = false } = board;
  const screws = board.screws !== false && !hooks;
  if (pieceScrews && screws) {
    const layout = skadisBoardLayout(width, height, clearance, true, open, 0);
    // The corner holes as they would be without joints, which the joints then make way for.
    const split = skadisBoardPieces(width, height, bed, clearance, true, corner, open, 0, (pieces) => skadisPieceScrewHoles({ ...board, spacing: 0 }, { pieces, joints: [] }, layout.screws));
    if (split.pieces.length > 1) {
      return { layout: { ...layout, screws: skadisPieceScrewHoles(board, split, layout.screws) }, split };
    }
  }
  return {
    layout: skadisBoardLayout(width, height, clearance, screws, open, spacing, hooks, corner),
    split: skadisBoardPieces(width, height, bed, clearance, screws, corner, open, spacing, undefined, hooks),
  };
}

/** The screw holes of a split board whose pieces each have their own; `corners` are the whole board's. */
function skadisPieceScrewHoles({ width, height, clearance, open = SKADIS_CLOSED_EDGES, spacing = 0 }: SkadisBoardPlanInput, split: Pick<SkadisBoardPieces, "pieces" | "joints">, corners: SkadisBoardLayout["screws"]): SkadisBoardLayout["screws"] {
  const grid = skadisBoardGrid(width, height, normalizeSkadisClearance(clearance), open);
  const every = normalizeSkadisScrewSpacing(spacing);
  const found = new Map<string, { x: number; y: number }>();
  for (const { x, y } of corners) found.set(`${x}:${y}`, { x, y });
  for (const piece of split.pieces) {
    const columns = grid.inner.filter((column) => column.at > piece.x0 && column.at < piece.x1);
    const rows = grid.rows.filter((row) => row.at > piece.y0 && row.at < piece.y1);
    if (columns.length === 0 || rows.length === 0) continue;
    // The pockets its left and lower neighbours' tongues reach into; its own tongues lie outside the piece.
    const pockets = split.joints
      .filter((joint) => (joint.axis === "x"
        ? joint.at === piece.x0 && joint.along > piece.y0 && joint.along < piece.y1
        : joint.at === piece.y0 && joint.along > piece.x0 && joint.along < piece.x1))
      .map((joint) => skadisJointBox(joint, JOINT_MARGIN));
    const free = columns.flatMap((column) => rows
      .filter((row) => (column.index + row.index) % 2 === 1)
      .map((row) => ({ x: column.at, y: row.at }))
      .filter(({ x, y }) => found.has(`${x}:${y}`) || !pockets.some((box) => skadisBossMeets({ x, y }, box))));
    const across = every > 0 ? spreadOut(columns, every) : [...new Set([columns[0], columns[columns.length - 1]])];
    const along = [...new Set(screwRowTargets(rows, every))];
    const taken = new Set<{ x: number; y: number }>();
    for (const column of across) {
      for (const target of along) {
        // The nearest free place counted along the grid that no other hole of the piece has taken; of two as near, the
        // one in the hole's own column.
        const away = (place: { x: number; y: number }) => Math.abs(place.x - column.at) * (1 + 1e-6) + Math.abs(place.y - target);
        let best: { x: number; y: number } | null = null;
        for (const place of free) if (!taken.has(place) && (best === null || away(place) < away(best) - 1e-9)) best = place;
        if (!best) continue;
        taken.add(best);
        found.set(`${best.x}:${best.y}`, best);
      }
    }
  }
  return [...found.values()];
}

/*
 * The slot back and its peg (Discussion #2449): the other common way to hang things on a wall, with parts that slide
 * down onto round pegs instead of hooking into slots. The back is a plate with upright slots in its back face, 25 mm
 * apart and centred, as many as its width holds; each is open at the bottom and ends in a round stop near the top, so
 * the part is set on the pegs from above and hangs on them by its stops (Discussion #2844: the slots ran the other way
 * round before, open at the top, and such a part slid off again). A slot is narrow at the back face (15.3 mm) and
 * widens 45° to 20.3 mm deeper in, 4.15 mm deep in all, so the peg's head goes in from below and cannot come out towards
 * the front. These are the measures of the openly published slot that many grid walls use, on the 25 mm grid of their
 * boards, so their pegs fit as well as this peg does. The slot was 5 mm deep at first, narrow for 0.85 mm too long:
 * the edges beside its mouth were then too thick to go between the wall and a head that widens 0.5 mm above it, and the
 * back could not be slid onto such a peg (Discussion #2449). That wall's pegs come with a dimple (the older ones) or with
 * snaps (the newer ones) that click into a matching slot; this slot has neither, so both kinds slide in and out freely.
 *
 * The peg is that head on a short neck: 20 mm across, 1 mm straight, narrowing 45° to the 15 mm neck, 3.95 mm tall in
 * all, with a countersunk hole for a 4 mm screw. Screwed to a wall or a plank it carries any slot back; it is printed
 * standing on its neck. With 0.2 mm less height than the slot is deep and 0.15 mm room on each side, the back lies
 * flat against the wall.
 *
 * The back can have eight-sided slots instead (skadisRailSlot "octagon", Discussion #2844), for grid walls whose own
 * pegs are eight-sided and 17 mm across the flats: 13.75 mm wide at the back face, widening to 17 mm, 2.5 mm deep in
 * all, with an eight-sided stop the peg cannot turn in. Only the measures a part needs to fit are taken; the shape is
 * drawn here, and it has no click either.
 *
 * Something to hold is drawn on the back's front and combined with it, as with the hook plate. The slots have fixed
 * measures, so drawing the back bigger gives more slots, not wider ones.
 */
/** The slot: its width at the back face and deep inside, how deep it stays narrow, and its whole depth. */
export const SKADIS_RAIL_SLOT_NECK = 15.3;
export const SKADIS_RAIL_SLOT_HEAD = 20.3;
const RAIL_SLOT_NECK_DEPTH = 0.438;
export const SKADIS_RAIL_SLOT_DEPTH = 4.15;
/** The distance between the slots: the grid of the boards they hang on. */
export const SKADIS_RAIL_PITCH = 25;
/** How far the centre of a slot's stop lies below the back's top edge. */
export const SKADIS_RAIL_STOP = 12.5;
/** The least material in front of the slots and beside the outermost ones. */
export const SKADIS_RAIL_FRONT = 2.35;
const RAIL_SIDE = 2;
export const MIN_SKADIS_RAIL_WIDTH = SKADIS_RAIL_SLOT_HEAD + 2 * RAIL_SIDE;
export const MIN_SKADIS_RAIL_HEIGHT = 25;
export const MIN_SKADIS_RAIL_DEPTH = SKADIS_RAIL_SLOT_DEPTH + SKADIS_RAIL_FRONT;
export const MAX_SKADIS_RAIL_DEPTH = 50;
/** The peg: its head's and neck's diameters, the head's straight part, and its height. */
export const SKADIS_RAIL_PEG_DIAMETER = 20;
export const SKADIS_RAIL_PEG_NECK = 15;
const RAIL_PEG_HEAD = 1;
export const SKADIS_RAIL_PEG_HEIGHT = 3.95;

export function normalizeSkadisRailDepth(value?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : SKADIS_PART_START.rail.holder, MIN_SKADIS_RAIL_DEPTH, MAX_SKADIS_RAIL_DEPTH);
}

/** The centres of a slot back's slots across its width: 25 mm apart, centred, as many as fit with a rim beside them. */
export function skadisRailSlots(width: number) {
  const room = Math.max(MIN_SKADIS_RAIL_WIDTH, width) - 2 * RAIL_SIDE - SKADIS_RAIL_SLOT_HEAD;
  const count = Math.max(1, Math.floor(room / SKADIS_RAIL_PITCH + 1e-9) + 1);
  return Array.from({ length: count }, (_, index) => (index - (count - 1) / 2) * SKADIS_RAIL_PITCH);
}

/** How far below the top edge the stop of every slot lies: 12.5 mm, or in the middle of a back lower than 25 mm. */
export function skadisRailStop(height: number) {
  return Math.min(SKADIS_RAIL_STOP, Math.max(MIN_SKADIS_RAIL_HEIGHT, height) / 2);
}

/** The slot's kind: round for round pegs 20 mm across, or eight-sided for eight-sided pegs 17 mm across the flats. */
export type SkadisRailSlot = "round" | "octagon";
export const SKADIS_RAIL_SLOTS: readonly SkadisRailSlot[] = ["round", "octagon"];
/** The eight-sided slot: its width at the back face and deep inside (across the flats), and its whole depth. */
export const SKADIS_RAIL_OCTAGON_NECK = 13.75;
export const SKADIS_RAIL_OCTAGON_HEAD = 17;
export const SKADIS_RAIL_OCTAGON_DEPTH = 2.5;
/** How deep the eight-sided slot stays narrow behind the back face, and how deep it is at its full width. */
const RAIL_OCTAGON_NECK_DEPTH = 0.1;
const RAIL_OCTAGON_HEAD_DEPTH = 0.2;

export function normalizeSkadisRailSlot(value?: string | null): SkadisRailSlot {
  return SKADIS_RAIL_SLOTS.includes(value as SkadisRailSlot) ? (value as SkadisRailSlot) : "round";
}

/**
 * The slot kind a changed shape stores, from what a caller asked for: "octagon" on a slot back, and nothing for the
 * round slot or on any other part, which has no slots of this kind. A value that is neither is refused, not guessed.
 */
export function skadisRailSlotSetting(value: unknown, part?: string | null): "octagon" | undefined {
  if (value !== "round" && value !== "octagon") throw new Error("skadisRailSlot must be round or octagon");
  return value === "octagon" && normalizeSkadisPart(part) === "rail" ? "octagon" : undefined;
}

/**
 * Half the slot's cross-section, from its axis outwards, as (half width, depth into the back). It starts 1 mm behind
 * the back face so that the cut leaves no skin there. The eight-sided slot's widths are those across its flats.
 */
export function railSlotHalfProfile(slot: SkadisRailSlot = "round"): Ring {
  if (slot === "octagon") {
    const neck = SKADIS_RAIL_OCTAGON_NECK / 2;
    const head = SKADIS_RAIL_OCTAGON_HEAD / 2;
    return [[0, -1], [neck, -1], [neck, RAIL_OCTAGON_NECK_DEPTH], [head, SKADIS_RAIL_OCTAGON_DEPTH - RAIL_OCTAGON_HEAD_DEPTH], [head, SKADIS_RAIL_OCTAGON_DEPTH], [0, SKADIS_RAIL_OCTAGON_DEPTH]];
  }
  const neck = SKADIS_RAIL_SLOT_NECK / 2;
  const head = SKADIS_RAIL_SLOT_HEAD / 2;
  return [[0, -1], [neck, -1], [neck, RAIL_SLOT_NECK_DEPTH], [head, RAIL_SLOT_NECK_DEPTH + (head - neck)], [head, SKADIS_RAIL_SLOT_DEPTH], [0, SKADIS_RAIL_SLOT_DEPTH]];
}

/** Half the peg's cross-section, from its axis outwards, as (radius, height above the wall). */
export function railPegHalfProfile(): Ring {
  const neck = SKADIS_RAIL_PEG_NECK / 2;
  const head = SKADIS_RAIL_PEG_DIAMETER / 2;
  const top = SKADIS_RAIL_PEG_HEIGHT;
  return [[0, 0], [neck, 0], [neck, top - RAIL_PEG_HEAD - (head - neck)], [head, top - RAIL_PEG_HEAD], [head, top], [0, top]];
}

/*
 * openGrid (Discussion #2492): the open wall and desk mounting framework by David D, published under CC BY 4.0 at
 * opengrid.world, with its board and snap modelled on Printables (model 1214361). Every measure below is taken from
 * those published files, "openGrid Tile Dimensions.pdf" and the boards' and bare snaps' STEP files, so that boards,
 * snaps and the many parts made for openGrid elsewhere fit the ones made here.
 *
 * The board is a grid of square cells 28 mm apart. The ribs between the cells are 3 mm thick at the front, 1.6 mm deep
 * inside, so a snap pushed into a cell from the front clicks behind the narrow throat. Seen across a rib from the
 * front: the opening's edge has a 0.4 mm chamfer, the throat is 25 mm wide for 1 mm, the rib then thins at 35 degrees
 * to 26.4 mm of opening, and stays so. The full board (6.8 mm) has that profile on both faces, so snaps go in from
 * either side; the lite board (4 mm) has it at the front only and lies flat on the wall, with countersunk holes for
 * screws where the ribs cross next to each corner. Each opening's corners are cut at 45 degrees. The board's four
 * corners are cut 4.2 mm, and the edges have a pocket between every two cells for the connector that joins two boards.
 *
 * The snap is the bare snap made for drawing things on: a 24.8 mm square block as thick as the board (6.8 mm, or 3.4
 * mm for the lite kind, which fits both boards), its front flush with the board's. Each side is a strip 0.7 mm thick,
 * free at the back and below a slit near the front, with a bump in its middle that springs past the throat. Something
 * to hold is drawn on the snap's front and combined with it. Boards and snaps have fixed measures; a board drawn
 * bigger gets more cells.
 */
/** The distance between the cells, and the board's thickness, full and lite. */
export const OPEN_GRID_PITCH = 28;
export const OPEN_GRID_FULL = 6.8;
export const OPEN_GRID_LITE = 4;
/** The snap's width and its thickness, full and lite: the lite snap is the full one less its back 3.2 mm. */
export const OPEN_GRID_SNAP_SIZE = 24.8;
export const OPEN_GRID_SNAP_FULL = 6.8;
export const OPEN_GRID_SNAP_LITE = 3.4;
/** How far the snap's bumps stand out of its sides, and its width across them: the shape's width and height. */
const OPEN_GRID_SNAP_BUMP = 0.4;
export const OPEN_GRID_SNAP_OUTER = OPEN_GRID_SNAP_SIZE + 2 * OPEN_GRID_SNAP_BUMP;
/** The most cells a board has across or up, so it stays within the editor's metre. */
export const MAX_OPEN_GRID_CELLS = 35;

/** One level of a cell's opening: half its width across and how far its 45° corner lies from the cell's centre (|x| + |y|). */
type OpenGridLevel = { at: number; half: number; corner: number };

/** The opening's levels from the front face (at = 0) back, as the published drawing gives them. */
const OPEN_GRID_FRONT: OpenGridLevel[] = [
  { at: 0, half: 12.9, corner: 22.103 },
  { at: 0.4, half: 12.5, corner: 21.537 },
  { at: 1.4, half: 12.5, corner: 20.123 },
  { at: 2.4, half: 13.2, corner: 20.123 },
];

/** The cut-off corners of the board and how deep the connector pockets reach into the edge, with their height. */
const OPEN_GRID_CORNER = 4.2;
const OPEN_GRID_POCKET_HEIGHT = 2.4;
/** The pockets' middle from the front: centred in the full board, 2.2 mm in the lite one. */
const OPEN_GRID_POCKET_MIDDLE = { full: 3.4, lite: 2.2 };
/** The lite board's screw holes: the countersink's width at the front, how deep it is straight, and the hole. */
export const OPEN_GRID_SCREW_HEAD = 7.2;
const OPEN_GRID_SCREW_HEAD_DEPTH = 1;
export const OPEN_GRID_SCREW_HOLE = 4.1;
/**
 * The connector (Discussion #2714) that joins two boards edge to edge: the pocket's own outline on both sides of the
 * seam, 0.1 mm smaller all round, and 0.1 mm thinner than the pocket above and below, so it fits the pockets of the
 * full and the lite board alike. Its round ends push past the humps at the pocket's mouth and click in behind them,
 * and the narrow neck in the seam holds the two boards together.
 */
export const OPEN_GRID_CONNECTOR_PLAY = 0.1;
/** Rounded to the micrometre, so that the part's fixed size reads 2.2 mm and not a hair less. */
const micrometres = (value: number) => Math.round(value * 1000) / 1000;
export const OPEN_GRID_CONNECTOR_THICKNESS = micrometres(OPEN_GRID_POCKET_HEIGHT - 2 * OPEN_GRID_CONNECTOR_PLAY);
/** How far the pocket reaches into the board, and its width at the straight sides behind the humps. */
const OPEN_GRID_POCKET_REACH = 5.1;
const OPEN_GRID_POCKET_WIDTH = 5.2;
/** The connector across the seam (both pockets' reach) and along the edge, each less the play. */
export const OPEN_GRID_CONNECTOR_LENGTH = micrometres(2 * (OPEN_GRID_POCKET_REACH - OPEN_GRID_CONNECTOR_PLAY));
export const OPEN_GRID_CONNECTOR_WIDTH = micrometres(OPEN_GRID_POCKET_WIDTH - 2 * OPEN_GRID_CONNECTOR_PLAY);

/** Whether a board or snap this thick is the lite kind. */
export function openGridIsLite(part: SkadisPart, depth?: number) {
  const full = part === "openGridSnap" ? OPEN_GRID_SNAP_FULL : OPEN_GRID_FULL;
  const lite = part === "openGridSnap" ? OPEN_GRID_SNAP_LITE : OPEN_GRID_LITE;
  return Number.isFinite(depth) && (depth as number) < (full + lite) / 2;
}

/** The thickness of a board or snap, full or lite, from the shape's depth. */
export function openGridThickness(part: SkadisPart, depth?: number) {
  const lite = openGridIsLite(part, depth);
  if (part === "openGridSnap") return lite ? OPEN_GRID_SNAP_LITE : OPEN_GRID_SNAP_FULL;
  return lite ? OPEN_GRID_LITE : OPEN_GRID_FULL;
}

/** How many whole cells a length holds, at least one and at most MAX_OPEN_GRID_CELLS. */
export function openGridCells(length: number) {
  return clamp(Math.round((Number.isFinite(length) ? length : OPEN_GRID_PITCH) / OPEN_GRID_PITCH), 1, MAX_OPEN_GRID_CELLS);
}

/*
 * The T-Clip (Discussion #2482): a loose clip that holds a part on a Nordic board without hooks, so the part prints
 * without supports and comes off again with a quarter turn. It follows the Skådis T-Clip System by Line Arc Line
 * (Printables model 256896, CC BY 4.0), and its flush kind the low-profile flush mount clips by tchoupshop (Printables
 * model 472294, CC BY-SA 4.0), a remix of it. Every measure below is taken from their published files, so clips and
 * seats made here fit the ones printed from there.
 *
 * The part gets a seat on its back: a disc 28.28 mm across and 5.4 mm thick that sits at the bottom of a round hole
 * through the part, its back on the board. A slot as long as the board's runs through the seat's back 2.3 mm, and a cone
 * opens from it to the front. The clip is flat, 4.8 mm thick: a foot that goes through both slots, a stem as long as the
 * board and the seat's slot are thick, a head that widens like the cone and sits in it, and on the standard clip a bar
 * to turn it by. Put in upright and turned a quarter, the foot lies across the board's slot behind it and the head
 * holds the seat against the front. The stem is 0.2 mm shorter than board and slot, so the clip pulls the seat tight.
 *
 * The foot's two ends are round across its thickness, so it turns behind the board. The stem has two opposite edges
 * rounded as far as they go, so it turns in the 5 mm slot one way and stops after the quarter turn. The flush clip has
 * no bar: its head ends inside the cone and is turned with pliers, so nothing stands out of the hole.
 *
 * The clip lies flat as it is printed: width (x) across the head, height (y) its thickness, depth (z) its length from
 * the foot (-z) to the head. Standard or flush is told by the width, like openGrid's full or lite by the depth, and the
 * board it is made for by the length. The seat stands as it hangs on the wall, its back (-z) on the board.
 */
/** The clip's thickness, as it lies on the plate. */
export const T_CLIP_THICKNESS = 4.8;
/** The standard clip's bar across, and the flush clip's head at its widest: the shape's width. */
export const T_CLIP_HEAD_WIDTH = 28.27;
export const T_CLIP_FLUSH_WIDTH = 19.95;
/** The foot: as long across as fits the 15 mm slot, 5 mm high, with a 1.5 mm chamfer on its outer edges. */
export const T_CLIP_FOOT_LENGTH = 14.8;
const T_CLIP_FOOT_HEIGHT = 5;
const T_CLIP_FOOT_CHAMFER = 1.5;
/** The stem's width, which passes the 5 mm slot, and the radius of its two rounded edges. */
export const T_CLIP_STEM_WIDTH = 5;
const T_CLIP_STEM_ROUND = 2.4;
/** How much shorter the stem is than the board and the seat's slot together, so the clip pulls the seat tight. */
const T_CLIP_PRELOAD = 0.2;
/** The head's width where it leaves the stem, how far it widens on the standard clip, and the bar above it. */
const T_CLIP_FLARE_WIDTH = 16.3;
const T_CLIP_FLARE_TOP = 21.3;
const T_CLIP_FLARE_HEIGHT = 3;
const T_CLIP_BAR_HEIGHT = 3.5;
const T_CLIP_BAR_ROUND = 1.5;
/** The flush head: it widens to its full width in 2.3 mm and ends 0.3 mm higher, inside the seat's cone. */
const T_CLIP_FLUSH_FLARE = 2.3;
const T_CLIP_FLUSH_HEAD = 2.6;
/** The seat: its diameter and thickness, the slot through its back and how deep that is, and the cone above it. */
export const T_CLIP_SEAT_DIAMETER = 28.28;
export { T_CLIP_SEAT_THICKNESS };
export const T_CLIP_SEAT_SLOT_WIDTH = 5.2;
export const T_CLIP_SEAT_SLOT_LENGTH = 15.2;
export const T_CLIP_SEAT_SLOT_DEPTH = 2.3;
const T_CLIP_SEAT_CONE_BOTTOM = 16.26;
const T_CLIP_SEAT_CONE_TOP = 21.3;
/** The hole a seat sits in, through the part: as wide as the seat, so the standard clip's bar turns in it. */
export const T_CLIP_SEAT_HOLE = T_CLIP_SEAT_DIAMETER;
/**
 * The wall a seat that cuts its own hole sits in (Discussion #2482): how thick the part is there, from the seat's back
 * to the part's front, and so how far the hole reaches. Never less than the seat itself.
 */
export const DEFAULT_T_CLIP_SEAT_WALL = 10;
export { MAX_T_CLIP_SEAT_WALL };
/** How far the cutting hole reaches past the wall's front, so it does not end in the front face itself. */
const T_CLIP_SEAT_HOLE_OVERRUN = 0.2;

export function normalizeTClipSeatWall(value?: number) {
  if (!Number.isFinite(value)) return DEFAULT_T_CLIP_SEAT_WALL;
  return Math.min(MAX_T_CLIP_SEAT_WALL, Math.max(T_CLIP_SEAT_THICKNESS, value as number));
}

/** Whether a T-Clip this wide is the flush kind: nearer its width than the standard's. */
export function tClipIsFlush(width?: number) {
  return Number.isFinite(width) && (width as number) < (T_CLIP_HEAD_WIDTH + T_CLIP_FLUSH_WIDTH) / 2;
}

/** The head above the stem: the cone part and the standard clip's bar, or the flush head. */
function tClipHeadLength(flush: boolean) {
  return flush ? T_CLIP_FLUSH_HEAD : T_CLIP_FLARE_HEIGHT + T_CLIP_BAR_HEIGHT;
}

/** The stem's length for a board this thick: the board and the seat's slot, less the pull. */
export function tClipStemLength(board: number) {
  return board + T_CLIP_SEAT_SLOT_DEPTH - T_CLIP_PRELOAD;
}

/** The clip's whole length, foot to head, for a board this thick: the shape's depth. */
export function tClipLength(flush: boolean, board: number) {
  return T_CLIP_FOOT_HEIGHT + tClipStemLength(normalizeSkadisBoard(board)) + tClipHeadLength(flush);
}

/**
 * The board a clip this long is made for, held to the boards the Nordic Board takes (3 to 10 mm). An unpainted IKEA
 * board is about 5 mm thick and gives the 18.6 mm standard clip; a painted one is about 5.4 mm.
 */
export function tClipBoard(flush: boolean, depth?: number) {
  if (!Number.isFinite(depth)) return DEFAULT_SKADIS_BOARD;
  // Rounded to a millionth of a mm, so the length worked out from this board gives the same board again: without it
  // the sums drift by the last binary digit and a saved clip's depth changes each time it is read.
  const board = (depth as number) - T_CLIP_FOOT_HEIGHT - tClipHeadLength(flush) - T_CLIP_SEAT_SLOT_DEPTH + T_CLIP_PRELOAD;
  return normalizeSkadisBoard(Math.round(board * 1e6) / 1e6);
}

/**
 * Half the clip's outline in its own plane, as (half width, height from the foot's bottom), from the foot's middle
 * round to the head's: the chamfered foot, the stem, and the head widening like the seat's cone, with the standard
 * clip's bar and its round top corners.
 */
export function tClipHalfOutline(flush: boolean, board: number): Ring {
  const foot = T_CLIP_FOOT_LENGTH / 2;
  const stemTop = T_CLIP_FOOT_HEIGHT + tClipStemLength(normalizeSkadisBoard(board));
  const half: Ring = [
    [foot - T_CLIP_FOOT_CHAMFER, 0],
    [foot, T_CLIP_FOOT_CHAMFER],
    [foot, T_CLIP_FOOT_HEIGHT],
    [T_CLIP_STEM_WIDTH / 2, T_CLIP_FOOT_HEIGHT],
    [T_CLIP_STEM_WIDTH / 2, stemTop],
    [T_CLIP_FLARE_WIDTH / 2, stemTop],
  ];
  if (flush) {
    half.push([T_CLIP_FLUSH_WIDTH / 2, stemTop + T_CLIP_FLUSH_FLARE], [T_CLIP_FLUSH_WIDTH / 2, stemTop + T_CLIP_FLUSH_HEAD]);
    return half;
  }
  const barBottom = stemTop + T_CLIP_FLARE_HEIGHT;
  const top = barBottom + T_CLIP_BAR_HEIGHT;
  const bar = T_CLIP_HEAD_WIDTH / 2;
  half.push([T_CLIP_FLARE_TOP / 2, barBottom], [bar, barBottom]);
  const steps = 8;
  for (let step = 0; step <= steps; step += 1) {
    const angle = (step / steps) * (Math.PI / 2);
    half.push([bar - T_CLIP_BAR_ROUND + T_CLIP_BAR_ROUND * Math.cos(angle), top - T_CLIP_BAR_ROUND + T_CLIP_BAR_ROUND * Math.sin(angle)]);
  }
  return half;
}

/** The opening's levels through the whole board: the front's, and for the full board the same again from the back. */
export function openGridLevels(lite: boolean): OpenGridLevel[] {
  const thickness = lite ? OPEN_GRID_LITE : OPEN_GRID_FULL;
  const front = OPEN_GRID_FRONT;
  if (lite) return [...front, { ...front[front.length - 1], at: thickness }];
  return [...front, ...front.slice().reverse().map((level) => ({ ...level, at: thickness - level.at }))];
}

/** The rib crossings next to each corner that take a screw on the lite board, as (column, row) of the cell corner. */
export function openGridScrewNodes(columns: number, rows: number) {
  if (columns < 2 || rows < 2) return [];
  const found = new Map<string, { column: number; row: number }>();
  for (const column of [1, columns - 1]) for (const row of [1, rows - 1]) found.set(`${column}:${row}`, { column, row });
  return [...found.values()];
}

/**
 * Half a connector pocket, as (u into the board, v along the edge from its middle) with v >= 0, from outside the edge
 * inwards: the mouth 5.13 mm wide with rounded corners, a round hump either side that narrows it to 4.64 mm, a 5.2 mm
 * wide slot behind it and a round end 5.1 mm into the board. The arcs are the published ones: 0.25 mm at the mouth,
 * 2.795 mm round a centre on the edge 5.1 mm from the pocket's middle, and 0.5 mm into the straight side.
 */
export function openGridPocketHalf(steps = 8): Ring {
  const mouth = { u: 0.25, v: 2.5672, r: 0.25 };
  const hump = { u: 0, v: 5.1, r: 2.795084972 };
  const fillet = { u: 1.3629, v: 2.1, r: 0.5 };
  // The straight side, 2.6 mm from the middle, runs from the fillet to the round end.
  const end = { u: 2.5, r: 2.6 };
  const angle = (from: { u: number; v: number }, to: { u: number; v: number }) => Math.atan2(to.v - from.v, to.u - from.u);
  const arc = (centre: { u: number; v: number; r: number }, a0: number, a1: number, n = steps): Ring =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + ((a1 - a0) * i) / n;
      return [centre.u + centre.r * Math.cos(a), centre.v + centre.r * Math.sin(a)] as [number, number];
    });
  // The mouth's arc touches the hump's from inside, the fillet's from outside.
  const toMouth = angle(hump, mouth);
  const toFillet = angle(hump, fillet);
  const ring: Ring = [[-1, mouth.v], [0, mouth.v]];
  ring.push(...arc(mouth, Math.PI, toMouth + 2 * Math.PI).slice(1));
  ring.push(...arc(hump, toMouth, toFillet).slice(1));
  ring.push(...arc(fillet, toFillet + Math.PI, Math.PI / 2).slice(1));
  ring.push(...arc({ u: end.u, v: 0, r: end.r }, Math.PI / 2, 0, steps * 2));
  ring[ring.length - 1] = [end.u + end.r, 0];
  return ring;
}

/** The whole pocket's outline in (u, v), both halves, counter-clockwise. */
export function openGridPocketRing(steps = 8): Ring {
  const half = openGridPocketHalf(steps);
  const lower = half.slice(0, -1).reverse().map(([u, v]): [number, number] => [u, -v]);
  return counterClockwise([...half, ...lower]);
}

/*
 * The bin's label holder: a pocket on its front, open at the top, for a label slid in from above. Two rails stand
 * beside the label with a lip each that reaches over its edge, and a stop below carries it. The bin is printed standing
 * as it hangs, so rails and lips grow straight up on the stop, and the stop's underside slopes at 45° to the front
 * wall: no flat overhang anywhere. The pocket stands within the bin's depth; the bin's front wall moves back by as much.
 * The label's top lies at the rim. A label part (skadisPart "label") of the same width and height fits it.
 */
export const DEFAULT_SKADIS_LABEL_HEIGHT = 15;
export const DEFAULT_SKADIS_LABEL_THICKNESS = 1;
/** The play round the label in its pocket: beside it, above it and in front of it. */
export const SKADIS_LABEL_PLAY = 0.4;
/** The rail beside the label, the lip over its edge and how thick the lip is; the stop below it. */
export const SKADIS_LABEL_RAIL = 1.6;
export const SKADIS_LABEL_LIP = 2;
const LABEL_LIP_THICKNESS = 1.2;
const LABEL_STOP = 2;
/** The room between the rails and the bin's rounded front corners. */
const LABEL_MARGIN = 1;

type SkadisLabelOptions = Pick<WorkplaneShape, "width" | "height"> & Partial<Pick<WorkplaneShape, "skadisWall" | "skadisCornerRadius" | "skadisLabelWidth" | "skadisLabelHeight" | "skadisLabelThickness">>;

/**
 * The label and its pocket on a bin of this size: the label as wide as the flat front takes between the rounded
 * corners unless set narrower, 15 mm high unless set, held to the bin's height; `possible` is false on a bin too small
 * for any.
 */
export function skadisLabelPlan(options: SkadisLabelOptions) {
  const wall = normalizeSkadisWall(options.skadisWall);
  const corner = normalizeSkadisCornerRadius(options.skadisCornerRadius);
  const thickness = clamp(Number.isFinite(options.skadisLabelThickness) ? (options.skadisLabelThickness as number) : DEFAULT_SKADIS_LABEL_THICKNESS, MIN_SKADIS_LABEL_THICKNESS, MAX_SKADIS_LABEL_THICKNESS);
  const slot = thickness + SKADIS_LABEL_PLAY;
  const reach = slot + LABEL_LIP_THICKNESS;
  const maxWidth = Math.min(MAX_SKADIS_LABEL, options.width - 2 * Math.max(corner, wall) - 2 * LABEL_MARGIN - 2 * SKADIS_LABEL_PLAY - 2 * SKADIS_LABEL_RAIL);
  const maxHeight = Math.min(MAX_SKADIS_LABEL, options.height - SKADIS_LABEL_PLAY - LABEL_STOP - reach);
  const possible = maxWidth >= MIN_SKADIS_LABEL && maxHeight >= MIN_SKADIS_LABEL;
  const width = clamp(Number.isFinite(options.skadisLabelWidth) ? (options.skadisLabelWidth as number) : maxWidth, MIN_SKADIS_LABEL, Math.max(MIN_SKADIS_LABEL, maxWidth));
  const height = clamp(Number.isFinite(options.skadisLabelHeight) ? (options.skadisLabelHeight as number) : DEFAULT_SKADIS_LABEL_HEIGHT, MIN_SKADIS_LABEL, Math.max(MIN_SKADIS_LABEL, maxHeight));
  return { possible, width, height, thickness, slot, reach, maxWidth: Math.max(MIN_SKADIS_LABEL, maxWidth), maxHeight: Math.max(MIN_SKADIS_LABEL, maxHeight) };
}

/** Whether the bin has a label holder: switched on and room for one. */
export function skadisHasLabel(options: Pick<SkadisGeometryOptions, "skadisPart" | "skadisLabel" | "width" | "height" | "skadisWall" | "skadisCornerRadius" | "skadisLabelWidth" | "skadisLabelHeight" | "skadisLabelThickness">) {
  return normalizeSkadisPart(options.skadisPart) === "bin" && options.skadisLabel === true && skadisLabelPlan(options).possible;
}

/*
 * Grip notches: a U-shaped cut down from the rim with a round bottom, in the middle of the left, front or right wall
 * of a bin or cup, to reach in for paper or small parts. A cut from the top, so it prints without support. The front
 * of a bin with a label holder has none: the pocket is there. A bin whose compartments have widths of their own has one
 * in front of each.
 */
export const DEFAULT_SKADIS_NOTCH_WIDTH = 20;
export const DEFAULT_SKADIS_NOTCH_DEPTH = 15;

export function normalizeSkadisNotchWidth(value?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SKADIS_NOTCH_WIDTH, MIN_SKADIS_NOTCH_WIDTH, MAX_SKADIS_NOTCH_WIDTH);
}

export function normalizeSkadisNotchDepth(value?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SKADIS_NOTCH_DEPTH, MIN_SKADIS_NOTCH_DEPTH, MAX_SKADIS_NOTCH_DEPTH);
}

export type SkadisNotch = {
  side: "left" | "front" | "right";
  /** Its width and how deep it reaches down from the rim, held to the wall; the round bottom's radius. */
  width: number;
  depth: number;
  radius: number;
  /** Its middle along the wall: z for the left and right wall, x for the front. */
  centre: number;
};

/** The notches a bin or cup of these settings gets, each held to its wall and to above the floor. */
export function skadisNotches(options: SkadisGeometryOptions): SkadisNotch[] {
  const plan = skadisPartPlan(options);
  if (plan.part !== "bin" && plan.part !== "cup") return [];
  const { width, height, wall, back, holder, plateBack, corner, floor } = plan;
  const sized = skadisRaised(options, plan);
  const label = skadisHasLabel(sized);
  const reach = label ? skadisLabelPlan(sized).reach : 0;
  const deepest = Math.min(normalizeSkadisNotchDepth(options.skadisNotchDepth), height - Math.max(floor, 0) - 1);
  if (deepest < MIN_SKADIS_NOTCH_DEPTH) return [];
  const notches: SkadisNotch[] = [];
  const add = (side: SkadisNotch["side"], room: number, centre: number) => {
    if (room < MIN_SKADIS_NOTCH_WIDTH) return;
    const notchWidth = Math.min(normalizeSkadisNotchWidth(options.skadisNotchWidth), room);
    notches.push({ side, width: notchWidth, depth: deepest, radius: Math.min(notchWidth / 2, deepest), centre });
  };
  if (plan.part === "bin") {
    const front = plan.front - reach;
    if (width - 2 * wall < 0.5 || front - plateBack - back - wall < 0.5) return [];
    // The sides between the back wall and the rounded front corner; the front between its two corners.
    const sideFrom = plateBack + back + 1;
    const sideTo = front - Math.max(corner, wall) - 1;
    for (const side of ["left", "right"] as const) if (options[side === "left" ? "skadisNotchLeft" : "skadisNotchRight"] === true) add(side, sideTo - sideFrom, (sideFrom + sideTo) / 2);
    if (options.skadisNotchFront === true && !label) {
      const flat = width / 2 - Math.max(corner, wall) - 1;
      const dividers = skadisCompartmentShares(options) ? skadisDividerPlan(options) : null;
      if (!dividers) add("front", 2 * flat, 0);
      // Compartments with widths of their own are boxes side by side (Discussion #3303): each has its own notch, in its
      // middle, or as near to it as a rounded front corner lets one this wide be; one too narrow for a notch has none.
      let left = dividers?.x0 ?? 0;
      for (const each of dividers?.compartmentWidths ?? []) {
        const from = Math.max(left + 1, -flat);
        const to = Math.min(left + each - 1, flat);
        const half = Math.min(normalizeSkadisNotchWidth(options.skadisNotchWidth), to - from) / 2;
        add("front", to - from, clamp(left + each / 2, from + half, Math.max(from + half, to - half)));
        left += each + dividers!.thickness;
      }
    }
    return notches;
  }
  if (width / 2 - wall < 0.25 || holder / 2 - wall < 0.25) return [];
  // The cup's sides in front of its back, its front less than two thirds of its width.
  const middle = plateBack + holder / 2;
  for (const side of ["left", "right"] as const) if (options[side === "left" ? "skadisNotchLeft" : "skadisNotchRight"] === true) add(side, holder - 2 * back - 2, middle);
  if (options.skadisNotchFront === true) add("front", Math.min(width - 2 * wall - 2, (width * 2) / 3), 0);
  return notches;
}

/*
 * The bin's dividers (Discussion #2751): walls on its floor, evenly spaced, as the Hollow tool puts into a hollowed box.
 * "Across" ones stand from the back to the front and part the width, "along" ones from side to side and part the depth.
 * The across ones stand unevenly where the compartments have widths of their own (Discussion #3303).
 * They follow the bin's inside, its rounded front corners and a label holder's pocket too, and end in its walls. As a
 * loose insert they stand on a thin plate of their own inside a thin wall, 0.25 mm smaller all round than the bin's
 * inside, as the Hollow tool's insert is, and lie in the bin as one more body that Separate parts lays out for printing.
 */
export const DEFAULT_SKADIS_DIVIDER_THICKNESS = 1.2;
/** The loose insert's plate under its dividers and its play to the bin's wall, in mm, as the Hollow tool's insert has. */
export const SKADIS_INSERT_PLATE = 0.8;
export const SKADIS_INSERT_PLAY = 0.25;
/**
 * How far above the bin's floor the insert lies, in mm: a hair, so that it does not touch the floor. Lying on it, the
 * two bodies shared corners and came out as one part, which Separate parts could not take apart.
 */
export const SKADIS_INSERT_LIFT = 0.01;

export function normalizeSkadisDividers(value?: number) {
  return Number.isFinite(value) ? clamp(Math.round(value as number), 0, MAX_SKADIS_DIVIDERS) : 0;
}

export function normalizeSkadisDividerThickness(value?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SKADIS_DIVIDER_THICKNESS, MIN_SKADIS_DIVIDER_THICKNESS, MAX_SKADIS_DIVIDER_THICKNESS);
}

/**
 * The compartment widths a box of these settings goes by (skadisCompartmentWidths, Discussion #3303), as numbers from
 * left to right, or null when its dividers across stand evenly: without widths, or when there are not as many of them as
 * compartments, as after the number of dividers was changed elsewhere.
 */
export function skadisCompartmentShares(options: Partial<Pick<WorkplaneShape, "skadisPart" | "skadisDividersX" | "skadisCompartmentWidths">>): number[] | null {
  if (normalizeSkadisPart(options.skadisPart) !== "bin") return null;
  const shares = normalizeSkadisCompartmentWidths(options.skadisCompartmentWidths)?.split(" ").map(Number);
  return shares && shares.length === normalizeSkadisDividers(options.skadisDividersX) + 1 ? shares : null;
}

/** The settings that give a box these compartment widths: the dividers across follow them. None leaves the dividers evenly spaced. */
export function skadisCompartmentWidthsPatch(widths: string | undefined): Pick<WorkplaneShape, "skadisCompartmentWidths"> & Partial<Pick<WorkplaneShape, "skadisDividersX">> {
  return widths ? { skadisCompartmentWidths: widths, skadisDividersX: widths.split(" ").length - 1 } : { skadisCompartmentWidths: undefined };
}

/**
 * The widths as a request sets them (create_shape, update_object): a text that is no widths is refused, so a typing error
 * does not quietly leave the compartments even, and so is a single number; "" takes them away, and a part other than the
 * box keeps none.
 */
export function skadisCompartmentWidthsSetting(value: unknown, part?: string | null): string | undefined {
  const widths = normalizeSkadisCompartmentWidths(value);
  if (widths === null || (widths === undefined && typeof value === "string" && value.trim())) throw new Error(`skadisCompartmentWidths must be 2 to ${MAX_SKADIS_DIVIDERS + 1} numbers above 0 and up to ${MAX_SKADIS_COMPARTMENT_SHARE} split by spaces, one for each compartment from left to right, or "" for even ones`);
  return normalizeSkadisPart(part) === "bin" ? widths : undefined;
}

type SkadisDividerOptions = Pick<SkadisGeometryOptions, "width" | "height" | "depth" | "skadisPart" | "skadisWall" | "skadisFloor" | "skadisCornerRadius" | "skadisClearance" | "skadisSnapLock" | "skadisLabel" | "skadisLabelWidth" | "skadisLabelHeight" | "skadisLabelThickness" | "skadisDividersX" | "skadisDividersZ" | "skadisDividerThickness" | "skadisDividerHeight" | "skadisDividerInsert" | "skadisCompartmentWidths">;

export type SkadisDividerPlan = {
  /** The room the dividers stand in, in the floor plane: x across, z from the back to the front, and its rounded front corners. */
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  corner: number;
  /** Where the dividers stand: their middles in x (across) and in z (along). */
  xs: number[];
  zs: number[];
  thickness: number;
  /** From the floor (or the insert's plate) up to the dividers' top. */
  bottom: number;
  top: number;
  /** As a loose insert: the insert's own outline (its outer wall), its plate and its wall's thickness. */
  insert: { x0: number; x1: number; z0: number; z1: number; corner: number; plate: number; wall: number } | null;
  /** How many compartments the bin has, and the size of one in x and z. */
  compartments: number;
  compartmentWidth: number;
  compartmentDepth: number;
  /** The clear width of every compartment across, from left to right: all the same unless widths are set. */
  compartmentWidths: number[];
};

/** The dividers a bin of these settings gets, or null when it has none or no room for them. */
export function skadisDividerPlan(options: SkadisDividerOptions): SkadisDividerPlan | null {
  const plan = skadisPartPlan(options as SkadisGeometryOptions);
  if (plan.part !== "bin") return null;
  const nx = normalizeSkadisDividers(options.skadisDividersX);
  const nz = normalizeSkadisDividers(options.skadisDividersZ);
  if (nx === 0 && nz === 0) return null;
  const { width, height, wall, back, plateBack, corner } = plan;
  const floor = Math.max(plan.floor, 0);
  const sized = skadisRaised(options, plan);
  const face = plan.front - (skadisHasLabel(sized) ? skadisLabelPlan(sized).reach : 0);
  const thickness = normalizeSkadisDividerThickness(options.skadisDividerThickness);
  let x0 = -width / 2 + wall;
  let x1 = width / 2 - wall;
  let z0 = plateBack + back;
  let z1 = face - wall;
  let inner = Math.max(0, corner - wall);
  let bottom = floor;
  let insert: SkadisDividerPlan["insert"] = null;
  if (options.skadisDividerInsert === true) {
    // The insert's outer wall 0.25 mm inside the bin's, as thick as a divider, on its plate on the bin's floor.
    const outline = { x0: x0 + SKADIS_INSERT_PLAY, x1: x1 - SKADIS_INSERT_PLAY, z0: z0 + SKADIS_INSERT_PLAY, z1: z1 - SKADIS_INSERT_PLAY, corner: Math.max(0, inner - SKADIS_INSERT_PLAY), plate: SKADIS_INSERT_PLATE, wall: thickness };
    insert = outline;
    x0 = outline.x0 + thickness;
    x1 = outline.x1 - thickness;
    z0 = outline.z0 + thickness;
    z1 = outline.z1 - thickness;
    inner = Math.max(0, outline.corner - thickness);
    bottom = floor + SKADIS_INSERT_LIFT + SKADIS_INSERT_PLATE;
  }
  const roomX = x1 - x0;
  const roomZ = z1 - z0;
  // Every compartment keeps at least a millimetre between its dividers, and the dividers stand at least their least height.
  if (roomX - nx * thickness < nx + 1 || roomZ - nz * thickness < nz + 1) return null;
  const lowest = MIN_SKADIS_DIVIDER_HEIGHT + (insert ? SKADIS_INSERT_PLATE : 0);
  const highest = height - floor;
  if (highest < lowest) return null;
  const given = Number.isFinite(options.skadisDividerHeight) ? (options.skadisDividerHeight as number) : highest;
  const top = floor + clamp(given, lowest, highest);
  // Compartments with widths of their own share out what the dividers leave; each still keeps its millimetre.
  const shares = skadisCompartmentShares(options);
  const total = shares?.reduce((sum, share) => sum + share, 0) ?? 0;
  const widths = Array.from({ length: nx + 1 }, (_, index) => (shares ? (shares[index] / total) * (roomX - nx * thickness) : (roomX - nx * thickness) / (nx + 1)));
  if (widths.some((each) => each < 1 - 1e-9)) return null;
  const spread = (from: number, to: number, count: number) => Array.from({ length: count }, (_, index) => from + ((index + 1) * (to - from)) / (count + 1));
  return {
    x0,
    x1,
    z0,
    z1,
    corner: inner,
    xs: shares ? widths.slice(0, -1).map((_, index) => x0 + widths.slice(0, index + 1).reduce((sum, each) => sum + each, 0) + (index + 0.5) * thickness) : spread(x0, x1, nx),
    zs: spread(z0, z1, nz),
    thickness,
    bottom,
    top,
    insert,
    compartments: (nx + 1) * (nz + 1),
    compartmentWidth: (roomX - nx * thickness) / (nx + 1),
    compartmentDepth: (roomZ - nz * thickness) / (nz + 1),
    compartmentWidths: widths,
  };
}

/** The dividers' plain boxes, reaching into the walls round them; cut to the room's rounded outline where Manifold builds them. */
function skadisDividerBoxes(dividers: SkadisDividerPlan, reach: number): SkadisBox[] {
  const half = dividers.thickness / 2;
  const { x0, x1, z0, z1, bottom, top } = dividers;
  return [
    ...dividers.xs.map((x) => ({ x0: x - half, x1: x + half, y0: bottom - 0.01, y1: top, z0: z0 - reach, z1: z1 + reach })),
    ...dividers.zs.map((z) => ({ x0: x0 - reach, x1: x1 + reach, y0: bottom - 0.01, y1: top, z0: z - half, z1: z + half })),
  ];
}

type Ring = Array<[number, number]>;

/** A rectangle with rounded corners, counter-clockwise; `radii` for the corners at (x0,y0), (x1,y0), (x1,y1), (x0,y1). */
function roundedRectangle(x0: number, y0: number, x1: number, y1: number, radii: [number, number, number, number]): Ring {
  const most = Math.max(0, Math.min(x1 - x0, y1 - y0) / 2 - 1e-3);
  const [a, b, c, d] = radii.map((radius) => clamp(radius, 0, most));
  const ring: Ring = [];
  const arc = (cx: number, cy: number, radius: number, from: number) => {
    if (radius <= 1e-6) {
      ring.push([cx, cy]);
      return;
    }
    const steps = Math.max(4, Math.min(24, Math.ceil(radius * 1.5)));
    for (let step = 0; step <= steps; step += 1) {
      const angle = from + (step / steps) * (Math.PI / 2);
      ring.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
    }
  };
  arc(x0 + a, y0 + a, a, Math.PI);
  arc(x1 - b, y0 + b, b, -Math.PI / 2);
  arc(x1 - c, y1 - c, c, 0);
  arc(x0 + d, y1 - d, d, Math.PI / 2);
  return ring;
}

/** The part of a convex ring at or above y = `from`. */
function ringFrom(ring: Ring, from: number): Ring {
  const kept: Ring = [];
  ring.forEach(([x, y], index) => {
    const [nx, ny] = ring[(index + 1) % ring.length];
    if (y >= from) kept.push([x, y]);
    if ((y > from && ny < from) || (y < from && ny > from)) kept.push([x + ((nx - x) * (from - y)) / (ny - y), from]);
  });
  return kept;
}

/** An ellipse round (cx, cy), counter-clockwise. */
function ellipse(cx: number, cy: number, rx: number, ry: number, steps = 96): Ring {
  return Array.from({ length: steps }, (_, step) => {
    const angle = (step / steps) * Math.PI * 2;
    return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)] as [number, number];
  });
}

type Solid = ReturnType<ManifoldToplevel["Manifold"]["cube"]>;
type Section = InstanceType<ManifoldToplevel["CrossSection"]>;

/**
 * Whether the part has no hooks on its back: the board, the label, the slot back and its peg, openGrid's parts, the
 * T-Clip with its seat, the two joiners, and the snap peg, whose nose and spring are its own.
 */
export function skadisPartWithoutHooks(part?: string | null) {
  const value = normalizeSkadisPart(part);
  return value === "board" || value === "label" || value === "rail" || value === "railPeg" || value === "openGrid" || value === "openGridSnap" || value === "openGridConnector" || value === "tClip" || value === "tClipSeat" || value === "joiner" || value === "edgeJoiner" || value === "snapPeg";
}

/**
 * The size a part's geometry sets alone, whatever the shape asks for, or null when the shape's own size counts: the
 * slot peg's one size, the openGrid snap's (full or lite by its depth), the openGrid board in whole cells, the T-Clip's
 * (standard or flush by its width, its length by the board it is for), the seat's one size, and the snap peg's by its
 * arm, its board and the room.
 */
export function skadisFixedSize(shape: Pick<WorkplaneShape, "skadisPart" | "width" | "height"> & { depth?: number } & SnapPegOptions) {
  const part = normalizeSkadisPart(shape.skadisPart);
  if (part === "railPeg") return { width: SKADIS_RAIL_PEG_DIAMETER, height: SKADIS_RAIL_PEG_HEIGHT, depth: SKADIS_RAIL_PEG_DIAMETER };
  if (part === "openGridSnap") return { width: OPEN_GRID_SNAP_OUTER, height: OPEN_GRID_SNAP_OUTER, depth: openGridThickness(part, shape.depth) };
  if (part === "openGridConnector") return { width: OPEN_GRID_CONNECTOR_LENGTH, height: OPEN_GRID_CONNECTOR_THICKNESS, depth: OPEN_GRID_CONNECTOR_WIDTH };
  if (part === "openGrid") return { width: openGridCells(shape.width) * OPEN_GRID_PITCH, height: openGridCells(shape.height) * OPEN_GRID_PITCH, depth: openGridThickness(part, shape.depth) };
  if (part === "tClip") {
    const flush = tClipIsFlush(shape.width);
    return { width: flush ? T_CLIP_FLUSH_WIDTH : T_CLIP_HEAD_WIDTH, height: T_CLIP_THICKNESS, depth: tClipLength(flush, tClipBoard(flush, shape.depth)) };
  }
  if (part === "tClipSeat") return { width: T_CLIP_SEAT_DIAMETER, height: T_CLIP_SEAT_DIAMETER, depth: T_CLIP_SEAT_THICKNESS };
  if (part === "snapPeg") return snapPegSize(shape);
  return null;
}

/**
 * With the snap lock, the settings with the size the part is raised to: whether a label holder fits goes by that size, as
 * in the plan's depth, also when the shape has not been raised yet. Without the lock they stay as they are.
 */
function skadisRaised<T extends Partial<Pick<WorkplaneShape, "width" | "height">>>(options: T, plan: { snapLock: boolean; width: number; height: number }): T {
  return plan.snapLock ? { ...options, width: plan.width, height: plan.height } : options;
}

/** The parts' fields, held inside their ranges, and where their back lies. */
function skadisPartPlan(options: SkadisGeometryOptions) {
  const part = normalizeSkadisPart(options.skadisPart);
  const wall = normalizeSkadisWall(options.skadisWall);
  const snapLock = skadisHasSnapLock(options);
  const minimum = skadisMinimumSize(part, wall, snapLock);
  const rawWidth = Number.isFinite(options.width) ? options.width : minimum.width;
  const rawHeight = Number.isFinite(options.height) ? options.height : minimum.height;
  // A depth left out (or not a number) stays left out: the openGrid parts, the T-clip and the rail take their own default then.
  const givenDepth = typeof options.depth === "number" && Number.isFinite(options.depth) ? options.depth : undefined;
  const rawDepth = givenDepth ?? 0;
  // The peg and the openGrid parts have their own sizes; the slot back grows from its least.
  const fixed = skadisFixedSize({ ...options, skadisPart: part, width: rawWidth, height: rawHeight, depth: givenDepth });
  const width = fixed ? fixed.width : Math.max(minimum.width, rawWidth);
  const height = fixed ? fixed.height : Math.max(minimum.height, rawHeight);
  const gap = normalizeSkadisClearance(options.skadisClearance);
  const floor = Math.min(normalizeSkadisFloor(options.skadisFloor, part), Math.max(0, height - 1));
  let corner = normalizeSkadisCornerRadius(options.skadisCornerRadius);
  let holder = skadisHolderDepth(rawDepth, gap);
  if (snapLock && part === "bin") {
    // A label holder moves the bin's front wall back; the tongue, its room and the skin before it still fit behind it.
    const sized = { ...options, width, height };
    const reach = skadisHasLabel(sized) ? skadisLabelPlan(sized).reach : 0;
    holder = Math.max(holder, MIN_SKADIS_SNAP_PLATE + reach);
    // The front corners of a shallow bin (held to half its depth) end before that back, or they would thin the skin.
    corner = Math.min(corner, Math.max(holder - reach - MIN_SKADIS_SNAP_PLATE, (holder - reach) / 2 >= MIN_SKADIS_SNAP_PLATE ? corner : 0));
  }
  // The board is as deep as it is built, the board and the bosses behind it: without screw holes (no bosses) or past
  // the bosses' greatest length its depth was the box's, and the board stood off its middle, turning and mirroring
  // round the wrong point (Antigravity round 34). With screw holes inside the bosses' reach it is the same as before.
  const depth = part === "board" && options.skadisBoardHooks === true ? skadisBoardHookedDepth({ ...options, width, height })
    : part === "board" ? normalizeSkadisBoard(options.skadisBoard) + skadisSpacer({ depth: Math.max(normalizeSkadisBoard(options.skadisBoard), rawDepth), skadisBoard: options.skadisBoard, skadisScrewHoles: options.skadisScrewHoles })
    : part === "joiner" ? Math.max(normalizeSkadisBoard(options.skadisBoard) + MIN_SKADIS_JOINER_PLATE, rawDepth)
    : part === "edgeJoiner" ? skadisEdgeJoinerDepth(skadisEdgeJoinerPlate(rawDepth, options.skadisBoard, gap), options.skadisBoard, gap)
    : part === "label" ? Math.max(MIN_SKADIS_LABEL, rawDepth)
      : part === "rail" ? normalizeSkadisRailDepth(givenDepth)
        : fixed ? fixed.depth
          : holder + skadisHookDepth(gap);
  const front = depth / 2;
  // Only the parts with hooks round them; the board, the label and the slot back with its peg keep their edges.
  const hooked = !skadisPartWithoutHooks(part);
  const fillet = hooked ? normalizeSkadisFillet(options.skadisFillet, gap) : 0;
  const round = hooked ? normalizeSkadisRound(options.skadisRound, gap) : 0;
  // The back that carries the hooks: the bin's back wall or the cup's plate, thick enough for the snap lock's tongues.
  const thickest = Math.max(wall, part === "cup" ? 3 : 0, snapLock ? MIN_SKADIS_SNAP_PLATE : 0);
  // A cup with walls thicker than it is deep ends at its front: its back stood out there past the shape's own box.
  const back = part === "cup" ? Math.min(thickest, holder) : thickest;
  const backWidth = part === "cup" ? skadisCupPlateWidth(width, gap, snapLock) : width;
  return { part, wall, width, height, gap, floor, corner, holder, depth, front, plateBack: front - holder, back, backWidth, snapLock, fillet, round };
}

/**
 * The box a parametric Wall-System part is built in: its width and height held to the part's least size, as the mesh
 * is (skadisPartPlan), and its depth too for the parts whose depth the plan sets. The board keeps the depth it was
 * given, which sets its bosses' length when screw holes are turned on again, unless it has hooks on its back, which have
 * one length (skadisBoardHooks). canonicalizeShape keeps the shape's box
 * to it, so a part scaled below its least size turns and mirrors round its mesh's middle (Antigravity round 34).
 */
export function skadisBoxSize(shape: SkadisGeometryOptions): { width: number; height: number; depth: number } {
  const plan = skadisPartPlan(shape);
  const rawDepth = typeof shape.depth === "number" && Number.isFinite(shape.depth) ? shape.depth : 0;
  const depth = plan.part === "board" && shape.skadisBoardHooks !== true ? Math.max(normalizeSkadisBoard(shape.skadisBoard), rawDepth) : plan.depth;
  return { width: plan.width, height: plan.height, depth };
}

/** The bin, cup or board drawn plain from boxes, while Manifold is not there yet. */
function skadisPlainBoxes(options: SkadisGeometryOptions): SkadisBox[] {
  const plan = skadisPartPlan(options);
  const { width, height, wall, back, front, plateBack } = plan;
  if (plan.part === "board") {
    const board = normalizeSkadisBoard(options.skadisBoard);
    return [{ x0: -width / 2, x1: width / 2, y0: 0, y1: height, z0: front - board, z1: front }, ...boardHookBoxes(skadisBoardHookPlaces({ ...options, width, height }), front - board, plan.gap).boxes];
  }
  if (plan.part === "openGridConnector") return [{ x0: -width / 2, x1: width / 2, y0: 0, y1: height, z0: -OPEN_GRID_POCKET_WIDTH / 2 + OPEN_GRID_CONNECTOR_PLAY, z1: OPEN_GRID_POCKET_WIDTH / 2 - OPEN_GRID_CONNECTOR_PLAY }];
  if (plan.part === "label" || plan.part === "rail" || plan.part === "openGrid" || plan.part === "openGridSnap" || plan.part === "tClipSeat") return [{ x0: -width / 2, x1: width / 2, y0: 0, y1: height, z0: -front, z1: front }];
  if (plan.part === "tClip") return tClipPlainBoxes(tClipIsFlush(width), plan.depth);
  if (plan.part === "joiner") return skadisJoinerPlainBoxes(width, height, plan.depth, normalizeSkadisBoard(options.skadisBoard), plan.gap);
  if (plan.part === "edgeJoiner") return skadisEdgeJoinerPlainBoxes(width, height, plan.depth, normalizeSkadisBoard(options.skadisBoard), plan.gap);
  if (plan.part === "snapPeg") return snapPegPlainBoxes(options);
  if (plan.part === "railPeg") {
    const neck = SKADIS_RAIL_PEG_NECK / 2;
    return [{ x0: -neck, x1: neck, y0: 0, y1: height, z0: -neck, z1: neck }];
  }
  const floor = Math.max(plan.floor, 0);
  // Without the snap lock the plain cup keeps the back it always had, as thick as its walls.
  const plainBack = plan.part === "cup" ? Math.min(plan.snapLock ? back : wall, plan.holder) : plan.snapLock ? back : wall;
  const boxes: SkadisBox[] = [
    { x0: -width / 2, x1: width / 2, y0: 0, y1: height, z0: plateBack, z1: plateBack + plainBack },
    { x0: -width / 2, x1: width / 2, y0: 0, y1: height, z0: plan.part === "cup" ? Math.max(front - wall, plateBack) : front - wall, z1: front },
    { x0: -width / 2, x1: -width / 2 + wall, y0: 0, y1: height, z0: plateBack, z1: front },
    { x0: width / 2 - wall, x1: width / 2, y0: 0, y1: height, z0: plateBack, z1: front },
  ];
  if (floor > 0) boxes.push({ x0: -width / 2, x1: width / 2, y0: 0, y1: floor, z0: plateBack, z1: front });
  const dividers = skadisDividerPlan(options);
  if (dividers) boxes.push(...skadisDividerBoxes(dividers, 0.01));
  return [...boxes, ...skadisHookBoxes(width, height, plateBack, plan.gap, 0, skadisHooksInEveryRow(options), plan.snapLock, skadisHookPlacing(options))];
}

type Vec3 = [number, number, number];

/**
 * The points a rounded box is the hull of: an eighth of a sphere of radius r in each corner, or, on the face `flat`
 * (the one that joins the plate or lies on the board), a quarter circle in that face, so that face stays flat and only
 * its corners in x and y are round.
 */
function roundedBoxPoints(box: SkadisBox, radius: number, flat: "front" | "back" | null = null): Vec3[] {
  const r = clamp(radius, 0, Math.min(box.x1 - box.x0, box.y1 - box.y0, box.z1 - box.z0) / 2 - 1e-4);
  const points: Vec3[] = [];
  const n = r > 1e-6 ? ROUND_SEGMENTS : 0;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx < 0 ? box.x0 + r : box.x1 - r;
        const cy = sy < 0 ? box.y0 + r : box.y1 - r;
        const onFlat = (flat === "front" && sz > 0) || (flat === "back" && sz < 0);
        const cz = onFlat ? (sz < 0 ? box.z0 : box.z1) : sz < 0 ? box.z0 + r : box.z1 - r;
        for (let a = 0; a <= n; a += 1) {
          const polar = onFlat ? Math.PI / 2 : (a / Math.max(1, n)) * (Math.PI / 2);
          for (let b = 0; b <= n; b += 1) {
            const around = (b / Math.max(1, n)) * (Math.PI / 2);
            points.push([cx + sx * r * Math.sin(polar) * Math.cos(around), cy + sy * r * Math.sin(polar) * Math.sin(around), cz + sz * r * Math.cos(polar)]);
          }
          if (onFlat) break;
        }
      }
    }
  }
  return points;
}

type Keep = <T extends { delete: () => void }>(value: T) => T;

/** A rounded inner corner as a solid: the corner's square less a cylinder along x. */
function filletSolid(runtime: ManifoldToplevel, fillet: SkadisFillet, keep: Keep): Solid {
  const { Manifold } = runtime;
  const length = fillet.x1 - fillet.x0;
  const overlap = 0.01;
  const block = keep(keep(Manifold.cube([length, fillet.r + overlap, fillet.r + overlap])).translate([fillet.x0, fillet.y - overlap, fillet.z - fillet.r]));
  const cylinder = keep(keep(keep(Manifold.cylinder(length + 2, fillet.r, fillet.r, 32)).rotate([0, 90, 0])).translate([fillet.x0 - 1, fillet.y + fillet.r, fillet.z - fillet.r]));
  return keep(block.subtract(cylinder));
}

/**
 * The hooks and pegs behind a back of this width and height, with their inner corners rounded by `fillet` and their
 * outer edges by `round`. A rounded tab reaches back through its lip, so the two meet without a groove on top.
 */
function hookSolids(runtime: ManifoldToplevel, width: number, height: number, plateBack: number, gap: number, fillet: number, round: number, keep: Keep, everyRow = false, snapLock = false, placing?: SkadisHookPlacing): Solid[] {
  const { Manifold } = runtime;
  const overlap = 0.01;
  const fillets = skadisHookFillets(width, height, plateBack, gap, fillet, round, everyRow, snapLock, placing).map((entry) => filletSolid(runtime, entry, keep));
  if (round <= STOP_TOLERANCE) {
    const cubes = skadisHookBoxes(width, height, plateBack, gap, overlap, everyRow, snapLock, placing).map((box) => keep(keep(Manifold.cube([box.x1 - box.x0, box.y1 - box.y0, box.z1 - box.z0])).translate([box.x0, box.y0, box.z0])));
    return [...cubes, ...fillets];
  }
  const tabBack = plateBack - (SKADIS_BOARD_THICKNESS + 2 * gap);
  const lipBack = tabBack - LIP_THICKNESS;
  const layout = skadisLayout(width, height, gap, snapLock, placing);
  const half = layout.tabWidth / 2;
  const solids: Solid[] = [];
  const hull = (points: Vec3[]) => keep(Manifold.hull(points));
  for (const { x, bottom, mark } of skadisHookCells(layout, everyRow, placing)) {
    if (mark === "hook") {
      solids.push(hull(roundedBoxPoints({ x0: x - half, x1: x + half, y0: bottom, y1: bottom + TAB_HEIGHT, z0: lipBack, z1: plateBack + overlap }, round, "front")));
      solids.push(hull(roundedBoxPoints({ x0: x - half, x1: x + half, y0: Math.max(0, bottom - LIP_DROP), y1: bottom + TAB_HEIGHT, z0: lipBack, z1: tabBack + overlap }, round)));
    } else if (mark === "peg") {
      solids.push(hull(roundedBoxPoints({ x0: x - half, x1: x + half, y0: bottom, y1: bottom + TAB_HEIGHT, z0: tabBack, z1: plateBack + overlap }, round, "front")));
    }
  }
  return [...solids, ...fillets];
}

/**
 * The holder in front of the plate as Manifold bodies. Arms, tips, the J's bend and the shelf are one outline in the
 * side view (z, y), drawn with a strip reaching into the plate, so the inner rounding rounds the corner where the arm
 * leaves the plate and the outer rounding the arm's edges along x; the strip is cut back to the plate afterwards. The
 * pins are cylinders with a knob, its front edge rounded.
 */
function armSolids(runtime: ManifoldToplevel, options: SkadisGeometryOptions, plan: SkadisHookPlan, round: number, fillet: number, keep: Keep): Solid[] {
  const { Manifold, CrossSection } = runtime;
  const arm = skadisArmPlan(options);
  if (arm.style === "standard") return [];
  const { front, reach, thickness: t, height } = arm;
  const end = front + reach;
  if (arm.style === "pins") {
    const knobRound = Math.min(round, arm.knobLength / 2, arm.knob / 4);
    return arm.pinXs.flatMap((x) => {
      const pin = keep(keep(Manifold.cylinder(reach - arm.knobLength + plan.plate * 0.5 + 0.01, t / 2, t / 2, 32)).translate([x, arm.pinY, front - plan.plate * 0.5]));
      const points: Vec3[] = [];
      const ring = (z: number, radius: number) => {
        for (let step = 0; step < 48; step += 1) {
          const angle = (step / 48) * Math.PI * 2;
          points.push([x + radius * Math.cos(angle), arm.pinY + radius * Math.sin(angle), z]);
        }
      };
      ring(end - arm.knobLength, arm.knob / 2);
      for (let step = 0; step <= ROUND_SEGMENTS; step += 1) {
        const angle = (step / ROUND_SEGMENTS) * (Math.PI / 2);
        ring(end - knobRound + knobRound * Math.sin(angle), arm.knob / 2 - knobRound + knobRound * Math.cos(angle));
      }
      return [pin, keep(Manifold.hull(points))];
    });
  }
  // The side view in (z, y): the strip into the plate, the arm along the bottom, and its end.
  const strip = Math.max(0.01, plan.plate * 0.9);
  const armRound = Math.min(round, t * 0.45);
  const rect = (z0: number, y0: number, z1: number, y1: number): Ring => [[z0, y0], [z1, y0], [z1, y1], [z0, y1]];
  // The strip reaches further back than it stays, so the rounding below rounds its far corners, which the clip then cuts
  // off: on a plate thinner than the rounding those corners lay in front of the plate and left a notch under the arm
  // where it leaves the plate (Antigravity, round 20). Behind the plate the clip at front - strip takes it back.
  const back = front - strip - 2 * armRound;
  const rings: Ring[] = [rect(back, 0, front, height - 0.01)];
  if (arm.style === "j") {
    const outer = arm.inner + t;
    const bend = end - outer;
    rings.push(rect(back, 0, bend + 0.01, t));
    const sector: Ring = [];
    for (let step = 0; step <= 24; step += 1) {
      const angle = -Math.PI / 2 + (step / 24) * (Math.PI / 2);
      sector.push([bend + outer * Math.cos(angle), outer + outer * Math.sin(angle)]);
    }
    for (let step = 24; step >= 0; step -= 1) {
      const angle = -Math.PI / 2 + (step / 24) * (Math.PI / 2);
      sector.push([bend + arm.inner * Math.cos(angle), outer + arm.inner * Math.sin(angle)]);
    }
    rings.push(sector);
    if (arm.tip > 1e-6) rings.push(rect(bend + arm.inner, outer - 0.01, end, outer + arm.tip));
  } else {
    rings.push(rect(back, 0, end, t));
    if (arm.style !== "fork" && arm.tip > 1e-6) rings.push(rect(end - t, 0, end, t + arm.tip));
  }
  let section = keep(CrossSection.union(rings.map((ring) => keep(new CrossSection([ring], "NonZero")))));
  if (fillet > STOP_TOLERANCE) section = keep(keep(section.offset(fillet, "Round", 2, 32)).offset(-fillet, "Round", 2, 32));
  if (armRound > STOP_TOLERANCE) section = keep(keep(section.offset(-armRound, "Round", 2, 32)).offset(armRound, "Round", 2, 32));
  section = keep(section.intersect(keep(new CrossSection([rect(front - strip, 0, end + 1, height)], "Positive"))));
  // Turned so that its x is the body's -z: extruded along the body's x.
  const turned = keep(section.mirror([1, 0]));
  return armRanges(arm).map(([x0, x1]) => keep(keep(keep(Manifold.extrude(turned, x1 - x0)).rotate([0, 90, 0])).translate([x0, 0, 0])));
}

/**
 * The hook plate built by Manifold: rounded hooks and pegs, a holder in front, or both. The plate keeps its edges.
 */
function skadisHookSolid(runtime: ManifoldToplevel, options: SkadisGeometryOptions, keep: Keep): Solid {
  const { Manifold } = runtime;
  const plan = skadisHookPlan(options);
  const { width, height, gap, plate, plateBack } = plan;
  const round = normalizeSkadisRound(options.skadisRound, gap);
  const fillet = normalizeSkadisFillet(options.skadisFillet, gap);
  const plateSolid = keep(keep(Manifold.cube([width, height, plate])).translate([-width / 2, 0, plateBack]));
  const body = keep(Manifold.union([plateSolid, ...hookSolids(runtime, width, height, plateBack, gap, fillet, round, keep, false, plan.snapLock, skadisHookPlacing(options)), ...armSolids(runtime, options, plan, round, fillet, keep)]));
  const lock = skadisSnapLockPlan(options);
  return lock ? snapLockSolid(runtime, body, lock, keep) : body;
}

/**
 * The snap lock cut into the plate: over every top hook the cuts round the tongue and the room in front of it are taken
 * out of the plate, open at its top, the tongue's top edge is bevelled, and the catch is set on its back. The wedge that
 * makes the legs thicker towards their root is left out of the room.
 */
function snapLockSolid(runtime: ManifoldToplevel, body: Solid, lock: SkadisSnapLockPlan, keep: Keep): Solid {
  const { Manifold, CrossSection } = runtime;
  const { root, split, height, plateBack, tongueFront, roomFront, catchRadius, catchMiddle, catchBottom, catchReach } = lock;
  const top = height + 1;
  const { wedge, bevel } = skadisSnapLockSides(lock);
  const across = (points: Vec3[], x0: number, x1: number) => keep(Manifold.hull([x0, x1].flatMap((x) => points.map(([, y, z]): Vec3 => [x, y, z]))));
  const outline = (rings: Ring[]) => keep(CrossSection.union(rings.map((ring) => keep(new CrossSection([counterClockwise(ring)], "Positive")))));
  const rectangle = (x0: number, x1: number, y0: number, y1: number): Ring => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const between = (section: Section, z0: number, z1: number) => keep(keep(Manifold.extrude(section, z1 - z0)).translate([0, 0, z0]));
  const cutters: Solid[] = [];
  const catches: Solid[] = [];
  for (const { x, inner, left, right } of lock.tongues) {
    // Everything over the tab and beside the part of the plate that carries it: the tongue with the cuts round it.
    const opening = outline([rectangle(x - left.cut, x - SNAP_CARRIER, root, top), rectangle(x + SNAP_CARRIER, x + right.cut, root, top), rectangle(x - left.cut, x + right.cut, split, top)]);
    const tongue = outline([rectangle(x - left.leg, x - inner, root - 1, top), rectangle(x + inner, x + right.leg, root - 1, top), rectangle(x - left.leg, x + right.leg, split + SNAP_CUT, top)]);
    // The cuts end round, so that the legs do not break off at a notch.
    const cuts = keep(opening.subtract(tongue));
    cutters.push(between(keep(keep(cuts.offset(-0.25, "Round", 2, 24)).offset(0.25, "Round", 2, 24)), plateBack - 0.02, roomFront));
    cutters.push(keep(between(opening, tongueFront, roomFront).subtract(across(wedge, x - left.cut - 1, x + right.cut + 1))));
    // Only as far as the cuts beside the legs, so that the plate next to them keeps its edge.
    cutters.push(across(bevel, x - left.leg - SNAP_CUT / 2, x + right.leg + SNAP_CUT / 2));
    // The catch: as wide as the slot less its play, round at the top and straight below, its faces sloping in to its end.
    const points: Vec3[] = [];
    const ring = (z: number, inset: number) => {
      const radius = catchRadius - inset;
      for (let step = 0; step <= 24; step += 1) {
        const angle = (step / 24) * Math.PI;
        points.push([x + radius * Math.cos(angle), catchMiddle + radius * Math.sin(angle), z]);
      }
      points.push([x - radius, catchBottom + inset, z], [x + radius, catchBottom + inset, z]);
    };
    ring(tongueFront - 0.2, 0);
    ring(plateBack - catchReach + SNAP_CATCH, 0);
    ring(plateBack - catchReach, SNAP_SLOPE);
    catches.push(keep(Manifold.hull(points)));
  }
  return keep(Manifold.union([keep(body.subtract(keep(Manifold.union(cutters)))), ...catches]));
}

/**
 * The bin, cup or board as one Manifold body. Footprints in the floor plane (x, z) are extruded upwards; the board's
 * outline in its own plane (x, y) is extruded through its thickness.
 */
/**
 * The board's open pattern (skadisBoardPattern.ts), as one cross-section to take out of the plate, or null for the solid
 * board: the pattern's cells, cut to the frame round the edge and kept clear of a ring round every slot, every screw
 * boss, every hook on the back and both sides of every cut of a split board, where the joints are. Openings too narrow for their rounded
 * corners, and the small ones left over where a ring cuts a cell, are left out.
 */
function skadisPatternOpenings(
  runtime: ManifoldToplevel,
  board: {
    width: number;
    height: number;
    outline: Section;
    layout: SkadisBoardLayout;
    split: SkadisBoardPieces;
    slotRing: (x: number, y: number, grow?: number) => Ring;
    options: SkadisGeometryOptions;
    keep: Keep;
  },
): { section: Section; pieces: Section[] } | null {
  const { CrossSection } = runtime;
  const { width, height, outline, layout, split, slotRing, options, keep } = board;
  const pattern = normalizeSkadisBoardPattern(options.skadisBoardPattern);
  if (pattern === "solid") return null;
  const gap = normalizeSkadisClearance(options.skadisClearance);
  const ring = skadisPatternRing(options.skadisPatternRib);
  const cells = skadisPatternCells({
    pattern,
    rib: options.skadisPatternRib ?? Number.NaN,
    width,
    height,
    slots: layout.slots,
    slotWidth: SKADIS_SLOT_WIDTH + 2 * gap,
    slotHeight: SKADIS_SLOT_HEIGHT + 2 * gap,
  });
  if (cells.length === 0) return null;
  let open = keep(new CrossSection(cells, "Positive"));
  // Within the frame round the edge, which follows the rounded corners.
  open = keep(open.intersect(keep(outline.offset(-ring, "Round", 2, 24))));
  const solid: Ring[] = layout.slots.map(({ x, y }) => slotRing(x, y, ring));
  const boss = SKADIS_BOSS_DIAMETER / 2 + ring;
  for (const { x, y } of [...layout.screws, ...layout.hooks]) {
    solid.push(Array.from({ length: 48 }, (_, k) => [x + boss * Math.cos((k * Math.PI) / 24), y + boss * Math.sin((k * Math.PI) / 24)] as [number, number]));
  }
  // A band along every cut, wide enough for the joints' tongues and the pockets they reach into, with a ring round them.
  const tongue = SKADIS_JOINT_DEPTH + SKADIS_JOINT_PLAY;
  for (const at of split.cutsX) solid.push([[at - ring, -1], [at + tongue + ring, -1], [at + tongue + ring, height + 1], [at - ring, height + 1]]);
  for (const at of split.cutsY) solid.push([[-width / 2 - 1, at - ring], [width / 2 + 1, at - ring], [width / 2 + 1, at + tongue + ring], [-width / 2 - 1, at + tongue + ring]]);
  if (solid.length > 0) open = keep(open.subtract(keep(new CrossSection(solid, "Positive"))));
  // Rounded corners: an opening narrower than twice the radius goes, and every corner left gets the radius.
  open = keep(keep(open.offset(-SKADIS_PATTERN_CORNER, "Round", 2, 16)).offset(SKADIS_PATTERN_CORNER, "Round", 2, 16));
  const pieces = open.decompose().map((piece) => keep(piece));
  const kept = pieces.filter((piece) => piece.area() >= SKADIS_PATTERN_MIN_OPENING);
  if (kept.length === 0) return null;
  return { section: kept.length === pieces.length ? open : keep(CrossSection.compose(kept)), pieces: kept };
}

function skadisPartSolid(runtime: ManifoldToplevel, options: SkadisGeometryOptions, keep: Keep): Solid {
  const { Manifold, CrossSection } = runtime;
  const plan = skadisPartPlan(options);
  if (plan.part === "hook") return skadisHookSolid(runtime, options, keep);
  const { width, height, wall, back, front, plateBack, holder, corner, gap, round } = plan;
  // A ring in the floor plane, as (x, -z) so that it stands upright after the turn below, counter-clockwise.
  const standing = (ring: Ring, from: number, to: number) => {
    const flat: Ring = ring.map(([x, z]) => [x, -z]);
    const area = flat.reduce((sum, [x, y], index) => {
      const [nx, ny] = flat[(index + 1) % flat.length];
      return sum + x * ny - nx * y;
    }, 0);
    if (area < 0) flat.reverse();
    return keep(keep(keep(Manifold.extrude([flat], to - from)).rotate([-90, 0, 0])).translate([0, from, 0]));
  };
  const hooks = () => hookSolids(runtime, width, height, plateBack, gap, plan.fillet, round, keep, skadisHooksInEveryRow(options), plan.snapLock, skadisHookPlacing(options));
  // The snap lock's tongues, cut into the finished back.
  const lock = skadisSnapLockPlan(options);
  const locked = (body: Solid) => (lock ? snapLockSolid(runtime, body, lock, keep) : body);
  // The ring inside the bin's walls. The snap lock's thicker back makes the room shorter than the outside, which would hold
  // its front corners to a smaller radius than the wall round them and thin the wall there: drawn as deep as without the
  // lock and ended at the back, they stay concentric. Where both radii are the same the ring is the plain one.
  const deeper = plan.snapLock ? back - wall : 0;
  const roomRing = (x0: number, z0: number, x1: number, z1: number, radius: number): Ring => {
    const held = (from: number) => clamp(radius, 0, Math.max(0, Math.min(x1 - x0, z1 - from) / 2 - 1e-3));
    if (held(z0 - deeper) <= held(z0) + 1e-9) return roundedRectangle(x0, z0, x1, z1, [0, 0, radius, radius]);
    return ringFrom(roundedRectangle(x0, z0 - deeper, x1, z1, [0, 0, radius, radius]), z0);
  };
  // The grip notches, cut from the rim down through their wall from inside the holder.
  const notchCuts = (front: number, middle: number) => skadisNotches(options).map((notch) => {
    const ring = (from: number) => roundedRectangle(from - notch.width / 2, height - notch.depth, from + notch.width / 2, height + notch.width + 1, [notch.radius, notch.radius, 0, 0]);
    if (notch.side === "front") {
      // On a shallow part the middle lies in the snap lock's back, whose skin the cut would open.
      const from = plan.snapLock ? Math.max(middle, plateBack + back) : middle;
      return keep(keep(Manifold.extrude([ring(notch.centre)], front + 1 - from)).translate([0, 0, from]));
    }
    // Drawn in (-z, y) and turned so that it runs along x: from the middle out through the left or right wall.
    const along = keep(keep(Manifold.extrude([ring(-notch.centre)], width / 2 + 1)).rotate([0, 90, 0]));
    return notch.side === "right" ? along : keep(along.translate([-(width / 2 + 1), 0, 0]));
  });

  if (plan.part === "label") return keep(keep(Manifold.cube([width, height, plan.depth])).translate([-width / 2, 0, -plan.depth / 2]));

  if (plan.part === "rail") return skadisRailSolid(runtime, width, height, plan.depth, normalizeSkadisRailSlot(options.skadisRailSlot), keep);
  if (plan.part === "railPeg") return skadisRailPegSolid(runtime, keep);
  if (plan.part === "openGrid") return openGridBoardSolid(runtime, width, height, openGridIsLite("openGrid", plan.depth), keep);
  if (plan.part === "openGridSnap") return openGridSnapSolid(runtime, openGridIsLite("openGridSnap", plan.depth), keep);
  if (plan.part === "openGridConnector") return openGridConnectorSolid(runtime, keep);
  if (plan.part === "tClip") {
    const flush = tClipIsFlush(width);
    return tClipSolid(runtime, flush, tClipBoard(flush, plan.depth), keep);
  }
  if (plan.part === "tClipSeat") return options.tClipSeatCut !== undefined ? tClipSeatCutter(runtime, options.tClipSeatCut, keep) : tClipSeatSolid(runtime, keep);
  if (plan.part === "joiner") return skadisJoinerSolid(runtime, width, height, plan.depth, normalizeSkadisBoard(options.skadisBoard), gap, keep);
  if (plan.part === "edgeJoiner") return skadisEdgeJoinerSolid(runtime, width, height, plan.depth, normalizeSkadisBoard(options.skadisBoard), gap, keep);

  if (plan.part === "snapPeg") return snapPegSolid(runtime, options, keep);

  if (plan.part === "board") {
    const board = normalizeSkadisBoard(options.skadisBoard);
    const hooked = options.skadisBoardHooks === true;
    const screws = skadisBoardHasScrews(options);
    const spacer = skadisSpacer({ depth: plan.depth, skadisBoard: board, skadisScrewHoles: screws });
    const open = normalizeSkadisOpenEdges(options.skadisOpenEdges);
    const spacing = normalizeSkadisScrewSpacing(options.skadisScrewSpacing);
    const { layout, split } = skadisBoardPlan({ width, height, bed: normalizeSkadisSplitBed(options.skadisSplitBed), clearance: gap, screws, corner, open, spacing, pieceScrews: options.skadisPieceScrews === true, hooks: hooked });
    const chamfer = normalizeSkadisSlotChamfer(options.skadisSlotChamfer, board);
    // A corner is rounded only where both its edges are closed: at an open edge the next board goes on without a gap.
    const round = (a: SkadisBoardEdge, b: SkadisBoardEdge) => (open[a] || open[b] ? 0 : corner);
    const outline = keep(new CrossSection([roundedRectangle(-width / 2, 0, width / 2, height, [round("left", "bottom"), round("right", "bottom"), round("right", "top"), round("left", "top")])], "Positive"));
    const slotWidth = SKADIS_SLOT_WIDTH + 2 * gap;
    const slotHeight = SKADIS_SLOT_HEIGHT + 2 * gap;
    const slotRing = (x: number, y: number, grow = 0) => roundedRectangle(x - slotWidth / 2 - grow, y - slotHeight / 2 - grow, x + slotWidth / 2 + grow, y + slotHeight / 2 + grow, [slotWidth / 2 + grow, slotWidth / 2 + grow, slotWidth / 2 + grow, slotWidth / 2 + grow]);
    const slots = split.pieces.length === 1 && layout.slots.length > 0 ? keep(new CrossSection(layout.slots.map(({ x, y }) => slotRing(x, y)), "Positive")) : null;
    // The chamfer round a slot's front edge: the slot at its own size `chamfer` behind the front, widening at 45° to
    // `chamfer` more all round at the front, and on at that size beyond it. Made once and moved to every slot.
    const chamferCutter = chamfer > 0
      ? keep(Manifold.hull([
        ...slotRing(0, 0).map(([x, y]) => [x, y, front - chamfer] as [number, number, number]),
        ...slotRing(0, 0, chamfer).map(([x, y]) => [x, y, front] as [number, number, number]),
        ...slotRing(0, 0, chamfer).map(([x, y]) => [x, y, front + 1] as [number, number, number]),
      ]))
      : null;
    const { hole: screwHole, head: screwHead } = skadisScrewHole(options.skadisScrewSize);
    const sink = (screwHead - screwHole) / 2;
    const back = front - board - spacer;
    const inside = (point: { x: number; y: number }, piece: { x0: number; x1: number; y0: number; y1: number }, grow = 0) => point.x >= piece.x0 - grow && point.x <= piece.x1 + grow && point.y >= piece.y0 - grow && point.y <= piece.y1 + grow;
    const openings = skadisPatternOpenings(runtime, { width, height, outline, layout, split, slotRing, options, keep });
    const piecePad = SKADIS_JOINT_DEPTH + SKADIS_JOINT_PLAY + 2;
    // The board's own far edges, also when it is cut along one direction only (else that far edge lost the play, Antigravity round 1).
    const lastX = width / 2;
    const lastY = height;
    const bodies = split.pieces.map((piece) => {
      let section = outline;
      if (split.pieces.length > 1) {
        // The piece's own rectangle, reaching past the board's outer edges, with its tongues out on its right and top
        // cuts and its neighbours' tongues taken out on its left and bottom ones; then everything shrunk by the play.
        const outer = 1;
        const rectangle: Ring = [
          [piece.x0 <= -width / 2 + 1e-6 ? piece.x0 - outer : piece.x0, piece.y0 <= 1e-6 ? piece.y0 - outer : piece.y0],
          [piece.x1 >= lastX - 1e-6 ? piece.x1 + outer : piece.x1, piece.y0 <= 1e-6 ? piece.y0 - outer : piece.y0],
          [piece.x1 >= lastX - 1e-6 ? piece.x1 + outer : piece.x1, piece.y1 >= lastY - 1e-6 ? piece.y1 + outer : piece.y1],
          [piece.x0 <= -width / 2 + 1e-6 ? piece.x0 - outer : piece.x0, piece.y1 >= lastY - 1e-6 ? piece.y1 + outer : piece.y1],
        ];
        const along = (joint: SkadisBoardJoint) => (joint.axis === "x" ? joint.along >= piece.y0 && joint.along <= piece.y1 : joint.along >= piece.x0 && joint.along <= piece.x1);
        const out = split.joints.filter((joint) => along(joint) && Math.abs(joint.at - (joint.axis === "x" ? piece.x1 : piece.y1)) < 1e-6);
        const incoming = split.joints.filter((joint) => along(joint) && Math.abs(joint.at - (joint.axis === "x" ? piece.x0 : piece.y0)) < 1e-6);
        let region = keep(new CrossSection([rectangle, ...out.map((joint) => skadisJointRing(joint))], "Positive"));
        // A tongue's ring starts 1 mm inside its own piece; only the part past the cut is taken out of this one.
        if (incoming.length > 0) {
          const pockets = keep(new CrossSection(incoming.map((joint) => skadisJointRing(joint)), "Positive"));
          region = keep(region.subtract(pockets));
        }
        region = keep(region.offset(-SKADIS_JOINT_PLAY, "Miter", 2));
        section = keep(outline.intersect(region));
        const nearSlots = layout.slots.filter((slot) => inside(slot, piece, slotHeight + piecePad));
        if (nearSlots.length > 0) section = keep(section.subtract(keep(new CrossSection(nearSlots.map(({ x, y }) => slotRing(x, y)), "Positive"))));
        // The whole pattern is taken out of every piece: subtracting only the openings near a piece is a little faster
        // but changes Clipper's output and so the triangle order of a released board (review of gp23-09).
        if (openings) section = keep(section.subtract(openings.section));
      } else {
        if (slots) section = keep(section.subtract(slots));
        if (openings) section = keep(section.subtract(openings.section));
      }
      let body = keep(keep(Manifold.extrude(section, board)).translate([0, 0, front - board]));
      if (chamferCutter) {
        const near = layout.slots.filter((slot) => inside(slot, piece, slotHeight));
        if (near.length > 0) body = keep(body.subtract(keep(Manifold.compose(near.map(({ x, y }) => keep(chamferCutter.translate([x, y, 0])))))));
      }
      const own = layout.screws.filter((screw) => inside(screw, piece));
      if (own.length > 0) {
        const bosses = spacer > 0 ? own.map(({ x, y }) => keep(keep(Manifold.cylinder(spacer + 0.01, SKADIS_BOSS_DIAMETER / 2, SKADIS_BOSS_DIAMETER / 2, 48)).translate([x, y, back]))) : [];
        if (bosses.length > 0) body = keep(Manifold.union([body, ...bosses]));
        const holes = own.flatMap(({ x, y }) => [
          keep(keep(Manifold.cylinder(plan.depth + 2, screwHole / 2, screwHole / 2, 32)).translate([x, y, back - 1])),
          // The countersink at the front, 90°, for the screw's head to sit flush.
          keep(keep(Manifold.cylinder(sink + 0.01, screwHole / 2, screwHead / 2 + 0.01, 32)).translate([x, y, front - sink])),
        ]);
        body = keep(body.subtract(keep(Manifold.union(holes))));
      }
      const hooks = boardHookBoxes(layout.hooks.filter((place) => inside(place, piece)), front - board, gap, 0.01);
      if (hooks.boxes.length > 0) {
        const cubes = hooks.boxes.map((box) => keep(keep(Manifold.cube([box.x1 - box.x0, box.y1 - box.y0, box.z1 - box.z0])).translate([box.x0, box.y0, box.z0])));
        body = keep(Manifold.union([body, ...cubes, ...hooks.fillets.map((entry) => filletSolid(runtime, entry, keep))]));
      }
      return body;
    });
    return bodies.length === 1 ? bodies[0] : keep(Manifold.compose(bodies));
  }

  if (plan.part === "bin") {
    // A box open at the top, its back flat against the board and its front corners rounded. With a label holder its
    // front wall stands back by the pocket, so that the pocket stays within the depth.
    const sized = skadisRaised(options, plan);
    const label = skadisHasLabel(sized) ? skadisLabelPlan(sized) : null;
    const face = front - (label?.reach ?? 0);
    const outline = roundedRectangle(-width / 2, plateBack, width / 2, face, [0, 0, corner, corner]);
    let body = standing(outline, 0, height);
    if (width - 2 * wall >= 0.5 && face - plateBack - back - wall >= 0.5) {
      const innerCorner = Math.max(0, corner - wall);
      const inner = roomRing(-width / 2 + wall, plateBack + back, width / 2 - wall, face - wall, innerCorner);
      body = keep(body.subtract(standing(inner, plan.floor, height + 1)));
      const cuts = notchCuts(face, (plateBack + face) / 2);
      if (cuts.length > 0) body = keep(body.subtract(keep(Manifold.union(cuts))));
    }
    // The dividers (Discussion #2751): fixed ones grow from the floor into the walls; a loose insert is a body of its own.
    const dividers = skadisDividerPlan(options);
    let insert: Solid | null = null;
    // The notches' cuts outside this ring only: through a wall, never across the compartments within it.
    const notchBand = (ring: Ring) => {
      const cuts = notchCuts(face, (plateBack + face) / 2);
      return cuts.length > 0 ? keep(keep(Manifold.union(cuts)).subtract(standing(ring, -1, height + 2))) : null;
    };
    if (dividers) {
      const cube = (box: SkadisBox) => keep(keep(Manifold.cube([box.x1 - box.x0, box.y1 - box.y0, box.z1 - box.z0])).translate([box.x0, box.y0, box.z0]));
      const walls = skadisDividerBoxes(dividers, dividers.thickness).map(cube);
      // Cut to the room they stand in, reaching half a wall into it, so that they join the wall and follow its corners.
      const grow = dividers.insert ? dividers.insert.wall / 2 : wall / 2;
      const room = standing(roomRing(dividers.x0 - grow, dividers.z0 - grow, dividers.x1 + grow, dividers.z1 + grow, dividers.corner + grow), dividers.bottom - 0.02, dividers.top);
      const standingWalls = walls.length > 0 ? keep(keep(Manifold.union(walls)).intersect(room)) : null;
      if (dividers.insert) {
        const own = dividers.insert;
        const floor = Math.max(plan.floor, 0) + SKADIS_INSERT_LIFT;
        const outer = roomRing(own.x0, own.z0, own.x1, own.z1, own.corner);
        const innerRing = roomRing(own.x0 + own.wall, own.z0 + own.wall, own.x1 - own.wall, own.z1 - own.wall, dividers.corner);
        // The plate and the insert's wall up to the dividers' top, hollowed above the plate.
        const tray = keep(standing(outer, floor, dividers.top).subtract(standing(innerRing, dividers.bottom, dividers.top + 1)));
        insert = standingWalls ? keep(Manifold.union([tray, standingWalls])) : tray;
        // A grip notch goes through the insert's wall too, so that fingers still reach in; its dividers stay whole.
        const band = notchBand(innerRing);
        if (band) insert = keep(insert.subtract(band));
      } else if (standingWalls) {
        body = keep(Manifold.union([body, standingWalls]));
        // The dividers' ends in the wall are taken out of a notch again; inside the bin they stay whole.
        const band = notchBand(roomRing(-width / 2 + wall, plateBack + back, width / 2 - wall, face - wall, Math.max(0, corner - wall)));
        if (band) body = keep(body.subtract(band));
      }
    }
    const extras: Solid[] = [];
    if (label) {
      const overlap = 0.01;
      const slotEdge = label.width / 2 + SKADIS_LABEL_PLAY;
      const railEdge = slotEdge + SKADIS_LABEL_RAIL;
      const rest = height - label.height - SKADIS_LABEL_PLAY;
      const bottom = rest - LABEL_STOP;
      const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => keep(keep(Manifold.cube([x1 - x0, y1 - y0, z1 - z0])).translate([x0, y0, z0]));
      for (const sign of [-1, 1]) {
        const [rail0, rail1] = sign > 0 ? [slotEdge, railEdge] : [-railEdge, -slotEdge];
        const [lip0, lip1] = sign > 0 ? [slotEdge - SKADIS_LABEL_LIP, slotEdge + overlap] : [-slotEdge - overlap, -slotEdge + SKADIS_LABEL_LIP];
        extras.push(box(rail0, rail1, bottom, height, face - overlap, face + label.reach));
        extras.push(box(lip0, lip1, bottom, height, face + label.slot, face + label.reach));
      }
      // The stop under the label, its underside sloping at 45° back to the wall.
      const points: Vec3[] = [];
      for (const x of [-railEdge, railEdge]) {
        points.push([x, Math.max(0, bottom - label.reach - overlap), face - overlap], [x, bottom, face + label.reach], [x, rest, face + label.reach], [x, rest, face - overlap]);
      }
      extras.push(keep(Manifold.hull(points)));
    }
    const bin = locked(keep(Manifold.union([body, ...extras, ...hooks()])));
    // The insert lies in the bin as a body of its own, not joined to it, so that Separate parts can take it out.
    return insert ? keep(Manifold.compose([bin, insert])) : bin;
  }

  // A round cup in front of a back that carries the hooks. Wider than deep, or deeper, it is an oval. The back ends
  // beside the outermost hook (skadisCupPlateWidth), not at the cup's sides.
  const middle = plateBack + holder / 2;
  const half = plan.backWidth / 2;
  const plate = standing(roundedRectangle(-half, plateBack, half, plateBack + back, [0, 0, 0, 0]), 0, height);
  let body = keep(Manifold.union([plate, standing(ellipse(0, middle, width / 2, holder / 2), 0, height)]));
  if (width / 2 - wall >= 0.25 && holder / 2 - wall >= 0.25) {
    const hollow = keep(standing(ellipse(0, middle, width / 2 - wall, holder / 2 - wall), plan.floor > 0 ? plan.floor : -1, height + 1).subtract(plate));
    body = keep(body.subtract(hollow));
    const cuts = notchCuts(front, middle);
    if (cuts.length > 0) body = keep(body.subtract(keep(Manifold.union(cuts))));
    const beside = skadisCupNotchBeside(options);
    if (beside) {
      const { width: across, depth: down, radius } = beside.notch;
      const ring = roundedRectangle(-across / 2, height - down, across / 2, height + across + 1, [radius, radius, 0, 0]);
      const cut = keep(keep(Manifold.extrude([ring], beside.to + 0.01 - beside.from)).translate([0, 0, beside.from]));
      body = keep(body.subtract(keep(cut.subtract(plate))));
    }
  }
  return locked(keep(Manifold.union([body, ...hooks()])));
}

/**
 * What a very shallow cup with the snap lock (some 5 to 6 mm deep) has its front notch cut besides: the lock's back
 * reaches past the cup's middle there, so the notch starts in front of that back, and beside the plate a skin of the
 * cup's back wall, down to 0.1 mm thin, stayed standing in the opening. Only where that skin is thinner than any wall
 * may be: from the cup's middle to where the notch starts, beside the plate. Null for every other cup.
 */
export function skadisCupNotchBeside(options: SkadisBodyOptions): { notch: SkadisNotch; from: number; to: number } | null {
  const plan = skadisPartPlan(options);
  if (plan.part !== "cup" || !plan.snapLock) return null;
  const from = plan.plateBack + plan.holder / 2;
  const to = plan.plateBack + plan.back;
  const notch = skadisNotches(options).find((entry) => entry.side === "front");
  const half = plan.backWidth / 2;
  const across = plan.width / 2 - plan.wall;
  if (!notch || from >= to || notch.width / 2 <= half || across <= half) return null;
  // The cup's inside beside the plate: the skin is thinnest there.
  const inside = from + (plan.holder / 2 - plan.wall) * Math.sqrt(1 - (half / across) ** 2);
  return inside < to && to - inside < MIN_SKADIS_WALL ? { notch, from, to } : null;
}

/** A ring counter-clockwise, as Manifold wants its outlines. */
function counterClockwise(ring: Ring): Ring {
  const area = ring.reduce((sum, [x, y], index) => {
    const [nx, ny] = ring[(index + 1) % ring.length];
    return sum + x * ny - nx * y;
  }, 0);
  return area < 0 ? [...ring].reverse() : ring;
}

/**
 * The slot back: a plate whose back face lies at -depth / 2, with its slots cut into that face. Each slot is its
 * cross-section run straight from below the bottom edge up to the stop, and the same cross-section turned round the
 * stop's centre for the end the peg rests in: round, or with eight sides for the eight-sided slot. The eight-sided end
 * is turned so that two of its flats carry on the slot's straight sides, and widened so that its flats, not its
 * corners, lie at the profile's widths.
 */
function skadisRailSolid(runtime: ManifoldToplevel, width: number, height: number, depth: number, slot: SkadisRailSlot, keep: Keep): Solid {
  const { Manifold } = runtime;
  const back = -depth / 2;
  const plate = keep(keep(Manifold.cube([width, height, depth])).translate([-width / 2, 0, back]));
  const half = railSlotHalfProfile(slot);
  // The whole cross-section as (x, -depth into the back), so that it lies along +z after the turn below.
  const section = counterClockwise([...half, ...half.slice().reverse().map(([x, d]): [number, number] => [-x, d])].map(([x, d]) => [x, -d]));
  const stop = height - skadisRailStop(height);
  const end = () => {
    if (slot !== "octagon") return keep(Manifold.revolve([counterClockwise(half)], 64));
    const flats = 1 / Math.cos(Math.PI / 8);
    return keep(keep(keep(Manifold.revolve([counterClockwise(half)], 8)).rotate([0, 0, 22.5])).scale([flats, flats, 1]));
  };
  const cuts = skadisRailSlots(width).flatMap((x) => [
    keep(keep(keep(Manifold.extrude([section], stop + 1)).rotate([-90, 0, 0])).translate([x, -1, back])),
    keep(end().translate([x, stop, back])),
  ]);
  return keep(plate.subtract(keep(Manifold.union(cuts))));
}

/** The peg standing on its neck, its axis along y, with a countersunk hole for a 4 mm screw from the head. */
function skadisRailPegSolid(runtime: ManifoldToplevel, keep: Keep): Solid {
  const { Manifold } = runtime;
  const top = SKADIS_RAIL_PEG_HEIGHT;
  const sink = (SKADIS_SCREW_HEAD - SKADIS_SCREW_HOLE) / 2;
  const peg = keep(Manifold.revolve([counterClockwise(railPegHalfProfile())], 64));
  const hole = keep(Manifold.union([
    keep(keep(Manifold.cylinder(top + 2, SKADIS_SCREW_HOLE / 2, SKADIS_SCREW_HOLE / 2, 32)).translate([0, 0, -1])),
    keep(keep(Manifold.cylinder(sink + 0.01, SKADIS_SCREW_HOLE / 2, SKADIS_SCREW_HEAD / 2 + 0.01, 32)).translate([0, 0, top - sink])),
  ]));
  return keep(keep(peg.subtract(hole)).rotate([-90, 0, 0]));
}

/** The eight corners of a cell's opening at one level, round (cx, cy), at z. */
function openGridOctagon(cx: number, cy: number, half: number, corner: number, z: number): Vec3[] {
  const cut = corner - half;
  return [
    [cx + half, cy + cut, z], [cx + cut, cy + half, z], [cx - cut, cy + half, z], [cx - half, cy + cut, z],
    [cx - half, cy - cut, z], [cx - cut, cy - half, z], [cx + cut, cy - half, z], [cx + half, cy - cut, z],
  ];
}

/**
 * The openGrid board standing upright, its front at z = +depth / 2: the plate with its corners cut, less every cell's
 * opening (the hull of each two neighbouring levels, so the slopes and corners stay flat faces), the connector pockets
 * in its edges and, on the lite board, the screw holes.
 */
function openGridBoardSolid(runtime: ManifoldToplevel, width: number, height: number, lite: boolean, keep: Keep): Solid {
  const { Manifold } = runtime;
  const thickness = lite ? OPEN_GRID_LITE : OPEN_GRID_FULL;
  const front = thickness / 2;
  const columns = openGridCells(width);
  const rows = openGridCells(height);
  const w = columns * OPEN_GRID_PITCH;
  const h = rows * OPEN_GRID_PITCH;
  const c = OPEN_GRID_CORNER;
  const outline: Ring = [[-w / 2 + c, 0], [w / 2 - c, 0], [w / 2, c], [w / 2, h - c], [w / 2 - c, h], [-w / 2 + c, h], [-w / 2, h - c], [-w / 2, c]];
  const plate = keep(keep(Manifold.extrude([outline], thickness)).translate([0, 0, -front]));
  // One opening, centred on the origin, from 1 mm in front of the board to 1 mm behind it.
  const levels = openGridLevels(lite);
  const reach = [{ ...levels[0], at: -1 }, ...levels, { ...levels[levels.length - 1], at: thickness + 1 }];
  const pieces = reach.slice(1).map((level, i) => {
    const before = reach[i];
    return keep(Manifold.hull([...openGridOctagon(0, 0, before.half, before.corner, front - before.at), ...openGridOctagon(0, 0, level.half, level.corner, front - level.at)]));
  });
  const opening = keep(Manifold.union(pieces));
  const cuts: Solid[] = [];
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      cuts.push(keep(opening.translate([-w / 2 + (column + 0.5) * OPEN_GRID_PITCH, (row + 0.5) * OPEN_GRID_PITCH, 0])));
    }
  }
  // The connector pockets: one in every edge between two cells, in the board's middle (full) or 2.2 mm in (lite).
  const middle = front - (lite ? OPEN_GRID_POCKET_MIDDLE.lite : OPEN_GRID_POCKET_MIDDLE.full);
  const pocket = keep(keep(Manifold.extrude([openGridPocketRing()], OPEN_GRID_POCKET_HEIGHT)).translate([0, 0, middle - OPEN_GRID_POCKET_HEIGHT / 2]));
  for (let column = 1; column < columns; column += 1) {
    const x = -w / 2 + column * OPEN_GRID_PITCH;
    cuts.push(keep(keep(pocket.rotate([0, 0, 90])).translate([x, 0, 0])));
    cuts.push(keep(keep(pocket.rotate([0, 0, -90])).translate([x, h, 0])));
  }
  for (let row = 1; row < rows; row += 1) {
    const y = row * OPEN_GRID_PITCH;
    cuts.push(keep(pocket.translate([-w / 2, y, 0])));
    cuts.push(keep(keep(pocket.rotate([0, 0, 180])).translate([w / 2, y, 0])));
  }
  if (lite) {
    // Countersunk from the front: 7.2 mm wide and straight for 1 mm, narrowing at 45 degrees to the 4.1 mm hole.
    const head = OPEN_GRID_SCREW_HEAD / 2;
    const hole = OPEN_GRID_SCREW_HOLE / 2;
    const profile: Ring = [[0, -front - 1], [hole, -front - 1], [hole, front - OPEN_GRID_SCREW_HEAD_DEPTH - (head - hole)], [head, front - OPEN_GRID_SCREW_HEAD_DEPTH], [head, front + 1], [0, front + 1]];
    const screw = keep(Manifold.revolve([counterClockwise(profile)], 48));
    for (const node of openGridScrewNodes(columns, rows)) cuts.push(keep(screw.translate([-w / 2 + node.column * OPEN_GRID_PITCH, node.row * OPEN_GRID_PITCH, 0])));
  }
  return keep(plate.subtract(keep(Manifold.union(cuts))));
}

/**
 * The openGrid bare snap, its front flush with the board's at z = +depth / 2 and centred in x, its bumps from y = 0 to
 * 25.6, so the shape's box holds them: the
 * square block with its corners cut, each side a strip that springs, freed by a slot behind it from the back and a
 * slit near the front, with its bump. The lite snap is the full one less its back 3.2 mm.
 */
function openGridSnapSolid(runtime: ManifoldToplevel, lite: boolean, keep: Keep): Solid {
  const { Manifold } = runtime;
  const full = OPEN_GRID_SNAP_FULL;
  const half = OPEN_GRID_SNAP_SIZE / 2;
  // Built with its back at z = 0 and its front at z = 6.8, centred on the origin, then moved into the shape's box.
  const corners = [
    { at: 0, corner: 19.982 },
    { at: 5.3, corner: 19.982 },
    { at: 6.4, corner: 21.537 },
    { at: full, corner: 21.537 },
  ];
  const block = keep(Manifold.union(corners.slice(1).map((level, i) => keep(Manifold.hull([...openGridOctagon(0, 0, half, corners[i].corner, corners[i].at), ...openGridOctagon(0, 0, half, level.corner, level.at)])))));
  // The slot behind the +x side's strip: 0.6 mm wide, 11.4 mm from the middle, its ends round, from the back to 6.2 mm.
  const slotRing: Ring = [];
  for (let i = 0; i <= 12; i += 1) {
    const a = (Math.PI * i) / 12;
    slotRing.push([11.4 + 0.3 * Math.cos(a), 5.9 + 0.3 * Math.sin(a)]);
  }
  for (let i = 0; i <= 12; i += 1) {
    const a = Math.PI + (Math.PI * i) / 12;
    slotRing.push([11.4 + 0.3 * Math.cos(a), -5.9 + 0.3 * Math.sin(a)]);
  }
  const slot = keep(keep(Manifold.extrude([counterClockwise(slotRing)], 7.2)).translate([0, 0, -1]));
  // The slit that frees the strip's top edge, 0.4 mm high, 5.6 mm from the back.
  const slit = keep(keep(Manifold.cube([1.6, 12, 0.4])).translate([11.4, -6, 5.6]));
  // The bump: a low frustum on the strip, 10.8 x 2 mm where it starts, 3.83 x 0.86 mm at its top 0.4 mm out.
  const rect = (n: number, t: number, z0: number, z1: number): Vec3[] => [[n, -t, z0], [n, t, z0], [n, -t, z1], [n, t, z1]];
  const top = half + OPEN_GRID_SNAP_BUMP;
  const bump = keep(Manifold.union([
    keep(Manifold.hull([...rect(half - 0.1, 5.4, 3.4, 5.4), ...rect(half, 5.4, 3.4, 5.4), ...rect(12.509, 4.856, 3.555, 5.245)])),
    keep(Manifold.hull([...rect(12.509, 4.856, 3.555, 5.245), ...rect(top, 1.915, 3.971, 4.829)])),
  ]));
  const sides = [0, 90, 180, 270];
  const cuts = keep(Manifold.union(sides.flatMap((turn) => [keep(slot.rotate([0, 0, turn])), keep(slit.rotate([0, 0, turn]))])));
  const bumps = sides.map((turn) => keep(bump.rotate([0, 0, turn])));
  let snap = keep(Manifold.union([keep(block.subtract(cuts)), ...bumps]));
  const back = lite ? full - OPEN_GRID_SNAP_LITE : 0;
  if (lite) snap = keep(snap.intersect(keep(keep(Manifold.cube([40, 40, OPEN_GRID_SNAP_LITE])).translate([-20, -20, back]))));
  const thickness = full - back;
  // Into the shape's box: x stays, the bumps' y becomes 0 to 25.6, the front lies at +thickness / 2.
  return keep(snap.translate([0, OPEN_GRID_SNAP_OUTER / 2, thickness / 2 - full]));
}

/**
 * The connector's outline in (u across the seam, v along the edge), centred on the seam: the pocket's outline inside
 * the board (u >= 0) and the same mirrored for the other board, joined along the seam and made smaller by the play.
 */
export function openGridConnectorOutline(runtime: ManifoldToplevel, keep: Keep) {
  const { CrossSection } = runtime;
  // The pocket's ring starts 1 mm outside the edge so that it cuts clean; the connector stops at the seam.
  const inside = openGridPocketRing().map(([u, v]): [number, number] => [Math.max(0, u), v]);
  const ring = inside.filter((point, i) => {
    const before = inside[(i + inside.length - 1) % inside.length];
    return Math.abs(point[0] - before[0]) > 1e-9 || Math.abs(point[1] - before[1]) > 1e-9;
  });
  const lobe = keep(new CrossSection([ring], "Positive"));
  const both = keep(lobe.add(keep(lobe.mirror([1, 0]))));
  return keep(both.offset(-OPEN_GRID_CONNECTOR_PLAY, "Round", 2, 48));
}

/**
 * The openGrid connector lying flat as it prints: its outline extruded as thick as the pocket less the play, from
 * y = 0 up, the seam across its middle at x = 0 and the edge running along z.
 */
function openGridConnectorSolid(runtime: ManifoldToplevel, keep: Keep): Solid {
  const { Manifold } = runtime;
  const outline = openGridConnectorOutline(runtime, keep);
  // Extruded along +z and turned so that the thickness stands along +y: (u, v, t) becomes (u, t, -v).
  return keep(keep(Manifold.extrude(outline, OPEN_GRID_CONNECTOR_THICKNESS)).rotate([-90, 0, 0]));
}

/** The T-Clip drawn plain while Manifold loads: foot, stem and head as boxes, lying flat, the foot at -z. */
function tClipPlainBoxes(flush: boolean, depth: number): SkadisBox[] {
  const board = tClipBoard(flush, depth);
  const back = -tClipLength(flush, board) / 2;
  const stemTop = T_CLIP_FOOT_HEIGHT + tClipStemLength(board);
  const head = (flush ? T_CLIP_FLUSH_WIDTH : T_CLIP_HEAD_WIDTH) / 2;
  const box = (half: number, from: number, to: number): SkadisBox => ({ x0: -half, x1: half, y0: 0, y1: T_CLIP_THICKNESS, z0: back + from, z1: back + to });
  return [box(T_CLIP_FOOT_LENGTH / 2, 0, T_CLIP_FOOT_HEIGHT), box(T_CLIP_STEM_WIDTH / 2, T_CLIP_FOOT_HEIGHT, stemTop), box(head, stemTop, stemTop + tClipHeadLength(flush))];
}

/**
 * The T-Clip lying flat. Its outline is drawn in (x, s), s up the clip from the foot's bottom, and extruded through its
 * thickness t. Across the thickness the foot's ends are then cut round and the stem's two opposite edges, by keeping
 * only what lies in a stadium along the foot, a stem with those edges round along the stem, and everything at the head.
 */
function tClipSolid(runtime: ManifoldToplevel, flush: boolean, board: number, keep: Keep): Solid {
  const { Manifold } = runtime;
  const half = tClipHalfOutline(flush, board);
  const outline: Ring = [...half, ...half.slice().reverse().map(([x, s]) => [-x, s] as [number, number])];
  const length = tClipLength(flush, board);
  const stemTop = T_CLIP_FOOT_HEIGHT + tClipStemLength(board);
  const thick = T_CLIP_THICKNESS;
  const body = keep(Manifold.extrude([counterClockwise(outline)], thick));
  // A ring in the (x, t) plane, extruded along s from `from` to `to`: drawn as (x, -t) and turned so t ends up in +z.
  const along = (ring: Ring, from: number, to: number) => keep(keep(keep(Manifold.extrude([counterClockwise(ring.map(([x, t]) => [x, -t] as [number, number]))], to - from)).rotate([-90, 0, 0])).translate([0, from, 0]));
  const foot = T_CLIP_FOOT_LENGTH / 2;
  const round = thick / 2;
  const stem = T_CLIP_STEM_WIDTH / 2;
  const keepers = keep(Manifold.union([
    along(roundedRectangle(-foot, 0, foot, thick, [round, round, round, round]), -1, T_CLIP_FOOT_HEIGHT),
    along(roundedRectangle(-stem, 0, stem, thick, [T_CLIP_STEM_ROUND, 0, T_CLIP_STEM_ROUND, 0]), T_CLIP_FOOT_HEIGHT, stemTop),
    along(roundedRectangle(-T_CLIP_HEAD_WIDTH, -1, T_CLIP_HEAD_WIDTH, thick + 1, [0, 0, 0, 0]), stemTop, length + 1),
  ]));
  const clip = keep(body.intersect(keepers));
  // Into the shape's box: the thickness becomes y (0 up), the clip's length runs along z from the foot at -z.
  return keep(keep(keep(clip.rotate([-90, 0, 0])).rotate([0, 180, 0])).translate([0, 0, -length / 2]));
}

/** The T-Clip's seat standing as it hangs: the disc less the slot through its back and the cone opening to the front. */
function tClipSeatSolid(runtime: ManifoldToplevel, keep: Keep): Solid {
  const { Manifold } = runtime;
  const radius = T_CLIP_SEAT_DIAMETER / 2;
  const thickness = T_CLIP_SEAT_THICKNESS;
  const disc = keep(Manifold.cylinder(thickness, radius, radius, 128));
  const slotHalf = T_CLIP_SEAT_SLOT_WIDTH / 2;
  const slotRing = roundedRectangle(-slotHalf, -T_CLIP_SEAT_SLOT_LENGTH / 2, slotHalf, T_CLIP_SEAT_SLOT_LENGTH / 2, [slotHalf, slotHalf, slotHalf, slotHalf]);
  const slot = keep(keep(Manifold.extrude([counterClockwise(slotRing)], thickness + 2)).translate([0, 0, -1]));
  // The cone from the slot's top to the front, carried on 1 mm past the front at its own slope.
  const coneHeight = thickness - T_CLIP_SEAT_SLOT_DEPTH;
  const slope = (T_CLIP_SEAT_CONE_TOP - T_CLIP_SEAT_CONE_BOTTOM) / 2 / coneHeight;
  const cone = keep(keep(Manifold.cylinder(coneHeight + 1, T_CLIP_SEAT_CONE_BOTTOM / 2, T_CLIP_SEAT_CONE_TOP / 2 + slope, 96)).translate([0, 0, T_CLIP_SEAT_SLOT_DEPTH]));
  const seat = keep(disc.subtract(keep(Manifold.union([slot, cone]))));
  return keep(seat.translate([0, radius, -thickness / 2]));
}

/**
 * What a seat that cuts its own hole (Discussion #2482) takes away when it is grouped, in the seat's own frame: the
 * round hole from the seat's front through the rest of the wall, and the seat's slot and cone, so the part's material
 * does not fill them again. The seat is added as a solid and every hole of a group cuts every solid, so the cutter
 * leaves out what the seat itself is: the part ends up as if the hole had been cut through it first and the seat set in
 * afterwards, the two steps it took by hand before.
 */
function tClipSeatCutter(runtime: ManifoldToplevel, wall: number, keep: Keep): Solid {
  const { Manifold } = runtime;
  const radius = T_CLIP_SEAT_DIAMETER / 2;
  const thickness = T_CLIP_SEAT_THICKNESS;
  // Through the rest of the wall, with the seat's own number of sides so its round wall lines up with the seat's.
  const reach = Math.max(normalizeTClipSeatWall(wall) - thickness, 0) + T_CLIP_SEAT_HOLE_OVERRUN;
  const front = keep(keep(Manifold.cylinder(reach, radius, radius, 128)).translate([0, 0, thickness]));
  const slotHalf = T_CLIP_SEAT_SLOT_WIDTH / 2;
  const slotRing = roundedRectangle(-slotHalf, -T_CLIP_SEAT_SLOT_LENGTH / 2, slotHalf, T_CLIP_SEAT_SLOT_LENGTH / 2, [slotHalf, slotHalf, slotHalf, slotHalf]);
  // The slot open 1 mm behind the seat's back, as the seat's own is, and on to where the hole ends, so it does not mark
  // the part past it. The cone goes on past the seat's front only as far as the seat's own does (at most 1 mm, where
  // the hole is wider): carried on at its slope through a thick wall, it grew wider than the hole and cut round it.
  const slot = keep(keep(Manifold.extrude([counterClockwise(slotRing)], thickness + reach + 1)).translate([0, 0, -1]));
  const coneHeight = thickness - T_CLIP_SEAT_SLOT_DEPTH;
  const slope = (T_CLIP_SEAT_CONE_TOP - T_CLIP_SEAT_CONE_BOTTOM) / 2 / coneHeight;
  const past = Math.min(reach, 1);
  const cone = keep(keep(Manifold.cylinder(coneHeight + past, T_CLIP_SEAT_CONE_BOTTOM / 2, T_CLIP_SEAT_CONE_TOP / 2 + slope * past, 96)).translate([0, 0, T_CLIP_SEAT_SLOT_DEPTH]));
  const cutter = keep(Manifold.union([front, slot, cone]));
  return keep(cutter.translate([0, radius, -thickness / 2]));
}

/*
 * The joiner (Discussion #2533): a flat plate that sits behind the seam where two finished boards meet, with pegs that
 * go from behind into the slots of both boards, so the boards stay in line and their slots keep one grid across the
 * seam. It stands as it hangs: the plate at the back (-z), against the wall, the pegs pointing forward through the
 * boards and ending flush with their front. Printed lying on its plate, the pegs stand upright and need no supports.
 *
 * The seam runs through the plate's middle, along its longer side: a tall joiner joins boards side by side, a wide one
 * at least MIN_SKADIS_JOINER_ACROSS tall boards one above the other. The pegs sit on the boards' grid, columns and rows 20 mm apart with a slot on every
 * second place, centred on the plate, and in every slot the plate covers, except where a slot would lie closer to the
 * seam than a board's slots lie to its edge.
 * When the grid carries on across the seam, the slots of both boards lie on it, wherever along the seam the joiner
 * sits. Each peg is the slot less the room per side, with its tip chamfered so it finds the slot.
 */
/** The chamfer round a peg's tip. */
const JOINER_TIP = 0.5;

export type SkadisJoinerLayout = {
  /** Whether the seam runs up the plate (boards side by side) or across it (boards one above the other). */
  seam: "vertical" | "horizontal";
  /** The centres of the pegs, y from the plate's bottom. */
  pegs: Array<{ x: number; y: number }>;
  /** The pegs on either side of the seam: left and right, or below and above. */
  first: number;
  second: number;
  /** The peg's width and height. */
  pegWidth: number;
  pegHeight: number;
};

/** The joiner's pegs: the grid's places the plate covers, less those across the seam. */
export function skadisJoinerLayout(width: number, height: number, clearance?: number): SkadisJoinerLayout {
  const gap = normalizeSkadisClearance(clearance);
  const pegWidth = Math.max(1, SKADIS_SLOT_WIDTH - 2 * gap);
  const pegHeight = Math.max(1, SKADIS_SLOT_HEIGHT - 2 * gap);
  const seam = width > height && height >= MIN_SKADIS_JOINER_ACROSS - 1e-9 ? "horizontal" : "vertical";
  const columns = Math.max(1, Math.floor((width - 2 * SKADIS_JOINER_MARGIN - pegWidth) / SKADIS_BOARD_STEP + 1e-9) + 1);
  const places = Math.max(1, Math.floor((height - 2 * SKADIS_JOINER_MARGIN - pegHeight) / SKADIS_BOARD_STEP + 1e-9) + 1);
  const xAt = (i: number) => (i - (columns - 1) / 2) * SKADIS_BOARD_STEP;
  const yAt = (k: number) => (k - (places - 1) / 2) * SKADIS_BOARD_STEP;
  // A board keeps at least BOARD_EDGE between a slot and its edge, so no slot lies closer than that to the seam.
  const crosses = (x: number, y: number) => (seam === "vertical" ? Math.abs(x) < SKADIS_SLOT_WIDTH / 2 + BOARD_EDGE - 1e-6 : Math.abs(y) < SKADIS_SLOT_HEIGHT / 2 + BOARD_EDGE - 1e-6);
  // Either half of the grid fits the boards; the one with more pegs, and of two alike the one with a peg at the bottom
  // left, is taken.
  const pick = (parity: number) => {
    const pegs: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < columns; i += 1) {
      for (let k = 0; k < places; k += 1) if ((i + k) % 2 === parity && !crosses(xAt(i), yAt(k))) pegs.push({ x: xAt(i), y: yAt(k) });
    }
    return pegs;
  };
  const even = pick(0);
  const odd = pick(1);
  const centred = odd.length > even.length ? odd : even;
  const along = (peg: { x: number; y: number }) => (seam === "vertical" ? peg.x : peg.y);
  return {
    seam,
    pegs: centred.map(({ x, y }) => ({ x, y: height / 2 + y })),
    first: centred.filter((peg) => along(peg) < 0).length,
    second: centred.filter((peg) => along(peg) > 0).length,
    pegWidth,
    pegHeight,
  };
}

/** The joiner's plate thickness: the depth less the board the pegs pass through. */
export function skadisJoinerPlate(depth: number, board?: number) {
  return Math.max(MIN_SKADIS_JOINER_PLATE, depth - normalizeSkadisBoard(board));
}

/** The joiner drawn plain from boxes: the plate and a square peg in every slot. */
function skadisJoinerPlainBoxes(width: number, height: number, depth: number, board: number, clearance: number): SkadisBox[] {
  const layout = skadisJoinerLayout(width, height, clearance);
  const front = depth / 2;
  const plateFront = front - board;
  return [
    { x0: -width / 2, x1: width / 2, y0: 0, y1: height, z0: -front, z1: plateFront },
    ...layout.pegs.map(({ x, y }) => ({ x0: x - layout.pegWidth / 2, x1: x + layout.pegWidth / 2, y0: y - layout.pegHeight / 2, y1: y + layout.pegHeight / 2, z0: plateFront - 0.01, z1: front })),
  ];
}

/** The joiner built by Manifold: the plate with rounded corners and the pegs, round at their ends like the slots. */
function skadisJoinerSolid(runtime: ManifoldToplevel, width: number, height: number, depth: number, board: number, clearance: number, keep: Keep): Solid {
  const { Manifold } = runtime;
  const layout = skadisJoinerLayout(width, height, clearance);
  const front = depth / 2;
  const plateFront = front - board;
  const corner = Math.min(3, width / 4, height / 4);
  const plate = keep(keep(Manifold.extrude([counterClockwise(roundedRectangle(-width / 2, 0, width / 2, height, [corner, corner, corner, corner]))], plateFront + front)).translate([0, 0, -front]));
  const half = layout.pegWidth / 2;
  const tip = Math.min(JOINER_TIP, half / 2, board / 2);
  const ring = (grow: number) => roundedRectangle(-half - grow, -layout.pegHeight / 2 - grow, half + grow, layout.pegHeight / 2 + grow, [half + grow, half + grow, half + grow, half + grow]);
  // One peg from inside the plate to the front, its last `tip` narrowing by as much all round, moved to every slot.
  const peg = keep(Manifold.hull([
    ...ring(0).map(([x, y]) => [x, y, plateFront - 0.5] as Vec3),
    ...ring(0).map(([x, y]) => [x, y, front - tip] as Vec3),
    ...ring(-tip).map(([x, y]) => [x, y, front] as Vec3),
  ]));
  return keep(Manifold.union([plate, ...layout.pegs.map(({ x, y }) => keep(peg.translate([x, y, 0])))]));
}

/*
 * The edge joiner (Discussion #2533): a joiner that takes no slot. It is a clip, U-shaped in section, that slides over
 * the outer edge of two boards where they meet, half on each, so the boards stay flush and their edges in line. Two of
 * them, one on the top edge and one on the bottom, hold boards side by side; turned a quarter round, on the left and
 * right edge, boards one above the other.
 *
 * It stands as it hangs on a top edge: its back at -z, against the wall, reaching down behind the boards; the bridge
 * over the edge at the top; and the low front lip in front of the boards, lower than the room between a board's edge
 * and its first slots, so it covers none of them. The width runs along the edge. The gap between back and lip is the
 * board's thickness and the room, and the inner ends of back and lip are chamfered so the clip finds the board.
 * Printed lying on its bridge, back and lip stand upright and it needs no supports.
 */
/** The chamfer at the inner ends of back and lip, and round the bridge's outer edges. */
const EDGE_JOINER_CHAMFER = 0.6;

/** The edge joiner's back thickness: the depth less the board, the room and the front lip. */
export function skadisEdgeJoinerPlate(depth: number, board?: number, clearance?: number) {
  return Math.max(MIN_SKADIS_JOINER_PLATE, depth - normalizeSkadisBoard(board) - normalizeSkadisClearance(clearance) - SKADIS_EDGE_JOINER_FRONT);
}

/** The edge joiner's depth for a back this thick on this board. */
export function skadisEdgeJoinerDepth(plate: number, board?: number, clearance?: number) {
  return Math.max(MIN_SKADIS_JOINER_PLATE, plate) + normalizeSkadisBoard(board) + normalizeSkadisClearance(clearance) + SKADIS_EDGE_JOINER_FRONT;
}

/** The edge joiner's section, front to back and bottom to top: where its back, gap, lip and bridge lie. */
function skadisEdgeJoinerSection(height: number, depth: number, board: number, clearance: number) {
  const back = -depth / 2;
  const plateFront = back + skadisEdgeJoinerPlate(depth, board, clearance);
  const lipBack = plateFront + board + clearance;
  const front = depth / 2;
  // The bridge as thick as the back, at least 2 mm, and the lip at most its height below it, never below the back.
  const bridge = Math.min(Math.max(2, plateFront - back), height / 3);
  const lipBottom = Math.max(height - bridge - SKADIS_EDGE_JOINER_LIP, 0);
  return { back, plateFront, lipBack, front, bridgeBottom: height - bridge, lipBottom };
}

/** The edge joiner drawn plain from boxes: the back, the bridge and the lip. */
function skadisEdgeJoinerPlainBoxes(width: number, height: number, depth: number, board: number, clearance: number): SkadisBox[] {
  const s = skadisEdgeJoinerSection(height, depth, board, clearance);
  return [
    { x0: -width / 2, x1: width / 2, y0: 0, y1: height, z0: s.back, z1: s.plateFront },
    { x0: -width / 2, x1: width / 2, y0: s.bridgeBottom, y1: height, z0: s.plateFront - 0.01, z1: s.lipBack + 0.01 },
    { x0: -width / 2, x1: width / 2, y0: s.lipBottom, y1: height, z0: s.lipBack, z1: s.front },
  ];
}

/** The edge joiner built by Manifold: its section, chamfered, run along the edge. */
function skadisEdgeJoinerSolid(runtime: ManifoldToplevel, width: number, height: number, depth: number, board: number, clearance: number, keep: Keep): Solid {
  const { Manifold } = runtime;
  const s = skadisEdgeJoinerSection(height, depth, board, clearance);
  const c = Math.min(EDGE_JOINER_CHAMFER, (s.plateFront - s.back) / 3, (s.front - s.lipBack) / 3);
  // The section in (z, y): up the back's face, over the bridge, down the lip and back up inside, round the gap.
  const section: Ring = [
    [s.back, 0],
    [s.plateFront - c, 0],
    [s.plateFront, c],
    [s.plateFront, s.bridgeBottom],
    [s.lipBack, s.bridgeBottom],
    [s.lipBack, s.lipBottom + c],
    [s.lipBack + c, s.lipBottom],
    [s.front, s.lipBottom],
    [s.front, height - c],
    [s.front - c, height],
    [s.back + c, height],
    [s.back, height - c],
  ];
  // Drawn in (-z, y) and run along local z, which the quarter turn round y lays along x.
  const outline = counterClockwise(section.map(([z, y]) => [-z, y] as [number, number]));
  return keep(keep(keep(Manifold.extrude([outline], width)).rotate([0, 90, 0])).translate([-width / 2, 0, 0]));
}

/*
 * The snap peg (Discussion #2921): one peg for things to hang on, which clicks into a slot and does not come out when
 * something is lifted off it. It is our own design, worked out from the slot alone.
 *
 * Everything that carries the load is rigid. A tab goes through the slot and rests on its lower end, a nose at the tab's
 * end drops down behind the board, and the block in front reaches 10 mm below the slot, so the weight on the arm turns
 * the block against the board and pulls the nose against its back. Above the tab a thin arm runs back through the slot
 * from deep inside the block. It is the spring: the peg goes in raised by the nose, which bends the arm down; once the
 * nose is behind the board the arm springs up, pushes the peg down by the nose's height with a click and then fills the
 * slot above the tab. Lifting the peg against the spring takes it off again.
 *
 * The whole peg is one outline of the same thickness, so it prints lying flat without supports and its layers run along
 * the spring and the arm, not across them. It is as thick as the slot is wide less the room on both sides. The slot's
 * ends are round, so the square edges of tab and spring touch them before their middle: `half` below is how far from the
 * slot's middle that is.
 *
 * It lies as it is printed: width (x) up the wall, height (y) its thickness, depth (z) from the nose behind the board
 * (-z) to the arm's end. In the measures below y runs up the wall from the slot's middle and z out of the board's front.
 */
export const DEFAULT_SNAP_PEG_ARM = 30;
export const DEFAULT_SNAP_PEG_ARM_THICKNESS = 8;
export const DEFAULT_SNAP_PEG_TIP = 6;
/** How far the nose reaches below the slot's end, and how thick it is behind the board. */
export const SNAP_PEG_NOSE = 2.2;
const SNAP_PEG_NOSE_THICKNESS = 2.5;
/** The spring's thickness, its least length from its root to the point that touches the slot, and how hard it is bent when seated. */
const SNAP_PEG_SPRING = 1.5;
/** How far the spring can bend back into the block. */
const SNAP_PEG_SPRING_ROOM = 0.6;
const SNAP_PEG_SPRING_LENGTH = 16;
const SNAP_PEG_PRELOAD = 0.3;
/** The block in front of the board: how far it reaches below and above the slot's middle, and its wall before the spring's root. */
const SNAP_PEG_BELOW = SKADIS_SLOT_HEIGHT / 2 + 10.5;
const SNAP_PEG_ABOVE = SKADIS_SLOT_HEIGHT / 2 + 3.5;
const SNAP_PEG_WALL = 3;

export type SnapPegOptions = Partial<Pick<WorkplaneShape, "skadisArm" | "skadisArmThickness" | "skadisTip" | "skadisBoard" | "skadisClearance">>;

/** The snap peg's arm, its thickness and its tip: held to the hook arm's ranges, with starting values of their own. */
export function snapPegArm(shape: SnapPegOptions) {
  return {
    arm: normalizeSkadisArm(numberOr(shape.skadisArm, DEFAULT_SNAP_PEG_ARM)),
    thickness: normalizeSkadisArmThickness(numberOr(shape.skadisArmThickness, DEFAULT_SNAP_PEG_ARM_THICKNESS)),
    tip: normalizeSkadisTip(numberOr(shape.skadisTip, DEFAULT_SNAP_PEG_TIP)),
  };
}

/** Where everything on the snap peg lies, for its settings. */
export function snapPegPlan(shape: SnapPegOptions) {
  const { arm, thickness, tip } = snapPegArm(shape);
  const board = normalizeSkadisBoard(shape.skadisBoard);
  const gap = normalizeSkadisClearance(shape.skadisClearance);
  const round = SKADIS_SLOT_WIDTH / 2;
  const across = round - gap;
  const half = SKADIS_SLOT_HEIGHT / 2 - round + Math.sqrt(round * round - across * across);
  // The spring touches the slot just before the board's back. Its root lies as deep in the block as its length needs.
  const touch = board - 1;
  const root = SNAP_PEG_SPRING_LENGTH - Math.min(4, touch);
  const length = root + touch;
  const travel = SNAP_PEG_NOSE + SNAP_PEG_PRELOAD;
  // How far a spring bent by its whole travel at the touching point has moved at the board's front: it stays below the
  // slot's front edge there while the peg goes in.
  const part = root / length;
  const springFront = half - SNAP_PEG_NOSE - 0.1 + travel * part * part * (3 - part) / 2;
  // Its end is low enough to enter the slot by itself, and swings further than the touching point.
  const back = board + gap + SNAP_PEG_NOSE_THICKNESS;
  const springEnd = half - SNAP_PEG_NOSE - 0.3;
  const endTravel = travel * (1 + (1.5 * (back - touch)) / length);
  const body = root + SNAP_PEG_WALL;
  return {
    arm, thickness, tip, board, gap, half, touch, root, back, body, springFront, springEnd,
    springTop: half + SNAP_PEG_PRELOAD,
    tabTop: half - SNAP_PEG_NOSE - SNAP_PEG_SPRING - 0.5,
    noseTop: springEnd - 1 - endTravel - 0.4,
    bottom: -SNAP_PEG_BELOW,
    top: Math.max(SNAP_PEG_ABOVE, -SNAP_PEG_BELOW + thickness + tip),
    front: body + arm,
    slab: 2 * across,
  };
}

export type SnapPegPlan = ReturnType<typeof snapPegPlan>;

/** The snap peg's box: up the wall, its thickness, and from the nose to the arm's end. */
export function snapPegSize(shape: SnapPegOptions) {
  const plan = snapPegPlan(shape);
  return { width: plan.top - plan.bottom, height: plan.slab, depth: plan.back + plan.front };
}

/** The upright end of the arm: as thick as the arm, at most 5 mm and half the arm's length. */
function snapPegTipThickness({ arm, thickness }: SnapPegPlan) {
  return Math.min(5, thickness, arm / 2);
}

/** The snap peg drawn plain from boxes: the block, the arm with its tip, the tab and the nose. */
function snapPegPlainBoxes(shape: SnapPegOptions): SkadisBox[] {
  const plan = snapPegPlan(shape);
  const x = (plan.top + plan.bottom) / 2;
  const z = (plan.front - plan.back) / 2;
  const box = (y0: number, y1: number, z0: number, z1: number): SkadisBox => ({ x0: y0 - x, x1: y1 - x, y0: 0, y1: plan.slab, z0: z0 - z, z1: z1 - z });
  const armTop = plan.bottom + plan.thickness;
  const boxes = [
    box(plan.bottom, SNAP_PEG_ABOVE, 0, plan.body),
    box(plan.bottom, armTop, plan.body - 0.01, plan.front),
    box(-plan.half, plan.tabTop, -plan.board - plan.gap, 0.01),
    box(-plan.half - SNAP_PEG_NOSE, plan.noseTop, -plan.back, -plan.board - plan.gap + 0.01),
  ];
  if (plan.tip > 0) boxes.push(box(armTop - 0.01, armTop + plan.tip, plan.front - snapPegTipThickness(plan), plan.front));
  return boxes;
}

/** The snap peg's spring as (y, z): level inside the block, up to where it touches the slot, then down to its end. */
function snapPegSpringRing({ springFront, springTop, springEnd, root, touch, back }: SnapPegPlan): Ring {
  return [
    [springFront - SNAP_PEG_SPRING, root + 1],
    [springFront - SNAP_PEG_SPRING, 0],
    [springTop - SNAP_PEG_SPRING, -touch],
    [springEnd - 1, -back],
    [springEnd, -back],
    [springTop, -touch],
    [springFront, 0],
    [springFront, root + 1],
  ];
}

/** The tab through the slot and the nose behind the board, as (y, z). */
function snapPegTabRing({ half, board, gap, back, noseTop, tabTop, touch }: SnapPegPlan): Ring {
  return [
    [-half, 0.5],
    [-half, -board - gap],
    [-half - SNAP_PEG_NOSE, -board - gap],
    [-half - SNAP_PEG_NOSE, -board - gap - 0.8],
    [-half + 0.2, -back],
    [noseTop, -back],
    [tabTop, -touch],
    [tabTop, 0.5],
  ];
}

/**
 * The snap peg's measures for its exact body (skadisSolid.ts), the same as snapPegSolid builds its mesh from: the plan,
 * the roundings of the block and arm, the spring's and the tab's outlines and the slots beside the spring.
 */
export function skadisCadSnapPeg(shape: SkadisGeometryOptions) {
  if (normalizeSkadisPart(shape.skadisPart) !== "snapPeg") return null;
  const plan = snapPegPlan(shape);
  const tipThickness = snapPegTipThickness(plan);
  const tipBack = plan.front - tipThickness;
  return {
    part: "snapPeg" as const,
    ...plan,
    tipBack,
    above: SNAP_PEG_ABOVE,
    armTop: plan.bottom + plan.thickness,
    inner: Math.min(2.5, (tipBack - plan.body) * 0.45),
    outer: Math.min(1.5, tipThickness * 0.45),
    spring: snapPegSpringRing(plan),
    tab: snapPegTabRing(plan),
    slots: [[plan.tabTop, plan.springFront - SNAP_PEG_SPRING], [plan.springFront, plan.springFront + SNAP_PEG_SPRING_ROOM]] as [number, number][],
  };
}

export type SkadisCadSnapPeg = NonNullable<ReturnType<typeof skadisCadSnapPeg>>;

/** The snap peg built by Manifold: its outline, rounded where hands and loads are, pulled up to its thickness. */
function snapPegSolid(runtime: ManifoldToplevel, shape: SnapPegOptions, keep: Keep): Solid {
  const { Manifold, CrossSection } = runtime;
  const plan = snapPegPlan(shape);
  const { body, front, root, back, springFront, tabTop, bottom } = plan;
  // Rings as (y, z), drawn as (x, -z) so that the outline lies flat after the turn at the end.
  const section = (ring: Ring) => keep(new CrossSection([counterClockwise(ring.map(([y, z]) => [y, -z] as [number, number]))], "Positive"));
  const rectangle = (y0: number, y1: number, z0: number, z1: number) => section([[y0, z0], [y1, z0], [y1, z1], [y0, z1]]);
  const grown = (from: Section, by: number) => keep(from.offset(by, "Round", 2, 48));
  const tipBack = front - snapPegTipThickness(plan);
  const armTop = bottom + plan.thickness;

  // The block and the arm: first the inner corners rounded, then the outer ones. The block runs on behind the board's
  // front and is cut there, so its face on the board stays flat to the edge.
  let holder = keep(rectangle(bottom, SNAP_PEG_ABOVE, -10, body).add(rectangle(bottom, armTop, 0, front)));
  if (plan.tip > 0) holder = keep(holder.add(rectangle(bottom, armTop + plan.tip, tipBack, front)));
  const inner = Math.min(2.5, (tipBack - body) * 0.45);
  const outer = Math.min(1.5, snapPegTipThickness(plan) * 0.45);
  holder = grown(grown(holder, inner), -inner);
  holder = grown(grown(holder, -outer), outer);
  holder = keep(holder.intersect(rectangle(bottom - 1, plan.top + 1, 0, front + 1)));

  // The spring: level inside the block, rising to where it touches the slot, then falling to its end.
  const spring = section(snapPegSpringRing(plan));
  // The room round it in the block, with round ends so that the spring does not break off at a notch.
  const room = keep(rectangle(tabTop, springFront + SNAP_PEG_SPRING_ROOM, -2, root).subtract(spring));
  holder = keep(holder.subtract(grown(grown(room, -0.25), 0.25)));

  // The tab through the slot and the nose behind the board, whose slope lifts the peg as it is pushed in.
  const tab = section(snapPegTabRing(plan));
  const outline = keep(keep(holder.add(spring)).add(tab));
  const solid = keep(Manifold.extrude(outline, plan.slab));
  return keep(keep(solid.rotate([-90, 0, 0])).translate([-(plan.top + bottom) / 2, 0, -(front - back) / 2]));
}

function geometryFromSolid(solid: Solid) {
  const mesh = solid.getMesh();
  const vertCount = mesh.numVert;
  let positions: Float32Array;
  if (mesh.numProp === 3) {
    positions = new Float32Array(mesh.vertProperties);
  } else {
    positions = new Float32Array(vertCount * 3);
    for (let v = 0; v < vertCount; v += 1) {
      const src = v * mesh.numProp;
      positions[v * 3] = mesh.vertProperties[src];
      positions[v * 3 + 1] = mesh.vertProperties[src + 1];
      positions[v * 3 + 2] = mesh.vertProperties[src + 2];
    }
  }
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  raw.setIndex(new THREE.BufferAttribute(new Uint32Array(mesh.triVerts), 1));
  return raw;
}

/** The body drawn plain from boxes: the hook with sharp outer edges, the bin and cup square, the board without slots. */
function skadisPlainGeometry(options: SkadisGeometryOptions) {
  const plan = skadisPartPlan(options);
  if (plan.part === "hook") {
    const body = skadisBody(options);
    return boxesToGeometry(body.boxes, body.fillets);
  }
  if (skadisPartWithoutHooks(plan.part) && plan.part !== "board") return boxesToGeometry(skadisPlainBoxes(options));
  return boxesToGeometry(skadisPlainBoxes(options), skadisHookFillets(plan.width, plan.height, plan.plateBack, plan.gap, plan.fillet, 0, skadisHooksInEveryRow(options), plan.snapLock, skadisHookPlacing(options)));
}

/** The body built by Manifold; plain from boxes until Manifold has loaded, and when it cannot build the body. */
function createSkadisPartGeometry(options: SkadisGeometryOptions): THREE.BufferGeometry {
  const runtime = loadedManifoldRuntime();
  if (!runtime) requestManifoldRuntime();
  if (runtime) {
    const made: Array<{ delete: () => void }> = [];
    const keep = <T extends { delete: () => void }>(value: T) => {
      made.push(value);
      return value;
    };
    try {
      const solid = skadisPartSolid(runtime, options, keep);
      if (solid.status() === "NoError" && !solid.isEmpty()) {
        const raw = geometryFromSolid(solid);
        const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
        raw.dispose();
        geometry.computeBoundingBox();
        return geometry;
      }
    } catch {
      // Drawn plain below rather than not at all.
    } finally {
      new Set(made).forEach((value) => freeManifold(value));
    }
  }
  const indexed = skadisPlainGeometry(options);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(30));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}

/**
 * Whether the part is built by Manifold, so that it is drawn again once Manifold has loaded: the bin, cup and board,
 * and a hook with rounded outer edges, a holder in front or the snap lock.
 */
export function skadisNeedsKernel(part?: string | null, round?: number, clearance?: number, style?: string | null, snapLock?: boolean) {
  return normalizeSkadisPart(part) !== "hook" || normalizeSkadisRound(round, clearance) > STOP_TOLERANCE || normalizeSkadisHookStyle(style) !== "standard" || snapLock === true;
}

/** A closed, watertight Nordic hook, bin, cup or board from y = 0 to y = height, centred in x and z. */
export function createSkadisGeometry(options: SkadisGeometryOptions): THREE.BufferGeometry {
  if (skadisNeedsKernel(options.skadisPart, options.skadisRound, options.skadisClearance, options.skadisHookStyle, options.skadisSnapLock)) return createSkadisPartGeometry(options);
  const body = skadisBody(options);
  const indexed = boxesToGeometry(body.boxes, body.fillets);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(30));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}

/** Same measures as hookSolids, armSolids and snapLockSolid. The accessories and rounded outer edges have their own profiles. */
export function skadisCadHook(shape: SkadisBodyOptions & { skadisRound?: number }) {
  if (normalizeSkadisPart(shape.skadisPart) !== "hook" || normalizeSkadisRound(shape.skadisRound, shape.skadisClearance) > STOP_TOLERANCE) return null;
  const arm = skadisArmPlan(shape);
  // arm.gap is the space between the fork's prongs, not the board clearance.
  const { width, height, plateBack } = arm;
  const gap = normalizeSkadisClearance(shape.skadisClearance);
  const radius = normalizeSkadisFillet(shape.skadisFillet, gap);
  const placing = skadisHookPlacing(shape);
  const snapLock = skadisHasSnapLock(shape);
  const hooks = skadisHookBoxes(width, height, plateBack, gap, 0, false, snapLock, placing);
  if (hooks.length > 100) return null;
  const fillets = skadisHookFillets(width, height, plateBack, gap, radius, 0, false, snapLock, placing);
  // The tongues with their catches, and the measures of the cuts round them.
  const plan = skadisSnapLockPlan(shape);
  const lock = plan ? { ...plan, carrier: SNAP_CARRIER, cut: SNAP_CUT, slope: SNAP_SLOPE, catchLength: SNAP_CATCH } : null;
  return { arm, hooks, fillets, radius, arms: armRanges(arm), lock };
}

export type SkadisCadHook = NonNullable<ReturnType<typeof skadisCadHook>>;

/**
 * The most slots a slot back's exact body is cut with (a back 2.5 m wide). Every slot is one more cutter for the
 * kernel; a wider back keeps its mesh, as it had before, in STEP files and for the edge tools.
 */
export const SKADIS_RAIL_EXACT_MAX_SLOTS = 100;

/**
 * The slot back's measures for its exact body (skadisSolid.ts), the same as skadisRailSolid cuts its mesh with: the
 * plate's box, the slot's kind, the centres of the slots across the width and how high their stops' centres lie.
 */
export function skadisCadRail(shape: SkadisGeometryOptions) {
  if (normalizeSkadisPart(shape.skadisPart) !== "rail") return null;
  const { width, height, depth } = skadisPartPlan(shape);
  const slots = skadisRailSlots(width);
  if (slots.length > SKADIS_RAIL_EXACT_MAX_SLOTS) return null;
  return { part: "rail" as const, width, height, depth, slot: normalizeSkadisRailSlot(shape.skadisRailSlot), slots, stop: height - skadisRailStop(height) };
}

export type SkadisCadRail = NonNullable<ReturnType<typeof skadisCadRail>>;

/**
 * The slot peg's measures for its exact body (skadisSolid.ts), the same as skadisRailPegSolid turns its mesh from: half
 * its cross-section as (radius, height above the wall), and the screw hole with its countersink at the head. The peg
 * has one fixed size, so there is nothing else to take from the shape.
 */
export function skadisCadRailPeg(shape: SkadisGeometryOptions) {
  if (normalizeSkadisPart(shape.skadisPart) !== "railPeg") return null;
  return { part: "railPeg" as const, profile: railPegHalfProfile(), height: SKADIS_RAIL_PEG_HEIGHT, hole: SKADIS_SCREW_HOLE, head: SKADIS_SCREW_HEAD };
}

export type SkadisCadRailPeg = NonNullable<ReturnType<typeof skadisCadRailPeg>>;

/** The most hooks, pegs and lips a box's or cup's exact body is built with; a larger one keeps its mesh, as the hook does. */
const HOLDER_EXACT_MAX_PIECES = 100;

/** A room of the bin in the floor plane: its two front corners rounded; one that starts before its back ends there. */
export type SkadisCadRoom = { x0: number; x1: number; z0: number; z1: number; corner: number };

/**
 * The radius a rounded rectangle this wide and deep is drawn with (roundedRectangle). It stops a hair before half the
 * width, which would leave a flat of 2 micrometres between two arcs: the exact body takes the whole half circle.
 */
function heldCorner(radius: number, across: number, deep: number) {
  const held = clamp(radius, 0, Math.max(0, Math.min(across, deep) / 2 - 1e-3));
  return across - 2 * held < 2.1e-3 ? across / 2 : held;
}

/**
 * The Nordic Box's or Cup's measures for its exact body (skadisSolid.ts), the same as skadisPartSolid builds its mesh
 * with, less the hundredths by which the mesh lets its pieces overlap. Null for the other parts.
 */
export function skadisCadHolder(shape: SkadisGeometryOptions & { skadisRound?: number }) {
  const plan = skadisPartPlan(shape);
  if (plan.part !== "bin" && plan.part !== "cup") return null;
  const { width, height, wall, back, front, plateBack, holder, corner, gap, round, fillet } = plan;
  const everyRow = skadisHooksInEveryRow(shape);
  const placing = skadisHookPlacing(shape);
  const hooks = skadisHookBoxes(width, height, plateBack, gap, 0, everyRow, plan.snapLock, placing);
  if (hooks.length > HOLDER_EXACT_MAX_PIECES) return null;
  const rounded = round > STOP_TOLERANCE ? round : 0;
  const fillets = skadisHookFillets(width, height, plateBack, gap, fillet, rounded, everyRow, plan.snapLock, placing);
  const locked = skadisSnapLockPlan(shape);
  const lock = locked ? { ...locked, carrier: SNAP_CARRIER, cut: SNAP_CUT, slope: SNAP_SLOPE, catchLength: SNAP_CATCH } : null;
  const notches = skadisNotches(shape).map((notch) => ({ ...notch, radius: heldCorner(notch.radius, notch.width, Infinity) }));
  const floor = Math.max(plan.floor, 0);
  // `lock` is null without a hook in the top row, set by hand: the back is as thick as with a tongue all the same, and
  // whatever goes by that thickness asks `snapLock`.
  const common = { width, height, plateBack, back, front, wall, floor, hooks, fillets, round: rounded, snapLock: plan.snapLock, lock, notches };
  if (plan.part === "cup") {
    const inner = width / 2 - wall >= 0.25 && holder / 2 - wall >= 0.25 ? { rx: width / 2 - wall, rz: holder / 2 - wall } : null;
    return { part: "cup" as const, ...common, middle: plateBack + holder / 2, rx: width / 2, rz: holder / 2, half: plan.backWidth / 2, inner, beside: skadisCupNotchBeside(shape) };
  }
  const sized = skadisRaised(shape, plan);
  const label = skadisHasLabel(sized) ? skadisLabelPlan(sized) : null;
  const face = front - (label?.reach ?? 0);
  const deeper = plan.snapLock ? back - wall : 0;
  const room = (x0: number, z0: number, x1: number, z1: number, radius: number): SkadisCadRoom => {
    // As roomRing: with the snap lock's thicker back the corners may start before the room does.
    const plain = heldCorner(radius, x1 - x0, z1 - z0);
    const longer = heldCorner(radius, x1 - x0, z1 - z0 + deeper);
    return { x0, x1, z0, z1, corner: longer <= plain + 1e-9 ? plain : longer };
  };
  const hollow = width - 2 * wall >= 0.5 && face - plateBack - back - wall >= 0.5;
  const dividers = skadisDividerPlan(shape);
  const own = dividers?.insert ?? null;
  return {
    part: "bin" as const,
    ...common,
    face,
    outline: { x0: -width / 2, x1: width / 2, z0: plateBack, z1: face, corner: heldCorner(corner, width, face - plateBack) },
    room: hollow ? room(-width / 2 + wall, plateBack + back, width / 2 - wall, face - wall, Math.max(0, corner - wall)) : null,
    dividers: dividers && { xs: dividers.xs, zs: dividers.zs, thickness: dividers.thickness, bottom: dividers.bottom, top: dividers.top },
    insert: dividers && own && {
      outer: room(own.x0, own.z0, own.x1, own.z1, own.corner),
      inner: room(own.x0 + own.wall, own.z0 + own.wall, own.x1 - own.wall, own.z1 - own.wall, dividers.corner),
      bottom: floor + SKADIS_INSERT_LIFT,
    },
    label: label && {
      rail: label.width / 2 + SKADIS_LABEL_PLAY + SKADIS_LABEL_RAIL,
      slot: label.width / 2 + SKADIS_LABEL_PLAY,
      window: label.width / 2 + SKADIS_LABEL_PLAY - SKADIS_LABEL_LIP,
      rest: height - label.height - SKADIS_LABEL_PLAY,
      bottom: height - label.height - SKADIS_LABEL_PLAY - LABEL_STOP,
      depth: label.slot,
      reach: label.reach,
    },
  };
}

export type SkadisCadHolder = NonNullable<ReturnType<typeof skadisCadHolder>>;

/**
 * A Wall-System part that has an exact body: the hook with or without its snap lock, the box, the cup, the slot back,
 * the slot peg or the snap peg. The other accessories keep their mesh.
 */
export type SkadisCadPart = SkadisCadHook | SkadisCadHolder | SkadisCadRail | SkadisCadRailPeg | SkadisCadSnapPeg;

export function skadisCadPart(shape: SkadisGeometryOptions & { skadisRound?: number }): SkadisCadPart | null {
  return skadisCadRail(shape) ?? skadisCadRailPeg(shape) ?? skadisCadSnapPeg(shape) ?? skadisCadHolder(shape) ?? skadisCadHook(shape);
}
