import { getLanguage, shownNumber, t } from "@/lib/i18n";
import { formatLengthWithUnit, lengthDisplayUnit } from "@/lib/measurementUnits";
import type { MeasurementAccuracy, WorkplaneWorkspaceSettings } from "@/types/layerling";

/*
 * Pockets for round magnets (an idea from the Layerling user group): figure painters set small magnets into the joints
 * of a multi-part figure instead of gluing it, so it comes apart for painting and shipping. Each magnet sits in a round
 * pocket a little deeper than the magnet, and below it a narrower well takes the glue that would otherwise push the
 * magnet back out; being narrower, it also keeps the magnet from sliding on into a hollow print. Cut out of a part, the
 * pocket and its well are an inverted top hat.
 *
 * Two tools make them: the Magnet pocket tool on a spot of a face (with the same pocket in the part that meets it there,
 * see magnetPocketGeometry.ts), and the Split tool's magnets connector, one pocket either side of the cut
 * (splitConnectors.ts, manifoldSplit.ts). What is worked out here is plain arithmetic, the same on the page and in the
 * worker: the sizes offered, the limits and the pocket's measures.
 */

/**
 * The pocket seen from above: round as the magnet, or six-sided (Discussion #2963), where the magnet touches the middle
 * of the six flat sides and the corners stay free for the glue, which then holds the magnet from the side as well.
 */
export type MagnetPocketShape = "round" | "hex";
export const MAGNET_POCKET_SHAPES: readonly MagnetPocketShape[] = ["round", "hex"];

/** The shape a stored or given value names; anything else is round, as every pocket was before there was a choice. */
export function normalizeMagnetPocketShape(value: unknown): MagnetPocketShape {
  return typeof value === "string" && value.trim().toLowerCase() === "hex" ? "hex" : "round";
}

/** The width of a pocket at its widest: a round one's diameter, a six-sided one's width across the corners. */
export function magnetPocketWidest(shape: MagnetPocketShape, width: number) {
  return shape === "hex" ? width / Math.cos(Math.PI / 6) : width;
}

/**
 * The magnet, in mm: its `diameter` and `height`, the `gap` round it per side (below 0 the pocket is smaller than the
 * magnet, which then holds without glue), whether the pocket has a glue `well`, the pocket's `shape`, and how deep the
 * 45-degree `chamfer` at its opening is asked for, 0 or left out for a square edge (both from Discussion #2963).
 */
export type MagnetPocketSpec = {
  shape: MagnetPocketShape;
  diameter: number;
  height: number;
  gap: number;
  well: boolean;
  chamfer?: number;
};

/** Common round magnets, diameter by height in mm, from those in figures' joints to those in boxes and lids. */
export const MAGNET_POCKET_SIZES: ReadonlyArray<{ diameter: number; height: number }> = [
  { diameter: 2, height: 1 },
  { diameter: 3, height: 1 },
  { diameter: 3, height: 2 },
  { diameter: 4, height: 2 },
  { diameter: 5, height: 1 },
  { diameter: 5, height: 2 },
  { diameter: 5, height: 3 },
  { diameter: 6, height: 2 },
  { diameter: 6, height: 3 },
  { diameter: 8, height: 2 },
  { diameter: 8, height: 3 },
  { diameter: 10, height: 2 },
  { diameter: 10, height: 3 },
  { diameter: 12, height: 3 },
];

/** The list's own entry for a size typed in. */
export const CUSTOM_MAGNET_SIZE = "custom";

/** 6 × 2 mm as the lid's magnets start (lidTool.ts), 0.1 mm round it, a glue well and a square edge. */
export const MAGNET_POCKET_DEFAULTS: MagnetPocketSpec = { shape: "round", diameter: 6, height: 2, gap: 0.1, well: true, chamfer: 0 };

/**
 * The room each shape starts with, per side in mm: a round pocket has a little, so the magnet goes in and is glued; a
 * six-sided one is a press fit at the value that held best in the test prints (Discussion #2963).
 */
