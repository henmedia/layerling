import { horizontalPlacementWorkplane, normalizePlacementWorkplane, type PlacementPoint, type PlacementWorkplane } from "@/lib/placementWorkplaneFrame";
import { CORNER_RULER_DEFAULT_ARM_ELEVATION, CORNER_RULER_MAX_ARM, CORNER_RULER_MIN_ARM, cornerRulerFrameForWorkplane, cornerRulerPlateArms, keptCornerRulerArms, type CornerRulerAxis, type CornerRulerFrame } from "@/lib/cornerRulerFrame";
import type { CornerRulerAxisModes, CornerRulerMode } from "@/lib/rulerDimensions";

/**
 * The framing square a design keeps (#829): where it was set, on which workplane, which way its arms point and how it
 * counts. Kept like the saved views - per design, beside it in the browser and in a `.lyl` file -, never in the undo
 * history, so it is where it was when the design is opened again.
 */
export type SavedCornerRuler = {
  corner: PlacementPoint;
  workplane: PlacementWorkplane;
  frame: CornerRulerFrame;
  armLengthX: number;
  armLengthZ: number;
  mode?: CornerRulerMode;
  axisModes?: CornerRulerAxisModes;
  occlude?: boolean;
  /** The bodies at the arms show no measures of their own, only the selected ones do (#831). */
  selectedOnly?: boolean;
  /** How long the third arm, standing up from the corner, is; left out while it has its first length (Discussion #1649). */
  armLengthElevation?: number;
  /** The arms switched away from the start (the two in the plane on, the third off); left out when none is (Discussion #1649). */
  arms?: Partial<Record<CornerRulerAxis, boolean>>;
};

const CORNER_RULERS_STORAGE_PREFIX = "layerling.cornerRulers.";
export const START_WITH_CORNER_RULER_STORAGE_KEY = "layerling.editor.startWithCornerRuler";
export const START_CORNER_RULER_PLACE_STORAGE_KEY = "layerling.editor.startCornerRulerPlace";
/** Fired on the window when the browser's start framing square settings change in this tab. */
export const START_CORNER_RULER_EVENT = "layerling:start-corner-ruler";
const DEFAULT_ARM_X = 100;
const DEFAULT_ARM_Z = 80;
const MODES: readonly CornerRulerMode[] = ["endpoint", "midpoint"];

function point(value: unknown): PlacementPoint | null {
  if (!value || typeof value !== "object") return null;
  const { x, y, z } = value as Partial<PlacementPoint>;
  return [x, y, z].every((entry) => typeof entry === "number" && Number.isFinite(entry)) ? { x: x!, y: y!, z: z! } : null;
}

function unitAxis(value: unknown): PlacementPoint | null {
  const parsed = point(value);
  if (!parsed) return null;
  const length = Math.hypot(parsed.x, parsed.y, parsed.z);
  return length > 1e-6 ? parsed : null;
}

function arm(value: unknown, fallback: number) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return fallback;
  return Math.min(CORNER_RULER_MAX_ARM, Math.max(CORNER_RULER_MIN_ARM, value));
}

function normalizeRuler(value: unknown): SavedCornerRuler | null {
  if (!value || typeof value !== "object") return null;
  const entry = value as Record<string, unknown>;
  const corner = point(entry.corner);
  const frame = entry.frame as Record<string, unknown> | undefined;
  const xAxis = unitAxis(frame?.xAxis);
  const zAxis = unitAxis(frame?.zAxis);
  const normal = unitAxis(frame?.normal);
  if (!corner || !xAxis || !zAxis || !normal || !entry.workplane) return null;
  const mode = MODES.includes(entry.mode as CornerRulerMode) ? (entry.mode as CornerRulerMode) : undefined;
  const axisModes: CornerRulerAxisModes = {};
  if (entry.axisModes && typeof entry.axisModes === "object") {
    for (const axis of ["x", "z", "elevation"] as const) {
      const axisMode = (entry.axisModes as Record<string, unknown>)[axis];
      if (MODES.includes(axisMode as CornerRulerMode)) axisModes[axis] = axisMode as CornerRulerMode;
    }
  }
  const armLengthElevation = arm(entry.armLengthElevation, CORNER_RULER_DEFAULT_ARM_ELEVATION);
  const arms = keptArms(entry.arms);
  return {
    corner,
    workplane: normalizePlacementWorkplane(entry.workplane),
    frame: { xAxis, zAxis, normal },
    armLengthX: arm(entry.armLengthX, DEFAULT_ARM_X),
    armLengthZ: arm(entry.armLengthZ, DEFAULT_ARM_Z),
    ...(mode ? { mode } : {}),
    ...(Object.keys(axisModes).length ? { axisModes } : {}),
    ...(entry.occlude === false ? { occlude: false } : {}),
    ...(entry.selectedOnly === true ? { selectedOnly: true } : {}),
    ...(armLengthElevation !== CORNER_RULER_DEFAULT_ARM_ELEVATION ? { armLengthElevation } : {}),
    ...(arms ? { arms } : {}),
  };
}

/**
 * The arms a stored square names as switched, reduced to those that differ from the start (Discussion #1649). A
 * square with all three off cannot be: it keeps the start then.
 */
function keptArms(value: unknown): Partial<Record<CornerRulerAxis, boolean>> | undefined {
  if (!value || typeof value !== "object") return undefined;
  const named: Partial<Record<CornerRulerAxis, boolean>> = {};
  for (const axis of ["x", "z", "elevation"] as const) {
    const shown = (value as Record<string, unknown>)[axis];
    if (typeof shown === "boolean") named[axis] = shown;
  }
  return keptCornerRulerArms(named);
}

