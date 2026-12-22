/* What the rails of a drawer in a hollowed box offer (Discussion #2953); no kernel in here, so the panel can use it. */

/** Where the rails lie: on the floor under the drawer, or halfway up the walls on its two sides. */
export type ShellRailKind = "under" | "sides";
export const SHELL_RAIL_KINDS: readonly ShellRailKind[] = ["under", "sides"];

/** How wide a rail under the drawer is, or how far a rail at the side stands out from the wall, in mm. */
export const SHELL_RAIL_SIZE = 4;
export const MIN_SHELL_RAIL_SIZE = 2;
export const MAX_SHELL_RAIL_SIZE = 10;

/** How high the rails under the drawer lift it off the floor, in mm. */
export const SHELL_RAIL_LIFT = 2;
/** The guide beside each rail under the drawer: how thick it is, and how far it stands up over the rail, in mm. */
export const SHELL_RAIL_GUIDE = 1.2;
export const SHELL_RAIL_GUIDE_HEIGHT = 3;
/** The straight front edge of a rail at the side, and of the drawer's runner over it, in mm. */
export const SHELL_RAIL_LAND = 1.2;
/** A drawer hanging on rails at its sides keeps this far off the floor, in mm. */
export const SHELL_RAIL_CLEAR = 0.4;
/** The drawer is at least this wide between the rails, in mm. */
export const SHELL_RAIL_MIN_BETWEEN = 10;

/** The size of the rails kept to what is offered. */
export function clampShellRailSize(value: number | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return SHELL_RAIL_SIZE;
  return Math.min(MAX_SHELL_RAIL_SIZE, Math.max(MIN_SHELL_RAIL_SIZE, Math.round(value * 10) / 10));
}

/** How high over the inside of the floor the drawer lies on its rails, in mm; 0 without rails. */
export function shellRailSeat(kind: ShellRailKind | null | undefined) {
  return kind === "under" ? SHELL_RAIL_LIFT : kind === "sides" ? SHELL_RAIL_CLEAR : 0;
}

/**
 * Where a rail at the side lies, in mm over the inside of the floor. Seen from the front it is a flat-topped wedge: from
 * the wall it narrows at 45 degrees from above and from below to a short straight edge, `low` to `high`. The drawer's
 * runner is the same wedge above it, its flat top at `runnerTop`, so its slope lies on the rail's: the two centre the
 * drawer between the walls, and both print without supports. The pair stands in the middle of the drawer's height.
 */
export type ShellSideRail = { low: number; high: number; runnerTop: number };

/**
 * `tall` is how high over the inside of the floor the drawer's wall ends. Null where a rail of this size, and the runner
 * over it, have no room below that.
 */
export function shellSideRail(size: number, tall: number): ShellSideRail | null {
  const height = 2 * size + 2 * SHELL_RAIL_LAND;
  // The drawer's height is measured on the finished box, a few hundredths of a millimetre off the kernel's.
  if (!(tall >= height + 1 - 0.05)) return null;
  const foot = (tall - height) / 2;
  const low = foot + size;
  return { low, high: low + SHELL_RAIL_LAND, runnerTop: foot + height };
}

/**
 * The largest rails there is room for in a box whose drawer is `tall` high over the inside of the floor and whose open
 * side is `between` wide, in steps of 0.1 mm; 0 where not even the smallest fit.
 */
export function shellRailMaxSize(kind: ShellRailKind, tall: number, between: number) {
  const guide = kind === "under" ? SHELL_RAIL_GUIDE : 0;
  if (kind === "under" && tall < SHELL_RAIL_LIFT + SHELL_RAIL_GUIDE_HEIGHT + 1) return 0;
  const across = (between - SHELL_RAIL_MIN_BETWEEN) / 2 - guide;
  const up = kind === "sides" ? (tall - 1 - 2 * SHELL_RAIL_LAND) / 2 : MAX_SHELL_RAIL_SIZE;
  const most = Math.floor(Math.min(MAX_SHELL_RAIL_SIZE, across, up) * 10 + 1e-6) / 10;
  return most >= MIN_SHELL_RAIL_SIZE ? most : 0;
}

/** The words the CAD worker puts in an error when the rails cannot be built, so the panel can say it in the language (cadModifierUserErrorMessage). */
export const RAILS_NEED_SIDE_MESSAGE = "Drawer rails need a body hollowed with one side open, with the top open or closed.";
export const RAILS_NO_ROOM_MESSAGE = "The drawer rails do not fit into this box. Choose smaller rails or switch them off.";
export const RAILS_FAILED_MESSAGE = "The drawer rails could not be built on this body. Switch them off.";