export const MAGNET_POCKET_START_GAPS: Readonly<Record<MagnetPocketShape, number>> = { round: MAGNET_POCKET_DEFAULTS.gap, hex: -0.05 };

/**
 * The spec after a change in the window, and the room each shape was last given there: another shape takes its own room
 * along, as a press fit that suits the hexagon does not suit the round pocket.
 */
export function changeMagnetPocketSpec(current: MagnetPocketSpec, next: MagnetPocketSpec, gaps: Readonly<Record<MagnetPocketShape, number>>) {
  if (next.shape !== current.shape) return { spec: { ...next, gap: gaps[next.shape] }, gaps };
  return { spec: next, gaps: { ...gaps, [next.shape]: next.gap } };
}

export const MIN_MAGNET_POCKET_DIAMETER = 1;
export const MAX_MAGNET_POCKET_DIAMETER = 30;
export const MIN_MAGNET_POCKET_HEIGHT = 0.5;
export const MAX_MAGNET_POCKET_HEIGHT = 10;
/** Room per side; below 0 it is a press fit. A test print held a 5.9 mm magnet best at -0.05 mm, and at -0.1 mm it no longer went in by hand (Discussion #2963). */
export const MIN_MAGNET_POCKET_GAP = -0.3;
export const MAX_MAGNET_POCKET_GAP = 0.5;
export const MAX_MAGNET_POCKET_CHAMFER = 1;
/** The chamfer takes at most this share of the pocket's depth, so a straight wall stays to hold the magnet. */
const MAGNET_CHAMFER_SHARE = 0.5;

/**
 * How much deeper a pocket is than its magnet, in mm: the magnet sits just below the face, so two magnets meeting
 * across a joint never hold the parts apart, and a first layer that came out a little thick does not either.
 */
export const MAGNET_POCKET_EXTRA_DEPTH = 0.2;
/** The glue well: this share of the magnet's diameter across, at least MAGNET_WELL_MIN, and this deep, in mm. */
const MAGNET_WELL_SHARE = 0.5;
const MAGNET_WELL_MIN = 1;
export const MAGNET_WELL_DEPTH = 1;
/** The ledge the magnet rests on round the well, at the least, in mm. */
const MAGNET_WELL_LEDGE = 0.5;
/** How much wall a pocket wants beside it, from its edge, in mm: two lines of a 0.4 mm nozzle and a little more. */
export const MAGNET_POCKET_WALL = 1;
/** The wall that stays at the face beside a chamfered opening, at the least, in mm: one line of a 0.4 mm nozzle. */
export const MAGNET_MOUTH_WALL = 0.4;

