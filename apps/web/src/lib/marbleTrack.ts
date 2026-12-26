/**
 * The marble track (Discussions #2919 and #2895): a piece of track for a marble run, straight or curved, falling evenly
 * from its upper end to its lower one. A curve of more than a full turn is a spiral. The channel is a round groove for
 * marbles or a flat floor between two walls for small cars.
 *
 * The cross-section stands upright all along the track, whatever the slope, and is the same at both ends: so any two
 * pieces with the same marble size, play and wall meet flush, a round one and a flat one too. Two holes in each end
 * take short pieces of 1.75 mm filament that hold the pieces together.
 *
 * Seen from above the track starts at its upper end and runs towards +x; left and right are as seen running down it.
 * The box follows the settings (marbleTrackNaturalSize); a box drawn larger only stretches the track.
 *
 * This module does the arithmetic; the mesh is built by marbleTrackGeometry.ts and the exact body by marbleTrackSolid.ts.
 */

export type MarbleTrackType = "straight" | "curve";
export type MarbleTrackFloor = "round" | "flat";
export type MarbleTrackTurn = "left" | "right";
export const MARBLE_TRACK_TYPES: readonly MarbleTrackType[] = ["straight", "curve"];
export const MARBLE_TRACK_FLOORS: readonly MarbleTrackFloor[] = ["round", "flat"];
export const MARBLE_TRACK_TURNS: readonly MarbleTrackTurn[] = ["left", "right"];

/** A 16 mm glass marble, the common size, on a gentle slope that prints without supports. */
export const MARBLE_TRACK_DEFAULTS = {
  marbleTrackType: "straight" as MarbleTrackType,
  marbleTrackFloor: "round" as MarbleTrackFloor,
  marbleTrackMarble: 16,
  marbleTrackPlay: 2,
  marbleTrackWall: 4,
  marbleTrackLength: 100,
  marbleTrackRadius: 50,
  marbleTrackAngle: 90,
  marbleTrackTurn: "left" as MarbleTrackTurn,
  marbleTrackSlope: 6,
  marbleTrackSolid: true,
  marbleTrackPinHole: 2,
};

export type MarbleTrackSettings = typeof MARBLE_TRACK_DEFAULTS;
export type MarbleTrackFields = Partial<MarbleTrackSettings>;
export type MarbleTrackNumberKey = { [K in keyof MarbleTrackSettings]: MarbleTrackSettings[K] extends number ? K : never }[keyof MarbleTrackSettings];

/** The setting names, in the order the panel shows them. */
export const MARBLE_TRACK_KEYS = Object.keys(MARBLE_TRACK_DEFAULTS) as (keyof MarbleTrackSettings)[];

/** The settings that are one of a few words, and the words. */
export const MARBLE_TRACK_CHOICES = {
  marbleTrackType: MARBLE_TRACK_TYPES,
  marbleTrackFloor: MARBLE_TRACK_FLOORS,
  marbleTrackTurn: MARBLE_TRACK_TURNS,
} as const satisfies Partial<Record<keyof MarbleTrackSettings, readonly string[]>>;
export type MarbleTrackChoiceKey = keyof typeof MARBLE_TRACK_CHOICES;
export const isMarbleTrackChoice = (key: string): key is MarbleTrackChoiceKey => key in MARBLE_TRACK_CHOICES;

/** What each number may be: millimetres, the angle in degrees and the slope in percent. */
export const MARBLE_TRACK_LIMITS: Record<MarbleTrackNumberKey, { min: number; max: number }> = {
  marbleTrackMarble: { min: 3, max: 100 },
  marbleTrackPlay: { min: 0, max: 20 },
  marbleTrackWall: { min: 0.8, max: 20 },
  marbleTrackLength: { min: 5, max: 1000 },
  marbleTrackRadius: { min: 5, max: 500 },
  marbleTrackAngle: { min: 5, max: 3600 },
  marbleTrackSlope: { min: 0, max: 60 },
  marbleTrackPinHole: { min: 0, max: 6 },
};

/** A track that stands solid on the plate may turn this far, so that its ends stay apart. */
export const MARBLE_TRACK_SOLID_MAX_ANGLE = 350;
/** How deep a pin's hole goes where there is room, the least that still holds a pin, and the material left around it. */
export const MARBLE_TRACK_PIN_DEPTH = 6;
const PIN_MIN_DEPTH = 3;
const PIN_SKIN = 0.4;
/** The least room between the middle of a curve and the track's inner side. */
const MIN_INNER_RADIUS = 2;

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** One number brought within its limits; anything that is no number gives the default. */
export function normalizeMarbleTrackNumber(key: MarbleTrackNumberKey, value: unknown): number {
  if (!finite(value)) return MARBLE_TRACK_DEFAULTS[key];
  const { min, max } = MARBLE_TRACK_LIMITS[key];
  return Math.min(max, Math.max(min, value));
}

