import { shapesWithColorReplaced } from "@/lib/exportColors";
import { carryPaintedMesh } from "@/lib/paintMesh";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * One colour turned into another everywhere on the bodies `ids` (the paint tool's "Replace", Discussion #3232): the paint
 * in it, and the body's own colour where that is the one. The strokes stay, only their colour changes, as the export
 * window merges two colours: it looks as if it had been painted in the new colour from the start, and one Undo takes it
 * back. What does not change keeps its object.
 */
export function withPaintColorReplaced(shapes: readonly WorkplaneShape[], ids: readonly string[], from: string, to: string): WorkplaneShape[] {
  const wanted = new Set(ids);
  const next = shapesWithColorReplaced(shapes, from, to, (shape) => wanted.has(shape.id));
  next.forEach((shape, index) => {
    if (shape !== shapes[index]) carryPaintedMesh(shapes[index], shape, from, to);
  });
  return next;
}
