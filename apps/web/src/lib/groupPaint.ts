import { exportColorKey } from "@/lib/exportColors";
import { groupShowsPartColors } from "@/lib/groupColors";
import { canPaintShape } from "@/lib/paint";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * Whether paint gives a body a second colour: a stroke in a colour that is not the body's own, as the file writers
 * compare colours (#d41721 is #D41721). Paint in the body's own colour and the eraser alone show nothing, and faces read
 * from a file for a mesh of another number of faces find nothing. A group that shows its parts' colours has the paint of
 * its parts.
 */
export function showsForeignPaint(shape: WorkplaneShape): boolean {
  if (shape.hole || shape.hidden) return false;
  if (shape.groupedShapes?.length && groupShowsPartColors(shape)) return groupShowsPartPaint(shape) && shape.groupedShapes.some(showsForeignPaint);
  if (!shape.paint?.length || !canPaintShape(shape)) return false;
  const own = exportColorKey(shape.color);
  return shape.paint.some((stroke) => Boolean(stroke.color)
    && exportColorKey(stroke.color) !== own
    && (stroke.mode !== "faces" || !shape.importedMesh || stroke.faceCount === shape.importedMesh.triangleCount));
}

/**
 * Whether a group's parts show the paint they carry: in a bundle, and in a group set to Multicolor. A group saved without
 * that choice shows its parts' colours as it always did, without their paint.
 */
export function groupShowsPartPaint(group: WorkplaneShape): boolean {
  return !group.hole && groupShowsPartColors(group) && (group.groupOperation === "bundle" || group.multicolor === true);
}
