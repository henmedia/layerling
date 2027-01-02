import { MAX_TEXT_SPACING, MIN_TEXT_SPACING } from "@/lib/textGeometry";

/*
 * Light letters: the parts of a glowing sign. Every letter is a housing - a back and a wall round the letter's outline,
 * hollow inside for an LED strip - and a light cover that goes on its front. The letters come from a text in any of the
 * Text shape's fonts, or from an outline: a flat body, a sketch or an SVG drawing.
 *
 * In place of housings a sign can be made of channels for an LED tube - the flexible silicone kind sold as neon flex: open at
 * the front, exactly as wide as the tube, down the middle of the strokes or along a drawn line. The tube's way is worked out
 * in lightLettersTube.ts.
 *
 * This file holds the settings, their ranges and the record a sign keeps of how it was made. Where the walls, the covers,
 * the openings and the holes lie is worked out in lightLettersPlan.ts, the bodies are built in editorLightLetters.ts.
 */

/** Where the letters come from. */
export const LIGHT_LETTER_SOURCES = ["text", "outline"] as const;
/** What holds the light: a housing for a strip, or an open channel for a tube. */
export const LIGHT_LETTER_FORMS = ["box", "channel"] as const;
/** Where a channel runs: down the middle of the strokes, or along the outline, or along the line where one was drawn. */
export const LIGHT_LETTER_WAYS = ["middle", "outline"] as const;
/** What a tube does at a corner it cannot bend round: the corner is rounded, or the tube is cut. */
export const LIGHT_LETTER_CORNERS = ["round", "cut"] as const;
/** The floor of a channel: closed, or only bars from wall to wall. */
export const LIGHT_LETTER_FLOORS = ["full", "bars"] as const;
/** How the lines of a text stand to each other. */
export const LIGHT_LETTER_ALIGNS = ["left", "center", "right"] as const;
/** The cover: on the wall with a lip inside it, flush in the wall on a ledge, in one piece with the wall, the back loose, or none. */
export const LIGHT_LETTER_COVERS = ["on", "in", "fused", "none"] as const;
/** How the strip lies: flat on the back, or on edge along the wall, where it follows any bend. */
export const LIGHT_LETTER_STRIP_PLACES = ["back", "wall"] as const;
/** What shows where a flat strip goes: nothing, a shallow recess, or a low rail on either side of it. */
export const LIGHT_LETTER_GUIDES = ["none", "mark", "rails"] as const;
/** Which letters have a hole for the cable in their back: none, the first of each line, or every one. */
export const LIGHT_LETTER_CABLES = ["none", "first", "every"] as const;
/** What runs through the walls from letter to letter. */
export const LIGHT_LETTER_THROUGHS = ["none", "cable", "strip"] as const;
/** What the sign hangs on. */
export const LIGHT_LETTER_MOUNTS = ["none", "screws", "keyholes"] as const;
/** What joins the letters: nothing, a bar behind them, a plate that follows them, or a rectangular plate. */
export const LIGHT_LETTER_BASES = ["letters", "bar", "contour", "plate"] as const;
/** What the sign stands on: nothing, a socket for every letter, sockets that join one another, or one socket for all. */
export const LIGHT_LETTER_STANDS = ["none", "each", "linked", "whole"] as const;
/** What can be put where one wants it: the cable's way out and the holes of a letter, the screws and the cable's way out of a socket. */
export const LIGHT_LETTER_PLACES = ["cable", "mount", "standScrew", "standCable"] as const;
/** Laid out to print, or put together to look at. */
export const LIGHT_LETTER_LAYOUTS = ["print", "assembled"] as const;

