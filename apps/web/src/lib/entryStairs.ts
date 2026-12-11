/**
 * The entry stairs (Discussion #2602): a short flight of steps with a landing in front of a raised door, for model
 * warehouses, offices and other buildings, from its measures in millimetres. The landing always lies at the door's
 * threshold: more risers make each one lower and the flight longer, never the landing higher.
 *
 * The stairs stand as they are used: the wall behind them (towards -z), the flight coming down towards +z, the width
 * across (x). Left and right are as seen walking up. The box follows the settings (entryStairsNaturalSize): its depth is
 * how far the stairs reach from the wall, its height the rise plus the handrails; a box drawn larger only stretches them.
 *
 * Two styles share the measures: solid concrete (closed risers, one stepped body) and open wood (plank treads housed
 * between two stringers, open between the treads).
 *
 * This module only does the arithmetic; the body is built by entryStairsGeometry.ts.
 */

/** The N-scale stairs of the discussion: 3.6 mm to the threshold in 3 risers, 6.5 mm clear, a 4 mm landing. */
export const ENTRY_STAIRS_DEFAULTS = {
  stairsRise: 3.6,
  stairsRisers: 3,
  stairsWidth: 6.5,
  stairsTread: 1.3,
  stairsLanding: 4,
  stairsStyle: "concrete" as EntryStairsStyle,
  stairsPlank: 0.4,
  stairsStringer: 0.5,
  stairsRailing: "both" as EntryStairsRailing,
  stairsRailHeight: 5.6,
  stairsRailThickness: 0.4,
};

export type EntryStairsStyle = "concrete" | "wood";
export type EntryStairsRailing = "none" | "left" | "right" | "both";
export const ENTRY_STAIRS_STYLES: readonly EntryStairsStyle[] = ["concrete", "wood"];
export const ENTRY_STAIRS_RAILINGS: readonly EntryStairsRailing[] = ["none", "left", "right", "both"];

export type EntryStairsSettings = typeof ENTRY_STAIRS_DEFAULTS;
export type EntryStairsFields = Partial<EntryStairsSettings>;
export type EntryStairsNumberKey = Exclude<keyof EntryStairsSettings, "stairsStyle" | "stairsRailing">;

/** The setting names, in the order the panel shows them. */
export const ENTRY_STAIRS_KEYS = Object.keys(ENTRY_STAIRS_DEFAULTS) as (keyof EntryStairsSettings)[];

/** What each number may be: the number of risers is a whole number. */
export const ENTRY_STAIRS_LIMITS: Record<EntryStairsNumberKey, { min: number; max: number; whole?: boolean }> = {
  stairsRise: { min: 0.2, max: 500 },
  stairsRisers: { min: 1, max: 60, whole: true },
  stairsWidth: { min: 0.5, max: 500 },
  stairsTread: { min: 0.1, max: 200 },
  stairsLanding: { min: 0.1, max: 500 },
  stairsPlank: { min: 0.1, max: 50 },
  stairsStringer: { min: 0.1, max: 50 },
  stairsRailHeight: { min: 0.5, max: 200 },
  stairsRailThickness: { min: 0.1, max: 20 },
};

/** A part thinner than one line of a 0.4 mm nozzle does not print well: the panel warns. */
export const ENTRY_STAIRS_THIN = 0.4;

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const EPS = 1e-9;

/** One number brought within its limits; anything that is no number gives the default. */
export function normalizeEntryStairsNumber(key: EntryStairsNumberKey, value: unknown): number {
  const fallback = ENTRY_STAIRS_DEFAULTS[key];
  if (!finite(value)) return fallback;
  const { min, max, whole } = ENTRY_STAIRS_LIMITS[key];
  const clamped = Math.min(max, Math.max(min, value));
  return whole ? Math.round(clamped) : clamped;
}

export function normalizeEntryStairsStyle(value: unknown): EntryStairsStyle {
  return ENTRY_STAIRS_STYLES.includes(value as EntryStairsStyle) ? (value as EntryStairsStyle) : ENTRY_STAIRS_DEFAULTS.stairsStyle;
}

export function normalizeEntryStairsRailing(value: unknown): EntryStairsRailing {
  return ENTRY_STAIRS_RAILINGS.includes(value as EntryStairsRailing) ? (value as EntryStairsRailing) : ENTRY_STAIRS_DEFAULTS.stairsRailing;
}

/** Every setting of the stairs, each within its limits. */
export function entryStairsSettings(fields: EntryStairsFields): EntryStairsSettings {
  const out = { ...ENTRY_STAIRS_DEFAULTS };
  for (const key of ENTRY_STAIRS_KEYS) {
    if (key === "stairsStyle") out.stairsStyle = normalizeEntryStairsStyle(fields.stairsStyle);
    else if (key === "stairsRailing") out.stairsRailing = normalizeEntryStairsRailing(fields.stairsRailing);
    else out[key] = normalizeEntryStairsNumber(key, fields[key]);
  }
  return out;
}

