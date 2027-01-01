import { lithophanePhotoKey, lithophaneSamplePhoto, normalizeLithophanePhoto, type LithophanePhoto } from "@/lib/lithophane/photo";

/**
 * Lithophane (Discussion #2976): a thin plate whose thickness follows a photo, so the photo appears when light shines
 * through it. Every setting, its limits and defaults, and the measures that follow from them. Plain data and arithmetic;
 * the thicknesses come from thickness.ts, the body from mesh.ts.
 *
 * The box says how large the picture is: its width (round a lamp: its diameter) and its height. How far it reaches from
 * front to back follows from the form and the thickness (lithophaneBox), so a lithophane pulled larger gets a larger
 * photo and not a thicker plate. It stands upright, as it is printed: x across, y up, the side one looks at towards +z.
 *
 * Lengths are in millimetres.
 */

/** Flat, bent along an arc so it stands by itself, a round lamp, or a lamp with four sides and round corners. */
export type LithophaneForm = "flat" | "curved" | "lamp" | "lantern";
/** Fill the picture's area and cut off what is too much, or show the whole photo with a wider border. */
export type LithophaneFit = "fill" | "whole";
/** How grey becomes thickness: so that the lit picture looks like the photo, or evenly. */
export type LithophaneTone = "light" | "even";
/** The side the relief is on: the one that is looked at, or the one towards the light. */
export type LithophaneRelief = "front" | "back";

export type LithophaneSettings = {
  /** One's own photo (photo.ts); without one the sample picture is shown. */
  photo?: LithophanePhoto | null;
  form?: LithophaneForm;
  /** Curved: how far it bends round, in degrees. */
  angle?: number;
  /** Lamps: how often the photo stands side by side on the way round. */
  count?: number;
  /** Lamps: the upright strip between the photos, or where the one photo ends and begins again; 0 lets them run into each other. */
  seam?: number;
  /** Lamps: how wide the top is, in per cent of the bottom. */
  taper?: number;
  /** Lantern: the radius of its upright corners. */
  corner?: number;
  /** A quarter turn or more, clockwise, in degrees. */
  turn?: number;
  mirror?: boolean;
  fit?: LithophaneFit;
  /** Closer in, in per cent (100: as much of the photo as there is room for), and which part of it, -100 to 100 each way. */
  zoom?: number;
  shiftX?: number;
  shiftY?: number;
  /** The darkest and the brightest spot of the photo take the thickest and the thinnest one, however pale the photo is. */
  autoLevels?: boolean;
  brightness?: number;
  contrast?: number;
  sharpness?: number;
  /** A negative: dark becomes bright. */
  invert?: boolean;
  thinnest?: number;
  thickest?: number;
  tone?: LithophaneTone;
  /** How much light one millimetre of the filament lets through, in per cent. */
  translucency?: number;
  /** The border round the picture (a lamp has it at the bottom and the top) and how thick it is. */
  border?: number;
  borderThickness?: number;
  relief?: LithophaneRelief;
  /** How far apart the picture's points are. */
  detail?: number;
  /** The view shows it lit. Only the drawing: the body is the same. */
  glow?: boolean;
};

export type NormalizedLithophaneSettings = Required<LithophaneSettings>;

export const LITHOPHANE_FORMS: readonly LithophaneForm[] = ["flat", "curved", "lamp", "lantern"];
export const LITHOPHANE_FITS: readonly LithophaneFit[] = ["fill", "whole"];
export const LITHOPHANE_TONES: readonly LithophaneTone[] = ["light", "even"];
export const LITHOPHANE_RELIEFS: readonly LithophaneRelief[] = ["front", "back"];

/** Smallest and largest value of each number, and the step the panel moves it by. */
export const LITHOPHANE_LIMITS = {
  angle: [20, 320, 5],
  count: [1, 8, 1],
  seam: [0, 40, 0.5],
  taper: [40, 160, 1],
  corner: [6, 100, 1],
  zoom: [100, 600, 5],
  shiftX: [-100, 100, 1],
  shiftY: [-100, 100, 1],
  brightness: [-100, 100, 1],
  contrast: [-100, 100, 1],
  sharpness: [0, 100, 5],
  thinnest: [0.4, 3, 0.05],
  thickest: [1, 8, 0.1],
  translucency: [10, 80, 1],
  border: [0, 40, 0.5],
  borderThickness: [0.8, 15, 0.1],
  detail: [0.15, 1.5, 0.05],
} as const satisfies Record<string, readonly [number, number, number]>;