export type LightLetterSource = (typeof LIGHT_LETTER_SOURCES)[number];
export type LightLetterForm = (typeof LIGHT_LETTER_FORMS)[number];
export type LightLetterWay = (typeof LIGHT_LETTER_WAYS)[number];
export type LightLetterCorner = (typeof LIGHT_LETTER_CORNERS)[number];
export type LightLetterFloor = (typeof LIGHT_LETTER_FLOORS)[number];
export type LightLetterAlign = (typeof LIGHT_LETTER_ALIGNS)[number];
export type LightLetterCover = (typeof LIGHT_LETTER_COVERS)[number];
export type LightLetterStripPlace = (typeof LIGHT_LETTER_STRIP_PLACES)[number];
export type LightLetterGuide = (typeof LIGHT_LETTER_GUIDES)[number];
export type LightLetterCable = (typeof LIGHT_LETTER_CABLES)[number];
export type LightLetterThrough = (typeof LIGHT_LETTER_THROUGHS)[number];
export type LightLetterMount = (typeof LIGHT_LETTER_MOUNTS)[number];
export type LightLetterBase = (typeof LIGHT_LETTER_BASES)[number];
export type LightLetterStand = (typeof LIGHT_LETTER_STANDS)[number];
/**
 * A place chosen by hand: `x` and `y` as shares from 0 to 1 of the letter's box seen from the front, from its left and its
 * top, or of the socket's seen from above, from its left and its back. `letter` counts from 0; -1 is every socket.
 */
export type LightLetterSpot = { kind: (typeof LIGHT_LETTER_PLACES)[number]; letter: number; x: number; y: number };
export type LightLetterLayout = (typeof LIGHT_LETTER_LAYOUTS)[number];

export type LightLettersSettings = {
  source: LightLetterSource;
  form: LightLetterForm;
  /** The words; a line break starts a new line. */
  text: string;
  font: string;
  /** The space between letters, in per cent of the letter size, as a text has it. */
  spacing: number;
  align: LightLetterAlign;
  /** The height of a capital letter, or of the whole outline, in mm; for drawn lines their longer side. */
  height: number;
  /** The housing from its back to the top of its wall, in mm. */
  depth: number;
  wall: number;
  back: number;
  cover: LightLetterCover;
  coverThickness: number;
  /** The room between the cover and the wall, on each side, in mm. */
  clearance: number;
  /** How far the small ribs on the cover press into the wall, in mm; 0 for none. */
  grip: number;
  strip: number;
  stripHeight: number;
  stripPlace: LightLetterStripPlace;
  guide: LightLetterGuide;
  /** An LED tube, for channels: its width and its height, and how far it stands out of the channel, in mm. */
  tube: number;
  tubeHeight: number;
  proud: number;
  /** The least radius the tube bends to, measured at its middle, in mm. */
  bend: number;
  way: LightLetterWay;
  corners: LightLetterCorner;
  /** The room for the wires at every end of a piece of tube, in mm. */
  endRoom: number;
  /** The tube can be cut only every so many mm; 0 for anywhere. */
  cutStep: number;
  channelFloor: LightLetterFloor;
  cable: LightLetterCable;
  cableDiameter: number;
  through: LightLetterThrough;
  mount: LightLetterMount;
  /** The screw the sign hangs on or is held with: its thread's diameter, in mm. */
  screw: number;
  base: LightLetterBase;
  baseThickness: number;
  /** How far a plate reaches past the letters, in mm. */
  margin: number;
  /** How wide the bar behind the letters is, in mm. */
  barWidth: number;
  stand: LightLetterStand;
  /** A socket's height, and its depth from its back to its front, in mm. */
  standHeight: number;
  standDepth: number;
  /** Holes to screw a socket down, and a way out of it for the cable. */
  standScrews: boolean;
  standCable: boolean;
  /** Where the holes and the cable go when it is not left to the sign: with a place for one of a kind, only the places given for that kind count. */
  places: LightLetterSpot[];
  layout: LightLetterLayout;
  /** Put together, the covers are drawn glowing in the view; nothing but the look of them. */
  lit: boolean;
};

export type LightLetterNumber = {
  [Key in keyof LightLettersSettings]: LightLettersSettings[Key] extends number ? (number extends LightLettersSettings[Key] ? Key : never) : never;
}[keyof LightLettersSettings];

