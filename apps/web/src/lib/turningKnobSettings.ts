import { NUT_POCKET_ROOM, NUT_POCKET_SIZE_ORDER } from "@/lib/nutPocketSizes";
import { SCREW_HOLE_SIZE_ORDER } from "@/lib/screwHoleSizes";
import { CUSTOM_THREAD_INSERT, THREAD_INSERT_DEFAULT, THREAD_INSERT_SIZES } from "@/lib/threadInsert";

/*
 * The turning knob's choices, limits and start values (Discussion #3116). Apart from its geometry because the start page
 * reads the saved settings through them, and must not load three.js for it.
 */

export type TurningKnobGrip = "star" | "wing" | "pointer" | "fluted";
export type TurningKnobCenter = "hex" | "insert" | "shaft" | "round" | "none";
export type TurningKnobPocketSide = "grip" | "collar";

export type TurningKnobMetricHexSize = "M3" | "M3.5" | "M4" | "M5" | "M6" | "M8" | "M10" | "M12" | "M14" | "M16" | "M20";

/** Metric hex sizes M3..M20 present in both `nutPocketSizes.ts` and `screwHoleSizes.ts`. */
const HEX_SIZE_SET = new Set<string>(SCREW_HOLE_SIZE_ORDER);
export const TURNING_KNOB_METRIC_HEX_SIZES: readonly TurningKnobMetricHexSize[] = NUT_POCKET_SIZE_ORDER.filter((size): size is TurningKnobMetricHexSize => {
  if (!HEX_SIZE_SET.has(size)) return false;
  const num = Number(size.slice(1));
  return Number.isFinite(num) && num >= 3 && num <= 20;
});

export type TurningKnobHexSize = TurningKnobMetricHexSize | "custom";

export const TURNING_KNOB_MIN_WALL = 1.2;
export const TURNING_KNOB_MIN_FLOOR = 0.8;
export const TURNING_KNOB_COLLAR_LEDGE = 0.3;
export const TURNING_KNOB_OPENING_RING = 0.4;
export const TURNING_KNOB_MIN_STAR_NOTCH_RADIUS = 0.5;
export const TURNING_KNOB_MIN_STAR_TIP_GAP = 0.5;
export const TURNING_KNOB_MIN_STAR_NECK = 2;
export const TURNING_KNOB_MIN_TIP_RADIUS = 0.5;
export const TURNING_KNOB_MIN_LOBES = 3;
export const TURNING_KNOB_MAX_LOBES = 12;
export const TURNING_KNOB_MIN_FLUTES = 12;
export const TURNING_KNOB_MAX_FLUTES = 60;
export const TURNING_KNOB_MIN_FLUTE_DEPTH = 0.2;
export const TURNING_KNOB_MIN_GRIP_HEIGHT = 4;
export const TURNING_KNOB_MAX_HEIGHT = 200;
export const TURNING_KNOB_MAX_POCKET_DEPTH = TURNING_KNOB_MAX_HEIGHT - TURNING_KNOB_MIN_FLOOR;
export const TURNING_KNOB_MAX_DIAMETER = 300;
export const TURNING_KNOB_MAX_POCKET_ROOM = 1.5;
export const TURNING_KNOB_INSERT_EXTRA_DEPTH = 1;

export const DEFAULT_TURNING_KNOB_GRIP: TurningKnobGrip = "star";
export const DEFAULT_TURNING_KNOB_DIAMETER = 40;
export const DEFAULT_TURNING_KNOB_LOBES = 6;
export const DEFAULT_TURNING_KNOB_NOTCH_DEPTH = 4;
export const DEFAULT_TURNING_KNOB_TIP_RADIUS = 4.5;
export const DEFAULT_TURNING_KNOB_WING_LENGTH = 48;
export const DEFAULT_TURNING_KNOB_POINTER_LENGTH = 36;
export const DEFAULT_TURNING_KNOB_HUB_DIAMETER = 24;
export const DEFAULT_TURNING_KNOB_ARM_WIDTH = 12;
export const DEFAULT_TURNING_KNOB_ARM_TIP_WIDTH = 7;
export const DEFAULT_TURNING_KNOB_FLUTES = 24;
export const DEFAULT_TURNING_KNOB_FLUTE_DEPTH = 1;
export const DEFAULT_TURNING_KNOB_HEIGHT = 15;
export const DEFAULT_TURNING_KNOB_COLLAR_HEIGHT = 3;
export const DEFAULT_TURNING_KNOB_COLLAR_DIAMETER = 20;
export const DEFAULT_TURNING_KNOB_CHAMFER = 1;
export const DEFAULT_TURNING_KNOB_CENTER: TurningKnobCenter = "hex";
export const DEFAULT_TURNING_KNOB_HEX_SIZE: TurningKnobHexSize = "M6";
export const DEFAULT_TURNING_KNOB_POCKET_SIDE: TurningKnobPocketSide = "grip";
export const DEFAULT_TURNING_KNOB_POCKET_ROOM = NUT_POCKET_ROOM;
export const DEFAULT_TURNING_KNOB_INSERT_SIZE = THREAD_INSERT_DEFAULT;
export const DEFAULT_TURNING_KNOB_HOLE_DIAMETER = 6;
export const DEFAULT_TURNING_KNOB_HOLE_DEPTH = 0;

