import type { WorkplaneShape } from "@/types/layerling";

/** The shaped cylinder's settings (Discussion #3065), without three.js: the start page reads them with the workspace settings. */

export type ShapedBottomMode = "own" | "follow" | "mirror";
export const SHAPED_BOTTOM_MODES: readonly ShapedBottomMode[] = ["own", "follow", "mirror"];

export const DEFAULT_SHAPED_SIDE = 100;
export const DEFAULT_SHAPED_WIDEST = 50;
export const DEFAULT_SHAPED_FULLNESS = 0;
export const DEFAULT_SHAPED_WALL = 5;
export const MIN_SHAPED_WIDEST = 10;
export const MAX_SHAPED_WIDEST = 90;
export const MAX_SHAPED_BULGE = 200;
export const MAX_SHAPED_RIM = 100;
export const MIN_SHAPED_WALL = 0.4;
export const MAX_SHAPED_WALL = 500;
/** What a new one starts with where nothing else is said. */
export const SHAPED_CYLINDER_DEFAULTS = { shapedTop: 4, shapedBottom: 0, shapedBottomMode: "own", shapedTopRim: 1.5, shapedBottomRim: 1, shapedWall: 0, shapedSide: 100, shapedWidest: 50, shapedFullness: 0 } as const;

export type ShapedCylinderFields = Pick<WorkplaneShape,
  "shapedTop" | "shapedBottom" | "shapedBottomMode" | "shapedTopRim" | "shapedBottomRim" | "shapedWall" | "shapedSide" | "shapedWidest" | "shapedFullness">;

/** The settings and the box: all the exact body is built from. */
export type ShapedCylinderSolidFields = ShapedCylinderFields & { width: number; depth: number; height: number };

export const SHAPED_CYLINDER_KEYS = [
  "shapedTop", "shapedBottom", "shapedBottomMode", "shapedTopRim", "shapedBottomRim", "shapedWall", "shapedSide", "shapedWidest", "shapedFullness",
] as const satisfies readonly (keyof ShapedCylinderFields)[];

export const clampShaped = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
export const shapedNumberOr = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);

export const isShapedBottomMode = (value: unknown): value is ShapedBottomMode => SHAPED_BOTTOM_MODES.includes(value as ShapedBottomMode);
export const normalizeShapedBottomMode = (value: unknown): ShapedBottomMode => (isShapedBottomMode(value) ? value : "own");
export const normalizeShapedBulge = (value: number | undefined) => clampShaped(shapedNumberOr(value, 0), -MAX_SHAPED_BULGE, MAX_SHAPED_BULGE);
export const normalizeShapedRim = (value: number | undefined) => clampShaped(shapedNumberOr(value, 0), 0, MAX_SHAPED_RIM);
/** The wall round the opening; undefined without one. */
export const normalizeShapedWall = (value: number | undefined) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.max(MIN_SHAPED_WALL, value) : undefined);
export const normalizeShapedSide = (value: number | undefined) => clampShaped(shapedNumberOr(value, DEFAULT_SHAPED_SIDE), -100, 100);
export const normalizeShapedWidest = (value: number | undefined) => clampShaped(shapedNumberOr(value, DEFAULT_SHAPED_WIDEST), MIN_SHAPED_WIDEST, MAX_SHAPED_WIDEST);
export const normalizeShapedFullness = (value: number | undefined) => clampShaped(shapedNumberOr(value, DEFAULT_SHAPED_FULLNESS), 0, 100);

/** The two bulges as they are asked for: the bottom one follows from the top one where the two go together. */
export function shapedBulges(fields: ShapedCylinderFields) {
  const top = normalizeShapedBulge(fields.shapedTop);
  const mode = normalizeShapedBottomMode(fields.shapedBottomMode);
  const bottom = mode === "follow" ? -top : mode === "mirror" ? top : normalizeShapedBulge(fields.shapedBottom);
  return { top, bottom: bottom === 0 ? 0 : bottom, mode };
}

/** An outline that is a plain circle or ellipse. */
export function shapedOutlineIsRound(fields: ShapedCylinderFields) {
  return normalizeShapedSide(fields.shapedSide) === 100 && normalizeShapedWidest(fields.shapedWidest) === 50 && normalizeShapedFullness(fields.shapedFullness) === 0;
}