/** The range of every number, both ends included, in mm (the spacing in per cent). */
export const LIGHT_LETTER_LIMITS: Record<LightLetterNumber, { min: number; max: number; step: number }> = {
  spacing: { min: MIN_TEXT_SPACING, max: MAX_TEXT_SPACING, step: 1 },
  height: { min: 15, max: 1000, step: 1 },
  depth: { min: 8, max: 100, step: 0.5 },
  wall: { min: 0.8, max: 6, step: 0.1 },
  back: { min: 0.8, max: 10, step: 0.1 },
  coverThickness: { min: 0.4, max: 5, step: 0.1 },
  clearance: { min: 0, max: 1, step: 0.05 },
  grip: { min: 0, max: 0.5, step: 0.05 },
  strip: { min: 2, max: 40, step: 0.5 },
  stripHeight: { min: 0.5, max: 20, step: 0.1 },
  tube: { min: 3, max: 30, step: 0.5 },
  tubeHeight: { min: 4, max: 40, step: 0.5 },
  proud: { min: 0, max: 30, step: 0.5 },
  bend: { min: 0, max: 200, step: 1 },
  endRoom: { min: 0, max: 30, step: 0.5 },
  cutStep: { min: 0, max: 200, step: 0.1 },
  cableDiameter: { min: 2, max: 20, step: 0.5 },
  screw: { min: 2, max: 8, step: 0.5 },
  baseThickness: { min: 1, max: 20, step: 0.5 },
  margin: { min: 2, max: 100, step: 1 },
  barWidth: { min: 5, max: 100, step: 1 },
  standHeight: { min: 15, max: 100, step: 1 },
  standDepth: { min: 20, max: 200, step: 1 },
};

/** The usual widths of LED strips, in mm: narrow ones, 2835 strips, 5050 strips and strips with a sleeve or four colours. */
export const LIGHT_LETTER_STRIP_WIDTHS = [5, 8, 10, 12] as const;

/** The usual LED tubes, width by height in mm. */
export const LIGHT_LETTER_TUBES = [[5, 10], [6, 12], [8, 16], [10, 20]] as const;

/** The most places chosen by hand in one sign. */
export const MAX_LIGHT_LETTER_PLACES = 300;

/** The most letters, spaces and line breaks in one sign, and the most lines. */
export const MAX_LIGHT_LETTERS_TEXT = 80;
export const MAX_LIGHT_LETTERS_LINES = 8;

/** Without a measured play the cover has this much room on each side, in mm. */
export const LIGHT_LETTERS_CLEARANCE = 0.2;

/** A wall as thick as four lines of a 0.4 mm nozzle, so that little light comes through its sides, and room for the usual 8 mm strip. */
export const LIGHT_LETTERS_DEFAULTS: LightLettersSettings = {
  source: "text",
  form: "box",
  text: "OPEN",
  font: "Multilanguage",
  spacing: 0,
  align: "center",
  height: 100,
  depth: 25,
  wall: 1.6,
  back: 2,
  cover: "on",
  coverThickness: 1.2,
  clearance: LIGHT_LETTERS_CLEARANCE,
  grip: 0.15,
  strip: 8,
  stripHeight: 2.5,
  stripPlace: "back",
  guide: "none",
  tube: 6,
  tubeHeight: 12,
  proud: 4,
  bend: 10,
  way: "middle",
  corners: "round",
  endRoom: 5,
  cutStep: 0,
  channelFloor: "full",
  cable: "first",
  cableDiameter: 5,
  through: "cable",
  mount: "none",
  screw: 4,
  base: "letters",
  baseThickness: 3,
  margin: 10,
  barWidth: 20,
  stand: "none",
  standHeight: 25,
  standDepth: 70,
  standScrews: false,
  standCable: true,
  places: [],
  layout: "print",
  lit: true,
};

/**
 * What changes with the form where nothing else was chosen: every piece of tube has wires of its own, which go out behind it,
 * and channels lie flat as they hang on the wall, so the mouth of a cat stays in its face. A tube runs down the middle of
 * letters, and along the outline of a shape, whose middle says little: that of a heart is a short line.
 */
