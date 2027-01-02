import type { PortProfile, RatchetDirection } from "@/types/layerling";

/*
 * The limits a shape's settings are held to, for the shapes whose own module builds geometry. The shape defaults of
 * the workspace settings (workplaneSettings.ts) are held to them too, and those settings are read on the start page:
 * taken from here they do not bring the geometry along. Each shape's module hands its limits on under the same names.
 */

// Slot (slotGeometry.ts)
/** The smallest small end: a tenth of the large one. */
export const MIN_SLOT_END_RATIO = 0.1;

// Drill point (drillPoint.ts)
/** No drill is ground finer than 60 degrees, and above 150 the tip is so short that a flat bottom says it as well. */
export const MIN_DRILL_POINT_ANGLE = 60;
export const MAX_DRILL_POINT_ANGLE = 150;

// Flare at a shape's foot and top (shapeFlare.ts)
/** A tenth of a millimetre is about the finest a printer shows; 50 mm is a flare far wider than any foot needs. */
export const MIN_SHAPE_FLARE = 0.1;
export const MAX_SHAPE_FLARE = 50;
/** The shapes whose walls can stand straight up between a flat foot and a flat top, so they take a flare. */
export const FLARE_KINDS: ReadonlySet<string> = new Set(["box", "cylinder", "ellipse", "polygon", "roundedBox", "slot"]);

// Corner relief (cornerRelief.ts)
export const MIN_CORNER_RELIEF = 0.1;
export const MAX_CORNER_RELIEF = 5;

// Latch (latchShape.ts)
export const MAX_LATCH_SPACING = 80;

// Belt & rope pulley (pulleyGeometry.ts)
export const MIN_PULLEY_TEETH = 10;
export const MAX_PULLEY_TEETH = 200;
export const MIN_PULLEY_BELT_WIDTH = 1;
export const MAX_PULLEY_BELT_WIDTH = 100;
export const MAX_PULLEY_FLANGE = 10;
export const MIN_PULLEY_FLANGE_RISE = 0.5;
export const MAX_PULLEY_FLANGE_RISE = 20;
export const MAX_PULLEY_HUB_HEIGHT = 100;
export const MIN_PULLEY_DIAMETER = 6;
export const MAX_PULLEY_DIAMETER = 300;
export const MIN_PULLEY_GROOVE_ANGLE = 20;
export const MAX_PULLEY_GROOVE_ANGLE = 60;
export const MIN_PULLEY_GROOVE_DEPTH = 1;
export const MAX_PULLEY_GROOVE_DEPTH = 40;
export const MIN_PULLEY_GROOVE_WIDTH = 1;
export const MAX_PULLEY_GROOVE_WIDTH = 60;
export const MIN_PULLEY_ROPE_DIAMETER = 1;
export const MAX_PULLEY_ROPE_DIAMETER = 40;
export const MIN_PULLEY_THRUST_RING_HEIGHT = 0.2;
export const MAX_PULLEY_THRUST_RING_HEIGHT = 5;
export const MIN_PULLEY_THRUST_RING_DIAMETER = 2;
export const MAX_PULLEY_THRUST_RING_DIAMETER = 300;
export const PULLEY_GROOVES = ["gt2", "htd3", "htd5", "htd8", "t5", "at5", "v", "round"] as const;
export const PULLEY_BEARINGS = ["none", "623", "625", "688", "608", "6001"] as const;

// Hirth coupling (hirthGeometry.ts)
export const MIN_HIRTH_TEETH = 6;
export const MAX_HIRTH_TEETH = 90;
export const MIN_HIRTH_TOOTH_HEIGHT = 0.2;
/** Saw teeth: the steep flank's angle to the face, in degrees. */
export const MIN_HIRTH_STEEP_FLANK = 45;
export const MAX_HIRTH_STEEP_FLANK = 90;

// Port cut-out (portGeometry.ts)
export const PORT_PROFILES: PortProfile[] = ["rounded", "hdmi", "miniHdmi", "microHdmi", "displayPort", "miniDisplayPort", "xt60", "xt30", "mt60", "dsub9"];

