/*
 * The egg (Discussion #3018): whole, or as two hollow halves that close again, laid out side by side ready to print.
 *
 * Its half-section is two quarter ellipses that meet at the widest point: a short one below, a long one above. A flat
 * base cuts the lower one off, a string hole the upper one; the ellipse is drawn that much longer, so the egg always
 * fills its height and both stay true arcs.
 *
 * The halves part at the widest point. The lower one carries a neck that goes up into the upper one:
 *   - `screw`: a thread on the neck and in the upper half, 45 degree flanks 0.3 of the pitch deep, as a screw lid's,
 *   - `slip`: plain, held by friction,
 *   - `hinge`: a hinge behind and the bead at the front only (eggHinge.ts),
 *   - `click`: a bead round the neck that springs into a groove. How far it stands past the socket's wall (`eggBead`) is
 *     what the halves have to stretch by to close; the gap changes nothing of that.
 * The socket is measured from the outside in, at its far end, where the egg has narrowed the most: a skin of plastic,
 * the thread's or the groove's depth, the gap, and the wall of the neck. It is a little deeper than the neck is long,
 * so the seam closes before the neck touches bottom. Neck and socket are the same outline, the gap apart all round.
 *
 * Both halves stand on their seam, the egg's round ends up: the shoulder between the neck and the seam is a cone, and so
 * are the steps inside. The ceiling inside the round ends is a cone too, unless that is switched off: of 45 degrees in an
 * egg with `eggV2`, flatter in one saved before. The narrow ring the lower half closes with is level and hangs over.
 *
 * It can also be cracked (eggCrack.ts): in one piece with a jagged groove round it, or broken along that line into two
 * plain shells, without a joint. Those lie as the halves do, both on their teeth.
 *
 * The closed egg's own width and height are what is stored (`eggWidth`, `eggHeight`); the frame follows from them, as a
 * bearing's does: whole it is the egg's, in halves as wide as the two side by side and as high as the taller one.
 *
 * No three.js here: the start page and canonicalizeShape read it. As a type only, the shape comes in at the end.
 */

import type { CadModifierProfileLoop } from "@/lib/cadModifierTypes";
import {
  eggCrackPlan, eggInset, eggRoundRadius, eggRoundTop, eggShellReaches,
  MAX_EGG_CRACK_AT, MAX_EGG_CRACK_DEPTH, MAX_EGG_CRACK_WIDTH, MAX_EGG_TEETH, MAX_EGG_TOOTH_HEIGHT,
  MIN_EGG_CRACK_AT, MIN_EGG_CRACK_DEPTH, MIN_EGG_CRACK_WIDTH, MIN_EGG_TEETH, MIN_EGG_TOOTH_HEIGHT,
  normalizeEggCrackAt, normalizeEggCrackDepth, normalizeEggCrackWidth, normalizeEggTeeth, normalizeEggToothHeight,
  type EggCrack, type EggCrackFields, type EggRound,
} from "@/lib/eggCrack";
import { eggHingeLeastGap, EGG_HINGE_NECK, EGG_HINGE_REACH, EGG_TAB_REACH, eggHinge, type EggHinge } from "@/lib/eggHinge";
import type { WorkplaneShape } from "@/types/layerling";

export type EggParts = "whole" | "crack" | "broken" | "screw" | "slip" | "click" | "hinge";
export const EGG_PARTS: readonly EggParts[] = ["whole", "crack", "broken", "screw", "slip", "click", "hinge"];

export const DEFAULT_EGG_PARTS: EggParts = "whole";
export const DEFAULT_EGG_WIDTH = 45;
export const DEFAULT_EGG_HEIGHT = 60;

/** How high the widest point lies, as a share of the height. */
export const DEFAULT_EGG_WIDEST = 0.42;
export const MIN_EGG_WIDEST = 0.3;
export const MAX_EGG_WIDEST = 0.6;
/** The flat base's diameter as a share of the width, 0 for none. */
export const DEFAULT_EGG_BASE = 0;
export const MAX_EGG_BASE = 0.7;
/** The hole for a string through the tip, in mm, 0 for none. */
export const DEFAULT_EGG_HOLE = 0;
export const MIN_EGG_HOLE = 0.5;
export const MAX_EGG_HOLE = 20;
/** The widest hole as a share of the egg's width. */
export const EGG_HOLE_SHARE = 0.3;

export const DEFAULT_EGG_WALL = 2;
export const MIN_EGG_WALL = 0.8;
export const MAX_EGG_WALL = 10;
/** Whether the hollow inside of halves or shells tapers to a self-supporting cone at the top (Discussion #3216). */
export const DEFAULT_EGG_POINTED_CEILING = true;
/** Steepness of the pointed ceiling cone above the horizontal, in degrees (Discussion #3216). */
export const EGG_CEILING_ANGLE = 35;
const EGG_CEILING_SLOPE = Math.tan((EGG_CEILING_ANGLE * Math.PI) / 180);
/**
 * The same for an egg with `eggV2`: 35 degrees above the horizontal is 55 from the vertical, more than the 45 a printer
 * takes without supports. Half a degree steeper than 45, so that rounding never puts a face past it.
 */
export const EGG_SUPPORT_FREE_ANGLE = 45.5;
export const EGG_SUPPORT_FREE_SLOPE = Math.tan((EGG_SUPPORT_FREE_ANGLE * Math.PI) / 180);
export const DEFAULT_EGG_GAP = 0.2;
export const MIN_EGG_GAP = 0.05;
export const MAX_EGG_GAP = 0.6;
/** The gap halves that slip together start with: at 0.2 mm nothing holds them (printed by 3d-Zbaric, Discussion #3018). */
export const DEFAULT_EGG_SLIP_GAP = 0.1;
/**
 * How far the click bead stands past the socket's wall on each side. An egg without the setting was made before there was
 * one and keeps the 0.25 mm it was built with, which did not close when printed.
 */
export const DEFAULT_EGG_BEAD = 0.15;
export const MIN_EGG_BEAD = 0.05;
export const MAX_EGG_BEAD = 0.25;
export const DEFAULT_EGG_NECK = 8;
export const MIN_EGG_NECK = 4;
export const MAX_EGG_NECK = 40;
export const DEFAULT_EGG_PITCH = 3;
export const MIN_EGG_PITCH = 1.5;
export const MAX_EGG_PITCH = 8;

/** Open Voronoi wall through hollow halves and broken shells; ranges match Hollow's open wall (shellOpenWall.ts). */
export const DEFAULT_EGG_OPEN_WALL = false;
export const DEFAULT_EGG_OPEN_WALL_CELL = 10;
export const DEFAULT_EGG_OPEN_WALL_WEB = 2;
export const DEFAULT_EGG_OPEN_WALL_SEED = 1;
export const DEFAULT_EGG_OPEN_WALL_SUPPORT_FREE = true;
export const EGG_OPEN_WALL_MIN_CELL = 4;
export const EGG_OPEN_WALL_MAX_CELL = 60;
export const EGG_OPEN_WALL_MIN_WEB = 0.8;
export const EGG_OPEN_WALL_MAX_WEB = 20;
export const EGG_OPEN_WALL_MAX_SEED = 9999;
export const EGG_OPEN_WALL_MAX_CELLS = 1500;
/** Exact OCCT cut stays under ~20 s up to this many cells; denser eggs keep their Manifold mesh consistently. */
export const EGG_OPEN_WALL_EXACT_MAX_CELLS = 140;

/** The smallest egg two halves can be made of: below it neck, thread and skin have no room side by side. */
export const MIN_EGG_HALVES_WIDTH = 20;
export const MIN_EGG_HALVES_HEIGHT = 30;
/** The room between the halves. */
export const EGG_SPACING = 6;
export const MIN_EGG_SIZE = 1;
export const MAX_EGG_SIZE = 1000;

/** The plastic left outside the socket where it is thinnest, on a thin shell. */
const SKIN = 1.2;
/** The neck's own wall under its thread, and the plain neck's, on a thin shell. */
const SCREW_NECK_WALL = 1.2;
const PLAIN_NECK_WALL = 1.6;
/** The flat ring the halves meet on, seen as the seam; on wide, flat eggs it gets wider. */
const LAND = 0.5;
/** The most of the neck its shoulder may take. */
const SHOULDER_SHARE = 0.4;
/** How far below a plain neck's tip its lead-in chamfer starts. */
const PLAIN_TIP = 0.5;
/** How much deeper the socket is than the neck is long. */
const SOCKET_ROOM = 0.4;
/** The thread's depth, as a screw lid's (lidThread). */
const THREAD_DEPTH_SHARE = 0.3;
const MAX_THREAD_DEPTH = 1.2;
/**
 * How much the shoulder, and the chamfer at the neck's tip, run in for each mm up: steeper than the 45 degrees of the
 * thread's flanks. At 45 degrees too they would lie along the flanks where they cross them, which the kernel cannot cut.
 */
export const EGG_CONE_SLOPE = 0.7;
/** How far inside the thread's root the neck's tip ends: exactly on it the kernel finds no cut. */
export const EGG_TIP_INSET = 0.1;
/** The most the click bead may stand past the socket's wall, as a share of the radius there. */
const CLICK_BITE_SHARE = 0.012;

