import type { WorkplaneShape } from "@/types/layerling";

/**
 * A hidden body that is part of the selection takes part in every move and turn of it; a locked one never does.
 * What is shown and measured (the frame, its numbers, snapping, the middle things turn about) goes by the visible ones.
 */
export function hiddenCompanions(shapes: readonly WorkplaneShape[], selectedIds: readonly string[]): WorkplaneShape[] {
  const selected = new Set(selectedIds);
  return shapes.filter((shape) => shape.hidden && !shape.locked && selected.has(shape.id));
}

/** The bodies a selection is measured by: the visible ones, or all of them where every one is hidden. */
export function measuredOf<T extends { hidden?: boolean }>(shapes: readonly T[]): T[] {
  const visible = shapes.filter((shape) => !shape.hidden);
  return visible.length > 0 ? visible : [...shapes];
}

/** The one body a selection is measured by: selected alone, or the only visible one beside hidden ones. */
export function loneMeasured<T extends { hidden?: boolean }>(shapes: readonly T[]): T | null {
  const measured = measuredOf(shapes);
  return measured.length === 1 ? measured[0] : null;
}
