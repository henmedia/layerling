import { transformMesh } from "@/lib/editorMeshCore";
import { LATTICE_TOWER_KEYS, latticeTowerNaturalSize, withLatticeTowerScale, type LatticeTowerFields } from "@/lib/latticeTower";
import { resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Where the middle of the part's foot stands in the design. */
function footMiddle(shape: WorkplaneShape) {
  return transformMesh({ name: "point", vertices: [[0, 0, 0]], faces: [] }, shape).vertices[0];
}

/**
 * A change to the lattice tower's settings with its box made to fit: the new settings, the width, depth and height they
 * give, stretched as much as the old box stretched the old part, and moved so that the middle of its foot stays where it
 * was, also when it is turned or lies on its side. So a part stays on the section under it while it gets another height,
 * and also when it becomes another part of the tower.
 */
export function latticeTowerSettingsPatch(shape: WorkplaneShape, change: LatticeTowerFields): Partial<WorkplaneShape> {
  const before = latticeTowerNaturalSize(shape);
  const after = latticeTowerNaturalSize({ ...shape, ...change });
  const ratio = (box: number, own: number) => (Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);
  const width = after.width * ratio(shapeWidth(shape), before.width);
  const depth = after.depth * ratio(shapeDepth(shape), before.depth);
  const height = after.height * ratio(shape.height, before.height);
  const sized = { ...shape, ...change, width, depth, height, size: resizedShapeSize(width, depth) };
  const was = footMiddle(shape);
  const now = footMiddle(sized);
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

/** update_object's change to a lattice tower part: with settings alone the box and the place follow as in the panel; a size asked for as well stays as asked. */
export function latticeTowerUpdatePatch(shape: WorkplaneShape, asked: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const patch = withLatticeTowerScale(shape, asked);
  if ("width" in patch || "depth" in patch || "height" in patch || "size" in patch) return { ...patch };
  const change = Object.fromEntries(LATTICE_TOWER_KEYS.filter((key) => key in patch).map((key) => [key, patch[key]])) as LatticeTowerFields;
  return { ...latticeTowerSettingsPatch(shape, change), ...patch };
}
