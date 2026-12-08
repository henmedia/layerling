import type { ManifoldSolid } from "@/lib/manifoldSplit";

/**
 * Thinner than this (in mm, roughly volume over half the surface) a piece of a decomposed solid is a skin, not a body or
 * a cavity (#2510): the skins in an imported roof were up to a third of a micrometre thick. Splitting keeps its own,
 * smaller SLIVER_THICKNESS for the slivers a cut leaves (manifoldSplit.ts).
 */
export const UNION_SKIN_THICKNESS = 1e-3;

/**
 * Whether a piece of a decomposed solid is a body or a cavity at all, not a skin thinner than a micrometre left in an
 * imported mesh (#2510). Such skins are no part of their own anywhere: joined, intersected or counted as a part they
 * held the kernel for minutes or split one body into several.
 */
export function hasThickness(component: ManifoldSolid) {
  return Math.abs(component.volume()) * 2 > component.surfaceArea() * UNION_SKIN_THICKNESS;
}