const choice = <T extends string>(options: readonly T[], value: unknown, fallback: T): T => (options.includes(value as T) ? (value as T) : fallback);

/** Every setting of the track, each within its limits. */
export function marbleTrackSettings(fields: MarbleTrackFields): MarbleTrackSettings {
  const number = (key: MarbleTrackNumberKey) => normalizeMarbleTrackNumber(key, fields[key]);
  return {
    marbleTrackType: choice(MARBLE_TRACK_TYPES, fields.marbleTrackType, MARBLE_TRACK_DEFAULTS.marbleTrackType),
    marbleTrackFloor: choice(MARBLE_TRACK_FLOORS, fields.marbleTrackFloor, MARBLE_TRACK_DEFAULTS.marbleTrackFloor),
    marbleTrackMarble: number("marbleTrackMarble"),
    marbleTrackPlay: number("marbleTrackPlay"),
    marbleTrackWall: number("marbleTrackWall"),
    marbleTrackLength: number("marbleTrackLength"),
    marbleTrackRadius: number("marbleTrackRadius"),
    marbleTrackAngle: number("marbleTrackAngle"),
    marbleTrackTurn: choice(MARBLE_TRACK_TURNS, fields.marbleTrackTurn, MARBLE_TRACK_DEFAULTS.marbleTrackTurn),
    marbleTrackSlope: number("marbleTrackSlope"),
    marbleTrackSolid: typeof fields.marbleTrackSolid === "boolean" ? fields.marbleTrackSolid : MARBLE_TRACK_DEFAULTS.marbleTrackSolid,
    marbleTrackPinHole: number("marbleTrackPinHole"),
  };
}

/** The least room above the marble under the turn above, also where the channel has no play. */
const SPIRAL_CLEARANCE = 0.5;

/**
 * How far a spiral must fall in one turn, so that the marble passes under the turn above. Between two sloping floors the
 * room is less than the height between them, the more so the further in the marble runs, where the track is steepest.
 */
function spiralLeastPitch(settings: MarbleTrackSettings, channel: number, radius: number) {
  const { marbleTrackWall: wall, marbleTrackMarble: marble, marbleTrackPlay: play } = settings;
  const room = marble + SPIRAL_CLEARANCE;
  const around = 2 * Math.PI * (radius - play / 2);
  // (pitch - wall) / hypot(1, pitch / around) = room, solved for the pitch.
  const k = 1 - (room / around) ** 2;
  const pitch = (wall + Math.sqrt(Math.max(0, wall * wall - k * (wall * wall - room * room)))) / k;
  return Math.max(wall + channel, pitch);
}

/** Whether the track can stand solid on the plate: a spiral cannot, its turns lie above each other. */
export function marbleTrackMayBeSolid(settings: MarbleTrackSettings) {
  return settings.marbleTrackType !== "curve" || settings.marbleTrackAngle <= MARBLE_TRACK_SOLID_MAX_ANGLE;
}

export type MarbleTrackWarning = "radiusRaised" | "slopeRaised" | "noPins";

export type MarbleTrackPins = {
  radius: number;
  depth: number;
  /** The holes' middles in the cross-section: this far to either side, this far above its underside. */
  offset: number;
  height: number;
};

export type MarbleTrackLayout = {
  settings: MarbleTrackSettings;
  curved: boolean;
  /** The channel's clear width, and the cross-section over all. The channel is half as deep as it is wide. */
  channel: number;
  width: number;
  sectionHeight: number;
  /** The curve's middle line: its radius (large enough for the track's width) and its angle in radians. */
  radius: number;
  angle: number;
  /** The middle line's length seen from above, the slope as built (rise over run) and how far the track falls in all. */
  run: number;
  slope: number;
  drop: number;
  /** Whether the track stands solid on the plate. */
  solid: boolean;
  pins: MarbleTrackPins | null;
  /** The footprint in the track's own frame, whose origin is the upper end's middle. */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  warnings: MarbleTrackWarning[];
};

/** Where the middle line stands after `at` (millimetres along a straight track, radians round a curve), and `side` of it (outwards on a curve). */
export function marbleTrackPoint(layout: Pick<MarbleTrackLayout, "curved" | "radius" | "settings">, at: number, side = 0): { x: number; z: number } {
  if (!layout.curved) return { x: at, z: side };
  const { radius } = layout;
  const left = layout.settings.marbleTrackTurn === "left";
  const z = radius - (radius + side) * Math.cos(at);
  return { x: (radius + side) * Math.sin(at), z: left ? -z : z };
}

