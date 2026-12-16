/**
 * Patties: the settings of a pattern plate and how they are read and put right, without the pattern itself. The start
 * page reads a saved default for new pattern plates through these, so they stand apart from the figures and the
 * geometry (pattiesPattern.ts, pattiesMotifShapes.ts), which load only with the editor. Both of those hand these on.
 */

import type { PattiesAlternate, PattiesCell, PattiesLayout, PattiesMode, PattiesMotif, PattiesOutline, PattiesPattern, PattiesSettings } from "@/types/layerling";

export const PATTIES_MOTIFS = ["heart", "drop", "moon", "cross", "leaf", "paw", "hexagon", "star", "custom"] as const satisfies readonly PattiesMotif[];
/** The ready motifs, without one's own. */
export const PATTIES_READY_MOTIFS = PATTIES_MOTIFS.filter((motif) => motif !== "custom");
export const DEFAULT_PATTIES_MOTIF: PattiesMotif = "heart";

/** A motif of one's own keeps at most this many points and outlines: it is drawn once for every place in the pattern. */
export const PATTIES_MOTIF_MAX_POINTS = 200;
export const PATTIES_MOTIF_MAX_LOOPS = 16;

/** A motif of one's own as it is stored, checked: lists of numbers in pairs, inside the circle. Undefined when it is none. */
export function normalizePattiesMotifLoops(value: unknown): number[][] | undefined {
  if (!Array.isArray(value)) return undefined;
  const loops: number[][] = [];
  let points = 0;
  for (const entry of value.slice(0, PATTIES_MOTIF_MAX_LOOPS)) {
    if (!Array.isArray(entry) || entry.length < 6 || entry.length % 2 !== 0) continue;
    if (!entry.every((number) => typeof number === "number" && Number.isFinite(number) && Math.abs(number) <= 1.0001)) continue;
    points += entry.length / 2;
    if (points > PATTIES_MOTIF_MAX_POINTS * 2) break;
    loops.push(entry.map((number) => Math.round(number * 1e4) / 1e4));
  }
  return loops.length ? loops : undefined;
}

export const PATTIES_PATTERNS = ["warp", "dots", "petals", "scales", "waves", "cells", "bricks", "triangles", "diamonds", "weave", "herringbone", "rays", "pegboard", "motif"] as const satisfies readonly PattiesPattern[];
export const PATTIES_OUTLINES = ["rectangle", "round", "polygon", "star", "fan"] as const satisfies readonly PattiesOutline[];
export const PATTIES_LAYOUTS = ["straight", "polar"] as const satisfies readonly PattiesLayout[];
export const PATTIES_MODES = ["stencil", "raised", "sunk", "pieces"] as const satisfies readonly PattiesMode[];
export const PATTIES_CELLS = ["pill", "ellipse"] as const satisfies readonly PattiesCell[];
export const PATTIES_ALTERNATES = ["none", "mirror", "turn"] as const satisfies readonly PattiesAlternate[];

export const DEFAULT_PATTIES_WIDTH = 80;
export const DEFAULT_PATTIES_DEPTH = 80;
export const DEFAULT_PATTIES_HEIGHT = 1.6;

export const DEFAULT_PATTIES: PattiesSettings = {
  pattern: "warp",
  outline: "rectangle",
  corners: 6,
  layout: "straight",
  mode: "stencil",
  cell: "pill",
  count: 9,
  rows: 0,
  gap: 1.2,
  bulge: 40,
  focusX: 0,
  focusY: 0,
  turn: 0,
  roundness: 100,
  sides: 6,
  amount: 50,
  seed: 1,
  frame: 3,
  base: 0.8,
  seamless: false,
  cutEdge: false,
  hub: 20,
  fanTop: 80,
  fanBottom: 60,
  fanSide: 90,
  motif: DEFAULT_PATTIES_MOTIF,
  alternate: "none",
  tilt: 0,
  chamfer: 0,
  shakeMove: 0,
  shakeTurn: 0,
  shakeSize: 0,
};