export type EntryStairsWarning = "plankThick" | "thin";

/** One post of a handrail: where it stands (z) and the height of its foot. */
export type EntryStairsPost = { z: number; base: number };

export type EntryStairsLayout = {
  settings: EntryStairsSettings;
  /** The height of each riser: the rise shared evenly. */
  riser: number;
  /** The treads below the landing, from the lowest up: the top's height and the tread's front and back (z). */
  treads: { top: number; front: number; back: number }[];
  /** How far the stairs reach from the wall: the treads and the landing. */
  projection: number;
  /** The width over everything, railings and stringers included, and the clear width's edges (x, the middle at 0). */
  totalWidth: number;
  left: number;
  right: number;
  /** How far the body reaches past the clear width on each side (x), for the stringers and the railings' posts. */
  leftExtra: number;
  rightExtra: number;
  /** The box's height: the rise and, with a railing, the handrails above it. */
  height: number;
  /** The handrails' sides (x of each post's middle) and their posts, the lowest first, the one at the wall last. */
  railSides: number[];
  posts: EntryStairsPost[];
  warnings: EntryStairsWarning[];
};

/**
 * Everything the stairs are made of. The wall is at z = 0, the foot at y = 0, x runs across with the clear width's
 * middle at 0. The top of tread i (from 1, the lowest) lies at i risers; the landing at the full rise, so the treads
 * below it are one fewer than the risers.
 */
export function entryStairsLayout(fields: EntryStairsFields): EntryStairsLayout {
  const s = entryStairsSettings(fields);
  const warnings: EntryStairsWarning[] = [];
  const riser = s.stairsRise / s.stairsRisers;
  const treads: EntryStairsLayout["treads"] = [];
  for (let i = 1; i < s.stairsRisers; i += 1) {
    const front = s.stairsLanding + (s.stairsRisers - i) * s.stairsTread;
    treads.push({ top: i * riser, front, back: front - s.stairsTread });
  }
  const wood = s.stairsStyle === "wood";
  const railing = s.stairsRailing;
  const leftRail = railing === "left" || railing === "both";
  const rightRail = railing === "right" || railing === "both";
  const stringer = wood ? s.stairsStringer : 0;
  const rail = s.stairsRailThickness;
  const leftExtra = Math.max(stringer, leftRail ? rail : 0);
  const rightExtra = Math.max(stringer, rightRail ? rail : 0);
  const half = s.stairsWidth / 2;
  // As seen walking up (towards the wall, -z), left is -x.
  const railSides = [...(leftRail ? [-half - leftExtra / 2] : []), ...(rightRail ? [half + rightExtra / 2] : [])];
  // Posts stand just behind each tread's nosing and the landing's edge, so their tops lie on one line, and one at the wall.
  // A post never stands past the wall or the stairs' front, however thick it is; on stairs shallower than a post it
  // stands in their middle (and the body cuts it to their depth).
  const projection = s.stairsLanding + (s.stairsRisers - 1) * s.stairsTread;
  const within = (z: number) => (projection >= rail ? Math.min(projection - rail / 2, Math.max(rail / 2, z)) : projection / 2);
  const posts: EntryStairsPost[] = [];
  if (railSides.length) {
    for (const tread of treads) posts.push({ z: within(tread.front - rail / 2), base: tread.top });
    posts.push({ z: within(s.stairsLanding - rail / 2), base: s.stairsRise });
    if (s.stairsLanding > 2 * rail + EPS) posts.push({ z: rail / 2, base: s.stairsRise });
  }
  if (wood && s.stairsPlank > riser + EPS && treads.length) warnings.push("plankThick");
  const parts = [...(wood ? [s.stairsPlank, s.stairsStringer] : []), ...(railSides.length ? [rail] : [])];
  if (parts.some((value) => value < ENTRY_STAIRS_THIN - EPS)) warnings.push("thin");
  return {
    settings: s,
    riser,
    treads,
    projection,
    totalWidth: s.stairsWidth + leftExtra + rightExtra,
    left: -half,
    right: half,
    leftExtra,
    rightExtra,
    height: s.stairsRise + (railSides.length ? s.stairsRailHeight : 0),
    railSides,
    posts,
    warnings,
  };
}

/** The box's width, depth and height for these settings. */
export function entryStairsNaturalSize(fields: EntryStairsFields) {
  const layout = entryStairsLayout(fields);
  return { width: layout.totalWidth, depth: layout.projection, height: layout.height };
}