export type MagnetPocketMeasures = {
  shape: MagnetPocketShape;
  /**
   * The pocket: the magnet's diameter with the gap on each side (a six-sided one across its flat sides), and its height
   * and MAGNET_POCKET_EXTRA_DEPTH deep.
   */
  pocketDiameter: number;
  /** The circle round the pocket: a six-sided one's width across the corners, a round one's diameter. */
  pocketWidest: number;
  pocketDepth: number;
  /** The 45-degree chamfer at the opening as it is made, 0 for none: it widens the pocket by this much on each side. */
  chamfer: number;
  /** The glue well below it, 0 deep without one. */
  wellDiameter: number;
  wellDepth: number;
  /** Pocket and well together, from the face. */
  totalDepth: number;
  /** The wall the pocket wants beside it. */
  wall: number;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

const tenth = (value: number) => Math.round(value * 10) / 10;

/** The spec with every value held within its limits; a value that is no number takes the default's, the room its shape's. */
export function normalizeMagnetPocketSpec(value?: Partial<Record<keyof MagnetPocketSpec, unknown>> | null): MagnetPocketSpec {
  const number = (raw: unknown, fallback: number) => {
    const parsed = typeof raw === "string" ? Number(raw.replace(",", ".")) : typeof raw === "number" ? raw : NaN;
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  const shape = normalizeMagnetPocketShape(value?.shape);
  return {
    shape,
    diameter: clamp(number(value?.diameter, MAGNET_POCKET_DEFAULTS.diameter), MIN_MAGNET_POCKET_DIAMETER, MAX_MAGNET_POCKET_DIAMETER),
    height: clamp(number(value?.height, MAGNET_POCKET_DEFAULTS.height), MIN_MAGNET_POCKET_HEIGHT, MAX_MAGNET_POCKET_HEIGHT),
    // The added 0 makes a typed "-0", on its way to "-0.05", a plain 0.
    gap: clamp(number(value?.gap, MAGNET_POCKET_START_GAPS[shape]), MIN_MAGNET_POCKET_GAP, MAX_MAGNET_POCKET_GAP) + 0,
    well: typeof value?.well === "boolean" ? value.well : MAGNET_POCKET_DEFAULTS.well,
    chamfer: clamp(number(value?.chamfer, 0), 0, MAX_MAGNET_POCKET_CHAMFER) + 0,
  };
}

/** The pocket's measures for a magnet: see MagnetPocketMeasures. */
export function magnetPocketMeasures(spec: MagnetPocketSpec): MagnetPocketMeasures {
  const pocketDiameter = spec.diameter + 2 * spec.gap;
  const pocketDepth = spec.height + MAGNET_POCKET_EXTRA_DEPTH;
  const chamfer = Math.min(spec.chamfer ?? 0, pocketDepth * MAGNET_CHAMFER_SHARE);
  // Narrower than the magnet by a ledge each side, so the magnet rests on it and cannot go on into the well.
  const widest = pocketDiameter - 2 * MAGNET_WELL_LEDGE;
  const wellDiameter = spec.well && widest >= MAGNET_WELL_MIN * 0.75 ? Math.min(widest, Math.max(MAGNET_WELL_MIN, tenth(spec.diameter * MAGNET_WELL_SHARE))) : 0;
  const wellDepth = wellDiameter > 0 ? MAGNET_WELL_DEPTH : 0;
  return { shape: spec.shape, pocketDiameter, pocketWidest: magnetPocketWidest(spec.shape, pocketDiameter), pocketDepth, chamfer, wellDiameter, wellDepth, totalDepth: pocketDepth + wellDepth, wall: MAGNET_POCKET_WALL };
}

/** How a magnet's size is named: "6 × 2". */
export function magnetSizeName(spec: Pick<MagnetPocketSpec, "diameter" | "height">) {
  const short = (value: number) => String(Math.round(value * 100) / 100);
  return `${short(spec.diameter)} × ${short(spec.height)}`;
}

/** The id of a listed size ("6x2"), or CUSTOM_MAGNET_SIZE for any other. */
export function magnetSizeId(spec: Pick<MagnetPocketSpec, "diameter" | "height">) {
  const listed = MAGNET_POCKET_SIZES.find((size) => Math.abs(size.diameter - spec.diameter) < 1e-6 && Math.abs(size.height - spec.height) < 1e-6);
  return listed ? `${listed.diameter}x${listed.height}` : CUSTOM_MAGNET_SIZE;
}

/** The listed size for its id ("6x2"), or null. */
export function magnetSizeFromId(id: string) {
  return MAGNET_POCKET_SIZES.find((size) => `${size.diameter}x${size.height}` === id) ?? null;
}

type MagnetWorkspace = Pick<WorkplaneWorkspaceSettings, "units" | "scale"> & Partial<Pick<WorkplaneWorkspaceSettings, "accuracy" | "inchFormat">>;

/**
 * A magnet's size formatted for status notices: catalogue sizes stay metric ("6 × 2 mm"),
 * while custom sizes follow the workspace unit ("¼ × ⅛ in", "0.7 × 0.2 cm", or "7 × 2 mm").
 */
export function magnetSizeLabel(spec: Pick<MagnetPocketSpec, "diameter" | "height">, workspace?: MagnetWorkspace) {
  const isolate = (text: string) => (getLanguage() === "ar" || getLanguage() === "he" ? `\u2066${text}\u2069` : text);
  if (magnetSizeId(spec) !== CUSTOM_MAGNET_SIZE) return isolate(`${shownNumber(magnetSizeName(spec))} mm`);
  const ws = {
    units: workspace?.units ?? ("Metric (Default)" as const),
    scale: workspace?.scale ?? ("1:1 (millimeters)" as const),
    accuracy: Math.max(workspace?.accuracy ?? 1, 2) as MeasurementAccuracy,
    inchFormat: workspace?.inchFormat,
  };
  const suffix = ` ${lengthDisplayUnit(ws).label}`;
  const diameterText = formatLengthWithUnit(spec.diameter, ws);
  const diameter = diameterText.endsWith(suffix) ? diameterText.slice(0, -suffix.length) : diameterText;
  const height = formatLengthWithUnit(spec.height, ws);
  return isolate(`${diameter} × ${height}`);
}

/** A magnet's size for the hole body's name: catalogue sizes and mm workspaces stay unitless ("6 × 2"), custom sizes in other units include the unit ("¼ × ⅛ in"). */
export function magnetHoleSizeName(spec: Pick<MagnetPocketSpec, "diameter" | "height">, workspace?: MagnetWorkspace) {
  if (magnetSizeId(spec) !== CUSTOM_MAGNET_SIZE) return magnetSizeName(spec);
  const ws = {
    units: workspace?.units ?? ("Metric (Default)" as const),
    scale: workspace?.scale ?? ("1:1 (millimeters)" as const),
    accuracy: Math.max(workspace?.accuracy ?? 1, 2) as MeasurementAccuracy,
    inchFormat: workspace?.inchFormat,
  };
  return lengthDisplayUnit(ws).label === "mm" ? magnetSizeName(spec) : magnetSizeLabel(spec, ws);
}

/** What the chamfer makes of the opening, in a line for the panel: "Opening 6.8 mm wide, chamfer 0.5 mm"; null without one. */
export function magnetPocketMouthSummary(measures: MagnetPocketMeasures, workspace?: MagnetWorkspace) {
  if (!(measures.chamfer > 0)) return null;
  const ws = {
    units: workspace?.units ?? ("Metric (Default)" as const),
    scale: workspace?.scale ?? ("1:1 (millimeters)" as const),
    accuracy: Math.max(workspace?.accuracy ?? 1, 2) as MeasurementAccuracy,
    inchFormat: workspace?.inchFormat,
  };
  return t("magnetPocket.summaryMouth", { width: formatLengthWithUnit(measures.pocketDiameter + 2 * measures.chamfer, ws), chamfer: formatLengthWithUnit(measures.chamfer, ws) });
}

/** What the pocket comes to, in a line for the panels: "Pocket Ø6.2 × 2.2 mm, glue well Ø3 × 1 mm". */
export function magnetPocketSummary(
  measures: MagnetPocketMeasures,
  workspace?: Pick<WorkplaneWorkspaceSettings, "units" | "scale"> & Partial<Pick<WorkplaneWorkspaceSettings, "accuracy" | "inchFormat">>,
) {
  const ws = {
    units: workspace?.units ?? ("Metric (Default)" as const),
    scale: workspace?.scale ?? ("1:1 (millimeters)" as const),
    accuracy: Math.max(workspace?.accuracy ?? 1, 2) as MeasurementAccuracy,
    inchFormat: workspace?.inchFormat,
  };
  const len = (value: number) => formatLengthWithUnit(value, ws);
  if (measures.shape === "hex") {
    const hex = { width: len(measures.pocketDiameter), corners: len(measures.pocketWidest), depth: len(measures.pocketDepth) };
    return measures.wellDepth > 0
      ? t("magnetPocket.summaryHexWell", { ...hex, well: len(measures.wellDiameter), wellDepth: len(measures.wellDepth) })
      : t("magnetPocket.summaryHex", hex);
  }
  return measures.wellDepth > 0
    ? t("magnetPocket.summaryWell", { diameter: len(measures.pocketDiameter), depth: len(measures.pocketDepth), well: len(measures.wellDiameter), wellDepth: len(measures.wellDepth) })
    : t("magnetPocket.summary", { diameter: len(measures.pocketDiameter), depth: len(measures.pocketDepth) });
}