export const lightLettersStart = (form: LightLetterForm, source: LightLetterSource = "text"): Pick<LightLettersSettings, "form" | "way" | "cable" | "through" | "layout"> => (form === "channel"
  ? { form, way: source === "outline" ? "outline" : "middle", cable: "every", through: "none", layout: "assembled" }
  : { form, way: LIGHT_LETTERS_DEFAULTS.way, cable: LIGHT_LETTERS_DEFAULTS.cable, through: LIGHT_LETTERS_DEFAULTS.through, layout: LIGHT_LETTERS_DEFAULTS.layout });

/** A number within its range, to a thousandth of a millimetre; anything that is no number gives the starting value. */
const within = (value: unknown, min: number, max: number, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? Math.round(Math.min(max, Math.max(min, value)) * 1000) / 1000 : fallback);
const oneOf = <T extends string>(options: readonly T[], value: unknown, fallback: T): T => (options.includes(value as T) ? value as T : fallback);

/** The words as a sign takes them: line breaks as one character, none at the ends, no more lines and letters than it can have. */
export function lightLettersText(value: unknown): string {
  if (typeof value !== "string") return LIGHT_LETTERS_DEFAULTS.text;
  const lines = value.replace(/\r\n?/g, "\n").replace(/[\t\v\f]/g, " ").split("\n").slice(0, MAX_LIGHT_LETTERS_LINES);
  return [...lines.join("\n")].slice(0, MAX_LIGHT_LETTERS_TEXT).join("");
}

const isSpot = (value: unknown): value is LightLetterSpot => {
  const { kind, letter, x, y } = (value ?? {}) as LightLetterSpot;
  return LIGHT_LETTER_PLACES.includes(kind) && Number.isInteger(letter) && letter >= -1 && letter < 100 && [x, y].every((share) => typeof share === "number" && share >= 0 && share <= 1);
};
const spotsOf = (value: unknown): LightLetterSpot[] => (Array.isArray(value) ? value.filter(isSpot).slice(0, MAX_LIGHT_LETTER_PLACES).map(({ kind, letter, x, y }) => ({ kind, letter, x: Math.round(x * 1e4) / 1e4, y: Math.round(y * 1e4) / 1e4 })) : []);

/** Settings from the window, a file or the AI bridge: every field there, every number within its range, both ends included. */
export function normalizeLightLettersSettings(input: unknown): LightLettersSettings {
  const given = (input && typeof input === "object" ? input : {}) as Partial<Record<keyof LightLettersSettings, unknown>>;
  const base = LIGHT_LETTERS_DEFAULTS;
  const numbers = Object.fromEntries((Object.keys(LIGHT_LETTER_LIMITS) as LightLetterNumber[]).map((key) => {
    const { min, max } = LIGHT_LETTER_LIMITS[key];
    return [key, within(given[key], min, max, base[key])];
  })) as Record<LightLetterNumber, number>;
  return {
    ...numbers,
    source: oneOf(LIGHT_LETTER_SOURCES, given.source, base.source),
    text: given.text === undefined ? base.text : lightLettersText(given.text),
    font: typeof given.font === "string" && given.font && given.font.length <= 200 ? given.font : base.font,
    form: oneOf(LIGHT_LETTER_FORMS, given.form, base.form),
    way: oneOf(LIGHT_LETTER_WAYS, given.way, base.way),
    corners: oneOf(LIGHT_LETTER_CORNERS, given.corners, base.corners),
    channelFloor: oneOf(LIGHT_LETTER_FLOORS, given.channelFloor, base.channelFloor),
    align: oneOf(LIGHT_LETTER_ALIGNS, given.align, base.align),
    cover: oneOf(LIGHT_LETTER_COVERS, given.cover, base.cover),
    stripPlace: oneOf(LIGHT_LETTER_STRIP_PLACES, given.stripPlace, base.stripPlace),
    guide: oneOf(LIGHT_LETTER_GUIDES, given.guide, base.guide),
    cable: oneOf(LIGHT_LETTER_CABLES, given.cable, base.cable),
    through: oneOf(LIGHT_LETTER_THROUGHS, given.through, base.through),
    mount: oneOf(LIGHT_LETTER_MOUNTS, given.mount, base.mount),
    base: oneOf(LIGHT_LETTER_BASES, given.base, base.base),
    stand: oneOf(LIGHT_LETTER_STANDS, given.stand, base.stand),
    standScrews: typeof given.standScrews === "boolean" ? given.standScrews : base.standScrews,
    standCable: typeof given.standCable === "boolean" ? given.standCable : base.standCable,
    places: spotsOf(given.places),
    layout: oneOf(LIGHT_LETTER_LAYOUTS, given.layout, base.layout),
    lit: typeof given.lit === "boolean" ? given.lit : base.lit,
  };
}

