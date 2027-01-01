/* The common magnets, and what a pocket for one can be set to; no words in here, so the geometry and its workers can use it. */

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

/**
 * The room each shape starts with, per side in mm: a round pocket has a little, so the magnet goes in and is glued; a
 * six-sided one is a press fit at the value that held best in the test prints (Discussion #2963).
 */
export const MAGNET_POCKET_START_GAPS: Readonly<Record<MagnetPocketShape, number>> = { round: 0.1, hex: -0.05 };

export const MIN_MAGNET_POCKET_DIAMETER = 1;
export const MAX_MAGNET_POCKET_DIAMETER = 30;
export const MIN_MAGNET_POCKET_HEIGHT = 0.5;
export const MAX_MAGNET_POCKET_HEIGHT = 10;
/** Room per side; below 0 it is a press fit. A test print held a 5.9 mm magnet best at -0.05 mm, and at -0.1 mm it no longer went in by hand (Discussion #2963). */
export const MIN_MAGNET_POCKET_GAP = -0.3;
export const MAX_MAGNET_POCKET_GAP = 0.5;

/** How much wall a pocket wants beside it, from its edge, in mm: two lines of a 0.4 mm nozzle and a little more. */
export const MAGNET_POCKET_WALL = 1;