export type EggFields = {
  width?: number;
  depth?: number;
  height?: number;
  eggParts?: EggParts;
  eggWidth?: number;
  eggHeight?: number;
  eggWidest?: number;
  eggBase?: number;
  eggHole?: number;
  eggWall?: number;
  eggPointedCeiling?: boolean;
  eggGap?: number;
  eggNeck?: number;
  eggPitch?: number;
  eggBead?: number;
  eggOpenWall?: boolean;
  eggOpenWallCell?: number;
  eggOpenWallWeb?: number;
  eggOpenWallSeed?: number;
  eggOpenWallSupportFree?: boolean;
  /** An egg made since its ceiling and cells print without supports; without it the egg keeps the body it was saved with. */
  eggV2?: true;
  /** How many sides the egg is drawn with; without it they follow its size. The exact body is round either way. */
  sides?: number;
} & EggCrackFields;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const within = (value: unknown, fallback: number, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value) ? clamp(value, min, max) : fallback;

export const isEggParts = (value: unknown): value is EggParts => (EGG_PARTS as readonly unknown[]).includes(value);
export const normalizeEggParts = (value: unknown): EggParts => (isEggParts(value) ? value : DEFAULT_EGG_PARTS);
export const normalizeEggWidest = (value: unknown) => within(value, DEFAULT_EGG_WIDEST, MIN_EGG_WIDEST, MAX_EGG_WIDEST);
export const normalizeEggBase = (value: unknown) => within(value, DEFAULT_EGG_BASE, 0, MAX_EGG_BASE);
export const normalizeEggHole = (value: unknown) => {
  const hole = within(value, DEFAULT_EGG_HOLE, 0, MAX_EGG_HOLE);
  return hole <= 1e-6 ? 0 : Math.max(MIN_EGG_HOLE, hole);
};
export const normalizeEggWall = (value: unknown) => within(value, DEFAULT_EGG_WALL, MIN_EGG_WALL, MAX_EGG_WALL);
/** Defaults to true, also for saved eggs without the setting (Discussion #3216). */
export const normalizeEggPointedCeiling = (value: unknown) => value !== false;
export const normalizeEggGap = (value: unknown) => within(value, DEFAULT_EGG_GAP, MIN_EGG_GAP, MAX_EGG_GAP);
export const normalizeEggNeck = (value: unknown) => within(value, DEFAULT_EGG_NECK, MIN_EGG_NECK, MAX_EGG_NECK);
export const normalizeEggPitch = (value: unknown) => within(value, DEFAULT_EGG_PITCH, MIN_EGG_PITCH, MAX_EGG_PITCH);
/** Without the setting the bead of an egg made before there was one. */
export const normalizeEggBead = (value: unknown) => within(value, MAX_EGG_BEAD, MIN_EGG_BEAD, MAX_EGG_BEAD);
export const normalizeEggOpenWall = (value: unknown) => value === true;
export const normalizeEggOpenWallCell = (value: unknown) => within(value, DEFAULT_EGG_OPEN_WALL_CELL, EGG_OPEN_WALL_MIN_CELL, EGG_OPEN_WALL_MAX_CELL);
export const normalizeEggOpenWallWeb = (value: unknown, cell = DEFAULT_EGG_OPEN_WALL_CELL) =>
  within(value, DEFAULT_EGG_OPEN_WALL_WEB, EGG_OPEN_WALL_MIN_WEB, Math.min(EGG_OPEN_WALL_MAX_WEB, cell * 0.6));
export const normalizeEggOpenWallSeed = (value: unknown) => Math.round(within(value, DEFAULT_EGG_OPEN_WALL_SEED, 1, EGG_OPEN_WALL_MAX_SEED));
/** Printable without supports starts on for eggs. */
export const normalizeEggOpenWallSupportFree = (value: unknown) => value !== false;

/**
 * The gap an egg of these parts starts with: the printer's play once it is measured, else 0.2 mm. Halves that slip
 * together are held by friction alone and take half of either. Only for an egg made new or given other parts; one in a
 * design keeps the gap it has.
 */
export function eggGapStart(parts: unknown, play: number | null = null) {
  const slip = normalizeEggParts(parts) === "slip";
  const start = play === null ? (slip ? DEFAULT_EGG_SLIP_GAP : DEFAULT_EGG_GAP) : slip ? play / 2 : play;
  return Math.round(clamp(start, MIN_EGG_GAP, MAX_EGG_GAP) * 1000) / 1000;
}

/**
 * What else changes when an egg gets other parts: a gap still at its start goes to the start of the new parts, one set by
 * hand stays, and an egg from before the bead's setting gets today's bead when it is made to click. One in one piece has
 * no hollow yet: made into halves or shells it gets today's, whenever it was made.
 */
export function eggPartsPatch(fields: EggFields, parts: EggParts, play: number | null = null): Pick<EggFields, "eggParts" | "eggGap" | "eggBead" | "eggV2"> {
  const before = normalizeEggParts(fields.eggParts);
  if (parts === before) return { eggParts: parts };
  const gap = normalizeEggGap(fields.eggGap);
  const untouched = [eggGapStart(before), eggGapStart(before, play)].some((start) => Math.abs(start - gap) < 5e-4);
  return {
    eggParts: parts,
    ...(untouched ? { eggGap: eggGapStart(parts, play) } : {}),
    ...(clicks(parts) && fields.eggBead === undefined ? { eggBead: DEFAULT_EGG_BEAD } : {}),
    ...(fields.eggV2 !== true && !eggHasHalves(fields) && eggHasHalves({ eggParts: parts }) ? { eggV2: true as const } : {}),
  };
}

/**
 * What else changes when an egg's open wall is switched on or off: switching it on sets `eggPointedCeiling: false`
 * because a uniform round hollow both looks cleaner (no deep thick tunnels near the tips) and has less >45° overhang
 * area with an open Voronoi wall, while keeping `eggPointedCeiling` in the user's hands. The cells are new to an egg made
 * before `eggV2` as well, so it gets the ones that print without supports.
 */
export function eggOpenWallPatch(openWall: boolean): Pick<EggFields, "eggOpenWall" | "eggPointedCeiling" | "eggV2"> {
  return openWall ? { eggOpenWall: true, eggPointedCeiling: false, eggV2: true } : { eggOpenWall: false };
}

/** Every setting of a new egg within its limits. */
export function eggSettings(fields: EggFields) {
  const { width, height } = eggSize(fields);
  const cell = normalizeEggOpenWallCell(fields.eggOpenWallCell);
  return {
    eggParts: normalizeEggParts(fields.eggParts), eggWidth: width, eggHeight: height, eggWidest: normalizeEggWidest(fields.eggWidest),
    eggBase: normalizeEggBase(fields.eggBase), eggHole: normalizeEggHole(fields.eggHole), eggWall: normalizeEggWall(fields.eggWall),
    eggPointedCeiling: normalizeEggPointedCeiling(fields.eggPointedCeiling),
    eggGap: normalizeEggGap(fields.eggGap ?? eggGapStart(fields.eggParts)), eggNeck: normalizeEggNeck(fields.eggNeck), eggPitch: normalizeEggPitch(fields.eggPitch),
    eggBead: normalizeEggBead(fields.eggBead ?? DEFAULT_EGG_BEAD),
    eggOpenWall: normalizeEggOpenWall(fields.eggOpenWall),
    eggOpenWallCell: cell,
    eggOpenWallWeb: normalizeEggOpenWallWeb(fields.eggOpenWallWeb, cell),
    eggOpenWallSeed: normalizeEggOpenWallSeed(fields.eggOpenWallSeed),
    eggOpenWallSupportFree: normalizeEggOpenWallSupportFree(fields.eggOpenWallSupportFree),
    eggTeeth: normalizeEggTeeth(fields.eggTeeth), eggToothHeight: normalizeEggToothHeight(fields.eggToothHeight), eggCrackAt: normalizeEggCrackAt(fields.eggCrackAt),
    eggCrackWidth: normalizeEggCrackWidth(fields.eggCrackWidth), eggCrackDepth: normalizeEggCrackDepth(fields.eggCrackDepth),
    eggV2: true as const,
  };
}

/** Whether the egg is a plain turned body: whole, with no crack in it. */
export const eggIsTurned = (fields: Pick<EggFields, "eggParts">) => normalizeEggParts(fields.eggParts) === "whole";
/** Whether the egg is two halves or shells rather than one body. */
export const eggHasHalves = (fields: Pick<EggFields, "eggParts">) => !eggIsTurned(fields) && normalizeEggParts(fields.eggParts) !== "crack";
/** Whether the egg has an active open Voronoi wall (only on hollow halves and broken shells). */
export const eggHasOpenWall = (fields: Pick<EggFields, "eggParts" | "eggOpenWall">) => eggHasHalves(fields) && normalizeEggOpenWall(fields.eggOpenWall);

