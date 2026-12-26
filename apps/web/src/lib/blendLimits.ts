import type { BlendDetail, WorkplaneShape } from "@/types/layerling";

/** What a blend may be set to, without the geometry behind it (lib/blendShapes.ts). */
export const BLEND_DETAILS = ["coarse", "medium", "fine"] as const satisfies readonly BlendDetail[];
export const BLEND_RADIUS = { min: 0.5, max: 100 } as const;

type Sized = { width?: number; depth?: number; height: number; size: number };

/** The widest blend these parts have use for: the longest side of the smallest one. Beyond that it only swells them. */
export function widestBlendRadius(parts: readonly Sized[]) {
  return clampBlendRadius(Math.min(...parts.map((part) => Math.max(part.width ?? part.size, part.depth ?? part.size, part.height))));
}

/** The blend a new body starts with: a quarter of its smallest part, in half millimetres. */
export function defaultBlendRadius(parts: readonly Sized[]) {
  const smallest = Math.min(...parts.map((part) => Math.min(part.width ?? part.size, part.depth ?? part.size, part.height)));
  return clampBlendRadius(Math.round(smallest / 2) / 2);
}

export function clampBlendRadius(radius: number) {
  return Number.isFinite(radius) ? Math.min(BLEND_RADIUS.max, Math.max(BLEND_RADIUS.min, Number(radius.toFixed(3)))) : BLEND_RADIUS.min;
}

/**
 * How far a blend made larger or smaller stretches the width it was built over: as much as its shortest way, so made longer
 * alone it keeps its width. Its `blendRadius` stays what it was built with, as its parts keep their sizes.
 */
export function blendStretch(blend: Pick<WorkplaneShape, "width" | "depth" | "height" | "size" | "groupedBaseWidth" | "groupedBaseDepth" | "groupedBaseHeight">) {
  const along = (now: number, built: number | undefined) => (built && built > 0 && now > 0 ? now / built : 1);
  const least = Math.min(along(blend.width ?? blend.size, blend.groupedBaseWidth), along(blend.depth ?? blend.size, blend.groupedBaseDepth), along(blend.height, blend.groupedBaseHeight));
  return Math.abs(least - 1) < 1e-6 ? 1 : least;
}

/** The width a blend's parts flow into each other over at the size it has now, in mm: what its panel shows and what it is built again with. */
export function drawnBlendRadius(blend: Parameters<typeof blendStretch>[0] & Pick<WorkplaneShape, "blendRadius">) {
  return blend.blendRadius === undefined ? undefined : Number((blend.blendRadius * blendStretch(blend)).toFixed(3));
}
