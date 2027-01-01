/*
 * The pipe fitting's choices, limits and start values (Discussion #3212).
 * Kept apart from three.js geometry because the start page reads saved workspace settings
 * through workplaneSettings.ts and must not load three.js.
 */

export type PipeFittingType = "elbow" | "coupler" | "tee" | "wye" | "cross" | "doubleWye" | "doubleElbow";
export type PipeFittingConnection = "socket" | "spigot";
export type PipeFittingEndId = "a" | "b" | "c" | "d";

export const PIPE_FITTING_TYPES: readonly PipeFittingType[] = ["elbow", "coupler", "tee", "wye", "cross", "doubleWye", "doubleElbow"];
export const PIPE_FITTING_CONNECTIONS: readonly PipeFittingConnection[] = ["socket", "spigot"];

export const PIPE_FITTING_MIN_DIAMETER = 5;
export const PIPE_FITTING_MAX_DIAMETER = 400;
export const PIPE_FITTING_MIN_LENGTH = 5;
export const PIPE_FITTING_MAX_LENGTH = 200;
export const PIPE_FITTING_MIN_MIDDLE_LENGTH = 0;
export const PIPE_FITTING_MAX_MIDDLE_LENGTH = 200;
/** Longest straight piece an elbow puts between its bend and an end, so the end reaches the distance asked for (mm). */
export const PIPE_FITTING_MAX_STRAIGHT = 500;
export const PIPE_FITTING_MIN_WALL = 0.8;
export const PIPE_FITTING_MAX_WALL = 12;
export const PIPE_FITTING_MIN_CLEARANCE = 0;
export const PIPE_FITTING_MAX_CLEARANCE = 2;

export const PIPE_FITTING_ELBOW_MIN_ANGLE = 15;
export const PIPE_FITTING_ELBOW_MAX_ANGLE = 180;
export const PIPE_FITTING_WYE_MIN_ANGLE = 30;
export const PIPE_FITTING_WYE_MAX_ANGLE = 60;
export const PIPE_FITTING_CURVED_WYE_MIN_ANGLE = 60;
export const PIPE_FITTING_CURVED_WYE_MAX_ANGLE = 90;
export const PIPE_FITTING_DOUBLE_ELBOW_MIN_ANGLE = 60;
export const PIPE_FITTING_DOUBLE_ELBOW_MAX_ANGLE = 90;
/** Angle from the upward run (+Y) where a curved tee's branch leaves the run before sweeping to 90 deg. */
export const PIPE_FITTING_CURVED_TEE_JUNCTION_ANGLE = 60;
/** Angle from the upward run (+Y) where a curved wye's branch leaves the run before sweeping to the outlet angle. */
export const PIPE_FITTING_CURVED_WYE_JUNCTION_ANGLE = 45;

/** Minimum free passage diameter inside a spigot end (mm). */
export const PIPE_FITTING_MIN_SPIGOT_PASSAGE = 2;
/** Maximum stop ledge width per side inside a socket (mm). */
export const PIPE_FITTING_MAX_STOP_LEDGE = 2;
/** Minimum share of the pipe's diameter that must stay open behind a socket stop. */
export const PIPE_FITTING_MIN_STOP_OPEN_RATIO = 0.6;
/** Minimum clearance between the elbow bend axis and the body's inner-side outer wall (mm). */
export const PIPE_FITTING_BEND_RADIUS_MARGIN = 0.5;
/** Minimum gap between the two ends of an elbow bent past 90 degrees, where they stand side by side (mm). */
export const PIPE_FITTING_ELBOW_END_GAP = 1.5;
/** Maximum bend radius as a multiple of the body's outside diameter. */
export const PIPE_FITTING_MAX_BEND_RADIUS_FACTOR = 4;

export const DEFAULT_PIPE_FITTING_TYPE: PipeFittingType = "elbow";
export const DEFAULT_PIPE_FITTING_ELBOW_ANGLE = 90;
export const DEFAULT_PIPE_FITTING_WYE_ANGLE = 45;
export const DEFAULT_PIPE_FITTING_CURVED_WYE_ANGLE = 90;
export const DEFAULT_PIPE_FITTING_DOUBLE_ELBOW_ANGLE = 90;
export const DEFAULT_PIPE_FITTING_CONNECTION: PipeFittingConnection = "socket";
export const DEFAULT_PIPE_FITTING_DIAMETER = 50;
export const DEFAULT_PIPE_FITTING_LENGTH = 25;
export const DEFAULT_PIPE_FITTING_MIDDLE_LENGTH = 0;
export const DEFAULT_PIPE_FITTING_WALL = 2.4;
export const DEFAULT_PIPE_FITTING_CLEARANCE = 0.2;