// Gear (gearGeometry.ts)
export const MIN_GEAR_TEETH = 6;
export const MAX_GEAR_TEETH = 500;
/** Ratchet wheel (Discussion #2707): tooth depth as a share of tooth pitch. */
export const MIN_RATCHET_TOOTH_DEPTH = 0.15;
export const MAX_RATCHET_TOOTH_DEPTH = 1;
/**
 * The free direction a word names, or undefined for any other word. The interface says "Counterclockwise" since 1.214.0
 * (Discussion #3055), so that is taken as well; what is saved stays "anticlockwise".
 */
export function ratchetDirectionOf(value: unknown): RatchetDirection | undefined {
  return value === "counterclockwise" || value === "anticlockwise" ? "anticlockwise" : value === "clockwise" ? "clockwise" : undefined;
}

// Gridfinity (gridfinityGeometry.ts)
/** The smallest capital the letters are fitted to, in mm: a shelf with less room for its text leaves the text out. */
export const MIN_GRIDFINITY_LABEL_TEXT_SIZE = 3;
/**
 * The built-in fonts a shelf's letters take (#1308): a copy of SURFACE_TEXT_FONTS, kept here so the worker does not load
 * the fonts. A font of one's own is taken too (gridfinityLabelFont), but never as a shape default.
 */
export const GRIDFINITY_LABEL_FONTS = ["Multilanguage", "Sans", "Serif", "Script", "Monospace", "Rounded", "Stencil", "Japanese"];
/** A wall label's wedge angle (Discussion #2509): its face from flat, in degrees. */
export const MIN_GRIDFINITY_LABEL_WEDGE_ANGLE = 30;
export const MAX_GRIDFINITY_LABEL_WEDGE_ANGLE = 60;
/** The height of a wedge's pull over its foot, in mm: two 0.2 mm layers at least, and a small ridge for a nail at most. */
export const MIN_GRIDFINITY_LABEL_WEDGE_PULL = 0.4;
export const MAX_GRIDFINITY_LABEL_WEDGE_PULL = 2;
/**
 * A wall label's own length and width (Discussion #2509), in mm: from the smallest label a swappable label's slot is cut
 * for, the same values as gridfinityGeometry's LABEL_SWAP_MIN_LENGTH and LABEL_SWAP_MIN_WIDTH, as long as a bin the
 * largest bed takes (MAX_GRIDFINITY_BED_REACH), and as wide as 60 mm, which the tallest bin and tray take on a pocket and
 * on a wedge at every angle.
 */
export const MIN_GRIDFINITY_LABEL_OUTSIDE_LENGTH = 10;
export const MAX_GRIDFINITY_LABEL_OUTSIDE_LENGTH = 504;
export const MIN_GRIDFINITY_LABEL_OUTSIDE_WIDTH = 4;
export const MAX_GRIDFINITY_LABEL_OUTSIDE_WIDTH = 60;

/**
 * The label catch's ridges (Discussion #2509), in mm: what a shelf's slot and a wall label get until they are set, both
 * from a test print, and the least and the most a ridge is built with. 0 leaves it out.
 */
export const DEFAULT_GRIDFINITY_LABEL_CATCH_SHELF = 0.25;
export const DEFAULT_GRIDFINITY_LABEL_CATCH_WALL = 0.15;
export const MIN_GRIDFINITY_LABEL_CATCH = 0.1;
export const MAX_GRIDFINITY_LABEL_CATCH = 0.6;

/** A label catch ridge's height as stored, to 0.05 mm: 0 for none, then 0.1 to 0.6 mm; undefined, for its default, for anything but a number. */
export function normalizeGridfinityLabelCatchHeight(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  if (value <= 0) return 0;
  return Math.min(MAX_GRIDFINITY_LABEL_CATCH, Math.max(MIN_GRIDFINITY_LABEL_CATCH, Math.round(value * 20) / 20));
}

/** A wedge's pull as stored, to 0.1 mm: 0 for none, also for anything but a number above 0, then 0.4 to 2 mm. */
export function normalizeGridfinityLabelWedgePull(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return 0;
  return Math.min(MAX_GRIDFINITY_LABEL_WEDGE_PULL, Math.max(MIN_GRIDFINITY_LABEL_WEDGE_PULL, Math.round(value * 10) / 10));
}

