import type { ShellOpenings } from "@/types/layerling";
import { MIN_SHELL_WALL, shellOpenSides } from "@/lib/shellLimits";

/**
 * A floor of its own for a hollowed body (Discussion #2466): thicker or thinner than the wall. Measured from the
 * underside of the body to the inside of the floor. Unset, the floor is as thick as the wall, as it always was.
 */
export const MIN_SHELL_FLOOR = MIN_SHELL_WALL;
/** Room the inside keeps above a thicker floor, in mm. */
export const SHELL_FLOOR_ROOM = 1;

/** The words the CAD worker puts in an error about the floor, so the panel can say it in the language (cadModifierUserErrorMessage). */
export const FLOOR_NEEDS_BOTTOM_MESSAGE = "A floor of its own needs a body whose bottom stays closed.";
export const FLOOR_TOO_THICK_MESSAGE = "The floor cannot be this thick for this body. Choose a thinner floor.";
export const FLOOR_FAILED_MESSAGE = "The floor could not be made this thick on this body. Switch off the own floor thickness to give it the wall's.";

/** Whether a floor of its own applies to a body hollowed with these open sides: not with the bottom open. */
export function shellFloorApplies(openings: ShellOpenings | undefined) {
  return !shellOpenSides(openings).includes("bottom");
}

/**
 * The floor to build with, or null for one as thick as the wall: unset, not a number, equal to the wall, or the bottom
 * open. Never thinner than the thinnest wall.
 */
export function normalizeShellFloor(floor: number | null | undefined, wall: number, openings?: ShellOpenings): number | null {
  if (typeof floor !== "number" || !Number.isFinite(floor)) return null;
  if (openings !== undefined && !shellFloorApplies(openings)) return null;
  const value = Math.max(MIN_SHELL_FLOOR, Number(floor.toFixed(3)));
  return Math.abs(value - wall) < 1e-3 ? null : value;
}

/** The thickest floor the panel offers for a body this high: the inside keeps a millimetre, and a closed top its wall. */
export function shellMaxFloor(height: number, wall: number, openings: ShellOpenings) {
  const topOpen = shellOpenSides(openings).includes("top");
  // Rounded down, so the slider's own end is always a floor that can be built.
  return Math.max(MIN_SHELL_FLOOR, Math.floor((height - SHELL_FLOOR_ROOM - (topOpen ? 0 : wall)) * 100 + 1e-6) / 100);
}
