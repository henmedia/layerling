/*
 * The shelf connector's choices, limits and start values (Discussion #3181).
 * Kept apart from three.js geometry because the start page reads saved workspace settings
 * through workplaneSettings.ts and must not load three.js.
 */

export type ShelfConnectorType = "corner" | "t" | "cross" | "straight" | "corner3d";
export type ShelfConnectorAlign = "centered" | "flush";
export type ShelfConnectorBrace = "none" | "straight" | "rounded";
export type ShelfConnectorArm = "right" | "left" | "front" | "back" | "bottom" | "side";

export const SHELF_CONNECTOR_TYPES: readonly ShelfConnectorType[] = ["corner", "t", "cross", "straight", "corner3d"];
export const SHELF_CONNECTOR_ALIGNS: readonly ShelfConnectorAlign[] = ["centered", "flush"];
export const SHELF_CONNECTOR_BRACES: readonly ShelfConnectorBrace[] = ["none", "straight", "rounded"];

export const SHELF_CONNECTOR_MIN_BOARD = 3;
export const SHELF_CONNECTOR_MAX_BOARD = 60;
export const SHELF_CONNECTOR_MIN_CLEARANCE = 0;
export const SHELF_CONNECTOR_MAX_CLEARANCE = 2;
export const SHELF_CONNECTOR_MIN_ARM_LENGTH = 8;
export const SHELF_CONNECTOR_MAX_ARM_LENGTH = 200;
export const SHELF_CONNECTOR_MIN_GRIP_DEPTH = 5;
export const SHELF_CONNECTOR_MAX_GRIP_DEPTH = 150;
export const SHELF_CONNECTOR_MIN_WALL = 1.2;
export const SHELF_CONNECTOR_MAX_WALL = 12;
export const SHELF_CONNECTOR_MIN_BASE = 1.2;
export const SHELF_CONNECTOR_MAX_BASE = 12;
export const SHELF_CONNECTOR_MIN_BRACE_SIZE = 1;
export const SHELF_CONNECTOR_MIN_SCREW_HOLE = 2;
export const SHELF_CONNECTOR_MAX_SCREW_HOLE = 8;
export const SHELF_CONNECTOR_MAX_SCREW_HEAD = 16;
/** Minimum solid material left below a countersink (base or side wall). */
export const SHELF_CONNECTOR_MIN_COUNTERSINK_LAND = 0.4;
/** Minimum solid margin from a screw opening to the arm end, brace end, or wall edge. */
export const SHELF_CONNECTOR_SCREW_EDGE_MARGIN = 1;
/** Extra board thickness beyond the base screw hole diameter (at least 1 mm on each side of the screw). */
export const SHELF_CONNECTOR_BASE_SCREW_BOARD_MARGIN = 2;

export const DEFAULT_SHELF_CONNECTOR_TYPE: ShelfConnectorType = "corner";
export const DEFAULT_SHELF_CONNECTOR_BOARD = 18;
export const DEFAULT_SHELF_CONNECTOR_CLEARANCE = 0.4;
export const DEFAULT_SHELF_CONNECTOR_ARM_LENGTH = 30;
export const DEFAULT_SHELF_CONNECTOR_GRIP_DEPTH = 25;
export const DEFAULT_SHELF_CONNECTOR_WALL = 3;
export const DEFAULT_SHELF_CONNECTOR_BASE = 3;
export const DEFAULT_SHELF_CONNECTOR_PER_ARM = false;
export const DEFAULT_SHELF_CONNECTOR_ALIGN: ShelfConnectorAlign = "centered";
export const DEFAULT_SHELF_CONNECTOR_BRACE: ShelfConnectorBrace = "rounded";
export const DEFAULT_SHELF_CONNECTOR_BRACE_SIZE = 8;
export const DEFAULT_SHELF_CONNECTOR_BASE_SCREWS = true;
export const DEFAULT_SHELF_CONNECTOR_SIDE_SCREWS = false;
export const DEFAULT_SHELF_CONNECTOR_SCREW_HOLE = 3.5;
export const DEFAULT_SHELF_CONNECTOR_SCREW_HEAD = 7;
export const DEFAULT_SHELF_CONNECTOR_STAND_ON_CORNER = true;

