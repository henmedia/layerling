import { transformMesh } from "@/lib/editorMeshCore";
import { ENTRY_STAIRS_KEYS, entryStairsLayout, entryStairsNaturalSize, type EntryStairsFields } from "@/lib/entryStairs";
import { resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Where a shape's point (in its own frame, before it is placed) stands in the design. */
function placedPoint(shape: WorkplaneShape, point: [number, number, number]) {
  return transformMesh({ name: "point", vertices: [point], faces: [] }, shape).vertices[0];
}

/**
 * Where the middle of the clear width lies across the box, in its own frame stretched to `width`: a railing or stringer on
 * one side only makes the box wider there, and the box is centred, so the stairs' middle is off the box's.
 */
function clearMiddle(fields: EntryStairsFields, width: number) {
  const layout = entryStairsLayout(fields);
  return layout.totalWidth > 0 ? (-(layout.rightExtra - layout.leftExtra) / 2) * (width / layout.totalWidth) : 0;
}

/**
 * A change to the entry stairs' settings (Discussion #2602) with their box made to fit: the new settings, the width,
 * depth and height they give, stretched as much as the old box stretched the old stairs, and moved so that the foot of
 * the stairs at the wall (the middle of their clear width) stays where it was, also when they are turned. So the stairs stay against the building's door.
 */
export function entryStairsSettingsPatch(shape: WorkplaneShape, change: EntryStairsFields): Partial<WorkplaneShape> {
  const before = entryStairsNaturalSize(shape);
  const after = entryStairsNaturalSize({ ...shape, ...change });
  const ratio = (box: number, own: number) => (Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);
  const width = after.width * ratio(shapeWidth(shape), before.width);
  const depth = after.depth * ratio(shapeDepth(shape), before.depth);
  const height = after.height * ratio(shape.height, before.height);
  const sized = { ...shape, ...change, width, depth, height, size: resizedShapeSize(width, depth) };
  // The middle of the clear width at the wall stays at the door, not the box's middle (Antigravity round 39).
  const was = placedPoint(shape, [clearMiddle(shape, shapeWidth(shape)), 0, -shapeDepth(shape) / 2]);
  const now = placedPoint(sized, [clearMiddle(sized, width), 0, -depth / 2]);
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

/**
 * update_object's change to the entry stairs (Discussion #2602): with a setting alone, the box and the place follow the
 * settings as in the panel; with a size asked as well (size, width, depth or height), the settings are taken and the box
 * and the place stay as asked: a fitted width, depth or size put over the one asked for would undo it.
 */
export function entryStairsUpdatePatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const sizeAsked = "width" in patch || "depth" in patch || "height" in patch || "size" in patch;
  if (sizeAsked) return { ...patch };
  const change = Object.fromEntries(ENTRY_STAIRS_KEYS.filter((key) => key in patch).map((key) => [key, patch[key]])) as EntryStairsFields;
  return { ...entryStairsSettingsPatch(shape, change), ...patch };
}