/** Validates egg parameters passed through the AI bridge (MCP), refusing unsupported modes or out-of-range values. */
export function validateEggOpenWallMcpParams(params: Record<string, unknown>, currentParts?: EggParts, currentCell?: number): void {
  if (params.eggParts !== undefined && !isEggParts(params.eggParts)) {
    throw new Error(`eggParts must be one of ${EGG_PARTS.join(", ")}`);
  }
  if (params.eggOpenWall !== undefined && typeof params.eggOpenWall !== "boolean") {
    throw new Error("eggOpenWall must be true or false");
  }
  if (params.eggOpenWallSupportFree !== undefined && typeof params.eggOpenWallSupportFree !== "boolean") {
    throw new Error("eggOpenWallSupportFree must be true or false");
  }
  const parts: EggParts = isEggParts(params.eggParts) ? params.eggParts : normalizeEggParts(currentParts);
  const halves = eggHasHalves({ eggParts: parts });
  if (params.eggOpenWall === true && !halves) {
    throw new Error(`eggOpenWall is not available on "${parts}" eggs: use hollow halves or shells (screw, slip, click, hinge, broken)`);
  }
  const checkRange = (key: string, min: number, max: number, unit = "") => {
    const value = params[key];
    if (value === undefined) return;
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
      throw new Error(`${key} must be between ${min} and ${max}${unit}`);
    }
  };
  // Only halves that go into each other need the room; a broken egg may be smaller (eggSize).
  const jointed = hasJoint(parts);
  checkRange("eggWidth", jointed ? MIN_EGG_HALVES_WIDTH : MIN_EGG_SIZE, MAX_EGG_SIZE, " mm");
  checkRange("eggHeight", jointed ? MIN_EGG_HALVES_HEIGHT : MIN_EGG_SIZE, MAX_EGG_SIZE, " mm");
  checkRange("eggWidest", MIN_EGG_WIDEST, MAX_EGG_WIDEST);
  checkRange("eggBase", 0, MAX_EGG_BASE);
  if (params.eggHole !== undefined) {
    const value = params.eggHole;
    if (typeof value !== "number" || !Number.isFinite(value) || (value !== 0 && (value < MIN_EGG_HOLE || value > MAX_EGG_HOLE))) {
      throw new Error(`eggHole must be 0 or between ${MIN_EGG_HOLE} and ${MAX_EGG_HOLE} mm`);
    }
  }
  checkRange("eggWall", MIN_EGG_WALL, MAX_EGG_WALL, " mm");
  checkRange("eggGap", MIN_EGG_GAP, MAX_EGG_GAP, " mm");
  checkRange("eggNeck", MIN_EGG_NECK, MAX_EGG_NECK, " mm");
  checkRange("eggPitch", MIN_EGG_PITCH, MAX_EGG_PITCH, " mm");
  checkRange("eggBead", MIN_EGG_BEAD, MAX_EGG_BEAD, " mm");
  if (params.eggTeeth !== undefined) {
    if (typeof params.eggTeeth !== "number" || !Number.isInteger(params.eggTeeth)
      || params.eggTeeth < MIN_EGG_TEETH || params.eggTeeth > MAX_EGG_TEETH) {
      throw new Error(`eggTeeth must be an integer between ${MIN_EGG_TEETH} and ${MAX_EGG_TEETH}`);
    }
  }
  checkRange("eggToothHeight", MIN_EGG_TOOTH_HEIGHT, MAX_EGG_TOOTH_HEIGHT);
  checkRange("eggCrackAt", MIN_EGG_CRACK_AT, MAX_EGG_CRACK_AT);
  checkRange("eggCrackWidth", MIN_EGG_CRACK_WIDTH, MAX_EGG_CRACK_WIDTH, " mm");
  checkRange("eggCrackDepth", MIN_EGG_CRACK_DEPTH, MAX_EGG_CRACK_DEPTH, " mm");
  if (params.eggOpenWallCell !== undefined) {
    if (typeof params.eggOpenWallCell !== "number" || !Number.isFinite(params.eggOpenWallCell)
      || params.eggOpenWallCell < EGG_OPEN_WALL_MIN_CELL || params.eggOpenWallCell > EGG_OPEN_WALL_MAX_CELL) {
      throw new Error(`eggOpenWallCell must be between ${EGG_OPEN_WALL_MIN_CELL} and ${EGG_OPEN_WALL_MAX_CELL} mm`);
    }
  }
  if (params.eggOpenWallWeb !== undefined) {
    const cellForWeb = typeof params.eggOpenWallCell === "number" && Number.isFinite(params.eggOpenWallCell)
      ? params.eggOpenWallCell
      : currentCell;
    const maxWeb = cellForWeb !== undefined
      ? Math.round(Math.min(EGG_OPEN_WALL_MAX_WEB, cellForWeb * 0.6) * 1000) / 1000
      : EGG_OPEN_WALL_MAX_WEB;
    if (typeof params.eggOpenWallWeb !== "number" || !Number.isFinite(params.eggOpenWallWeb)
      || params.eggOpenWallWeb < EGG_OPEN_WALL_MIN_WEB || params.eggOpenWallWeb > maxWeb) {
      throw new Error(`eggOpenWallWeb must be between ${EGG_OPEN_WALL_MIN_WEB} and ${maxWeb} mm`);
    }
  }
  if (params.eggOpenWallSeed !== undefined) {
    if (typeof params.eggOpenWallSeed !== "number" || !Number.isInteger(params.eggOpenWallSeed)
      || params.eggOpenWallSeed < 1 || params.eggOpenWallSeed > EGG_OPEN_WALL_MAX_SEED) {
      throw new Error(`eggOpenWallSeed must be an integer between 1 and ${EGG_OPEN_WALL_MAX_SEED}`);
    }
  }
}
/** Whether the egg's halves close with a neck, which needs room; two broken shells have none. */
const hasJoint = (parts: EggParts): parts is EggJoint["kind"] => parts === "screw" || parts === "slip" || clicks(parts);
/** Whether a ridge on the neck snaps into a groove: all round, or at the front of an egg with a hinge. */
const clicks = (parts: EggParts) => parts === "click" || parts === "hinge";

/** The longest neck for an egg of this height: less than half of the upper half, whose tip needs its own room. */
export function eggNeckLimit(eggHeight: number, widest: unknown) {
  return Math.max(MIN_EGG_NECK, (1 - normalizeEggWidest(widest)) * eggHeight * 0.42);
}

/** The neck as it is built on an egg of this height. */
function neckLength(eggHeight: number, fields: EggFields) {
  // On a hinge the neck is as long as the knuckles are high (eggHinge.ts).
  if (normalizeEggParts(fields.eggParts) === "hinge") return EGG_HINGE_NECK;
  return Math.min(normalizeEggNeck(fields.eggNeck), eggNeckLimit(eggHeight, fields.eggWidest));
}

/** The egg itself, before it is parted: the measures its outside is drawn from, and the wall of its halves or shells. */
function eggBody(eggWidth: number, eggHeight: number, fields: EggFields) {
  const radius = eggWidth / 2;
  const seam = normalizeEggWidest(fields.eggWidest) * eggHeight;
  const holeRadius = Math.min(normalizeEggHole(fields.eggHole), eggWidth * EGG_HOLE_SHARE) / 2;
  // An egg in one piece is threaded right through, so without a flat base its hole opens the lower end too.
  const lowerCut = Math.max(normalizeEggBase(fields.eggBase), eggHasHalves(fields) ? 0 : holeRadius / radius);
  return {
    radius, seam, holeRadius,
    baseRadius: lowerCut * radius,
    lowerAxis: seam / Math.sqrt(1 - lowerCut ** 2),
    upperAxis: (eggHeight - seam) / Math.sqrt(1 - (holeRadius / radius) ** 2),
    // Never so thick that nothing is left inside.
    wall: eggHasHalves(fields) ? Math.min(normalizeEggWall(fields.eggWall), eggWallLimit({ radius, seam, eggHeight })) : 0,
  };
}

/** The crack of an egg that has one. */
function crackOf(eggWidth: number, eggHeight: number, fields: EggFields) {
  const parts = normalizeEggParts(fields.eggParts);
  if (parts !== "crack" && parts !== "broken") return null;
  const body = eggBody(eggWidth, eggHeight, fields);
  return eggCrackPlan(body, eggHeight, body.holeRadius, parts === "broken" ? body.wall : null, fields);
}

/** How tall the lower half stands, neck or teeth down, and the upper one. */
function halfHeights(eggWidth: number, eggHeight: number, fields: EggFields) {
  const crack = crackOf(eggWidth, eggHeight, fields);
  if (crack) return { lower: crack.top, upper: eggHeight - crack.bottom };
  const widest = normalizeEggWidest(fields.eggWidest);
  return { lower: widest * eggHeight + neckLength(eggHeight, fields), upper: (1 - widest) * eggHeight };
}

const frameHeightOf = (eggWidth: number, eggHeight: number, fields: EggFields) => {
  const { lower, upper } = halfHeights(eggWidth, eggHeight, fields);
  return Math.max(lower, upper);
};

/** The closed egg's height whose taller half stands `height` high: found by halving, as that grows with the egg. */
function eggHeightFor(height: number, eggWidth: number, fields: EggFields) {
  const widest = normalizeEggWidest(fields.eggWidest);
  let low = 0;
  let high = height / Math.min(widest, 1 - widest);
  for (let step = 0; step < 80; step += 1) {
    const middle = (low + high) / 2;
    if (frameHeightOf(eggWidth, middle, fields) < height) low = middle;
    else high = middle;
  }
  return Math.round(((low + high) / 2) * 1e6) / 1e6;
}

/** The closed egg's width and height, never below what its joint needs. Where they are not stored the frame gives them. */
export function eggSize(fields: EggFields) {
  const halves = eggHasHalves(fields);
  const jointed = hasJoint(normalizeEggParts(fields.eggParts));
  const width = within(fields.eggWidth ?? (halves ? fields.depth ?? fields.width : fields.width), DEFAULT_EGG_WIDTH, jointed ? MIN_EGG_HALVES_WIDTH : MIN_EGG_SIZE, MAX_EGG_SIZE);
  const height = fields.eggHeight ?? (halves && fields.height !== undefined ? eggHeightFor(fields.height, width, fields) : fields.height);
  return { width, height: within(height, DEFAULT_EGG_HEIGHT, jointed ? MIN_EGG_HALVES_HEIGHT : MIN_EGG_SIZE, MAX_EGG_SIZE) };
}

