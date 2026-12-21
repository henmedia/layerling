import { transformMesh } from "@/lib/editorMeshCore";
import { BRICK_KEYS, brickNaturalSize, brickSettings, type BrickFields } from "@/lib/brick";
import { brickFromSize } from "@/lib/brickResize";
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

/**
 * An update of a building brick through MCP (update_object), as the panel makes it: the settings asked for are brought
 * within their limits and the box follows them, the middle of the underside staying in place. A size asked for as well
 * (width, depth, height, or size for the footprint) is taken as the whole studs and plates nearest to it, as a dragged
 * handle takes it: the part is never stretched. A place asked for is kept as asked.
 */
export function brickUpdatePatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (shape.kind !== "brick" || shape.importedMesh || shape.cadBrep || shape.groupedShapes?.length) return patch;
  const change = Object.fromEntries(BRICK_KEYS.filter((key) => key in patch).map((key) => [key, patch[key]])) as BrickFields;
  const footprint = patch.size !== undefined && patch.width === undefined && patch.depth === undefined && Number.isFinite(patch.size) && (patch.size as number) > 0
    ? (patch.size as number) / Math.max(shapeWidth(shape), shapeDepth(shape))
    : null;
  const wanted = {
    width: patch.width ?? (footprint ? shapeWidth(shape) * footprint : undefined),
    depth: patch.depth ?? (footprint ? shapeDepth(shape) * footprint : undefined),
    height: patch.height,
  };
  const fromSize = brickFromSize({ ...shape, ...change }, wanted);
  // From the part as it is built, so a box stretched before does not stretch the new one.
  const own = brickNaturalSize(shape);
  const fitted = brickSettingsPatch({ ...shape, width: own.width, depth: own.depth, height: own.height, size: Math.max(own.width, own.depth) }, { ...change, ...fromSize });
  const out: Partial<WorkplaneShape> = { ...patch, ...fitted };
  for (const key of ["x", "z", "elevation"] as const) if (key in patch) Object.assign(out, { [key]: patch[key] });
  return out;
}

/**
 * A building brick made through MCP (create_shape): its settings, with a size asked for taken as the whole studs and
 * plates nearest to it, and the box the part they make. Without a size the box is the settings' own.
 */
export function brickCreatePatch(shape: WorkplaneShape, wanted: { width?: number; depth?: number; height?: number }): Partial<WorkplaneShape> {
  const settings = brickSettings({ ...shape, ...brickFromSize(shape, wanted) });
  const box = brickNaturalSize(settings);
  return { ...settings, width: box.width, depth: box.depth, height: box.height, size: Math.max(box.width, box.depth) };
}