export const PATTIES_MIN_COUNT = 1;
export const PATTIES_MAX_COUNT = 60;
export const PATTIES_MAX_ROWS = 60;
/** The thinnest bar a 0.4 mm nozzle lays down in one line. */
export const PATTIES_MIN_GAP = 0.4;
/**
 * The thinnest bar of a plate with raised figures (Discussion #2676). There the bars are only grooves between the
 * figures and nothing is printed in them, so they may be thinner than one line: fine mortar joints between bricks
 * for a model railway in H0 are 0.2 to 0.25 mm wide.
 */
export const PATTIES_MIN_GAP_RAISED = 0.2;
/** The step the bar width is kept in, so a joint of 0.25 mm can be set. */
export const PATTIES_GAP_STEP = 0.05;
export const PATTIES_MAX_GAP = 20;
export const PATTIES_MAX_FRAME = 50;
export const PATTIES_MIN_BASE = 0.2;
export const PATTIES_MAX_BASE = 50;
export const PATTIES_MAX_SIDES = 12;
export const PATTIES_MIN_CORNERS = 3;
export const PATTIES_MAX_CORNERS = 12;
export const PATTIES_MAX_SEED = 9999;
export const PATTIES_MAX_HUB = 90;
export const PATTIES_MIN_FAN = 1;
export const PATTIES_MAX_FAN = 1000;
/** The steepest the openings slope through the plate, in degrees either way: the same as the hole pattern's. */
export const PATTIES_MAX_TILT = 60;
export const PATTIES_MAX_CHAMFER = 50;
/** The farthest a figure turns at random, in degrees either way. */
export const PATTIES_MAX_SHAKE_TURN = 180;

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function numberIn(value: unknown, fallback: number, min: number, max: number, step: number) {
  if (!finite(value)) return fallback;
  return clamp(Math.round(value / step) * step, min, max);
}