/**
 * How far each half reaches from its own axis along x. A half with a joint keeps the egg's widest circle; a broken shell
 * may have only pieces of it, between its teeth. Across, one of the two always has it, so the depth stays the egg's.
 */
function halfReaches(eggWidth: number, eggHeight: number, fields: EggFields) {
  const crack = crackOf(eggWidth, eggHeight, fields);
  if (crack) return eggShellReaches(eggBody(eggWidth, eggHeight, fields), crack);
  const full = { left: eggWidth / 2, right: eggWidth / 2 };
  if (normalizeEggParts(fields.eggParts) === "hinge") {
    // The hinge lies to the right of both, the tab to the left of the upper one.
    const right = eggWidth / 2 + EGG_HINGE_REACH;
    return { lower: { left: eggWidth / 2, right }, upper: { left: eggWidth / 2 + EGG_TAB_REACH, right } };
  }
  return { lower: full, upper: full };
}

/** Both halves side by side. */
function halvesWidth(eggWidth: number, eggHeight: number, fields: EggFields) {
  const { lower, upper } = halfReaches(eggWidth, eggHeight, fields);
  return lower.left + lower.right + EGG_SPACING + upper.left + upper.right;
}

/** The box the egg fills. */
export function eggFootprint(fields: EggFields) {
  const { width, height } = eggSize(fields);
  if (!eggHasHalves(fields)) return { width, depth: width, height };
  return { width: Math.round(halvesWidth(width, height, fields) * 1e6) / 1e6, depth: width, height: Math.round(frameHeightOf(width, height, fields) * 1e6) / 1e6 };
}

/** The closed egg's width whose halves are `width` wide side by side: both grow together, but for the room between them. */
function eggWidthFor(width: number, eggHeight: number, fields: EggFields) {
  const least = hasJoint(normalizeEggParts(fields.eggParts)) ? MIN_EGG_HALVES_WIDTH : MIN_EGG_SIZE;
  let own = Math.max(least, (width - EGG_SPACING) / 2);
  for (let step = 0; step < 12; step += 1) {
    const next = Math.max(least, (own * (width - EGG_SPACING)) / (halvesWidth(own, eggHeight, fields) - EGG_SPACING));
    if (Math.abs(next - own) < 1e-9) break;
    own = next;
  }
  return own;
}

/** The egg's own size for a box pulled to `next`; of width and depth the one that changed more counts. */
export function eggFromSize(fields: EggFields, next: { width?: number; depth?: number; height?: number }) {
  const halves = eggHasHalves(fields);
  const now = eggFootprint(fields);
  const change = (value: number | undefined, current: number) => (
    typeof value === "number" && Number.isFinite(value) && value > 0 && Math.abs(value - current) > 1e-6 ? Math.abs(Math.log(value / current)) : 0
  );
  const byWidth = change(next.width, now.width);
  const byDepth = change(next.depth, now.depth);
  const size: { eggWidth: number; eggHeight: number } = { eggWidth: now.depth, eggHeight: eggSize(fields).height };
  if (byDepth > 0 && byDepth >= byWidth - 1e-9) size.eggWidth = next.depth!;
  else if (byWidth > 0) size.eggWidth = halves ? eggWidthFor(next.width!, size.eggHeight, fields) : next.width!;
  if (change(next.height, now.height) > 0) size.eggHeight = halves ? eggHeightFor(next.height!, size.eggWidth, fields) : next.height!;
  // Asked for both: the crack lies a little differently on the new height, and so do its shells.
  if (halves && byWidth > byDepth + 1e-9 && size.eggHeight !== eggSize(fields).height) size.eggWidth = eggWidthFor(next.width!, size.eggHeight, fields);
  const built = eggSize({ ...fields, ...size });
  return { eggWidth: built.width, eggHeight: built.height };
}

/** A quarter ellipse of the half-section: x = rx cos(a), z = cz + rz sin(a), from angle `start` to `end`. */
export type EggArc = { kind: "arc"; rx: number; rz: number; cz: number; start: number; end: number };
export type EggLine = { kind: "line"; x: number; z: number };
export type EggPiece = EggArc | EggLine;
/** A half-section: from `start`, piece by piece; the axis closes it where both ends lie on it. */
export type EggOutline = { start: { x: number; z: number }; pieces: EggPiece[] };

export type EggJoint = {
  kind: Exclude<EggParts, "whole" | "crack" | "broken">;
  neck: number;
  /** The socket's depth from the seam. */
  socket: number;
  gap: number;
  /** The least and the widest gap this joint takes. */
  gapFloor: number;
  gapLimit: number;
  /** The radius of the opening at the seam, inside the flat ring. */
  mouth: number;
  /** The socket's radius: at the bottom of the thread's grooves, or of its plain wall. */
  outer: number;
  /** How far the thread's ridges stand in from `outer`; 0 for a plain joint. */
  depth: number;
  pitch: number;
  /** The coarsest pitch this neck takes. */
  pitchLimit: number;
  /** How far below the neck's tip its lead-in chamfer starts. */
  tip: number;
  /** The bead and its groove: how far it stands out, how high above the seam its middle lies, half its height at the foot. */
  bead: { size: number; at: number; half: number } | null;
  /** How far the bead stands past the socket's wall, and the most it may here; 0 without a bead. */
  bite: number;
  biteLimit: number;
  /** The radius of the opening through the neck. */
  bore: number;
};

export type EggOpenWallSettings = {
  cell: number;
  web: number;
  seed: number;
  supportFree: boolean;
};

export type EggPlan = {
  parts: EggParts;
  /** The closed egg. */
  eggWidth: number;
  eggHeight: number;
  radius: number;
  /** The height of the widest point, where the halves part. */
  seam: number;
  /** The upright half axes of the lower and the upper ellipse. */
  lowerAxis: number;
  upperAxis: number;
  baseRadius: number;
  holeRadius: number;
  wall: number;
  pointedCeiling: boolean;
  /** Ceiling and cells built to print without supports (`eggV2`); left out for the body of an egg saved before. */
  supportFree?: true;
  openWall: EggOpenWallSettings | null;
  joint: EggJoint | null;
  crack: EggCrack | null;
  hinge: EggHinge | null;
  /** Where the halves stand in the frame: the axis of each, and the heights of the closed egg that lie on the plate. */
  lowerX: number;
  upperX: number;
  lowerFoot: number;
  upperFoot: number;
  frame: { width: number; depth: number; height: number };
};

/** The thickest wall that leaves half of the egg hollow every way. */
export function eggWallLimit(plan: Pick<EggPlan, "radius" | "seam" | "eggHeight">) {
  return Math.min(plan.radius, plan.seam, plan.eggHeight - plan.seam) * 0.5;
}

const ellipseRadius = (rx: number, rz: number, z: number) => rx * Math.sqrt(Math.max(0, 1 - (z / rz) ** 2));