/** A wall label's own length as stored (labelOutsideSize). */
export function normalizeGridfinityLabelOutsideLength(value: unknown) {
  return labelOutsideSize(value, MIN_GRIDFINITY_LABEL_OUTSIDE_LENGTH, MAX_GRIDFINITY_LABEL_OUTSIDE_LENGTH);
}

/** A wall label's own width as stored (labelOutsideSize). */
export function normalizeGridfinityLabelOutsideWidth(value: unknown) {
  return labelOutsideSize(value, MIN_GRIDFINITY_LABEL_OUTSIDE_WIDTH, MAX_GRIDFINITY_LABEL_OUTSIDE_WIDTH);
}

/** A wall label's own length or width as the settings, a file and the MCP store it: to 0.01 mm within its limits, none for anything but a number. */
function labelOutsideSize(value: unknown, min: number, max: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return Math.min(max, Math.max(min, Math.round(value * 100) / 100));
}

// Skadis (skadisGeometry.ts)
export const MIN_SKADIS_ARM = 5;
export const MAX_SKADIS_ARM = 150;
export const MIN_SKADIS_ARM_THICKNESS = 2;
export const MAX_SKADIS_ARM_THICKNESS = 15;
export const MAX_SKADIS_TIP = 100;
export const MIN_SKADIS_OPENING = 2;
export const MAX_SKADIS_OPENING = 150;
export const MIN_SKADIS_FORK_GAP = 2;
export const MAX_SKADIS_FORK_GAP = 80;
export const MIN_SKADIS_LABEL = 5;
export const MIN_SKADIS_LABEL_THICKNESS = 0.3;
export const MAX_SKADIS_LABEL_THICKNESS = 3;
export const MAX_SKADIS_LABEL = 400;
export const MIN_SKADIS_NOTCH_WIDTH = 6;
export const MAX_SKADIS_NOTCH_WIDTH = 400;
export const MIN_SKADIS_NOTCH_DEPTH = 3;
export const MAX_SKADIS_NOTCH_DEPTH = 400;
/** The Nordic Board's slot chamfer, in mm, and the largest print bed it is split for (Discussion #2478). */
export const MAX_SKADIS_SLOT_CHAMFER = 1.5;
export const MAX_SKADIS_SPLIT_BED = 1000;
/** The T-Clip seat's thickness, and the thickest wall a seat cuts its own hole through (Discussion #2482). */
export const T_CLIP_SEAT_THICKNESS = 5.4;
export const MAX_T_CLIP_SEAT_WALL = 200;
/** The least and the largest distance between the Nordic Board's screw holes, in mm (Discussion #2533). */
export const MIN_SKADIS_SCREW_SPACING = 60;
export const MAX_SKADIS_SCREW_SPACING = 1000;
/** The smallest and the largest wood screw the Nordic Board's screw holes are made for, its thread's diameter in mm (Discussion #2674). */
export const MIN_SKADIS_SCREW_SIZE = 3;
export const MAX_SKADIS_SCREW_SIZE = 6;
/**
 * The Nordic Box's dividers (Discussion #2751): at most this many each way, as the Hollow tool's; how thick they are, in
 * mm; and the least height they stand over the floor.
 */
export const MAX_SKADIS_DIVIDERS = 30;
export const MIN_SKADIS_DIVIDER_THICKNESS = 0.8;
export const MAX_SKADIS_DIVIDER_THICKNESS = 5;
export const MIN_SKADIS_DIVIDER_HEIGHT = 3;
/** The Nordic Board's open pattern: the narrowest and the widest rib between two openings, in mm. */
export const MIN_SKADIS_PATTERN_RIB = 2;
export const MAX_SKADIS_PATTERN_RIB = 8;
/**
 * Hooks and pegs placed by hand on the back of a Nordic Hook, Box or Cup (skadisHookMarks): at most this many rows and
 * columns are kept, more than the largest part has (1000 mm hold 25 of each, 40 mm apart).
 */
export const MAX_SKADIS_HOOK_MARK_ROWS = 32;
export const MAX_SKADIS_HOOK_MARK_COLUMNS = 32;
/**
 * The hand-placed hooks and pegs as they are stored: the rows from the top down, split by "/", each a letter per column
 * from the left as seen from the front, "H" a hook with its lip, "P" a plain peg and "-" nothing. Spaces are dropped and
 * small letters taken as capitals; anything else, or more rows or columns than are kept, is refused (null), and an
 * empty text is no marks at all (undefined), so the part places its hooks itself. Trailing empty rows go.
 */