export type LithophaneNumberKey = keyof typeof LITHOPHANE_LIMITS;
export const LITHOPHANE_NUMBER_KEYS = Object.keys(LITHOPHANE_LIMITS) as LithophaneNumberKey[];
export const LITHOPHANE_TURNS: readonly number[] = [0, 90, 180, 270];
/** Set as whole numbers. */
const WHOLE: ReadonlySet<LithophaneNumberKey> = new Set(["count"]);

/** The thickest spot is at least this much thicker than the thinnest, or there is no picture. */
export const LITHOPHANE_MIN_RANGE = 0.2;
/** How large and how small a lithophane's box may be, across and upright. */
export const LITHOPHANE_MIN_SIZE = 10;
export const LITHOPHANE_MAX_SIZE = 1000;
/** The least of the photo that must show, across and upright: a border never takes more. */
const MIN_PICTURE = 4;

/**
 * A photo about as wide as a postcard. 0.8 mm is the thinnest two lines of a 0.4 mm nozzle print, 3 mm lets hardly any
 * light through white PLA. The border is as thick as the darkest spot, so the plate lies flat in a picture frame.
 */
export const LITHOPHANE_DEFAULTS: NormalizedLithophaneSettings = {
  photo: null,
  form: "flat",
  angle: 120,
  count: 2,
  seam: 3,
  taper: 100,
  corner: 14,
  turn: 0,
  mirror: false,
  fit: "fill",
  zoom: 100,
  shiftX: 0,
  shiftY: 0,
  autoLevels: true,
  brightness: 0,
  contrast: 0,
  sharpness: 20,
  invert: false,
  thinnest: 0.8,
  thickest: 3,
  tone: "light",
  translucency: 40,
  border: 3,
  borderThickness: 3,
  relief: "front",
  detail: 0.3,
  glow: true,
};
export const LITHOPHANE_KEYS = Object.keys(LITHOPHANE_DEFAULTS) as (keyof NormalizedLithophaneSettings)[];

const clampNumber = (value: unknown, [min, max]: readonly [number, number, number], fallback: number) => {
  // null, "", true and [] would count as 0 or 1 for Number(): they are no numbers, the default stands.
  if (value === null || value === undefined || typeof value === "boolean" || Array.isArray(value) || (typeof value === "string" && value.trim() === "")) return fallback;
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
};
const oneOf = <T extends string>(value: unknown, list: readonly T[], fallback: T): T => (list.includes(value as T) ? (value as T) : fallback);

const normalized = new WeakSet<object>();

/** Settings from anywhere (the panel, a file, MCP) brought to allowed values; anything missing or unknown takes the default. */
export function normalizeLithophaneSettings(input?: LithophaneSettings | null): NormalizedLithophaneSettings {
  if (input && normalized.has(input)) return input as NormalizedLithophaneSettings;
  const source = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out: NormalizedLithophaneSettings = { ...LITHOPHANE_DEFAULTS };
  for (const key of LITHOPHANE_NUMBER_KEYS) {
    const value = clampNumber(source[key], LITHOPHANE_LIMITS[key], LITHOPHANE_DEFAULTS[key]);
    out[key] = WHOLE.has(key) ? Math.round(value) : value;
  }
  // Any angle is taken to the nearest quarter turn, 360 and -90 too.
  const turn = clampNumber(source.turn, [-3600, 3600, 1], 0);
  out.turn = (((Math.round(turn / 90) % 4) + 4) % 4) * 90;
  out.form = oneOf(source.form, LITHOPHANE_FORMS, LITHOPHANE_DEFAULTS.form);
  out.fit = oneOf(source.fit, LITHOPHANE_FITS, LITHOPHANE_DEFAULTS.fit);
  out.tone = oneOf(source.tone, LITHOPHANE_TONES, LITHOPHANE_DEFAULTS.tone);
  out.relief = oneOf(source.relief, LITHOPHANE_RELIEFS, LITHOPHANE_DEFAULTS.relief);
  for (const key of ["mirror", "autoLevels", "invert", "glow"] as const) out[key] = typeof source[key] === "boolean" ? (source[key] as boolean) : LITHOPHANE_DEFAULTS[key];
  out.photo = normalizeLithophanePhoto(source.photo);
  // The thickest spot gives way to a thinnest set above it, and no border is thinner than the thinnest spot.
  out.thickest = Math.max(out.thickest, out.thinnest + LITHOPHANE_MIN_RANGE);
  out.borderThickness = Math.max(out.borderThickness, out.thinnest);
  normalized.add(out);
  return out;
}

