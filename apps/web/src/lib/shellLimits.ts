import type { ShellOpenings, ShellSide } from "@/types/layerling";

export const MIN_SHELL_WALL = 0.2;

/** The order the sides are offered and stored in. */
export const SHELL_SIDES: readonly ShellSide[] = ["top", "bottom", "front", "back", "left", "right"];

/** The sides a value leaves open, whichever way it was written. */
export function shellOpenSides(openings: ShellOpenings | undefined): ShellSide[] {
  if (Array.isArray(openings)) return SHELL_SIDES.filter((side) => openings.includes(side));
  if (openings === "top" || openings === "bottom") return [openings];
  if (openings === "top-bottom") return ["top", "bottom"];
  return [];
}

/** The value to store for a set of open sides; the old names where one fits. */
export function shellOpeningsFor(sides: readonly ShellSide[]): ShellOpenings {
  const open = SHELL_SIDES.filter((side) => sides.includes(side));
  const key = open.join(",");
  if (key === "") return "none";
  if (key === "top" || key === "bottom") return key;
  if (key === "top,bottom") return "top-bottom";
  return open;
}

/** The thickest wall the Hollow tool grows outward (Discussion #2753): the body sets no limit there. */
export const MAX_SHELL_OUTWARD_WALL = 20;

/**
 * The wall once a hollowing goes from outward to inward: the same one, unless it would fill the inside (at `max` nothing
 * of the cavity is left) - then the 2 mm the tool begins with, less in a body too small for that.
 */
export function shellInwardThickness(thickness: number, max: number) {
  return thickness < max ? thickness : Math.max(0.2, Math.min(2, Number((max / 2.5).toFixed(1))));
}

export const TOO_THICK_MESSAGE = "The walls cannot be this thick for this body. Choose a thinner wall.";
/** A thin wall works, but the time was up before every way to make the one asked for was tried: no verdict on the wall. */
export const HOLLOW_TIME_UP_MESSAGE = "Hollowing this body took too long and was stopped; nothing changed.";
export const CANNOT_HOLLOW_MESSAGE = "This body cannot be hollowed with any wall thickness.";

/** What Hollow answers for the halves of an egg whose own walls leave no room; the editor words it for the person (cadModifierRuntime). */
export const HALVES_HOLLOW_MESSAGE = "The halves of this egg are hollow already, and walls this thick do not fit inside their own. Set the wall thickness of the halves in the egg's settings (eggWall).";

/** The raw message of a wall that cannot be built outward; the editor words it for the person (cadModifierRuntime). */
export const CANNOT_HOLLOW_OUTWARD_MESSAGE = "The wall cannot be built outward on this body.";

/** The most room the Hollow tool leaves between the body and a wall grown outward (Discussion #3125), as in Cut out. */
export const MAX_SHELL_CLEARANCE = 10;

/** The raw message of a clearance that cannot be built; the editor words it for the person (cadModifierRuntime). */
export const CANNOT_CLEARANCE_MESSAGE = "The wall cannot be built round this body with this clearance.";

/** A clearance as it is kept with the hollowing: within its limits, 0 for none. */
export function normalizeShellClearance(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(MAX_SHELL_CLEARANCE, Math.max(0, value)) : 0;
}

/**
 * Whether a side gets the clearance (Discussion #3125): every closed one but the bottom, so the body goes on standing on
 * its floor. An open side stays where the body ends.
 */
export function shellSideHasClearance(side: ShellSide, open: readonly ShellSide[]) {
  return side !== "bottom" && !open.includes(side);
}

/** The sides the clearance goes to with these sides open; none where only the bottom stays closed. */
export function shellClearanceSides(openings: ShellOpenings): ShellSide[] {
  const open = shellOpenSides(openings);
  return SHELL_SIDES.filter((side) => shellSideHasClearance(side, open));
}

/**
 * How much wider, higher and deeper a wall grown outward makes a body's box, measured along the axes its sides are named
 * after: one wall for each side that stays closed, and the clearance where that side has it. Nothing for a wall grown inward.
 */
export function shellOutwardGrowth(feature: { amount: number; openings?: ShellOpenings; shellOutward?: boolean; shellClearance?: number }) {
  if (!feature.shellOutward) return { x: 0, y: 0, z: 0 };
  const open = shellOpenSides(feature.openings ?? "top");
  const wall = (side: ShellSide) => (open.includes(side) ? 0 : feature.amount) + (shellSideHasClearance(side, open) ? feature.shellClearance ?? 0 : 0);
  const walls = (a: ShellSide, b: ShellSide) => wall(a) + wall(b);
  return { x: walls("left", "right"), y: walls("top", "bottom"), z: walls("front", "back") };
}

/**
 * The thickest wall the Hollow tool offers. Across, two walls must leave room
 * for the cavity, so half the narrower side. Up and down it depends on what
 * stays closed: a frame (open top and bottom) has no floor or lid, so the
 * height does not matter at all; one open side leaves only the floor or lid,
 * which may be almost as thick as the part is tall; closed all round, floor
 * and lid share the height. Until 1.18.5 half the height applied everywhere,
 * which refused Fratercula's 1 mm frame from a 1 mm plate.
 */
export function shellMaxThickness(size: { width: number; depth: number; height: number }, openings: ShellOpenings) {
  // The same rule along each axis: both ends open leaves no wall across it,
  // one end open leaves the other, closed at both ends they share the length.
  const sides = shellOpenSides(openings);
  const along = (length: number, a: ShellSide, b: ShellSide) => {
    const open = Number(sides.includes(a)) + Number(sides.includes(b));
    return open === 2 ? Number.POSITIVE_INFINITY : open === 1 ? length - MIN_SHELL_WALL : length / 2;
  };
  const limit = Math.min(
    along(size.height, "top", "bottom"),
    along(size.width, "left", "right"),
    along(size.depth, "front", "back"),
  );
  // A tube open at all six sides still needs a wall around something.
  return Math.max(MIN_SHELL_WALL, Number.isFinite(limit) ? limit : Math.min(size.width, size.depth, size.height) / 2);
}
