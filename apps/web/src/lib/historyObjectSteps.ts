import type { EditorHistoryEntry } from "@/lib/editorHistory";
import { DERIVED_FIELDS, POSITION_FIELDS, ROTATION_FIELDS, changedFields } from "@/lib/historyStepDescription";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * The history of single objects (Discussion #2349): which steps of the history touched the picked objects, and
 * whether a step moved or turned them, changed what they are made of (size, colour, treatments, name, ...), or
 * made or removed them. The list of the History view uses it to show only those steps.
 */
export type ObjectStepTouch = {
  /** The object is new in this step. */
  added: boolean;
  /** The object is gone after this step. */
  removed: boolean;
  /** Where it stands or how it is turned changed. */
  moved: boolean;
  /** Anything else of it changed. */
  settings: boolean;
};

/** Which steps the list shows: all, those that touched the picked objects, or only their moves or their settings. */
export type ObjectStepFilter = "all" | "object" | "moves" | "settings";

const MOVE_FIELDS = new Set([...POSITION_FIELDS, ...ROTATION_FIELDS]);
/** Fields that follow from a move or a rebuild: they say "settings" only when nothing else is there to say it. */
const FOLLOW_FIELDS = new Set(["cadBrepFrame", "cadDisplayEdges", "cadDisplayEdgesVersion", "cadMeshDeflection", "brepTransform"]);

/** The shape with this id on the plate or at any depth inside groups. */
function findShape(shapes: readonly WorkplaneShape[], id: string): WorkplaneShape | undefined {
  for (const shape of shapes) {
    if (shape.id === id) return shape;
    const inside = shape.groupedShapes ? findShape(shape.groupedShapes, id) : undefined;
    if (inside) return inside;
  }
  return undefined;
}

function touchOf(before: readonly WorkplaneShape[], after: readonly WorkplaneShape[], ids: readonly string[]): ObjectStepTouch | null {
  const touch: ObjectStepTouch = { added: false, removed: false, moved: false, settings: false };
  for (const id of ids) {
    const was = findShape(before, id);
    const is = findShape(after, id);
    if (!was && !is) continue;
    if (!was) {
      touch.added = true;
      continue;
    }
    if (!is) {
      touch.removed = true;
      continue;
    }
    if (was === is) continue;
    const fields = [...changedFields(was, is)].filter((field) => !DERIVED_FIELDS.has(field));
    if (fields.length === 0) continue;
    const moved = fields.some((field) => MOVE_FIELDS.has(field));
    const other = fields.filter((field) => !MOVE_FIELDS.has(field) && !FOLLOW_FIELDS.has(field));
    if (moved) touch.moved = true;
    if (other.length > 0 || (!moved && fields.some((field) => FOLLOW_FIELDS.has(field)))) touch.settings = true;
  }
  return touch.added || touch.removed || touch.moved || touch.settings ? touch : null;
}

const cache = new WeakMap<EditorHistoryEntry, WeakMap<EditorHistoryEntry, Map<string, ObjectStepTouch | null>>>();

/**
 * What the step from `before` to `after` did to the objects with these ids, or null when it left them alone.
 * A history entry is never changed once made, so a step is read once for the same objects.
 */
export function objectStepTouch(before: EditorHistoryEntry | undefined, after: EditorHistoryEntry, ids: readonly string[]): ObjectStepTouch | null {
  if (!before || ids.length === 0) return null;
  let byAfter = cache.get(before);
  if (!byAfter) {
    byAfter = new WeakMap();
    cache.set(before, byAfter);
  }
  let byIds = byAfter.get(after);
  if (!byIds) {
    byIds = new Map();
    byAfter.set(after, byIds);
  }
  const key = [...ids].sort().join("\u0000");
  if (byIds.has(key)) return byIds.get(key) ?? null;
  const touch = touchOf(before.shapes, after.shapes, ids);
  byIds.set(key, touch);
  return touch;
}

/** Whether a step with this touch is on the list for the filter. */
export function objectStepShown(filter: ObjectStepFilter, touch: ObjectStepTouch | null): boolean {
  if (filter === "all") return true;
  if (!touch) return false;
  if (filter === "object") return true;
  if (filter === "moves") return touch.moved;
  return touch.settings || touch.added || touch.removed;
}
