import type { BlendDetail } from "@/types/layerling";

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