export const TURNING_KNOB_GRIPS: readonly TurningKnobGrip[] = ["star", "wing", "pointer", "fluted"];
export const TURNING_KNOB_CENTERS: readonly TurningKnobCenter[] = ["hex", "insert", "shaft", "round", "none"];
export const TURNING_KNOB_POCKET_SIDES: readonly TurningKnobPocketSide[] = ["grip", "collar"];

export function isTurningKnobGrip(value: unknown): value is TurningKnobGrip {
  return value === "star" || value === "wing" || value === "pointer" || value === "fluted";
}

export function normalizeTurningKnobGrip(value: unknown): TurningKnobGrip {
  return isTurningKnobGrip(value) ? value : "star";
}

export function isTurningKnobCenter(value: unknown): value is TurningKnobCenter {
  return value === "hex" || value === "insert" || value === "shaft" || value === "round" || value === "none";
}

export function normalizeTurningKnobCenter(value: unknown): TurningKnobCenter {
  return isTurningKnobCenter(value) ? value : "hex";
}

export function isTurningKnobPocketSide(value: unknown): value is TurningKnobPocketSide {
  return value === "grip" || value === "collar";
}

export function normalizeTurningKnobPocketSide(value: unknown): TurningKnobPocketSide {
  return isTurningKnobPocketSide(value) ? value : "grip";
}

export function isTurningKnobHexSize(value: unknown): value is TurningKnobHexSize {
  return value === "custom" || (typeof value === "string" && (TURNING_KNOB_METRIC_HEX_SIZES as readonly string[]).includes(value));
}

export function normalizeTurningKnobHexSize(value: unknown): TurningKnobHexSize {
  return isTurningKnobHexSize(value) ? value : DEFAULT_TURNING_KNOB_HEX_SIZE;
}

export function isTurningKnobInsertSize(value: unknown): boolean {
  return value === CUSTOM_THREAD_INSERT || (typeof value === "string" && THREAD_INSERT_SIZES.some((s) => s.name === value));
}

export function normalizeTurningKnobInsertSize(value: unknown): string {
  return isTurningKnobInsertSize(value) ? (value as string) : DEFAULT_TURNING_KNOB_INSERT_SIZE;
}

/** Validates enum parameters passed through the AI bridge (MCP), refusing unknown names instead of silently coercing. */
export function validateTurningKnobMcpParams(params: Record<string, unknown>): void {
  if (params.turningKnobGrip !== undefined && !isTurningKnobGrip(params.turningKnobGrip)) {
    throw new Error(`turningKnobGrip must be one of ${TURNING_KNOB_GRIPS.join(", ")}`);
  }
  if (params.turningKnobCenter !== undefined && !isTurningKnobCenter(params.turningKnobCenter)) {
    throw new Error(`turningKnobCenter must be one of ${TURNING_KNOB_CENTERS.join(", ")}`);
  }
  if (params.turningKnobHexSize !== undefined && !isTurningKnobHexSize(params.turningKnobHexSize)) {
    throw new Error(`turningKnobHexSize must be one of ${TURNING_KNOB_METRIC_HEX_SIZES.join(", ")}, custom`);
  }
  if (params.turningKnobPocketSide !== undefined && !isTurningKnobPocketSide(params.turningKnobPocketSide)) {
    throw new Error(`turningKnobPocketSide must be one of ${TURNING_KNOB_POCKET_SIDES.join(", ")}`);
  }
  if (params.turningKnobInsertSize !== undefined && !isTurningKnobInsertSize(params.turningKnobInsertSize)) {
    throw new Error(`turningKnobInsertSize must be one of ${THREAD_INSERT_SIZES.map((s) => s.name).join(", ")}, ${CUSTOM_THREAD_INSERT}`);
  }
}
