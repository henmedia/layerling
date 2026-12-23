import { plainApostrophes } from "@/lib/commandSearch";
import type { WorkplaneShape } from "@/types/layerling";

/** The words a shape is found by: its shown name and its kind label, both in the interface language. */
export type ObjectListLabels = (shape: WorkplaneShape) => string[];

/** The search text as it is matched: trimmed, lower-case and with the keyboard's apostrophe; empty means no search. */
export function normalizeObjectListQuery(text: string): string {
  return plainApostrophes(text.trim().toLowerCase());
}

/** True when the shape itself matches - its labels or its internal kind contain the query. */
export function shapeMatchesSearch(shape: WorkplaneShape, query: string, labels: ObjectListLabels): boolean {
  if (!query) return true;
  return [...labels(shape), shape.kind].some((word) => plainApostrophes(word.toLowerCase()).includes(query));
}

/** True when a part at any depth inside the group matches; never for an empty query. */
export function hasMatchingPart(shape: WorkplaneShape, query: string, labels: ObjectListLabels): boolean {
  if (!query) return false;
  return (shape.groupedShapes ?? []).some(
    (child) => shapeMatchesSearch(child, query, labels) || hasMatchingPart(child, query, labels),
  );
}

/** Whether a shape stays in the list: it matches, or it is a group with a match somewhere inside. */
export function showInObjectList(shape: WorkplaneShape, query: string, labels: ObjectListLabels): boolean {
  return shapeMatchesSearch(shape, query, labels) || hasMatchingPart(shape, query, labels);
}

/** "added" is the design's own order, the newest last; "name" sorts the named shapes A to Z (#1046). */
export type ObjectListOrder = "added" | "name";

export function isObjectListOrder(value: unknown): value is ObjectListOrder {
  return value === "added" || value === "name";
}

/**
 * The shapes in the order the list shows them. With "name" the shapes somebody named come first, A to Z with
 * numbers counted as numbers ("Part 2" before "Part 10"), and the ones that still carry the editor's name stay
 * below in the order they were added, the newest last. Equal names keep their order. Only the list is sorted,
 * never the design.
 */
export function sortObjectList<T>(
  shapes: readonly T[],
  order: ObjectListOrder,
  hasOwnName: (shape: T) => boolean,
  name: (shape: T) => string,
  locale?: string,
): T[] {
  if (order === "added") return [...shapes];
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
  const named: Array<{ shape: T; label: string }> = [];
  const unnamed: T[] = [];
  for (const shape of shapes) {
    if (hasOwnName(shape)) named.push({ shape, label: name(shape) });
    else unnamed.push(shape);
  }
  named.sort((a, b) => collator.compare(a.label, b.label));
  return [...named.map((entry) => entry.shape), ...unnamed];
}

/**
 * The shapes with one of them moved in front of another, or to the end when `beforeId` is null (#1233).
 * Returns the same array when nothing would change: an unknown id, or a shape put where it already stands.
 */
export function moveShapeBefore<T extends { id: string }>(shapes: readonly T[], id: string, beforeId: string | null): readonly T[] {
  const from = shapes.findIndex((shape) => shape.id === id);
  if (from < 0 || id === beforeId) return shapes;
  const rest = shapes.filter((shape) => shape.id !== id);
  const to = beforeId === null ? rest.length : rest.findIndex((shape) => shape.id === beforeId);
  if (to < 0 || to === from) return shapes;
  return [...rest.slice(0, to), shapes[from], ...rest.slice(to)];
}