/** A stable text of the settings, for cache keys and comparisons: the photo stands in it by its short name. */
export function lithophaneSettingsKey(input?: LithophaneSettings | null): string {
  const settings = normalizeLithophaneSettings(input);
  return LITHOPHANE_KEYS.map((key) => (key === "photo" ? `photo:${lithophanePhotoKey(settings.photo)}` : `${key}:${settings[key]}`)).join("|");
}

export function lithophaneSettingsEqual(a?: LithophaneSettings | null, b?: LithophaneSettings | null) {
  if (a === b) return true;
  // Without settings a shape is no lithophane: that is not the same as one with the defaults.
  if (!a || !b) return false;
  return lithophaneSettingsKey(a) === lithophaneSettingsKey(b);
}

export const lithophaneIsLamp = (form: LithophaneForm) => form === "lamp" || form === "lantern";

/** The photo's size in points as it lies in the picture, after its turn. */
export function lithophanePhotoSize(settings: NormalizedLithophaneSettings): { width: number; height: number } {
  const { width, height } = settings.photo ?? lithophaneSamplePhoto();
  return settings.turn % 180 === 0 ? { width, height } : { width: height, height: width };
}

/** How thick the plate is where there is no photo: its border's thickness, or without a border the darkest spot's. */
export function lithophaneEdgeThickness(settings: NormalizedLithophaneSettings): number {
  const framed = settings.border > 0 || (lithophaneIsLamp(settings.form) && settings.seam > 0);
  return framed ? settings.borderThickness : settings.thickest;
}

/** The thickest the plate gets anywhere, its border and strips included. */
export const lithophaneFullThickness = (settings: NormalizedLithophaneSettings) => Math.max(settings.thickest, lithophaneEdgeThickness(settings));

/**
 * A lamp that is wider at one end has slanting walls: measured level, they are thicker by this than straight through.
 * A very low one that slants far is held back, or its wall would cross the middle at the narrow end.
 */
export function lithophaneSlant(radius: number, taper: number, height: number, thickness: number): number {
  const level = Math.hypot(1, (radius * (taper - 1)) / height);
  return Math.min(level, Math.max(1, (radius * Math.min(1, taper) - 2) / Math.max(thickness, 1e-6)));
}

/**
 * The most triangles' worth of points a picture gets (columns times rows): a photo at a fine detail on a large lamp would
 * otherwise be millions of triangles, which no slicer needs and the browser has no room for. The points then stand
 * further apart, and the panel says how far.
 */
export const LITHOPHANE_MAX_CELLS = 260_000;

export type LithophaneLayout = {
  settings: NormalizedLithophaneSettings;
  /** The box, as built. */
  width: number;
  height: number;
  depth: number;
  /** The thickest the plate gets anywhere. */
  thickness: number;
  /** The outer surface's length across at the bottom: the plate's width, the arc, or once round the lamp. */
  length: number;
  /** How many pictures stand side by side and how long each one's share of `length` is. */
  panels: number;
  panel: number;
  /** What each picture may fill between its borders, and the borders as built (a small plate keeps some of the photo). */
  pictureWidth: number;
  pictureHeight: number;
  borderX: number;
  borderY: number;
  /** Curved and lamps: the radius of the outer surface at the bottom (a lantern: half of its width). */
  radius: number;
  /** Lantern: the corner's radius as built. */
  corner: number;
  /** Lamps: how much wider the top is than the bottom, 1 for straight. */
  taper: number;
  /** The points: columns in each picture, rows, and how far apart they stand. */
  columns: number;
  rows: number;
  pitch: number;
  /** Whether the points stand further apart than asked, to keep the triangles in bounds. */
  coarser: boolean;
};

const finite = (value: number | undefined, fallback: number) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback);

type LithophaneFrame = { width?: number; height?: number; size?: number; lithophane?: LithophaneSettings | null };