export type ShelfConnectorFields = {
  shelfConnectorType?: ShelfConnectorType;
  shelfConnectorBoardThickness?: number;
  shelfConnectorPerArm?: boolean;
  shelfConnectorBoardRight?: number;
  shelfConnectorBoardLeft?: number;
  shelfConnectorBoardFront?: number;
  shelfConnectorBoardBack?: number;
  shelfConnectorBoardBottom?: number;
  shelfConnectorBoardSide?: number;
  shelfConnectorAlign?: ShelfConnectorAlign;
  shelfConnectorClearance?: number;
  shelfConnectorArmLength?: number;
  shelfConnectorGripDepth?: number;
  shelfConnectorWall?: number;
  shelfConnectorBase?: number;
  shelfConnectorBrace?: ShelfConnectorBrace;
  shelfConnectorBraceSize?: number;
  shelfConnectorBaseScrews?: boolean;
  shelfConnectorSideScrews?: boolean;
  shelfConnectorScrewHole?: number;
  shelfConnectorScrewHead?: number;
  shelfConnectorStandOnCorner?: boolean;
  shelfConnectorCountersinkInside?: boolean;
};

export const SHELF_CONNECTOR_KEYS: readonly (keyof ShelfConnectorFields)[] = [
  "shelfConnectorType",
  "shelfConnectorBoardThickness",
  "shelfConnectorPerArm",
  "shelfConnectorBoardRight",
  "shelfConnectorBoardLeft",
  "shelfConnectorBoardFront",
  "shelfConnectorBoardBack",
  "shelfConnectorBoardBottom",
  "shelfConnectorBoardSide",
  "shelfConnectorAlign",
  "shelfConnectorClearance",
  "shelfConnectorArmLength",
  "shelfConnectorGripDepth",
  "shelfConnectorWall",
  "shelfConnectorBase",
  "shelfConnectorBrace",
  "shelfConnectorBraceSize",
  "shelfConnectorBaseScrews",
  "shelfConnectorSideScrews",
  "shelfConnectorScrewHole",
  "shelfConnectorScrewHead",
  "shelfConnectorStandOnCorner",
  "shelfConnectorCountersinkInside",
] as const;

export function isShelfConnectorType(value: unknown): value is ShelfConnectorType {
  return value === "corner" || value === "t" || value === "cross" || value === "straight" || value === "corner3d";
}

export function normalizeShelfConnectorType(value: unknown): ShelfConnectorType {
  return isShelfConnectorType(value) ? value : DEFAULT_SHELF_CONNECTOR_TYPE;
}

export function isShelfConnectorAlign(value: unknown): value is ShelfConnectorAlign {
  return value === "centered" || value === "flush";
}

export function normalizeShelfConnectorAlign(value: unknown): ShelfConnectorAlign {
  return isShelfConnectorAlign(value) ? value : DEFAULT_SHELF_CONNECTOR_ALIGN;
}

export function isShelfConnectorBrace(value: unknown): value is ShelfConnectorBrace {
  return value === "none" || value === "straight" || value === "rounded";
}

export function normalizeShelfConnectorBrace(value: unknown): ShelfConnectorBrace {
  return isShelfConnectorBrace(value) ? value : DEFAULT_SHELF_CONNECTOR_BRACE;
}

/** Arms that exist for a given connector type, in consistent display order. */
export function shelfConnectorArmsForType(type: ShelfConnectorType): readonly ShelfConnectorArm[] {
  switch (type) {
    case "corner": return ["right", "front"];
    case "t": return ["left", "right", "front"];
    case "cross": return ["left", "right", "front", "back"];
    case "straight": return ["left", "right"];
    case "corner3d": return ["bottom", "side", "back"];
  }
}

/** Validates enum and boolean parameters passed through the AI bridge (MCP), refusing unknown names. */
export function validateShelfConnectorMcpParams(params: Record<string, unknown>): void {
  if (params.shelfConnectorType !== undefined && !isShelfConnectorType(params.shelfConnectorType)) {
    throw new Error(`shelfConnectorType must be one of ${SHELF_CONNECTOR_TYPES.join(", ")}`);
  }
  if (params.shelfConnectorAlign !== undefined && !isShelfConnectorAlign(params.shelfConnectorAlign)) {
    throw new Error(`shelfConnectorAlign must be one of ${SHELF_CONNECTOR_ALIGNS.join(", ")}`);
  }
  if (params.shelfConnectorBrace !== undefined && !isShelfConnectorBrace(params.shelfConnectorBrace)) {
    throw new Error(`shelfConnectorBrace must be one of ${SHELF_CONNECTOR_BRACES.join(", ")}`);
  }
  for (const key of ["shelfConnectorPerArm", "shelfConnectorBaseScrews", "shelfConnectorSideScrews", "shelfConnectorStandOnCorner", "shelfConnectorCountersinkInside"] as const) {
    if (params[key] !== undefined && typeof params[key] !== "boolean") {
      throw new Error(`${key} must be a boolean`);
    }
  }
}