export type PipeFittingFields = {
  pipeFittingType?: PipeFittingType;
  pipeFittingCurvedBranch?: boolean;
  pipeFittingAngle?: number;
  pipeFittingBendRadius?: number;
  pipeFittingMiddleLength?: number;
  pipeFittingWall?: number;
  pipeFittingClearance?: number;
  pipeFittingEndAConnection?: PipeFittingConnection;
  pipeFittingEndADiameter?: number;
  pipeFittingEndALength?: number;
  /** Elbow: from the centre of the bend to end A's opening; unset = as short as the end allows. */
  pipeFittingEndACentre?: number;
  pipeFittingEndBConnection?: PipeFittingConnection;
  pipeFittingEndBDiameter?: number;
  pipeFittingEndBLength?: number;
  /** Elbow: from the centre of the bend to end B's opening; unset = as short as the end allows. */
  pipeFittingEndBCentre?: number;
  pipeFittingEndCConnection?: PipeFittingConnection;
  pipeFittingEndCDiameter?: number;
  pipeFittingEndCLength?: number;
  pipeFittingEndDConnection?: PipeFittingConnection;
  pipeFittingEndDDiameter?: number;
  pipeFittingEndDLength?: number;
};

export const PIPE_FITTING_KEYS: readonly (keyof PipeFittingFields)[] = [
  "pipeFittingType",
  "pipeFittingCurvedBranch",
  "pipeFittingAngle",
  "pipeFittingBendRadius",
  "pipeFittingMiddleLength",
  "pipeFittingWall",
  "pipeFittingClearance",
  "pipeFittingEndAConnection",
  "pipeFittingEndADiameter",
  "pipeFittingEndALength",
  "pipeFittingEndACentre",
  "pipeFittingEndBConnection",
  "pipeFittingEndBDiameter",
  "pipeFittingEndBLength",
  "pipeFittingEndBCentre",
  "pipeFittingEndCConnection",
  "pipeFittingEndCDiameter",
  "pipeFittingEndCLength",
  "pipeFittingEndDConnection",
  "pipeFittingEndDDiameter",
  "pipeFittingEndDLength",
] as const;

export function isPipeFittingType(value: unknown): value is PipeFittingType {
  return value === "elbow"
    || value === "coupler"
    || value === "tee"
    || value === "wye"
    || value === "cross"
    || value === "doubleWye"
    || value === "doubleElbow";
}

export function normalizePipeFittingType(value: unknown): PipeFittingType {
  return isPipeFittingType(value) ? value : DEFAULT_PIPE_FITTING_TYPE;
}

/** True on tee and wye, the only types that support a curved branch. */
export function pipeFittingSupportsCurvedBranch(type: PipeFittingType): boolean {
  return type === "tee" || type === "wye";
}

export function pipeFittingHasBranch(type: PipeFittingType): boolean {
  return pipeFittingSupportsCurvedBranch(type);
}

/** True when end C is active (tee, wye, cross, doubleWye, doubleElbow). */
export function pipeFittingHasEndC(type: PipeFittingType): boolean {
  return type !== "elbow" && type !== "coupler";
}

/** True when end D is active (cross, doubleWye). */
export function pipeFittingHasEndD(type: PipeFittingType): boolean {
  return type === "cross" || type === "doubleWye";
}

/** True when pipeFittingAngle is an editable setting (elbow, wye, doubleWye, doubleElbow). */
export function pipeFittingHasAngle(type: PipeFittingType): boolean {
  return type === "elbow" || type === "wye" || type === "doubleWye" || type === "doubleElbow";
}

/** True when pipeFittingBendRadius is active (elbow, doubleElbow, or curved tee/wye). */
export function pipeFittingHasBendRadius(type: PipeFittingType, curvedBranch = false): boolean {
  return type === "elbow" || type === "doubleElbow" || (pipeFittingSupportsCurvedBranch(type) && curvedBranch);
}

export function isPipeFittingConnection(value: unknown): value is PipeFittingConnection {
  return value === "socket" || value === "spigot";
}