/** The outline's length round a square with rounded corners. */
export const lanternPerimeter = (half: number, corner: number) => 8 * (half - corner) + 2 * Math.PI * corner;

/** Every measure of a lithophane in its box. */
export function lithophaneLayout(shape: LithophaneFrame): LithophaneLayout {
  const settings = normalizeLithophaneSettings(shape.lithophane);
  const thickness = lithophaneFullThickness(settings);
  const lamp = lithophaneIsLamp(settings.form);
  let width = Math.min(LITHOPHANE_MAX_SIZE, Math.max(LITHOPHANE_MIN_SIZE, finite(shape.width ?? shape.size, 120)));
  const height = Math.min(LITHOPHANE_MAX_SIZE, Math.max(LITHOPHANE_MIN_SIZE, finite(shape.height, 90)));
  let depth = thickness, length = width, radius = 0, corner = 0, taper = 1;
  if (settings.form === "curved") {
    const angle = (settings.angle * Math.PI) / 180;
    // The box is as wide as the arc's widest spot: past a half circle that is the whole circle.
    const across = angle >= Math.PI ? 2 : 2 * Math.sin(angle / 2);
    // Room is left inside the bend, or the plate would run into itself.
    radius = Math.max(width / across, thickness + 4);
    width = Math.min(LITHOPHANE_MAX_SIZE, radius * across);
    radius = width / across;
    depth = radius - (angle >= Math.PI ? radius : radius - thickness) * Math.cos(angle / 2);
    length = radius * angle;
  } else if (lamp) {
    taper = settings.taper / 100;
    // The box holds the wider end. The narrower one still has room for a light.
    const wider = Math.max(1, taper), narrower = Math.min(1, taper);
    width = Math.max(width, ((2 * thickness + 10) * wider) / narrower);
    radius = width / wider / 2;
    depth = width;
    if (settings.form === "lantern") {
      // A corner is never rounder than the lamp and never tighter than the wall is thick, at the narrower end either.
      // A wall that slants is thicker measured level (mesh.ts).
      corner = Math.min(radius, Math.max(settings.corner, (thickness * lithophaneSlant(radius, taper, height, thickness) + 1) / narrower));
      length = lanternPerimeter(radius, corner);
    } else length = 2 * Math.PI * radius;
  }
  const panels = lamp ? settings.count : 1;
  const panel = length / panels;
  const borderX = Math.max(0, Math.min(lamp ? settings.seam / 2 : settings.border, (panel - MIN_PICTURE) / 2));
  const borderY = Math.max(0, Math.min(settings.border, (height - MIN_PICTURE) / 2));
  let pitch = settings.detail;
  const cells = (length / pitch) * (height / pitch);
  const coarser = cells > LITHOPHANE_MAX_CELLS;
  if (coarser) pitch *= Math.sqrt(cells / LITHOPHANE_MAX_CELLS);
  return {
    settings,
    width,
    height,
    depth,
    thickness,
    length,
    panels,
    panel,
    pictureWidth: panel - 2 * borderX,
    pictureHeight: height - 2 * borderY,
    borderX,
    borderY,
    radius,
    corner,
    taper,
    columns: Math.max(8, Math.round(panel / pitch)),
    rows: Math.max(8, Math.round(height / pitch)),
    pitch,
    coarser,
  };
}

/** The box a lithophane has with this width and height: how far it reaches from front to back follows. */
export function lithophaneBox(shape: LithophaneFrame): { width: number; depth: number; height: number } {
  const { width, depth, height } = lithophaneLayout(shape);
  return { width, depth, height };
}

/** The height the photo asks for at this width, though it may be more or less than a lithophane can be. */
function heightAsked(shape: LithophaneFrame): number {
  const { settings, pictureWidth } = lithophaneLayout(shape);
  const photo = lithophanePhotoSize(settings);
  return (pictureWidth * photo.height) / photo.width + 2 * settings.border;
}

/** The height at which the whole photo just fills the picture's area at this width, nothing cut off and no wider border. */
export function lithophaneHeightForPhoto(shape: LithophaneFrame): number {
  return Math.min(LITHOPHANE_MAX_SIZE, Math.max(LITHOPHANE_MIN_SIZE, heightAsked(shape)));
}

/** Whether the picture's area has the photo's proportions, to within a tenth of a millimetre. */
export function lithophaneShowsWholePhoto(shape: LithophaneFrame): boolean {
  return Math.abs(heightAsked(shape) - lithophaneLayout(shape).height) < 0.1;
}