function oneOf<T extends string>(value: unknown, list: readonly T[], fallback: T): T {
  return typeof value === "string" && (list as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function normalizePattiesPattern(value: unknown): PattiesPattern {
  return oneOf(value, PATTIES_PATTERNS, DEFAULT_PATTIES.pattern);
}
export function normalizePattiesOutline(value: unknown): PattiesOutline {
  return oneOf(value, PATTIES_OUTLINES, DEFAULT_PATTIES.outline);
}
export function normalizePattiesCorners(value: unknown): number {
  return numberIn(value, DEFAULT_PATTIES.corners, PATTIES_MIN_CORNERS, PATTIES_MAX_CORNERS, 1);
}
export function normalizePattiesLayout(value: unknown): PattiesLayout {
  return oneOf(value, PATTIES_LAYOUTS, DEFAULT_PATTIES.layout);
}
export function normalizePattiesMode(value: unknown): PattiesMode {
  return oneOf(value, PATTIES_MODES, DEFAULT_PATTIES.mode);
}
export function normalizePattiesCell(value: unknown): PattiesCell {
  return oneOf(value, PATTIES_CELLS, DEFAULT_PATTIES.cell);
}
export function normalizePattiesCount(value: unknown): number {
  return numberIn(value, DEFAULT_PATTIES.count, PATTIES_MIN_COUNT, PATTIES_MAX_COUNT, 1);
}
export function normalizePattiesRows(value: unknown): number {
  return numberIn(value, DEFAULT_PATTIES.rows, 0, PATTIES_MAX_ROWS, 1);
}
/** The thinnest bar a plate built this way allows: grooves between raised figures may be thinner than a printed bar. */
export function pattiesMinGap(mode: PattiesMode) {
  return mode === "raised" ? PATTIES_MIN_GAP_RAISED : PATTIES_MIN_GAP;
}
/**
 * The bar width, checked against the thinnest bar the way of building allows. A thin joint set on raised figures
 * grows back to a printable bar when the plate becomes a stencil, sunk or loose pieces.
 */
export function normalizePattiesGap(value: unknown, mode: PattiesMode = DEFAULT_PATTIES.mode): number {
  return Math.round(numberIn(value, DEFAULT_PATTIES.gap, pattiesMinGap(mode), PATTIES_MAX_GAP, PATTIES_GAP_STEP) * 100) / 100;
}
export function normalizePattiesBulge(value: unknown): number {
  return numberIn(value, DEFAULT_PATTIES.bulge, -100, 100, 1);
}
export function normalizePattiesFocus(value: unknown): number {
  return numberIn(value, 0, -100, 100, 1);
}
export function normalizePattiesTurn(value: unknown): number {
  return numberIn(value, DEFAULT_PATTIES.turn, -180, 180, 1);
}
export function normalizePattiesPercent(value: unknown, fallback: number): number {
  return numberIn(value, fallback, 0, 100, 1);
}
export function normalizePattiesSides(value: unknown): number {
  return numberIn(value, DEFAULT_PATTIES.sides, 1, PATTIES_MAX_SIDES, 1);
}
export function normalizePattiesSeed(value: unknown): number {
  return numberIn(value, DEFAULT_PATTIES.seed, 0, PATTIES_MAX_SEED, 1);
}
export function normalizePattiesFrame(value: unknown): number {
  return Math.round(numberIn(value, DEFAULT_PATTIES.frame, 0, PATTIES_MAX_FRAME, 0.1) * 10) / 10;
}
export function normalizePattiesBase(value: unknown): number {
  return Math.round(numberIn(value, DEFAULT_PATTIES.base, PATTIES_MIN_BASE, PATTIES_MAX_BASE, 0.1) * 10) / 10;
}
export function normalizePattiesHub(value: unknown): number {
  return numberIn(value, DEFAULT_PATTIES.hub, 0, PATTIES_MAX_HUB, 1);
}
export function normalizePattiesFan(value: unknown, fallback: number): number {
  return Math.round(numberIn(value, fallback, PATTIES_MIN_FAN, PATTIES_MAX_FAN, 0.1) * 10) / 10;
}

export function normalizePattiesTilt(value: unknown): number {
  return numberIn(value, DEFAULT_PATTIES.tilt, -PATTIES_MAX_TILT, PATTIES_MAX_TILT, 1);
}
export function normalizePattiesChamfer(value: unknown): number {
  return Math.round(numberIn(value, DEFAULT_PATTIES.chamfer, 0, PATTIES_MAX_CHAMFER, 0.1) * 10) / 10;
}

export function normalizePattiesShakeTurn(value: unknown): number {
  return numberIn(value, 0, 0, PATTIES_MAX_SHAKE_TURN, 1);
}

export function normalizePatties(input: Partial<Record<keyof PattiesSettings, unknown>> | null | undefined): PattiesSettings {
  const raw = input ?? {};
  const settings: PattiesSettings = {
    pattern: normalizePattiesPattern(raw.pattern),
    outline: normalizePattiesOutline(raw.outline),
    corners: normalizePattiesCorners(raw.corners),
    layout: normalizePattiesLayout(raw.layout),
    mode: normalizePattiesMode(raw.mode),
    cell: normalizePattiesCell(raw.cell),
    count: normalizePattiesCount(raw.count),
    rows: normalizePattiesRows(raw.rows),
    gap: normalizePattiesGap(raw.gap, normalizePattiesMode(raw.mode)),
    bulge: normalizePattiesBulge(raw.bulge),
    focusX: normalizePattiesFocus(raw.focusX),
    focusY: normalizePattiesFocus(raw.focusY),
    turn: normalizePattiesTurn(raw.turn),
    roundness: normalizePattiesPercent(raw.roundness, DEFAULT_PATTIES.roundness),
    sides: normalizePattiesSides(raw.sides),
    amount: normalizePattiesPercent(raw.amount, DEFAULT_PATTIES.amount),
    seed: normalizePattiesSeed(raw.seed),
    frame: normalizePattiesFrame(raw.frame),
    base: normalizePattiesBase(raw.base),
    seamless: raw.seamless === true,
    cutEdge: raw.cutEdge === true,
    hub: normalizePattiesHub(raw.hub),
    fanTop: normalizePattiesFan(raw.fanTop, DEFAULT_PATTIES.fanTop),
    fanBottom: normalizePattiesFan(raw.fanBottom, DEFAULT_PATTIES.fanBottom),
    fanSide: normalizePattiesFan(raw.fanSide, DEFAULT_PATTIES.fanSide),
    motif: oneOf(raw.motif, PATTIES_MOTIFS, DEFAULT_PATTIES.motif),
    alternate: oneOf(raw.alternate, PATTIES_ALTERNATES, DEFAULT_PATTIES.alternate),
    tilt: normalizePattiesTilt(raw.tilt),
    chamfer: normalizePattiesChamfer(raw.chamfer),
    shakeMove: normalizePattiesPercent(raw.shakeMove, 0),
    shakeTurn: normalizePattiesShakeTurn(raw.shakeTurn),
    shakeSize: normalizePattiesPercent(raw.shakeSize, 0),
  };
  // A figure of one's own travels with the plate whatever is shown, so choosing a ready one does not lose it.
  const own = normalizePattiesMotifLoops((raw as { motifLoops?: unknown }).motifLoops);
  if (own) settings.motifLoops = own;
  return settings;
}

/** Whether two shapes carry the same pattern; settings that are missing count as their defaults. */
export function pattiesSettingsEqual(a: Partial<PattiesSettings> | null | undefined, b: Partial<PattiesSettings> | null | undefined) {
  if (a === b || (!a && !b)) return true;
  const first = normalizePatties(a);
  const second = normalizePatties(b);
  return (Object.keys(first) as (keyof PattiesSettings)[]).every((key) => key === "motifLoops" || first[key] === second[key])
    && JSON.stringify(first.motifLoops ?? null) === JSON.stringify(second.motifLoops ?? null);
}

/**
 * What is wrong with settings read from a file, as the end of a sentence, or null. A file may hold fewer settings
 * than there are and numbers outside their range - both are put right where they are read - but not a text where a
 * number belongs, nor a choice nobody knows: that file was not written by this program.
 */
export function pattiesSettingsProblem(value: unknown): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return " must be an object of settings";
  const source = value as Record<string, unknown>;
  const choices: Record<string, readonly string[]> = {
    pattern: PATTIES_PATTERNS, outline: PATTIES_OUTLINES, layout: PATTIES_LAYOUTS, mode: PATTIES_MODES, cell: PATTIES_CELLS, motif: PATTIES_MOTIFS, alternate: PATTIES_ALTERNATES,
  };
  for (const [key, entry] of Object.entries(source)) {
    if (entry === undefined) continue;
    if (key in choices) {
      if (typeof entry !== "string" || !choices[key].includes(entry)) return `.${key} must be one of ${choices[key].join(", ")}`;
    } else if (key === "seamless" || key === "cutEdge") {
      if (typeof entry !== "boolean") return `.${key} must be true or false`;
    } else if (key === "motifLoops") {
      if (!Array.isArray(entry) || !entry.every((loop) => Array.isArray(loop) && loop.every((number) => typeof number === "number" && Number.isFinite(number)))) {
        return ".motifLoops must be lists of numbers";
      }
    } else if (key in DEFAULT_PATTIES) {
      if (typeof entry !== "number" || !Number.isFinite(entry)) return `.${key} must be a number`;
    }
  }
  return null;
}

/**
 * Settings as they come from outside - a saved default, the AI bridge - as a plain object: the object itself, or
 * its JSON text, which is how a bridge client may send it. Anything else is no settings.
 */
export function pattiesSettingsInput(value: unknown): Partial<Record<keyof PattiesSettings, unknown>> | null {
  let candidate = value;
  if (typeof candidate === "string") {
    try {
      candidate = JSON.parse(candidate);
    } catch {
      return null;
    }
  }
  return candidate && typeof candidate === "object" && !Array.isArray(candidate)
    ? (candidate as Partial<Record<keyof PattiesSettings, unknown>>)
    : null;
}
