/**
 * The list of designs is one value in localStorage, and every tab writes all of it. A tab that had not heard yet of a
 * design made in another one wrote the list without it: its card was gone in every tab, the tab that had it open fell
 * back to the start page, and only its shapes were left in IndexedDB (#3049). So a tab keeps the designs it finds in
 * the stored list, and puts back its own when a list comes in without them. A design that is missing because it was
 * deleted is told apart by a mark.
 *
 * Both sides are needed: a tab that was busy can read an old list from localStorage for a moment, and then writes over
 * a design it could not see.
 */
const DELETED_DESIGNS_KEY = "layerling.deletedDesigns";

/** As many marks as are kept, the newest: they only have to outlive the lists other open tabs still hold. */
export const MAX_DELETED_DESIGN_MARKS = 500;

/** Deleted in this tab: known here also where the browser takes no mark. */
const deletedHere = new Set<string>();

function storedMarks(storage: Pick<Storage, "getItem">): string[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(DELETED_DESIGNS_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** Marks designs as deleted. Before the list is written without them, so another tab reads the mark first. */
export function markDesignsDeleted(storage: Pick<Storage, "getItem" | "setItem"> | null, projectIds: Iterable<string>) {
  const ids = [...projectIds];
  if (ids.length === 0) return;
  ids.forEach((id) => deletedHere.add(id));
  if (!storage) return;
  try {
    const marks = [...new Set([...storedMarks(storage), ...ids])].slice(-MAX_DELETED_DESIGN_MARKS);
    storage.setItem(DELETED_DESIGNS_KEY, JSON.stringify(marks));
  } catch {
    // A full storage: at worst another open tab brings the card back.
  }
}

/** The designs that were deleted, in this tab or another one. */
export function deletedDesignIds(storage: Pick<Storage, "getItem"> | null): Set<string> {
  return new Set([...deletedHere, ...(storage ? storedMarks(storage) : [])]);
}

/** The designs of `list`, and before them those of `others` it does not have; deleted ones are in neither. */
export function withDesignsOfOtherTabs<T extends { id: string }>(list: readonly T[], others: readonly T[], deleted: ReadonlySet<string>): T[] {
  const listed = new Set(list.map((design) => design.id));
  return [...others.filter((design) => !listed.has(design.id)), ...list].filter((design) => !deleted.has(design.id));
}