/** A closed line as x and z in mm, seen from above: the tops of the letters are towards -z. */
export type LightRing = [number, number][];
/**
 * The outline a sign is made from when it is no text, in mm, round its own middle: outer lines and holes alike, the holes
 * running round the other way, so parts drawn over one another are solid. `lines` are lines as they were drawn - a stroked
 * sketch, an open path of a drawing -, round their own middle, a closed one ending where it starts: what a channel follows.
 */
export type LightOutline = { rings: LightRing[]; lines?: LightRing[] };
/** What a sign keeps of how it was made, so its settings can be changed afterwards. */
export type LightLettersRecord = { settings: LightLettersSettings; outline?: LightOutline };

/** What the parts of a sign are called, as they are stored: a `front` is a wall and its cover in one piece. */
export const LIGHT_PART_NAMES = { housing: "Housing", channel: "Channel", cover: "Cover", wall: "Wall", face: "Cover", back: "Back", stand: "Stand", front: "Front" } as const;

/** The most points a kept outline may have: curves are drawn more coarsely to stay below, a broken file is stopped here. */
export const MAX_LIGHT_OUTLINE_POINTS = 20_000;
const MAX_OUTLINE_REACH = 100_000;
/** A sign is as high as its settings say: an outline far wider than high would be metres long. */
const MAX_OUTLINE_ASPECT = 100;

/** Rings or lines from a file, each with at least `least` points, moved round their middle; null when something in them is no point, [] when nothing is left. */
function readLines(given: unknown, least: number, most: number): { lines: LightRing[]; width: number; height: number; count: number } | null {
  if (!Array.isArray(given)) return null;
  const lines: LightRing[] = [];
  let count = 0;
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const raw of given) {
    if (!Array.isArray(raw)) return null;
    const line: LightRing = [];
    for (const point of raw) {
      if (!Array.isArray(point) || point.length < 2) return null;
      const [x, z] = point as unknown[];
      if (typeof x !== "number" || typeof z !== "number" || !Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > MAX_OUTLINE_REACH || Math.abs(z) > MAX_OUTLINE_REACH) return null;
      count += 1;
      if (count > most) return null;
      line.push([x, z]);
    }
    if (line.length < least) continue;
    for (const [x, z] of line) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    lines.push(line);
  }
  if (!lines.length) return { lines, width: 0, height: 0, count };
  const x = (minX + maxX) / 2;
  const z = (minZ + maxZ) / 2;
  // An outline kept once stays as it is: moving it again by a rounding would make a saved sign differ from the open one.
  const near = Math.abs(x) < 1e-3 && Math.abs(z) < 1e-3;
  const round = (number: number) => Math.round(number * 1e4) / 1e4;
  return { lines: lines.map((line) => line.map(([px, pz]) => (near ? [px, pz] : [round(px - x), round(pz - z)]))), width: maxX - minX, height: maxZ - minZ, count };
}