/**
 * Width and height that show the whole photo, at this width where that is possible: where the photo asks for more or
 * less height than there can be, the width gives way instead of the photo being cut.
 */
export function lithophaneWholeSize(lithophane: NormalizedLithophaneSettings, width: number): { width: number; height: number } {
  const frame = { width, height: 100, lithophane }, asked = heightAsked(frame);
  const height = lithophaneHeightForPhoto(frame);
  return { width: Math.abs(asked - height) < 1e-9 ? width : inBounds(lithophaneWidthForPhoto(lithophane, height)), height };
}

/** A new lithophane shows this many photos: one on each of the four sides of a lantern, unless a number is asked for. */
export const lithophaneStartCount = (form: LithophaneForm | undefined) => (form === "lantern" ? 4 : LITHOPHANE_DEFAULTS.count);

/** A new lithophane is this wide; a new lamp has this diameter. */
export const LITHOPHANE_START_WIDTH = 120;
export const LITHOPHANE_START_LAMP = 80;

/** The size a lithophane with these settings starts at, showing its whole photo. */
export function lithophaneStartSize(settings: LithophaneSettings): { width: number; depth: number; height: number } {
  const lithophane = normalizeLithophaneSettings(settings);
  if (lithophaneIsLamp(lithophane.form)) return lithophaneBox({ ...lithophaneWholeSize(lithophane, LITHOPHANE_START_LAMP), lithophane });
  return lithophaneSizedAlong(lithophane, LITHOPHANE_START_WIDTH, true);
}

/** The box's width whose outer surface is `length` long at the bottom. */
export function lithophaneWidthForLength(settings: NormalizedLithophaneSettings, length: number): number {
  if (settings.form === "flat") return length;
  if (settings.form === "curved") {
    const angle = (settings.angle * Math.PI) / 180;
    return (length / angle) * (angle >= Math.PI ? 2 : 2 * Math.sin(angle / 2));
  }
  const wider = Math.max(1, settings.taper / 100);
  const half = settings.form === "lantern" ? Math.max(settings.corner, (length - lanternPerimeter(0, settings.corner)) / 8) : length / (2 * Math.PI);
  return 2 * half * wider;
}

/** The box's width at which the whole photo just fills the picture's area at this height. */
export function lithophaneWidthForPhoto(settings: NormalizedLithophaneSettings, height: number): number {
  const photo = lithophanePhotoSize(settings);
  const picture = (Math.max(1, height - 2 * settings.border) * photo.width) / photo.height;
  if (lithophaneIsLamp(settings.form)) return lithophaneWidthForLength(settings, (picture + settings.seam) * settings.count);
  return lithophaneWidthForLength(settings, picture + 2 * settings.border);
}

const inBounds = (value: number) => Math.min(LITHOPHANE_MAX_SIZE, Math.max(LITHOPHANE_MIN_SIZE, value));

/** A plate showing its whole photo, `long` on its longer side: across for a wide photo, upright for a tall one. */
export function lithophaneSizedAlong(lithophane: NormalizedLithophaneSettings, long: number, whole: boolean, height = long) {
  if (!whole) return lithophaneBox({ width: lithophaneWidthForLength(lithophane, long), height, lithophane });
  const photo = lithophanePhotoSize(lithophane);
  if (photo.height > photo.width) return lithophaneBox({ width: inBounds(lithophaneWidthForPhoto(lithophane, long)), height: long, lithophane });
  return lithophaneBox({ ...lithophaneWholeSize(lithophane, inBounds(lithophaneWidthForLength(lithophane, long))), lithophane });
}

/** The picture turned a quarter clockwise as it is seen, the part of the photo shown turning with it. */
export function lithophaneTurned(settings: NormalizedLithophaneSettings): LithophaneSettings {
  // Mirrored, what is seen turns the other way round than the photo behind it.
  return { turn: (settings.turn + (settings.mirror ? 270 : 90)) % 360, shiftX: -settings.shiftY || 0, shiftY: settings.shiftX };
}

/** The picture mirrored left to right, showing the same part of the photo. */
export function lithophaneMirrored(settings: NormalizedLithophaneSettings): LithophaneSettings {
  return { mirror: !settings.mirror, shiftX: -settings.shiftX || 0 };
}