/** Every measure the egg is built from; the mesh, the exact body and the inspector's limits all read it here. */
export function eggPlan(fields: EggFields): EggPlan {
  const parts = normalizeEggParts(fields.eggParts);
  const frame = eggFootprint(fields);
  const { width: eggWidth, height: eggHeight } = eggSize(fields);
  const { radius, seam, holeRadius, baseRadius, lowerAxis, upperAxis, wall } = eggBody(eggWidth, eggHeight, fields);
  const crack = crackOf(eggWidth, eggHeight, fields);
  const openWallCell = normalizeEggOpenWallCell(fields.eggOpenWallCell);
  const openWall: EggOpenWallSettings | null = eggHasOpenWall(fields)
    ? {
      cell: openWallCell,
      web: normalizeEggOpenWallWeb(fields.eggOpenWallWeb, openWallCell),
      seed: normalizeEggOpenWallSeed(fields.eggOpenWallSeed),
      supportFree: normalizeEggOpenWallSupportFree(fields.eggOpenWallSupportFree),
    }
    : null;
  const plan: EggPlan = {
    parts, eggWidth, eggHeight, radius, seam, lowerAxis, upperAxis, baseRadius, holeRadius, wall,
    pointedCeiling: eggHasHalves(fields) && normalizeEggPointedCeiling(fields.eggPointedCeiling),
    ...(eggHasHalves(fields) && fields.eggV2 === true ? { supportFree: true as const } : {}),
    openWall,
    frame, crack,
    joint: null,
    hinge: null,
    lowerX: 0,
    upperX: 0,
    lowerFoot: 0,
    upperFoot: 0,
  };
  if (!eggHasHalves(fields)) return plan;
  const reaches = halfReaches(eggWidth, eggHeight, fields);
  plan.lowerX = reaches.lower.left - frame.width / 2;
  plan.upperX = frame.width / 2 - reaches.upper.right;
  plan.lowerFoot = crack ? crack.top : seam + neckLength(eggHeight, fields);
  plan.upperFoot = crack ? crack.bottom : seam;
  if (!hasJoint(parts)) return plan;

  const neck = neckLength(eggHeight, fields);
  const socket = neck + SOCKET_ROOM;
  const narrowest = ellipseRadius(radius, upperAxis, socket);
  // How far the egg runs in there for each mm up: a skin seen across a slanted shell is thinner than along the radius.
  const slant = Math.hypot(1, (radius / upperAxis) * (socket / upperAxis) / Math.sqrt(1 - (socket / upperAxis) ** 2));
  const longest = neck * SHOULDER_SHARE;
  const biteLimit = Math.min(MAX_EGG_BEAD, narrowest * CLICK_BITE_SHARE);
  const bite = Math.min(normalizeEggBead(fields.eggBead), biteLimit);
  // The neck's straight piece above the shoulder holds a turn and a half of the thread at least.
  const pitchAt = (shoulder: number) => clamp((neck - shoulder) / 1.5, 1, MAX_EGG_PITCH);
  const askedPitch = normalizeEggPitch(fields.eggPitch);
  const gapFloor = parts === "hinge" ? Math.max(MIN_EGG_GAP, eggHingeLeastGap(radius, PLAIN_TIP)) : MIN_EGG_GAP;
  const askedGap = Math.max(gapFloor, normalizeEggGap(fields.eggGap));
  const depthOf = (pitch: number) => (parts === "screw" ? Math.min(MAX_THREAD_DEPTH, THREAD_DEPTH_SHARE * pitch) : 0);
  // A bead needs its height and the gap twice over on the straight piece, so a very short neck takes only a small gap.
  const beadGap = Math.max(MIN_EGG_GAP, ((neck - longest - PLAIN_TIP) / 2 - bite - 0.15) / 2);
  const beadSize = clicks(parts) ? Math.min(askedGap, beadGap) + bite : 0;
  // Skin and neck are as thick as the shell where that leaves half of the width there open, and never thinner than they need.
  const neckWall = parts === "screw" ? SCREW_NECK_WALL : PLAIN_NECK_WALL;
  // Counted with the pitch and the gap that fit under the longest shoulder: what is asked for beyond that moves no wall.
  const sureDepth = depthOf(Math.min(askedPitch, pitchAt(longest)));
  const sureGap = parts === "screw" ? Math.min(askedGap, sureDepth / 2) : clicks(parts) ? beadSize - bite : askedGap;
  const room = Math.max(0, narrowest / 2 - SKIN * slant - neckWall - beadSize - sureGap - sureDepth) / (1 + slant);
  const skin = (SKIN + Math.min(room, Math.max(0, plan.wall - SKIN))) * slant;
  const outer = narrowest - skin - beadSize;
  // On a wide, flat egg the shoulder would eat up the neck: there the ring the halves meet on gets wider instead.
  const mouth = Math.min(Math.max(radius - LAND, outer + 0.2), outer + longest * EGG_CONE_SLOPE);
  const shoulder = (mouth - outer) / EGG_CONE_SLOPE;
  const pitchLimit = pitchAt(shoulder);
  const pitch = Math.min(askedPitch, pitchLimit);
  const depth = depthOf(pitch);
  // Threads must overlap by at least as much as they keep apart.
  const gapLimit = Math.min(MAX_EGG_GAP, parts === "screw" ? depth / 2 : clicks(parts) ? beadGap : MAX_EGG_GAP);
  const gap = Math.min(askedGap, gapLimit);
  const bore = outer - gap - depth - neckWall - Math.min(room, Math.max(0, plan.wall - neckWall));
  const tip = parts === "screw" ? (depth + EGG_TIP_INSET) / EGG_CONE_SLOPE : PLAIN_TIP;
  const straight = neck - tip - shoulder;
  plan.joint = {
    kind: parts, neck, socket, gap, gapFloor, gapLimit, mouth, outer, depth, pitch, pitchLimit, bore, tip,
    bead: clicks(parts) ? { size: beadSize, at: shoulder + straight / 2, half: Math.min(beadSize + 0.3, straight / 2 - gap - 0.05) } : null,
    bite: clicks(parts) ? bite : 0,
    biteLimit: clicks(parts) ? biteLimit : 0,
  };
  if (parts === "hinge") plan.hinge = eggHinge(radius);
  return plan;
}

/** The egg's outside as eggCrack.ts takes it. */
export const eggRound = (plan: EggPlan): EggRound => ({ radius: plan.radius, lowerAxis: plan.lowerAxis, upperAxis: plan.upperAxis, seam: plan.seam });

/** The angle on an ellipse at height `z` above its middle. */
const angleAt = (rz: number, z: number) => Math.asin(clamp(z / rz, -1, 1));

/**
 * The outside of the egg between two heights, as arcs, going up: the lower ellipse to the widest point, the upper one
 * from there.
 */
export function eggOuterArcs(plan: EggPlan, from: "bottom" | "seam", to: "seam" | "top"): EggArc[] {
  const arcs: EggArc[] = [];
  if (from === "bottom") arcs.push({ kind: "arc", rx: plan.radius, rz: plan.lowerAxis, cz: plan.seam, start: -angleAt(plan.lowerAxis, plan.seam), end: 0 });
  if (to === "top") arcs.push({ kind: "arc", rx: plan.radius, rz: plan.upperAxis, cz: plan.seam, start: 0, end: angleAt(plan.upperAxis, plan.eggHeight - plan.seam) });
  return arcs;
}

/** The whole egg's half-section, from the bottom to the top; with a string hole it stands clear of the axis. */
export function eggWholeOutline(plan: EggPlan): EggOutline {
  const { baseRadius, holeRadius } = plan;
  const pieces: EggPiece[] = [];
  if (baseRadius > holeRadius + 1e-9) pieces.push({ kind: "line", x: baseRadius, z: 0 });
  pieces.push(...eggOuterArcs(plan, "bottom", "top"), { kind: "line", x: holeRadius, z: 0 });
  return { start: { x: holeRadius, z: 0 }, pieces };
}

