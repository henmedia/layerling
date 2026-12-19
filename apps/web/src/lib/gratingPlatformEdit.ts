import { transformMesh } from "@/lib/editorMeshCore";
import { GRATING_PLATFORM_KEYS, gratingPlatformNaturalSize, type GratingPlatformFields } from "@/lib/gratingPlatform";
import { resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Where a shape's point (in its own frame, before it is placed) stands in the design. */
function placedPoint(shape: WorkplaneShape, point: [number, number, number]) {
  return transformMesh({ name: "point", vertices: [point], faces: [] }, shape).vertices[0];
}

/**
 * A change to the grating platform's settings (Discussion #2637) with its box made to fit: the new settings, the width,
 * depth and height they give, stretched as much as the old box stretched the old platform, and moved so that the middle
 * of the deck's underside stays where it was, also when the platform is turned or tilted. So a platform set on top of a
 * structure stays there when it grows a railing or gets longer.
 */
export function gratingPlatformSettingsPatch(shape: WorkplaneShape, change: GratingPlatformFields): Partial<WorkplaneShape> {
  const before = gratingPlatformNaturalSize(shape);
  const after = gratingPlatformNaturalSize({ ...shape, ...change });
  const ratio = (box: number, own: number) => (Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);
  const width = after.width * ratio(shapeWidth(shape), before.width);
  const depth = after.depth * ratio(shapeDepth(shape), before.depth);
  const height = after.height * ratio(shape.height, before.height);
  const sized = { ...shape, ...change, width, depth, height, size: resizedShapeSize(width, depth) };
  const was = placedPoint(shape, [0, 0, 0]);
  const now = placedPoint(sized, [0, 0, 0]);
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
 * update_object's change to the grating platform (Discussion #2637): with a setting alone, the box and the place follow
 * the settings as in the panel; with a size asked as well (size, width, depth or height), the settings are taken and the
 * box and the place stay as asked: a fitted width, depth or size put over the one asked for would undo it.
 */
export function gratingPlatformUpdatePatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const sizeAsked = "width" in patch || "depth" in patch || "height" in patch || "size" in patch;
  if (sizeAsked) return { ...patch };
  const change = Object.fromEntries(GRATING_PLATFORM_KEYS.filter((key) => key in patch).map((key) => [key, patch[key]])) as GratingPlatformFields;
  return { ...gratingPlatformSettingsPatch(shape, change), ...patch };
}
