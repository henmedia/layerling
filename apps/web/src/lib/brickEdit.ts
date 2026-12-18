import { transformMesh } from "@/lib/editorMeshCore";
import { brickNaturalSize, brickSettings, type BrickFields } from "@/lib/brick";
import { resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Where a shape's point (in its own frame, before it is placed) stands in the design. */
function placedPoint(shape: WorkplaneShape, point: [number, number, number]) {
  return transformMesh({ name: "point", vertices: [point], faces: [] }, shape).vertices[0];
}

/**
 * A change to a building brick's settings (brick.ts) with its box made to fit: every setting brought within its limits
 * (so the panel, the file and MCP read the part as it is built), the width, depth and height they give, stretched as much
 * as the old box stretched the old part, and moved so that the middle of the part's underside stays where it was, also
 * when it is turned or tilted. So a brick set on top of another stays there when it grows a stud longer or a plate higher.
 */
export function brickSettingsPatch(shape: WorkplaneShape, change: BrickFields): Partial<WorkplaneShape> {
  const before = brickNaturalSize(shape);
  const settings = brickSettings({ ...shape, ...change });
  const after = brickNaturalSize(settings);
  const ratio = (box: number, own: number) => (Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);
  const width = after.width * ratio(shapeWidth(shape), before.width);
  const depth = after.depth * ratio(shapeDepth(shape), before.depth);
  const height = after.height * ratio(shape.height, before.height);
  const sized = { ...shape, ...settings, width, depth, height, size: resizedShapeSize(width, depth) };
  const was = placedPoint(shape, [0, 0, 0]);
  const now = placedPoint(sized, [0, 0, 0]);
  return {
    ...settings,
    width,
    depth,
    height,
    size: sized.size,
    x: shape.x + was[0] - now[0],
    z: shape.z + was[2] - now[2],
    elevation: (shape.elevation ?? 0) + was[1] - now[1],
  };
}