/** Where a straight line x = x0 + slope (z - z0) meets a quarter ellipse between two heights, by halving. */
function meetEllipse(rx: number, rz: number, cz: number, x0: number, z0: number, slope: number, z1: number) {
  const outside = (z: number) => x0 + slope * (z - z0) - ellipseRadius(rx, rz, z - cz);
  let low = z0;
  let high = z1;
  const side = Math.sign(outside(low));
  if (side === 0 || Math.sign(outside(high)) === side) return null;
  for (let step = 0; step < 80; step += 1) {
    const middle = (low + high) / 2;
    if (Math.sign(outside(middle)) === side) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/**
 * Where the ceiling cone starting at `(xTop, uTop)`, rising by `s` per mm towards the axis, meets the inner quarter ellipse `(rx, rz)`,
 * in local height `u >= 0` from the seam towards the ceiling. Returns `null` when the ellipse is already
 * at least as steep as the cone all the way to `xTop`.
 */
export function eggCeilingConeMeet(rx: number, rz: number, xTop: number, uTop: number, s = EGG_CEILING_SLOPE): { x: number; u: number } | null {
  if (rx <= 1e-9 || rz <= 1e-9 || uTop <= 1e-9) return null;
  const b = uTop + s * xTop;
  const a = rz * rz + rx * rx * s * s;
  const disc = Math.max(0, a - b * b);
  const x = (rx * rx * s * b + rx * rz * Math.sqrt(disc)) / a;
  if (x <= xTop + 1e-6) return null;
  return { x, u: b - s * x };
}

/** The first place between `from` and `to` where `reached` holds, by halving; it does at `to`. */
function halve(from: number, to: number, reached: (at: number) => boolean) {
  let [low, high] = [from, to];
  for (let step = 0; step < 80; step += 1) {
    const middle = (low + high) / 2;
    if (reached(middle)) high = middle;
    else low = middle;
  }
  return high;
}

/**
 * Where the pointed ceiling cone meets the inner ellipse of each broken shell, clamped clear of the crack rim.
 * Null when pointed ceiling is off or the inner ellipse is already steep enough.
 */
export function eggBrokenCeilings(plan: EggPlan): { lower: { x: number; z: number } | null; upper: { x: number; z: number } | null } {
  if (!plan.pointedCeiling || !plan.crack) return { lower: null, upper: null };
  const { seam, wall, holeRadius, crack } = plan;
  const rx = plan.radius - wall;
  const lowerRz = plan.lowerAxis - wall;
  const upperRz = plan.upperAxis - wall;
  const inside = eggInset(eggRound(plan), wall);
  if (plan.supportFree) {
    // Over the whole round at once, as a cone this steep may meet it on the far side of the widest point. At the rim it
    // ends where the round is, flatter if there is no more height.
    const top = holeRadius > 1e-9 ? eggRoundTop(inside, holeRadius) : inside.seam + inside.upperAxis;
    const meet = (from: number, apex: number, xApex: number) => {
      const beyond = (z: number) => xApex + Math.abs(apex - z) / EGG_SUPPORT_FREE_SLOPE - eggRoundRadius(inside, z);
      const near = apex + (from - apex) * 1e-6;
      if (Math.abs(apex - from) <= 1e-6 || beyond(near) >= 0) return null;
      const z = beyond(from) <= 0 ? from : halve(near, from, (at) => beyond(at) >= 0);
      return { x: eggRoundRadius(inside, z), z };
    };
    return { lower: meet(crack.bottom, wall, 0), upper: meet(crack.top, top, holeRadius) };
  }
  const lowerMeet = eggCeilingConeMeet(rx, lowerRz, 0, seam - wall);
  const lowerZ = lowerMeet ? Math.min(seam - lowerMeet.u, crack.bottom) : null;
  const lower = lowerZ !== null && lowerZ > wall + 1e-6 ? { x: eggRoundRadius(inside, lowerZ), z: lowerZ } : null;
  const xTop = holeRadius > 1e-9 ? holeRadius : 0;
  const uTop = holeRadius > 1e-9 ? upperRz * Math.sqrt(Math.max(0, 1 - (xTop / rx) ** 2)) : upperRz;
  const upperMeet = eggCeilingConeMeet(rx, upperRz, xTop, uTop);
  const upperZ = upperMeet ? Math.max(seam + upperMeet.u, crack.top) : null;
  const innerTop = seam + uTop;
  const upper = upperZ !== null && upperZ < innerTop - 1e-6 ? { x: eggRoundRadius(inside, upperZ), z: upperZ } : null;
  return { lower, upper };
}

/**
 * Why the pointed ceiling inside may still need supports: the egg is from before `eggV2` and keeps its flatter one, or it
 * has no height for one of 45 degrees above the socket or the crack. Null where the ceiling prints without, and where there is none.
 */
export function eggCeilingNote(plan: EggPlan): "old" | "low" | null {
  if (!plan.pointedCeiling) return null;
  if (!plan.supportFree) return "old";
  /** Whether going from `a` to `b` the hollow closes in flatter than 45 degrees. */
  const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => a.x - b.x > 1e-6 && Math.abs(b.z - a.z) < (a.x - b.x) * (1 - 1e-3);
  if (plan.crack) {
    const { lower, upper } = eggBrokenCeilings(plan);
    const inside = eggInset(eggRound(plan), plan.wall);
    const top = plan.holeRadius > 1e-9 ? eggRoundTop(inside, plan.holeRadius) : inside.seam + inside.upperAxis;
    return (lower && flat(lower, { x: 0, z: plan.wall })) || (upper && flat(upper, { x: plan.holeRadius, z: top })) ? "low" : null;
  }
  const joint = plan.joint!;
  for (const { start, pieces } of [eggLowerHollow(plan), eggUpperHollow(plan, joint.kind === "screw" ? joint.outer + EGG_RELIEF : joint.outer)]) {
    let at = start;
    for (const piece of pieces) {
      const to = piece.kind === "line" ? piece : eggArcPoint(piece, piece.end);
      if (piece.kind === "line" && flat(at, to)) return "low";
      at = to;
    }
  }
  return null;
}

/**
 * The lower half's hollow, from the neck's opening down (closed egg, z up): the bore through the neck, the 45 degree
 * cone out to the inner egg, and the inner egg down to its floor, a wall above the base.
 */
export function eggLowerHollow(plan: EggPlan): EggOutline {
  if (plan.supportFree && plan.pointedCeiling) return supportFreeLowerHollow(plan);
  const joint = plan.joint!;
  const { seam, wall } = plan;
  const rx = plan.radius - wall;
  const rz = plan.lowerAxis - wall;
  const bore = Math.min(joint.bore, rx);
  const pieces: EggPiece[] = [{ kind: "line", x: bore, z: seam }];
  // The cone starts at the seam and widens downwards; a thick wall leaves the inner egg inside the bore from the start.
  const meets = bore < rx - 1e-6 ? meetEllipse(rx, rz, seam, bore, seam, -1, wall) : null;
  const uTop = seam - wall;
  if (plan.pointedCeiling && uTop > 1e-6) {
    const s = EGG_CEILING_SLOPE;
    const uAtBore = uTop - s * bore;
    if (uAtBore <= 1e-6) {
      pieces.push({ kind: "line", x: 0, z: wall });
      return { start: { x: bore, z: seam + joint.neck }, pieces };
    }
    const cone = eggCeilingConeMeet(rx, rz, 0, uTop);
    const uAt = meets !== null ? seam - meets : 0;
    if (cone && cone.u > uAt + 1e-6) {
      if (meets !== null) pieces.push({ kind: "line", x: bore + uAt, z: meets });
      pieces.push({ kind: "arc", rx, rz, cz: seam, start: -angleAt(rz, uAt), end: -angleAt(rz, cone.u) });
      pieces.push({ kind: "line", x: 0, z: wall });
      return { start: { x: bore, z: seam + joint.neck }, pieces };
    }
    if (meets !== null) {
      const um = uAtBore / (1 + s);
      pieces.push({ kind: "line", x: bore + um, z: seam - um });
      pieces.push({ kind: "line", x: 0, z: wall });
      return { start: { x: bore, z: seam + joint.neck }, pieces };
    }
    pieces.push({ kind: "line", x: 0, z: wall });
    return { start: { x: bore, z: seam + joint.neck }, pieces };
  }
  const floorAngle = angleAt(rz, seam - wall);
  if (meets !== null) {
    pieces.push({ kind: "line", x: bore + (seam - meets), z: meets });
    pieces.push({ kind: "arc", rx, rz, cz: seam, start: -angleAt(rz, seam - meets), end: -floorAngle });
  } else {
    pieces.push({ kind: "arc", rx, rz, cz: seam, start: 0, end: -floorAngle });
  }
  if (ellipseRadius(rx, rz, seam - wall) > 1e-6) pieces.push({ kind: "line", x: 0, z: wall });
  return { start: { x: bore, z: seam + joint.neck }, pieces };
}

/**
 * The upper half's hollow above the socket, going up: from the socket's end the 45 degree cone in (or out) to the inner
 * egg, and the inner egg to its top, or to the string hole. `radius` is how wide the socket is where it ends.
 */
export function eggUpperHollow(plan: EggPlan, radius: number): EggOutline {
  if (plan.supportFree) return supportFreeUpperHollow(plan, radius);
  const joint = plan.joint!;
  const { seam, wall, eggHeight, holeRadius } = plan;
  const rx = plan.radius - wall;
  const rz = plan.upperAxis - wall;
  const from = seam + joint.socket;
  const here = ellipseRadius(rx, rz, joint.socket);
  const pieces: EggPiece[] = [];
  // The inner egg ends a wall below the tip, or where the string hole takes over.
  const xTop = holeRadius > 1e-9 ? holeRadius : 0;
  const topAngle = holeRadius > 1e-9 ? Math.acos(clamp(holeRadius / rx, 0, 1)) : Math.PI / 2;
  const uTop = rz * Math.sin(topAngle);
  const top = seam + uTop;
  const meets = Math.abs(here - radius) > 1e-6 ? meetEllipse(rx, rz, seam, radius, from, here < radius ? -1 : 1, top) : from;
  const at = meets ?? from;
  if (plan.pointedCeiling && top > from + 1e-6 && radius > xTop + 1e-6) {
    const cone = eggCeilingConeMeet(rx, rz, xTop, uTop);
    if (cone) {
      const s = EGG_CEILING_SLOPE;
      const zConeMeet = seam + cone.u;
      if (meets === null) {
        pieces.push({ kind: "line", x: here, z: from });
        if (zConeMeet > from + 1e-6) {
          pieces.push({ kind: "arc", rx, rz, cz: seam, start: angleAt(rz, from - seam), end: angleAt(rz, cone.u) });
        }
        pieces.push({ kind: "line", x: xTop, z: top });
        if (holeRadius > 1e-9) pieces.push({ kind: "line", x: holeRadius, z: eggHeight });
        return { start: { x: radius, z: from }, pieces };
      }
      const zAtRadius = top - s * (radius - xTop);
      if (zAtRadius <= from + 1e-6) {
        pieces.push({ kind: "line", x: xTop, z: top });
        if (holeRadius > 1e-9) pieces.push({ kind: "line", x: holeRadius, z: eggHeight });
        return { start: { x: radius, z: from }, pieces };
      }
      if (zConeMeet > at + 1e-6) {
        if (at > from + 1e-9) pieces.push({ kind: "line", x: ellipseRadius(rx, rz, at - seam), z: at });
        pieces.push({ kind: "arc", rx, rz, cz: seam, start: angleAt(rz, at - seam), end: angleAt(rz, cone.u) });
        pieces.push({ kind: "line", x: xTop, z: top });
        if (holeRadius > 1e-9) pieces.push({ kind: "line", x: holeRadius, z: eggHeight });
        return { start: { x: radius, z: from }, pieces };
      }
      if (Math.abs(here - radius) > 1e-6) {
        const dir = here < radius ? -1 : 1;
        const zm = from + (zAtRadius - from) / (1 + dir * s);
        const xm = radius + dir * (zm - from);
        if (zm > from + 1e-6 && zm < top - 1e-6 && xm > xTop + 1e-6) {
          pieces.push({ kind: "line", x: xm, z: zm });
          pieces.push({ kind: "line", x: xTop, z: top });
          if (holeRadius > 1e-9) pieces.push({ kind: "line", x: holeRadius, z: eggHeight });
          return { start: { x: radius, z: from }, pieces };
        }
      }
      if (here < radius) {
        const zReach = from + (radius - xTop);
        if (zReach < top - 1e-6) {
          pieces.push({ kind: "line", x: xTop, z: zReach });
          if (holeRadius > 1e-9) pieces.push({ kind: "line", x: holeRadius, z: eggHeight });
          return { start: { x: radius, z: from }, pieces };
        }
      }
      pieces.push({ kind: "line", x: xTop, z: top });
      if (holeRadius > 1e-9) pieces.push({ kind: "line", x: holeRadius, z: eggHeight });
      return { start: { x: radius, z: from }, pieces };
    }
  }
  if (at > from + 1e-9) pieces.push({ kind: "line", x: ellipseRadius(rx, rz, at - seam), z: at });
  else if (meets === null) pieces.push({ kind: "line", x: here, z: from });
  pieces.push({ kind: "arc", rx, rz, cz: seam, start: angleAt(rz, at - seam), end: topAngle });
  if (holeRadius > 1e-9) pieces.push({ kind: "line", x: holeRadius, z: eggHeight });
  return { start: { x: radius, z: from }, pieces };
}

/**
 * The lower half's hollow with a ceiling that prints without supports: from the bore out at 45 degrees to the inner egg or
 * the cone, whichever is nearer to the axis, and along it. Where the bore is wider than the cone at the seam, the cone
 * starts inside the neck. An egg so wide and low that the neck's tip is too near takes the steepest cone there is.
 */
function supportFreeLowerHollow(plan: EggPlan): EggOutline {
  const joint = plan.joint!;
  const { seam, wall } = plan;
  const [rx, rz, s] = [plan.radius - wall, plan.lowerAxis - wall, EGG_SUPPORT_FREE_SLOPE];
  const bore = Math.min(joint.bore, rx);
  const tip = seam + joint.neck;
  const uTop = seam - wall;
  const start = { x: bore, z: tip };
  const coneAtBore = wall + s * bore;
  if (coneAtBore >= seam - 1e-6) {
    return { start, pieces: [...(coneAtBore < tip - 1e-6 ? [line(bore, coneAtBore)] : []), line(0, wall)] };
  }
  const inner = (u: number) => ellipseRadius(rx, rz, u);
  const cone = (u: number) => (uTop - u) / s;
  const pieces: EggPiece[] = [line(bore, seam)];
  const out = halve(0, uTop, (u) => bore + u >= Math.min(inner(u), cone(u)));
  if (out > 1e-6) pieces.push(line(bore + out, seam - out));
  if (inner(out) <= cone(out) + 1e-9) {
    const meet = eggCeilingConeMeet(rx, rz, 0, uTop, s);
    if (meet && meet.u > out + 1e-6) pieces.push({ kind: "arc", rx, rz, cz: seam, start: -angleAt(rz, out), end: -angleAt(rz, meet.u) });
  }
  pieces.push(line(0, wall));
  return { start, pieces };
}

/**
 * The upper half's hollow above the socket, printing without supports. The socket's end may lie inside the inner egg:
 * then the wall runs out to it at 45 degrees, facing up. Or outside: then it runs in to it, a little steeper than that.
 * On an egg so wide and low that nothing that steep fits under the tip, one straight cone from the socket to the tip is
 * the steepest there is; no level step is left in either case.
 */
function supportFreeUpperHollow(plan: EggPlan, radius: number): EggOutline {
  const joint = plan.joint!;
  const { seam, wall, eggHeight, holeRadius } = plan;
  const [rx, rz, s] = [plan.radius - wall, plan.upperAxis - wall, EGG_SUPPORT_FREE_SLOPE];
  const from = seam + joint.socket;
  const xTop = holeRadius > 1e-9 ? holeRadius : 0;
  const topAngle = holeRadius > 1e-9 ? Math.acos(clamp(holeRadius / rx, 0, 1)) : Math.PI / 2;
  const top = Math.max(from, seam + rz * Math.sin(topAngle));
  const inner = (z: number) => ellipseRadius(rx, rz, z - seam);
  const cone = (z: number) => (plan.pointedCeiling ? xTop + (top - z) / s : Infinity);
  const start = { x: radius, z: from };
  const pieces: EggPiece[] = [];
  const done = () => {
    if (holeRadius > 1e-9) pieces.push(line(holeRadius, eggHeight));
    return { start, pieces };
  };
  if (radius > cone(from) - 1e-9 || top <= from + 1e-6) {
    pieces.push(line(xTop, top));
    return done();
  }
  let at = from;
  if (radius > inner(from) + 1e-6) {
    const inwards = (z: number) => radius - (z - from) / s;
    // Without the pointed ceiling it may not meet the inner egg at all: then half way up, which is no level step either.
    at = inwards(top) <= xTop ? halve(from, top, (z) => inwards(z) <= inner(z)) : (from + top) / 2;
    pieces.push(line(inner(at), at));
  } else {
    at = halve(from, top, (z) => radius + (z - from) >= Math.min(inner(z), cone(z)));
    if (at > from + 1e-6) pieces.push(line(Math.min(inner(at), cone(at)), at));
    else at = from;
  }
  if (inner(at) > cone(at) + 1e-9) {
    pieces.push(line(xTop, top));
    return done();
  }
  const meet = plan.pointedCeiling ? eggCeilingConeMeet(rx, rz, xTop, top - seam, s) : null;
  const end = meet ? angleAt(rz, meet.u) : topAngle;
  const begin = angleAt(rz, at - seam);
  if (end > begin + 1e-9) pieces.push({ kind: "arc", rx, rz, cz: seam, start: begin, end });
  if (meet) pieces.push(line(xTop, top));
  return done();
}

export const eggArcPoint = (arc: EggArc, angle: number) => ({ x: Math.max(0, arc.rx * Math.cos(angle)), z: arc.cz + arc.rz * Math.sin(angle) });

/** The thread over one pitch, from the crest: the trapezoid of a screw lid, `level` 1 outside and 0 inside. */
export function eggThreadProfile(joint: Pick<EggJoint, "pitch" | "depth">) {
  const flank = joint.depth / joint.pitch;
  const flat = (1 - 2 * flank) / 2;
  return [
    { u: 0, level: 1 },
    { u: flat / 2, level: 1 },
    { u: flat / 2 + flank, level: 0 },
    { u: 1 - flat / 2 - flank, level: 0 },
    { u: 1 - flat / 2, level: 1 },
  ];
}

/** The plain socket's (or neck's) wall from the seam to its end, `inset` towards the axis: shoulder, bead and all. */
export function eggPlainWall(joint: EggJoint, length: number, inset: number): Array<{ x: number; z: number }> {
  const mouth = joint.mouth - inset;
  const wall = joint.outer - inset;
  const shoulder = (mouth - wall) / EGG_CONE_SLOPE;
  const points = [{ x: mouth, z: 0 }, { x: wall, z: shoulder }];
  if (joint.bead) {
    // The groove (inset 0) runs the same outline as the bead, the gap further out and so wide that both flanks clear.
    const { size, at, half } = joint.bead;
    const room = inset > 0 ? 0 : joint.gap * (Math.SQRT2 - 1);
    points.push({ x: wall, z: at - half - room }, { x: wall + size, z: at - half + size - room }, { x: wall + size, z: at + half - size + room }, { x: wall, z: at + half + room });
  }
  if (inset > 0) points.push({ x: wall, z: length - joint.tip }, { x: wall - joint.tip * EGG_CONE_SLOPE, z: length });
  else points.push({ x: wall, z: length });
  return points;
}

/** A closed half-section: out from `start`, piece by piece, back to it. Heights are the closed egg's, from its bottom. */
const outlineOf = (start: { x: number; z: number }, ...parts: EggPiece[][]): EggOutline => ({ start, pieces: parts.flat() });
const line = (x: number, z: number): EggLine => ({ kind: "line", x, z });
const reversedArcs = (arcs: EggArc[]) => arcs.map((arc) => ({ ...arc, start: arc.end, end: arc.start })).reverse();

/** The outside of the lower half up to its seam, from the axis at the bottom. */
function lowerOutside(plan: EggPlan): EggPiece[] {
  return [...(plan.baseRadius > 1e-9 ? [line(plan.baseRadius, 0)] : []), ...eggOuterArcs(plan, "bottom", "seam")];
}

/**
 * The lower half of a slipped or clicked egg, neck, hollow and all. Without its `bead` the neck is plain: on
 * a hinge the bead is there at the front only.
 */
export function eggLowerOutline(plan: EggPlan, bead = true): EggOutline {
  const joint: EggJoint = bead ? plan.joint! : { ...plan.joint!, bead: null };
  const hollow = eggLowerHollow(plan);
  return outlineOf({ x: 0, z: 0 }, lowerOutside(plan),
    eggPlainWall(joint, joint.neck, joint.gap).map((point) => line(point.x, plan.seam + point.z)),
    [line(hollow.start.x, hollow.start.z)], hollow.pieces, [line(0, 0)]);
}

/** The bead of a hinged egg as a ring of its own, reaching into the neck's wall. */
export function eggBeadOutline(plan: EggPlan): EggOutline {
  const joint = plan.joint!;
  const { size, at, half } = joint.bead!;
  const wall = joint.outer - joint.gap;
  const [low, high, inside] = [plan.seam + at - half, plan.seam + at + half, wall - Math.min(0.5, (wall - joint.bore) / 2)];
  return outlineOf({ x: inside, z: low }, [line(wall, low), line(wall + size, low + size), line(wall + size, high - size), line(wall, high), line(inside, high), line(inside, low)]);
}

/** How far the threads stop short of the socket's end, and how much wider the run-out there is than the thread. */
export const EGG_RUNOUT = 0.1;
export const EGG_RELIEF = 0.05;

/** The upper half's inside from its seam up: the socket as `wall` draws it from the seam, and the hollow above it. */
function upperOutline(plan: EggPlan, wall: Array<{ x: number; z: number }>): EggOutline {
  const [mouth, ...rest] = wall;
  const hollow = eggUpperHollow(plan, wall[wall.length - 1].x);
  return outlineOf({ x: mouth.x, z: plan.seam + mouth.z }, rest.map((point) => line(point.x, plan.seam + point.z)), hollow.pieces,
    plan.holeRadius > 1e-9 ? [] : [line(0, plan.eggHeight)],
    reversedArcs(eggOuterArcs(plan, "seam", "top")), [line(mouth.x, plan.seam)]);
}

export const eggUpperOutline = (plan: EggPlan) => upperOutline(plan, eggPlainWall(plan.joint!, plan.joint!.socket, 0));

/**
 * The sections the screwed halves are made from. `lower` and `upper` are the halves with one plain cone where the
 * threaded wall goes, from the seam to the neck's tip or the socket's end; the other sections make that wall, `core`
 * inside the thread's root.
 */
export function eggScrewSections(plan: EggPlan, core: number) {
  const joint = plan.joint!;
  const { seam } = plan;
  const foot = joint.mouth - joint.gap;
  const tip = joint.outer - joint.gap - joint.depth - EGG_TIP_INSET;
  const root = joint.outer - joint.gap - joint.depth - core;
  const bore = joint.outer - joint.depth - core;
  const end = seam + joint.socket;
  const relief = joint.outer + EGG_RELIEF;
  const hollow = eggLowerHollow(plan);
  const shoulder = seam + (foot - root) / EGG_CONE_SLOPE;
  return {
    foot, tip, relief,
    lower: outlineOf({ x: 0, z: 0 }, lowerOutside(plan), [line(foot, seam), line(tip, seam + joint.neck), line(hollow.start.x, hollow.start.z)], hollow.pieces, [line(0, 0)]),
    upper: upperOutline(plan, [{ x: joint.mouth, z: 0 }, { x: relief, z: joint.socket }]),
    /** The neck's shoulder, running in under the thread. */
    shoulder: outlineOf({ x: 0, z: seam }, [line(foot, seam), line(root, shoulder), line(0, shoulder), line(0, seam)]),
    /** What the neck's thread is trimmed to: the tip and its chamfer. */
    trim: outlineOf({ x: 0, z: seam - 1 }, [
      line(joint.outer + 1, seam - 1),
      line(joint.outer + 1, seam + joint.neck - joint.tip - (1 + joint.gap) / EGG_CONE_SLOPE),
      line(tip, seam + joint.neck), line(0, seam + joint.neck), line(0, seam - 1),
    ]),
    /** The socket without its thread: the mouth's cone, and the run-out at the end. */
    socket: outlineOf({ x: 0, z: seam }, [
      line(joint.mouth, seam), line(bore, seam + (joint.mouth - bore) / EGG_CONE_SLOPE),
      line(bore, end - EGG_RUNOUT), line(relief, end - EGG_RUNOUT), line(relief, end), line(0, end), line(0, seam),
    ]),
  };
}

/** A half-section as the kernel's loop; without neighbours on the same spot, which would be an edge of no length. */
export function eggLoop(outline: EggOutline): CadModifierProfileLoop {
  const segments: CadModifierProfileLoop["segments"] = [];
  let at = outline.start;
  for (const piece of outline.pieces) {
    if (piece.kind === "line") {
      if (Math.hypot(piece.x - at.x, piece.z - at.z) < 1e-7) continue;
      segments.push({ kind: "line", x: piece.x, z: piece.z });
      at = { x: piece.x, z: piece.z };
    } else {
      const end = eggArcPoint(piece, piece.end);
      segments.push({ kind: "arc", ...end, cx: 0, cz: piece.cz, rx: piece.rx, rz: piece.rz, start: piece.start, end: piece.end });
      at = end;
    }
  }
  return { x: outline.start.x, z: outline.start.z, segments };
}

/** How far a chord may stay inside the true curve, in mm. */
const CHORD = 0.02;

export const MIN_EGG_SIDES = 32;
export const MAX_EGG_SIDES = 512;

/** A side count set by hand: a multiple of 4, so the egg is as wide as asked on both axes. Without one it follows the size. */
export const normalizeEggSides = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? clamp(Math.round(value / 4) * 4, MIN_EGG_SIDES, MAX_EGG_SIDES) : undefined;

/** The side count that follows the size, a multiple of 4 as well. */
function followingSides(radius: number) {
  const step = 2 * Math.acos(1 - Math.min(0.5, CHORD / Math.max(0.01, radius)));
  return Math.min(192, Math.max(64, Math.ceil((2 * Math.PI) / step / 4) * 4));
}

/**
 * The fewest sides this egg is drawn with. Halves that go into each other are never drawn coarser than their size asks:
 * the flats of a neck and a socket reach into the gap between them, and on a large egg they would take all of it.
 */
export function eggLeastSides(fields: EggFields) {
  const { joint, radius } = eggPlan(fields);
  return joint ? followingSides(radius) : MIN_EGG_SIDES;
}

/** Steps round the egg as it is drawn: the count set by hand, or the one that follows the size. */
export function eggSides(fields: EggFields) {
  const set = normalizeEggSides(fields.sides);
  return set === undefined ? followingSides(eggPlan(fields).radius) : Math.max(set, eggLeastSides(fields));
}

/** The settings an egg's exact body is made of, and nothing else of the shape; it is round whatever `sides` says. */
export function eggFields(shape: EggFields): EggFields {
  return Object.fromEntries((["eggParts", "eggWidth", "eggHeight", "eggWidest", "eggBase", "eggHole", "eggWall", "eggPointedCeiling", "eggGap", "eggNeck", "eggPitch", "eggBead", "eggOpenWall", "eggOpenWallCell", "eggOpenWallWeb", "eggOpenWallSeed", "eggOpenWallSupportFree", "eggV2", "eggTeeth", "eggToothHeight", "eggCrackAt", "eggCrackWidth", "eggCrackDepth", "width", "depth", "height"] as const).filter((key) => shape[key] !== undefined).map((key) => [key, shape[key]]));
}

/** An egg built from its settings, not one an operation turned into a mesh or an exact body of its own. */
export function isParametricEgg(shape: WorkplaneShape) {
  return shape.kind === "egg" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length;
}

/** Resize hook shared with `pulleySizedPatch`: a new box as the egg's own width and height, and the box those make. */
export function eggSizedPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (!isParametricEgg(shape) || (patch.width === undefined && patch.depth === undefined && patch.height === undefined)) return patch;
  const sized = eggFromSize(shape, patch);
  const box = eggFootprint({ ...shape, ...sized });
  return { ...patch, ...sized, ...box, size: Math.max(box.width, box.depth) };
}

/**
 * Scales `eggWidth` and `eggHeight` together when one of them changes with "Keep proportions" on
 * (stopping where either reaches its own limit so the egg keeps its ratio).
 */
export function eggProportionPatch(fields: EggFields, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const changed = (["eggWidth", "eggHeight"] as const).filter(
    (key) => typeof patch[key] === "number" && Number.isFinite(patch[key]),
  );
  if (changed.length !== 1) return patch;
  const now = eggSize(fields);
  const asked = changed[0] === "eggWidth"
    ? (patch.eggWidth as number) / now.width
    : (patch.eggHeight as number) / now.height;
  if (!Number.isFinite(asked) || asked <= 0) return patch;
  const jointed = hasJoint(normalizeEggParts(fields.eggParts));
  const minW = jointed ? MIN_EGG_HALVES_WIDTH : MIN_EGG_SIZE;
  const minH = jointed ? MIN_EGG_HALVES_HEIGHT : MIN_EGG_SIZE;
  const minFactor = Math.min(1, Math.max(minW / now.width, minH / now.height));
  const maxFactor = Math.max(1, Math.min(MAX_EGG_SIZE / now.width, MAX_EGG_SIZE / now.height));
  const factor = clamp(asked, minFactor, maxFactor);
  return {
    ...patch,
    eggWidth: clamp(Math.round(now.width * factor * 1e6) / 1e6, minW, MAX_EGG_SIZE),
    eggHeight: clamp(Math.round(now.height * factor * 1e6) / 1e6, minH, MAX_EGG_SIZE),
  };
}

/**
 * Scales a parametric egg's own width and height by `factor`, clamping both together at its min/max limits so the
 * closed egg keeps its proportions while its box follows. Fit play (`eggGap`), wall, neck and thread stay in mm.
 */
export function eggScaledPatch(shape: WorkplaneShape, factor: number): Partial<WorkplaneShape> {
  if (!isParametricEgg(shape) || !Number.isFinite(factor) || factor <= 0) return {};
  const now = eggSize(shape);
  const jointed = hasJoint(normalizeEggParts(shape.eggParts));
  const minW = jointed ? MIN_EGG_HALVES_WIDTH : MIN_EGG_SIZE;
  const minH = jointed ? MIN_EGG_HALVES_HEIGHT : MIN_EGG_SIZE;
  const minFactor = Math.min(1, Math.max(minW / now.width, minH / now.height));
  const maxFactor = Math.max(1, Math.min(MAX_EGG_SIZE / now.width, MAX_EGG_SIZE / now.height));
  const clamped = clamp(factor, minFactor, maxFactor);
  const eggWidth = clamp(Math.round(now.width * clamped * 1e6) / 1e6, minW, MAX_EGG_SIZE);
  const eggHeight = clamp(Math.round(now.height * clamped * 1e6) / 1e6, minH, MAX_EGG_SIZE);
  const box = eggFootprint({ ...shape, eggWidth, eggHeight });
  return { eggWidth, eggHeight, ...box, size: Math.max(box.width, box.depth) };
}