/** How far the hole at `offset` can go into the end's face before less than the skin is left around it. */
function pinRoom(layout: Omit<MarbleTrackLayout, "pins" | "bounds" | "warnings">, radius: number, offset: number, height: number) {
  const { settings, curved, channel, width, sectionHeight, slope, solid } = layout;
  const steps = 24;
  // How much material is left around the hole's middle `depth` into the piece, in the cross-section there.
  const left = (depth: number, side: number, down: number) => {
    // The hole runs straight on where a curve bends away: it drifts outwards.
    const start = layout.radius + side;
    const u = curved ? Math.hypot(start, depth) - layout.radius : side;
    const along = curved ? Math.atan2(depth, start) * layout.radius : depth;
    // Downhill from the upper end the track falls away from the hole; uphill from the lower one it rises.
    const v = height + down * slope * along;
    const outside = Math.min(width / 2 - Math.abs(u), sectionHeight - v, solid ? Infinity : v);
    const inside = settings.marbleTrackFloor === "round"
      ? Math.hypot(u, sectionHeight - v) - channel / 2
      : Math.hypot(Math.max(0, Math.abs(u) - channel / 2), Math.max(0, settings.marbleTrackWall - v));
    return Math.min(outside, inside) - radius;
  };
  let depth = 0;
  for (let step = 0; step <= steps; step += 1) {
    const at = (MARBLE_TRACK_PIN_DEPTH * step) / steps;
    for (const side of [-offset, offset]) for (const down of [1, -1]) if (left(at, side, down) < PIN_SKIN - 1e-9) return depth;
    depth = at;
  }
  return depth;
}

/** Everything the track is made of, from its settings. */
export function marbleTrackLayout(fields: MarbleTrackFields): MarbleTrackLayout {
  const settings = marbleTrackSettings(fields);
  const warnings: MarbleTrackWarning[] = [];
  const curved = settings.marbleTrackType === "curve";
  const wall = settings.marbleTrackWall;
  const channel = settings.marbleTrackMarble + settings.marbleTrackPlay;
  const width = channel + 2 * wall;
  const sectionHeight = wall + channel / 2;
  const leastRadius = width / 2 + MIN_INNER_RADIUS;
  const radius = Math.max(leastRadius, settings.marbleTrackRadius);
  if (curved && radius > settings.marbleTrackRadius + 1e-9) warnings.push("radiusRaised");
  const angle = (settings.marbleTrackAngle * Math.PI) / 180;
  const run = curved ? radius * angle : settings.marbleTrackLength;
  let slope = settings.marbleTrackSlope / 100;
  if (!marbleTrackMayBeSolid(settings)) {
    // The turn below needs room for the marble under the track above.
    const least = spiralLeastPitch(settings, channel, radius) / (2 * Math.PI * radius);
    if (least > slope + 1e-9) {
      slope = least;
      warnings.push("slopeRaised");
    }
  }
  const drop = slope * run;
  const solid = settings.marbleTrackSolid && marbleTrackMayBeSolid(settings);
  const base = { settings, curved, channel, width, sectionHeight, radius, angle, run, slope, drop, solid };
  let pins: MarbleTrackPins | null = null;
  if (settings.marbleTrackPinHole > 0) {
    const pinRadius = settings.marbleTrackPinHole / 2;
    // On the corner's diagonal, as far from the outer sides as from a flat floor's corner: the same place on every piece.
    const inset = (wall * Math.SQRT2) / (1 + Math.SQRT2);
    const offset = width / 2 - inset;
    const shortest = curved ? (radius - width / 2) * Math.min(angle, Math.PI) : run;
    const depth = Math.min(pinRoom(base, pinRadius, offset, inset), shortest / 2 - 1);
    if (depth >= PIN_MIN_DEPTH) pins = { radius: pinRadius, depth, offset, height: inset };
    else warnings.push("noPins");
  }
  const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  // A curve reaches furthest at its ends and wherever it runs along an axis.
  const stops = curved ? [0, angle] : [0, run];
  if (curved) for (let quarter = 1; quarter <= 4 && (quarter * Math.PI) / 2 < angle; quarter += 1) stops.push((quarter * Math.PI) / 2);
  for (const at of stops) {
    for (const side of [-width / 2, width / 2]) {
      const { x, z } = marbleTrackPoint(base, at, side);
      bounds.minX = Math.min(bounds.minX, x);
      bounds.maxX = Math.max(bounds.maxX, x);
      bounds.minZ = Math.min(bounds.minZ, z);
      bounds.maxZ = Math.max(bounds.maxZ, z);
    }
  }
  return { ...base, pins, bounds, warnings };
}

/** The box's width, depth and height for these settings. */
export function marbleTrackNaturalSize(fields: MarbleTrackFields) {
  const { bounds, drop, sectionHeight } = marbleTrackLayout(fields);
  return { width: bounds.maxX - bounds.minX, depth: bounds.maxZ - bounds.minZ, height: drop + sectionHeight };
}