/** The framing squares read from storage or a file, or null when there is none. */
export function normalizeSavedCornerRulers(value: unknown): SavedCornerRuler[] | null {
  if (!Array.isArray(value)) return null;
  const rulers = value.map(normalizeRuler).filter((ruler): ruler is SavedCornerRuler => Boolean(ruler));
  return rulers.length ? rulers : null;
}

/** What is kept of a framing square in the view: its fields without the view's own id. */
export function savedCornerRuler<T extends SavedCornerRuler>(ruler: T): SavedCornerRuler {
  const { corner, workplane, frame, armLengthX, armLengthZ, mode, axisModes, occlude, selectedOnly, armLengthElevation, arms } = ruler;
  return {
    corner, workplane, frame, armLengthX, armLengthZ,
    ...(mode ? { mode } : {}),
    ...(axisModes ? { axisModes } : {}),
    ...(occlude === false ? { occlude } : {}),
    ...(selectedOnly === true ? { selectedOnly } : {}),
    ...(armLengthElevation !== undefined && armLengthElevation !== CORNER_RULER_DEFAULT_ARM_ELEVATION ? { armLengthElevation } : {}),
    ...(keptCornerRulerArms(arms) ? { arms: keptCornerRulerArms(arms) } : {}),
  };
}

export function readCornerRulers(projectId: string | null | undefined): SavedCornerRuler[] {
  if (!projectId) return [];
  try {
    const stored = window.localStorage.getItem(CORNER_RULERS_STORAGE_PREFIX + projectId);
    return (stored ? normalizeSavedCornerRulers(JSON.parse(stored)) : null) ?? [];
  } catch {
    return [];
  }
}

export function writeCornerRulers(projectId: string | null | undefined, rulers: readonly SavedCornerRuler[] | null) {
  if (!projectId) return;
  try {
    const kept = normalizeSavedCornerRulers(rulers?.map(savedCornerRuler) ?? null);
    if (kept) window.localStorage.setItem(CORNER_RULERS_STORAGE_PREFIX + projectId, JSON.stringify(kept));
    else window.localStorage.removeItem(CORNER_RULERS_STORAGE_PREFIX + projectId);
  } catch {
    // Without storage the framing square lasts until the design is left.
  }
}

/** Whether a new design starts with a framing square at the origin (#1386): a setting of this browser, off until it is switched on. */
export function readStartWithCornerRuler(): boolean {
  try {
    return window.localStorage.getItem(START_WITH_CORNER_RULER_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function writeStartWithCornerRuler(on: boolean) {
  try {
    if (on) window.localStorage.setItem(START_WITH_CORNER_RULER_STORAGE_KEY, "true");
    else window.localStorage.removeItem(START_WITH_CORNER_RULER_STORAGE_KEY);
  } catch {
    // Without storage new designs start without one, as before.
  }
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new CustomEvent(START_CORNER_RULER_EVENT));
  }
}

/**
 * Where the framing square of a new design goes (Discussion #1961): at the origin, as since #1386, or at the front left
 * corner of the build plate with both arms as long as the plate.
 */
export type StartCornerRulerPlace = "origin" | "plateCorner";

export function readStartCornerRulerPlace(): StartCornerRulerPlace {
  try {
    return window.localStorage.getItem(START_CORNER_RULER_PLACE_STORAGE_KEY) === "plateCorner" ? "plateCorner" : "origin";
  } catch {
    return "origin";
  }
}

export function writeStartCornerRulerPlace(place: StartCornerRulerPlace) {
  try {
    if (place === "plateCorner") window.localStorage.setItem(START_CORNER_RULER_PLACE_STORAGE_KEY, place);
    else window.localStorage.removeItem(START_CORNER_RULER_PLACE_STORAGE_KEY);
  } catch {
    // Without storage the square starts at the origin.
  }
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new CustomEvent(START_CORNER_RULER_EVENT));
  }
}

/**
 * The framing square a new design starts with: its corner at the origin of the base plate, turned as a click there
 * places it, its arms running right and back. Given the plate, the corner sits at the plate's front left corner instead
 * and both arms are as long as the plate, so the square spans it (Discussion #1961).
 */
export function startCornerRuler(plate?: { width: number; depth: number } | null): SavedCornerRuler {
  const workplane = horizontalPlacementWorkplane(0);
  const frame = cornerRulerFrameForWorkplane(workplane);
  const onPlate = plate && plate.width > 0 && plate.depth > 0 ? plate : null;
  return {
    corner: onPlate ? { x: -onPlate.width / 2, y: 0, z: onPlate.depth / 2 } : { x: 0, y: 0, z: 0 },
    workplane,
    frame,
    ...(onPlate ? cornerRulerPlateArms(frame, onPlate.width, onPlate.depth) : { armLengthX: DEFAULT_ARM_X, armLengthZ: DEFAULT_ARM_Z }),
    mode: "endpoint",
  };
}

/**
 * Gives a design just made its framing square, when the setting asks for one (#1386): at the origin, or at the corner
 * of the design's plate (Discussion #1961). Only a new design gets it: a design that had one and lost it keeps it
 * removed, and one that has a square keeps its own.
 */
export function seedStartCornerRuler(projectId: string, plate?: { width: number; depth: number } | null) {
  if (!readStartWithCornerRuler() || readCornerRulers(projectId).length) return;
  writeCornerRulers(projectId, [startCornerRuler(readStartCornerRulerPlace() === "plateCorner" ? plate : null)]);
}