export function normalizeSkadisHookMarks(value: unknown): string | undefined | null {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, "").toUpperCase();
  if (!/^[HP\-/]*$/.test(text)) return null;
  const rows = text.split("/");
  while (rows.length > 0 && rows[rows.length - 1] === "") rows.pop();
  if (rows.length === 0) return undefined;
  if (rows.length > MAX_SKADIS_HOOK_MARK_ROWS || rows.some((row) => row.length > MAX_SKADIS_HOOK_MARK_COLUMNS)) return null;
  return rows.join("/");
}
/**
 * How many hooks a Nordic Hook, Box or Cup has side by side (skadisHookCount), a whole number held to the columns kept
 * for hand-placed ones; 0, also for anything that is no number, is one at every slot.
 */
export function normalizeSkadisHookCount(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(MAX_SKADIS_HOOK_MARK_COLUMNS, Math.max(0, Math.round(value))) : 0;
}
/** The largest number the Nordic Box's compartment widths take; they are a ratio, so it need not be a real width. */
export const MAX_SKADIS_COMPARTMENT_SHARE = 1000;
/**
 * The Nordic Box's compartment widths as they are stored (skadisCompartmentWidths, Discussion #3303): a number for each
 * compartment from left to right, split by single spaces. Typed, they may also be split by commas or semicolons; a comma
 * inside a number is a decimal comma where spaces or semicolons alone split the numbers ("12,5 30"). Anything else, a
 * number that is not above 0 or too many of them is refused (null), and fewer than two are no widths at all (undefined),
 * so the compartments are all the same.
 */
export function normalizeSkadisCompartmentWidths(value: unknown): string | undefined | null {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") return null;
  const text = value.replace(/[，、]/g, ", ").replace(/^[\s,;]+|[\s,;]+$/g, "");
  if (!text) return undefined;
  const commasSplit = /,[\s;]|[\s;],/.test(text) || !/[\s;]/.test(text);
  const parts = commasSplit ? text.split(/[\s,;]+/) : text.replace(/,/g, ".").split(/[\s;]+/);
  if (parts.length > MAX_SKADIS_DIVIDERS + 1 || parts.some((part) => !/^(\d+\.?\d*|\.\d+)$/.test(part))) return null;
  const widths = parts.map((part) => Math.round(Number(part) * 100) / 100);
  if (widths.some((width) => !(width > 0) || width > MAX_SKADIS_COMPARTMENT_SHARE)) return null;
  return widths.length < 2 ? undefined : widths.join(" ");
}
/** The Skadis board's slot is this wide, in mm. */
export const SKADIS_SLOT_WIDTH = 5;
/** How tall the hook's tab through the slot is, how thick the lip behind it, and the room left between the top of the plate and the top of the hooks. */
export const SKADIS_TAB_HEIGHT = 5;
export const SKADIS_LIP_THICKNESS = 3;
export const SKADIS_TOP_MARGIN = 2;
/** The rounded corners stay inside the room left on the plate above the top row of hooks. */
export const MAX_SKADIS_FILLET = SKADIS_TOP_MARGIN;
/**
 * The outer rounding is at most half the lip's thickness, the thinnest piece behind the plate: tab (5 mm tall, 4.6 mm
 * wide at 0.2 mm room), lip (3 mm thick) and peg keep a flat face, and the lip still reaches 4.5 mm below the slot.
 */
export const MAX_SKADIS_ROUND = Math.min(SKADIS_LIP_THICKNESS, SKADIS_TAB_HEIGHT, SKADIS_SLOT_WIDTH - 2 * 1) / 2;

export const MIN_BEARING_BORE = 2;
export const MAX_BEARING_BORE = 200;
export const MIN_BEARING_OUTER_DIAMETER = 8;
export const MAX_BEARING_OUTER_DIAMETER = 300;
export const MIN_BEARING_WIDTH = 2;
export const MAX_BEARING_WIDTH = 100;
export const MIN_BEARING_CLEARANCE = 0.05;
export const MAX_BEARING_CLEARANCE = 2;
export const MIN_BEARING_RIDGE_DEPTH = 0.2;
export const MAX_BEARING_RIDGE_DEPTH = 10;
