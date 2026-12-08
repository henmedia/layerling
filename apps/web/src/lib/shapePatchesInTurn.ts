import type { WorkplaneShape } from "@/types/layerling";

/**
 * The shapes with every change of one move of a handle made in one pass over the list (Antigravity, round 22): the
 * same as going through the list once for each change in turn, as one change at a time did. A shape given more than
 * one change takes them in order, each on what the one before made; a change that leaves a shape equal keeps the
 * shape as it was. `changed` says whether any shape is new.
 */
export function shapesWithPatchesInTurn<P>(
  current: readonly WorkplaneShape[],
  patchesById: ReadonlyMap<string, readonly P[]>,
  apply: (shape: WorkplaneShape, patch: P) => WorkplaneShape,
  equal: (a: WorkplaneShape, b: WorkplaneShape) => boolean,
): { changed: boolean; next: WorkplaneShape[] } {
  let changed = false;
  const next = current.map((shape) => {
    const patches = patchesById.get(shape.id);
    if (!patches) return shape;
    let result = shape;
    patches.forEach((patch) => {
      const canonical = apply(result, patch);
      if (!equal(result, canonical)) result = canonical;
    });
    if (result !== shape) changed = true;
    return result;
  });
  return { changed, next };
}
