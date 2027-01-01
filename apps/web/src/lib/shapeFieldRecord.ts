import type { WorkplaneShape } from "@/types/layerling";

/**
 * A body holds only the fields it has, so bodies of several kinds are objects of many forms. Code that reads hundreds of
 * fields off each of them, most of them missing, is slow there: past a handful of forms the browser no longer remembers
 * where a field lies, and every missing one is looked for anew. Copied into this one object, which has every field all the
 * time, the same reads take a fraction of it.
 */
const record: Record<string, unknown> = {};
let filled: string[] = [];
let complete = false;

/**
 * The fields of this body in the one object, good until the next call: for reading `shape.field` only. What keeps
 * something by the body itself, or lists its fields, gets the body.
 */
export function shapeFieldRecord(shape: WorkplaneShape): WorkplaneShape {
  for (const key of filled) record[key] = undefined;
  filled = Object.keys(shape);
  const fields = shape as unknown as Record<string, unknown>;
  for (const key of filled) record[key] = fields[key];
  return record as unknown as WorkplaneShape;
}

/** Gives the one object, once, every field read off it: `read` is what was made of them, under the same names. */
export function fillShapeFieldRecord(read: object) {
  // Nothing of the body is held on to: its mesh can be large.
  for (const key of filled) record[key] = undefined;
  filled = [];
  if (complete) return;
  complete = true;
  for (const key in read) if (!(key in record)) record[key] = undefined;
}