export function normalizePipeFittingConnection(value: unknown): PipeFittingConnection {
  return isPipeFittingConnection(value) ? value : DEFAULT_PIPE_FITTING_CONNECTION;
}

export function pipeFittingEndsForType(type: PipeFittingType): readonly PipeFittingEndId[] {
  if (pipeFittingHasEndD(type)) return ["a", "b", "c", "d"];
  if (pipeFittingHasEndC(type)) return ["a", "b", "c"];
  return ["a", "b"];
}

export function pipeFittingAngleBounds(
  type: PipeFittingType,
  curvedBranch = false,
): { min: number; max: number; fallback: number } {
  if (type === "wye") {
    if (curvedBranch) {
      return {
        min: PIPE_FITTING_CURVED_WYE_MIN_ANGLE,
        max: PIPE_FITTING_CURVED_WYE_MAX_ANGLE,
        fallback: DEFAULT_PIPE_FITTING_CURVED_WYE_ANGLE,
      };
    }
    return { min: PIPE_FITTING_WYE_MIN_ANGLE, max: PIPE_FITTING_WYE_MAX_ANGLE, fallback: DEFAULT_PIPE_FITTING_WYE_ANGLE };
  }
  if (type === "doubleWye") {
    return { min: PIPE_FITTING_WYE_MIN_ANGLE, max: PIPE_FITTING_WYE_MAX_ANGLE, fallback: DEFAULT_PIPE_FITTING_WYE_ANGLE };
  }
  if (type === "tee" || type === "cross") {
    return { min: 90, max: 90, fallback: 90 };
  }
  if (type === "doubleElbow") {
    return {
      min: PIPE_FITTING_DOUBLE_ELBOW_MIN_ANGLE,
      max: PIPE_FITTING_DOUBLE_ELBOW_MAX_ANGLE,
      fallback: DEFAULT_PIPE_FITTING_DOUBLE_ELBOW_ANGLE,
    };
  }
  return { min: PIPE_FITTING_ELBOW_MIN_ANGLE, max: PIPE_FITTING_ELBOW_MAX_ANGLE, fallback: DEFAULT_PIPE_FITTING_ELBOW_ANGLE };
}

