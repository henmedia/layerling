import { transformMesh } from "@/lib/editorMeshCore";
import { CAGED_LADDER_KEYS, cagedLadderNaturalSize, type CagedLadderFields } from "@/lib/cagedLadder";
import { resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Where a shape's point (in its own frame, before it is placed) stands in the design. */
function placedPoint(shape: WorkplaneShape, point: [number, number, number]) {
  return transformMesh({ name: "point", vertices: [point], faces: [] }, shape).vertices[0];
}

/**
 * A change to a caged ladder's settings (Discussion #2571) with its box made to fit: the new settings, the width and
 * depth they give, stretched as much as the old box stretched the old ladder, and moved so that the foot of the
 * ladder at the wall stays where it was, also when it is turned. The height is the box's own and stays.
 */
export function cagedLadderSettingsPatch(shape: WorkplaneShape, change: CagedLadderFields): Partial<WorkplaneShape> {
  const before = cagedLadderNaturalSize(shape);
  const after = cagedLadderNaturalSize({ ...shape, ...change });
  const ratio = (box: number, own: number) => (Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);
  const width = after.width * ratio(shapeWidth(shape), before.width);
  const depth = after.depth * ratio(shapeDepth(shape), before.depth);
  const sized = { ...shape, ...change, width, depth, size: resizedShapeSize(width, depth) };
  const was = placedPoint(shape, [0, 0, -shapeDepth(shape) / 2]);
  const now = placedPoint(sized, [0, 0, -depth / 2]);
  return {
    ...change,
    width,
    depth,
    size: sized.size,
    x: shape.x + was[0] - now[0],
    z: shape.z + was[2] - now[2],
    elevation: (shape.elevation ?? 0) + was[1] - now[1],
  };
}

/**
 * update_object's change to a caged ladder (Discussion #2571): with a setting alone, the width, depth and place follow
 * the settings as in the panel; with a footprint asked as well (size, width or depth), the settings are taken and the
 * box and the place stay as asked: a fitted depth or size put over the width asked for would undo it. The height is the
 * box's own, so a height asked for is kept either way.
 */
export function cagedLadderUpdatePatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if ("width" in patch || "depth" in patch || "size" in patch) return { ...patch };
  const change = Object.fromEntries(CAGED_LADDER_KEYS.filter((key) => key in patch).map((key) => [key, patch[key]])) as CagedLadderFields;
  return { ...cagedLadderSettingsPatch(shape, change), ...patch };
}
