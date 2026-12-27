import { transformMesh } from "@/lib/editorMeshCore";
import { BRICK_CHANGE_KEYS, brickIsCutter, brickNaturalSize, brickSettings, type BrickFields } from "@/lib/brick";
import { brickFromSize } from "@/lib/brickResize";
import { resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Settings that change a brick's own size (studs, plates or grid scale); changing one un-stretches a legacy stretched brick. */
const BRICK_SIZE_KEYS = ["brickLength", "brickWidth", "brickPlates", "brickScale"] as const;

/** Where a shape's point (in its own frame, before it is placed) stands in the design. */
function placedPoint(shape: WorkplaneShape, point: [number, number, number]) {
  return transformMesh({ name: "point", vertices: [point], faces: [] }, shape).vertices[0];
}

function brickPatch(shape: WorkplaneShape, change: BrickFields, unstretch: boolean): Partial<WorkplaneShape> {
  const prev = brickSettings(shape);
  const before = brickNaturalSize(prev);
  const settings = brickSettings({ ...shape, ...change });
  const after = brickNaturalSize(settings);
  const sizeChanged = unstretch || BRICK_SIZE_KEYS.some((key) => key in change && settings[key] !== prev[key]);
  const ratio = (box: number, own: number) => (!sizeChanged && Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);
  const width = after.width * ratio(shapeWidth(shape), before.width);
  const depth = after.depth * ratio(shapeDepth(shape), before.depth);
  const height = after.height * ratio(shape.height, before.height);
  const sized = { ...shape, ...settings, width, depth, height, size: resizedShapeSize(width, depth) };
  const was = placedPoint(shape, [0, 0, 0]);
  const now = placedPoint(sized, [0, 0, 0]);
  return {
    ...settings,
    // Named even when there is none, so that turning the cross hole back, or a type without one, clears it.
    boreRotation: settings.boreRotation,
    // The underside's own fit likewise: without one it follows the fit again.
    brickPlayUnder: settings.brickPlayUnder,
    // A type that is taken out of a shape becomes a hole, and one that is not becomes solid again (Discussion #1865).
    ...(brickIsCutter(settings.brickType) !== brickIsCutter(prev.brickType) ? { hole: brickIsCutter(settings.brickType) } : {}),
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
 * A change to a building brick's settings (brick.ts) with its box made to fit: every setting brought within its limits
 * (so the panel, the file and MCP read the part as it is built), and moved so that the middle of the part's underside
 * stays where it was, also when it is turned or tilted. So a brick set on top of another stays there when it grows a stud
 * longer or a plate higher. A legacy stretched brick keeps its stretch on unrelated setting edits (studs, hollow, fit,
 * type, corner arm) and snaps to whole studs and plates once a size setting changes.
 */
export function brickSettingsPatch(shape: WorkplaneShape, change: BrickFields): Partial<WorkplaneShape> {
  return brickPatch(shape, change, false);
}

/**
 * An update of a building brick through MCP (update_object), as the panel makes it: the settings asked for are brought
 * within their limits and the box follows them, the middle of the underside staying in place. A size asked for as well
 * (width, depth, height, or size for the footprint) is taken as the whole studs and plates nearest to it, as a dragged
 * handle takes it: the part is never stretched. Unrelated setting edits keep a legacy stretched brick's size. A place
 * asked for is kept as asked, and so is whether it is a hole.
 */
export function brickUpdatePatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (shape.kind !== "brick" || shape.importedMesh || shape.cadBrep || shape.groupedShapes?.length) return patch;
  const change = Object.fromEntries(BRICK_CHANGE_KEYS.filter((key) => key in patch).map((key) => [key, patch[key]])) as BrickFields;
  const footprint = patch.size !== undefined && patch.width === undefined && patch.depth === undefined && Number.isFinite(patch.size) && (patch.size as number) > 0
    ? (patch.size as number) / Math.max(shapeWidth(shape), shapeDepth(shape))
    : null;
  const wanted = {
    width: patch.width ?? (footprint ? shapeWidth(shape) * footprint : undefined),
    depth: patch.depth ?? (footprint ? shapeDepth(shape) * footprint : undefined),
    height: patch.height,
  };
  const hasBoxSize =
    (typeof wanted.width === "number" && Number.isFinite(wanted.width) && wanted.width > 0) ||
    (typeof wanted.depth === "number" && Number.isFinite(wanted.depth) && wanted.depth > 0) ||
    (typeof wanted.height === "number" && Number.isFinite(wanted.height) && wanted.height > 0);
  const fromSize = hasBoxSize ? brickFromSize({ ...shape, ...change }, wanted) : {};
  const fitted = brickPatch(shape, { ...change, ...fromSize }, hasBoxSize);
  const out: Partial<WorkplaneShape> = { ...patch, ...fitted };
  for (const key of ["x", "z", "elevation", "hole"] as const) if (key in patch) Object.assign(out, { [key]: patch[key] });
  return out;
}

/**
 * A building brick made through MCP (create_shape): its settings, with a size asked for taken as the whole studs and
 * plates nearest to it, and the box the part they make. Without a size the box is the settings' own.
 */
export function brickCreatePatch(shape: WorkplaneShape, wanted: { width?: number; depth?: number; height?: number }): Partial<WorkplaneShape> {
  const settings = brickSettings({ ...shape, ...brickFromSize(shape, wanted) });
  const box = brickNaturalSize(settings);
  return { ...settings, boreRotation: settings.boreRotation, width: box.width, depth: box.depth, height: box.height, size: Math.max(box.width, box.depth) };
}
