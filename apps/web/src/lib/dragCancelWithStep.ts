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
    return first && last && (last === shape || workplaneShapesEqual(last, shape)) ? first : shape;
  });
}