/** Validates parameters passed through the AI bridge (MCP), refusing unknown names, contradictory modes, or out-of-range angles/lengths. */
export function validatePipeFittingMcpParams(
  params: Record<string, unknown>,
  current?: { type?: PipeFittingType; curvedBranch?: boolean },
): void {
  if (params.pipeFittingType !== undefined && !isPipeFittingType(params.pipeFittingType)) {
    throw new Error(`pipeFittingType must be one of ${PIPE_FITTING_TYPES.join(", ")}`);
  }
  if (params.pipeFittingCurvedBranch !== undefined && typeof params.pipeFittingCurvedBranch !== "boolean") {
    throw new Error("pipeFittingCurvedBranch must be true or false");
  }
  for (const key of ["pipeFittingEndAConnection", "pipeFittingEndBConnection", "pipeFittingEndCConnection", "pipeFittingEndDConnection"] as const) {
    if (params[key] !== undefined && !isPipeFittingConnection(params[key])) {
      throw new Error(`${key} must be one of ${PIPE_FITTING_CONNECTIONS.join(", ")}`);
    }
  }
  const type: PipeFittingType = isPipeFittingType(params.pipeFittingType)
    ? params.pipeFittingType
    : current?.type ?? DEFAULT_PIPE_FITTING_TYPE;
  const curvedBranch = params.pipeFittingCurvedBranch !== undefined
    ? params.pipeFittingCurvedBranch === true
    : pipeFittingSupportsCurvedBranch(type) && Boolean(current?.curvedBranch);
  if (params.pipeFittingCurvedBranch === true && !pipeFittingSupportsCurvedBranch(type)) {
    throw new Error("pipeFittingCurvedBranch is only available on tee and wye fittings");
  }
  if (params.pipeFittingMiddleLength !== undefined) {
    if (typeof params.pipeFittingMiddleLength !== "number" || !Number.isFinite(params.pipeFittingMiddleLength)) {
      throw new Error(`pipeFittingMiddleLength must be a number between ${PIPE_FITTING_MIN_MIDDLE_LENGTH} and ${PIPE_FITTING_MAX_MIDDLE_LENGTH}`);
    }
    if (params.pipeFittingMiddleLength < PIPE_FITTING_MIN_MIDDLE_LENGTH || params.pipeFittingMiddleLength > PIPE_FITTING_MAX_MIDDLE_LENGTH) {
      throw new Error(`pipeFittingMiddleLength must be between ${PIPE_FITTING_MIN_MIDDLE_LENGTH} and ${PIPE_FITTING_MAX_MIDDLE_LENGTH} mm`);
    }
    if (type !== "coupler" && params.pipeFittingMiddleLength > 0) {
      throw new Error("pipeFittingMiddleLength is only available on coupler fittings");
    }
  }
  for (const key of ["pipeFittingEndACentre", "pipeFittingEndBCentre"] as const) {
    const value = params[key];
    if (value === undefined) continue;
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      throw new Error(`${key} must be a number of mm, 0 or more`);
    }
    if (type !== "elbow" && value > 0) throw new Error(`${key} is only available on elbow fittings`);
  }
  if (params.pipeFittingWall !== undefined) {
    if (typeof params.pipeFittingWall !== "number" || !Number.isFinite(params.pipeFittingWall)
      || params.pipeFittingWall < PIPE_FITTING_MIN_WALL || params.pipeFittingWall > PIPE_FITTING_MAX_WALL) {
      throw new Error(`pipeFittingWall must be between ${PIPE_FITTING_MIN_WALL} and ${PIPE_FITTING_MAX_WALL} mm`);
    }
  }
  if (params.pipeFittingClearance !== undefined) {
    if (typeof params.pipeFittingClearance !== "number" || !Number.isFinite(params.pipeFittingClearance)
      || params.pipeFittingClearance < PIPE_FITTING_MIN_CLEARANCE || params.pipeFittingClearance > PIPE_FITTING_MAX_CLEARANCE) {
      throw new Error(`pipeFittingClearance must be between ${PIPE_FITTING_MIN_CLEARANCE} and ${PIPE_FITTING_MAX_CLEARANCE} mm`);
    }
  }
  for (const key of ["pipeFittingEndADiameter", "pipeFittingEndBDiameter", "pipeFittingEndCDiameter", "pipeFittingEndDDiameter"] as const) {
    const value = params[key];
    if (value === undefined) continue;
    if (typeof value !== "number" || !Number.isFinite(value)
      || value < PIPE_FITTING_MIN_DIAMETER || value > PIPE_FITTING_MAX_DIAMETER) {
      throw new Error(`${key} must be between ${PIPE_FITTING_MIN_DIAMETER} and ${PIPE_FITTING_MAX_DIAMETER} mm`);
    }
  }
  for (const key of ["pipeFittingEndALength", "pipeFittingEndBLength", "pipeFittingEndCLength", "pipeFittingEndDLength"] as const) {
    const value = params[key];
    if (value === undefined) continue;
    if (typeof value !== "number" || !Number.isFinite(value)
      || value < PIPE_FITTING_MIN_LENGTH || value > PIPE_FITTING_MAX_LENGTH) {
      throw new Error(`${key} must be between ${PIPE_FITTING_MIN_LENGTH} and ${PIPE_FITTING_MAX_LENGTH} mm`);
    }
  }
  if (params.pipeFittingBendRadius !== undefined) {
    if (typeof params.pipeFittingBendRadius !== "number" || !Number.isFinite(params.pipeFittingBendRadius) || params.pipeFittingBendRadius <= 0) {
      throw new Error("pipeFittingBendRadius must be a number greater than 0");
    }
  }
  if (params.pipeFittingAngle !== undefined) {
    if (typeof params.pipeFittingAngle !== "number" || !Number.isFinite(params.pipeFittingAngle)) {
      throw new Error("pipeFittingAngle must be a finite number");
    }
    if (type === "coupler") {
      throw new Error("pipeFittingAngle is not used on coupler fittings");
    }
    const bounds = pipeFittingAngleBounds(type, curvedBranch);
    if (params.pipeFittingAngle < bounds.min || params.pipeFittingAngle > bounds.max) {
      if (type === "tee" || type === "cross") {
        throw new Error(`pipeFittingAngle on a ${type} fitting is fixed at 90 degrees`);
      }
      throw new Error(`pipeFittingAngle for ${curvedBranch && type === "wye" ? "curved wye" : type} must be between ${bounds.min} and ${bounds.max} degrees`);
    }
  }
}
