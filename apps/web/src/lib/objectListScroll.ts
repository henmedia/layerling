/**
 * Helpers for scrolling the object list to the current selection (Discussion #2662).
 */

export interface VerticalBounds {
  top: number;
  bottom: number;
}

/**
 * Returns whether `row` lies completely inside `container` (within `tolerance` px).
 * Returns false if either container or row is unmeasured.
 */
export function isRowFullyVisible(
  container: VerticalBounds,
  row: VerticalBounds,
  tolerance = 1,
): boolean {
  const containerHeight = container.bottom - container.top;
  const rowHeight = row.bottom - row.top;
  if (containerHeight <= 0 || rowHeight <= 0) return false;
  return row.top >= container.top - tolerance && row.bottom <= container.bottom + tolerance;
}

/**
 * Picks which visible row (if any) the object list should scroll to after a
 * selection change from `previousIds` to `selectedIds`:
 * - nothing added (deselection, clear, same set): null (do not scroll);
 * - exactly one visible row added: that row (single select, ctrl-click add,
 *   viewport click, or click in the list);
 * - several visible rows added at once (shift-click range, select all, box
 *   selection, select by search): the LAST added row in list order only if
 *   NONE of the added rows is already fully visible; if any added row is
 *   already visible, returns null so the list does not jump.
 * Also returns null while dragging, while the panel is collapsed, or when
 * none of the added shapes has a visible row (search filter or closed folder).
 */
export function targetRowIdForSelection(
  previousIds: readonly string[],
  selectedIds: readonly string[],
  shownIds: readonly string[],
  options: {
    dragging: boolean;
    collapsed: boolean;
    isRowVisible?: (id: string) => boolean;
  },
): string | null {
  if (options.dragging || options.collapsed || selectedIds.length === 0 || shownIds.length === 0) {
    return null;
  }
  const previous = new Set(previousIds);
  const selected = new Set(selectedIds);
  const addedShown: string[] = [];
  for (const id of shownIds) {
    if (selected.has(id) && !previous.has(id)) {
      addedShown.push(id);
    }
  }
  if (addedShown.length === 0) return null;
  if (addedShown.length === 1) return addedShown[0];
  if (options.isRowVisible && addedShown.some((id) => options.isRowVisible!(id))) {
    return null;
  }
  return addedShown[addedShown.length - 1];
}

/**
 * Computes the scrollTop needed to bring `row` fully into `container` with
 * `block: "nearest"` semantics, or returns null if the row is already fully
 * visible (so clicking a visible row never makes the list jump).
 */
export function nextScrollTopForRow(
  container: VerticalBounds & { scrollTop: number },
  row: VerticalBounds,
  tolerance = 1,
): number | null {
  const containerHeight = container.bottom - container.top;
  const rowHeight = row.bottom - row.top;
  if (containerHeight <= 0 || rowHeight <= 0) return null;

  if (isRowFullyVisible(container, row, tolerance)) return null;

  if (row.top < container.top || rowHeight > containerHeight) {
    return Math.max(0, container.scrollTop + (row.top - container.top));
  }
  return Math.max(0, container.scrollTop + (row.bottom - container.bottom));
}
