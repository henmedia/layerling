import { bodyLocked } from "@/lib/shapeLock";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * The bodies Esc puts back when a step was written while a drag was held (audit gp34-77): those of the step, each as it
 * stood before the drag unless the step itself changed it. `start` is the scene as the drag found it, `before` and
 * `after` the ones the step went from and to.
 */
export function shapesBeforeDragWithStep(start: readonly WorkplaneShape[], before: readonly WorkplaneShape[], after: readonly WorkplaneShape[]): WorkplaneShape[] {
  const began = new Map(start.map((shape) => [shape.id, shape]));
  const was = new Map(before.map((shape) => [shape.id, shape]));
  return after.map((shape) => {
    const first = began.get(shape.id);
    const last = was.get(shape.id);
    if (!first || !last) return shape;
    if (last === shape || workplaneShapesEqual(last, shape)) return first;
    // Locked by the step, nothing brings it back to a size that fits any more, as a U channel does its lid (GP33-84).
    return bodyLocked(shape) && !bodyLocked(last) ? withChangesOf(first, last, shape) : shape;
  });
}

/** `first` with what changed from `last` to `shape`. */
function withChangesOf(first: WorkplaneShape, last: WorkplaneShape, shape: WorkplaneShape): WorkplaneShape {
  const next = { ...first } as Record<string, unknown>;
  const from = last as unknown as Record<string, unknown>;
  const to = shape as unknown as Record<string, unknown>;
  for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) {
    if (from[key] === to[key] || JSON.stringify(from[key]) === JSON.stringify(to[key])) continue;
    if (to[key] === undefined) delete next[key];
    else next[key] = to[key];
  }
  return next as unknown as WorkplaneShape;
}