/** An outline from a file, a body or the AI bridge, moved round its middle, or null when it encloses nothing and has no line either. */
export function normalizeLightOutline(value: unknown): LightOutline | null {
  const given = value && typeof value === "object" ? value as { rings?: unknown; lines?: unknown } : {};
  const rings = readLines(given.rings, 3, MAX_LIGHT_OUTLINE_POINTS);
  if (!rings) return null;
  const closed = rings.width > 1e-6 && rings.height > 1e-6 && rings.width <= MAX_OUTLINE_ASPECT * rings.height;
  if (given.lines === undefined) return closed ? { rings: rings.lines } : null;
  const lines = readLines(given.lines, 2, MAX_LIGHT_OUTLINE_POINTS - rings.count);
  if (!lines || !(Math.max(lines.width, lines.height) > 1e-6)) return null;
  return { rings: closed ? rings.lines : [], lines: lines.lines };
}

/** How wide and high an outline is, in mm. */
export function lightOutlineSize(outline: Pick<LightOutline, "rings">): { width: number; height: number } {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const ring of outline.rings) {
    for (const [x, z] of ring) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
  }
  return { width: maxX - minX, height: maxZ - minZ };
}

/** What the height of a sign from an outline measures, in mm: the outline's height, or for a channel along drawn lines their longer side, as a straight line has no height. */
export function lightOutlineMeasure(outline: LightOutline, form: LightLetterForm): number {
  if (form !== "channel" || !outline.lines) return outline.rings.length ? lightOutlineSize(outline).height : 0;
  const { width, height } = lightOutlineSize({ rings: outline.lines });
  return Math.max(width, height);
}

/** The height that keeps a sign from an outline as large as it is when its form changes, as the two may measure it along different sides. */
export function lightHeightInForm(outline: LightOutline | null, height: number, from: LightLetterForm, to: LightLetterForm): number {
  if (!outline || from === to) return height;
  const [before, after] = [lightOutlineMeasure(outline, from), lightOutlineMeasure(outline, to)];
  return before > 0 && after > 0 && before !== after ? lightOutlineHeight((height * after) / before) : height;
}

/** The height a sign starts with from an outline that is `height` mm high: its own, or the nearest one a sign can have. */
export function lightOutlineHeight(height: number) {
  const { min, max } = LIGHT_LETTER_LIMITS.height;
  return Math.min(max, Math.max(min, Math.round(height * 10) / 10));
}

/**
 * Whether what a file holds is a sign's settings as layerling writes them. A setting that is missing is allowed, as a later
 * version may add one; one that is there has to be of its kind and within its limits.
 */
export function isStoredLightLetters(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const { settings: given, outline } = value as { settings?: unknown; outline?: unknown };
  if (!given || typeof given !== "object" || Array.isArray(given)) return false;
  const stored = given as Record<string, unknown>;
  const clean = normalizeLightLettersSettings(stored);
  const same = Object.entries(clean).every(([key, fits]) => stored[key] === undefined
    || (Array.isArray(fits) ? Array.isArray(stored[key]) && (stored[key] as unknown[]).length <= MAX_LIGHT_LETTER_PLACES && (stored[key] as unknown[]).every(isSpot)
      : typeof fits === "number" ? typeof stored[key] === "number" && Math.abs((stored[key] as number) - fits) < 1e-3 : stored[key] === fits));
  if (!same) return false;
  if (outline !== undefined && !normalizeLightOutline(outline)) return false;
  return clean.source === "text" || outline !== undefined;
}

/** What a sign keeps, read from a file or the clipboard; null for anything that is none. */
export function normalizeLightLettersRecord(value: unknown): LightLettersRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { settings: given, outline: drawn } = value as { settings?: unknown; outline?: unknown };
  if (!given || typeof given !== "object" || Array.isArray(given)) return null;
  const settings = normalizeLightLettersSettings(given);
  if (settings.source === "text") return { settings };
  const outline = normalizeLightOutline(drawn);
  return outline ? { settings, outline } : null;
}

