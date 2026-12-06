import type { WorkplaneShape } from "@/types/layerling";
import { tubeInnerDiameter } from "@/lib/tubeDiameters";
import { shapeHasShapeDeform } from "@/lib/workplaneShapes";

/** The sizes of a body that can be pinned on screen (Discussion #2458): its three sizes, and the bore of a round tube or ring. */
export type PinnedSizeAxis = "width" | "depth" | "height" | "inner";

export const PINNED_SIZE_AXES: readonly PinnedSizeAxis[] = ["width", "depth", "height", "inner"];

/** The bore of a round tube or ring, in mm; null for any other body (an oval or a deformed tube has no one diameter). */
export function pinnableBoreDiameter(shape: WorkplaneShape): number | null {
  if (shape.kind !== "tube" && shape.kind !== "ring") return null;
  // A tapered, leaning or sloped tube has no one round bore across its top.
  if (shapeHasShapeDeform(shape)) return null;
  const width = shape.width ?? shape.size;
  const depth = shape.depth ?? shape.size;
  if (!Number.isFinite(width) || !Number.isFinite(depth) || Math.abs(width - depth) >= 0.01) return null;
  return tubeInnerDiameter(width, shape.bevel ?? 4);
}

/** The pinned sizes of a body in a fixed order; anything else a saved file may hold is dropped. */
export function pinnedSizesOf(shape: Pick<WorkplaneShape, "pinnedSizes"> | null | undefined): PinnedSizeAxis[] {
  const saved = Array.isArray(shape?.pinnedSizes) ? shape.pinnedSizes : [];
  return PINNED_SIZE_AXES.filter((axis) => saved.includes(axis));
}

/** The patch that pins a size, or lets it go again; `undefined` when the last one goes, so a saved file stays as it was. */
export function togglePinnedSizePatch(shape: Pick<WorkplaneShape, "pinnedSizes">, axis: PinnedSizeAxis): Pick<WorkplaneShape, "pinnedSizes"> {
  const current = pinnedSizesOf(shape);
  const next = current.includes(axis) ? current.filter((entry) => entry !== axis) : PINNED_SIZE_AXES.filter((entry) => entry === axis || current.includes(entry));
  return { pinnedSizes: next.length > 0 ? next : undefined };
}

/**
 * How far right of a size label's middle its pin stands: half the box (about 15 px of padding and border plus 7.4 px
 * a character, never under 43) and the pin's own radius, with a little air, so a long number keeps its last digit.
 */
export function pinShiftPx(label: string): number {
  const width = Math.max(43, 15 + 7.4 * label.length);
  return Math.round(width / 2 + 14);
}
