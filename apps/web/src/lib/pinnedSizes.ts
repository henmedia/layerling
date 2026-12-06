import type { WorkplaneShape } from "@/types/layerling";

/** The three sizes of a body that can be pinned on screen (Discussion #2458). */
export type PinnedSizeAxis = "width" | "depth" | "height";

export const PINNED_SIZE_AXES: readonly PinnedSizeAxis[] = ["width", "depth", "height"];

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