const CHOICES = {
  form: LIGHT_LETTER_FORMS,
  way: LIGHT_LETTER_WAYS,
  corners: LIGHT_LETTER_CORNERS,
  channelFloor: LIGHT_LETTER_FLOORS,
  align: LIGHT_LETTER_ALIGNS,
  cover: LIGHT_LETTER_COVERS,
  stripPlace: LIGHT_LETTER_STRIP_PLACES,
  guide: LIGHT_LETTER_GUIDES,
  cable: LIGHT_LETTER_CABLES,
  through: LIGHT_LETTER_THROUGHS,
  mount: LIGHT_LETTER_MOUNTS,
  base: LIGHT_LETTER_BASES,
  stand: LIGHT_LETTER_STANDS,
  layout: LIGHT_LETTER_LAYOUTS,
} as const;

/**
 * The settings an AI asks for over the bridge, on top of `base`: a new sign's defaults, or the settings of the sign that is
 * made anew. Every number of its whole range is taken as it is; anything else is refused with a sentence, not changed.
 * `fontOf` turns a font's name into the one a text has, or null for one nobody has here.
 */
export function mcpLightLettersSettings(params: Record<string, unknown>, base: LightLettersSettings, fontOf: (name: string) => string | null): LightLettersSettings {
  const patch: Partial<Record<keyof LightLettersSettings, unknown>> = {};
  for (const [key, { min, max }] of Object.entries(LIGHT_LETTER_LIMITS)) {
    const value = params[key];
    if (value === undefined) continue;
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) throw new Error(`${key} must be a number from ${min} to ${max}`);
    patch[key as LightLetterNumber] = value;
  }
  for (const [key, options] of Object.entries(CHOICES)) {
    const value = params[key];
    if (value === undefined) continue;
    if (!(options as readonly unknown[]).includes(value)) throw new Error(`${key} must be ${options.slice(0, -1).join(", ")} or ${options[options.length - 1]}`);
    patch[key as keyof typeof CHOICES] = value;
  }
  for (const key of ["lit", "standScrews", "standCable"] as const) {
    if (params[key] === undefined) continue;
    if (typeof params[key] !== "boolean") throw new Error(`${key} must be true or false`);
    patch[key] = params[key];
  }
  if (params.places !== undefined) {
    if (!Array.isArray(params.places) || params.places.length > MAX_LIGHT_LETTER_PLACES || !params.places.every(isSpot)) throw new Error(`places must be up to ${MAX_LIGHT_LETTER_PLACES} entries { kind: ${LIGHT_LETTER_PLACES.join(", ")}, letter: whole number from -1, x and y: 0 to 1 }`);
    patch.places = params.places;
  }
  if (params.text !== undefined) {
    if (typeof params.text !== "string" || !params.text.trim()) throw new Error("text must hold at least one letter");
    if (lightLettersText(params.text) !== params.text.replace(/\r\n?/g, "\n").replace(/[\t\v\f]/g, " ")) throw new Error(`text can have up to ${MAX_LIGHT_LETTERS_TEXT} characters in up to ${MAX_LIGHT_LETTERS_LINES} lines`);
    patch.text = params.text;
    patch.source = "text";
  }
  if (params.font !== undefined) {
    const font = typeof params.font === "string" ? fontOf(params.font) : null;
    if (!font) throw new Error("font must be a built-in text font, or the name or id of a font of one's own");
    patch.font = font;
  }
  // Another form comes with its own way for the wires and its own layout, unless they are asked for.
  // Switching a channel sign between outline and text also switches its default way (middle for text, outline for an outline), as LightLettersPanel does.
  const nextForm = (patch.form as LightLetterForm | undefined) ?? base.form;
  const nextSource = (patch.source as LightLetterSource | undefined) ?? base.source;
  const start = patch.form !== undefined && patch.form !== base.form
    ? lightLettersStart(nextForm, nextSource)
    : nextForm === "channel" && patch.source !== undefined && patch.source !== base.source
      ? { way: lightLettersStart("channel", nextSource).way }
      : {};
  return normalizeLightLettersSettings({ ...base, ...start, ...patch });
}
