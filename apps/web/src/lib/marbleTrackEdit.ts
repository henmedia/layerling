import { transformMesh } from "@/lib/editorMeshCore";
import { MARBLE_TRACK_KEYS, marbleTrackLayout, marbleTrackNaturalSize, type MarbleTrackFields } from "@/lib/marbleTrack";
import { resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Where the middle of the track's upper end stands in the design, at the foot of its box. */
function upperEnd(shape: WorkplaneShape) {
  const { bounds } = marbleTrackLayout(shape);
  const point: [number, number, number] = [
    (-(bounds.minX + bounds.maxX) / 2) * (shapeWidth(shape) / (bounds.maxX - bounds.minX)),
    0,
    (-(bounds.minZ + bounds.maxZ) / 2) * (shapeDepth(shape) / (bounds.maxZ - bounds.minZ)),
  ];
  return transformMesh({ name: "point", vertices: [point], faces: [] }, shape).vertices[0];
}

/**
 * A change to the marble track's settings with its box made to fit: the new settings, the width, depth and height they
 * give, stretched as much as the old box stretched the old track, and moved so that the upper end stays where it was,
 * also when the track is turned. So a track stays against the piece above it while its length, angle or turn changes.
 */
export function marbleTrackSettingsPatch(shape: WorkplaneShape, change: MarbleTrackFields): Partial<WorkplaneShape> {
  const before = marbleTrackNaturalSize(shape);
  const after = marbleTrackNaturalSize({ ...shape, ...change });
  const ratio = (box: number, own: number) => (Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);
  const width = after.width * ratio(shapeWidth(shape), before.width);
  const depth = after.depth * ratio(shapeDepth(shape), before.depth);
  const height = after.height * ratio(shape.height, before.height);
  const sized = { ...shape, ...change, width, depth, height, size: resizedShapeSize(width, depth) };
  const was = upperEnd(shape);
  const now = upperEnd(sized);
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

/** update_object's change to a marble track: with settings alone the box and the place follow as in the panel; a size asked for as well stays as asked. */
export function marbleTrackUpdatePatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if ("width" in patch || "depth" in patch || "height" in patch || "size" in patch) return { ...patch };
  const change = Object.fromEntries(MARBLE_TRACK_KEYS.filter((key) => key in patch).map((key) => [key, patch[key]])) as MarbleTrackFields;
  return { ...marbleTrackSettingsPatch(shape, change), ...patch };
}
