import { transformMesh } from "@/lib/editorMeshCore";
import { entryStairsNaturalSize, type EntryStairsFields } from "@/lib/entryStairs";
import { resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Where a shape's point (in its own frame, before it is placed) stands in the design. */
function placedPoint(shape: WorkplaneShape, point: [number, number, number]) {
  return transformMesh({ name: "point", vertices: [point], faces: [] }, shape).vertices[0];
}

/**
 * A change to the entry stairs' settings (Discussion #2602) with their box made to fit: the new settings, the width,
 * depth and height they give, stretched as much as the old box stretched the old stairs, and moved so that the foot of
 * the stairs at the wall stays where it was, also when they are turned. So the stairs stay against the building's door.
 */
export function entryStairsSettingsPatch(shape: WorkplaneShape, change: EntryStairsFields): Partial<WorkplaneShape> {
  const before = entryStairsNaturalSize(shape);
  const after = entryStairsNaturalSize({ ...shape, ...change });
  const ratio = (box: number, own: number) => (Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);
  const width = after.width * ratio(shapeWidth(shape), before.width);
  const depth = after.depth * ratio(shapeDepth(shape), before.depth);
  const height = after.height * ratio(shape.height, before.height);
  const sized = { ...shape, ...change, width, depth, height, size: resizedShapeSize(width, depth) };
  const was = placedPoint(shape, [0, 0, -shapeDepth(shape) / 2]);
  const now = placedPoint(sized, [0, 0, -depth / 2]);
  return {
    ...change,
    width,
    depth,
    height,
    size: sized.size,
    x: shape.x + was[0] - now[0],
    z: shape.z + was[2] - now[2],
    elevation: (shape.elevation ?? 0) + was[1] - now[1],
  };
}
