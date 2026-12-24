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

/**
 * The colours a part was painted in, stroke by stroke and down through the groups inside it, as one text to compare.
 * Without where a stroke lies: a fillet or another edit moves the strokes over to the new body, which is no new paint.
 */
function paintText(shape: WorkplaneShape): string {
  return JSON.stringify([(shape.paint ?? []).flatMap((stroke) => (stroke.color ? [exportColorKey(stroke.color)] : [])), (shape.groupedShapes ?? []).map(paintText)]);
}

/** Whether a group is in one colour whatever the switch says: each part that shows has the group's own colour and no paint. */
function looksAlikeEitherWay(group: WorkplaneShape): boolean {
  const own = exportColorKey(group.color);
  const same = (part: WorkplaneShape): boolean => part.hole || part.hidden || (exportColorKey(part.color) === own && !part.gridfinityLabelColor && !part.paint?.length && (part.groupedShapes ?? []).every(same));
  return (group.groupedShapes ?? []).every(same);
}

/**
 * The Multicolor switch of a group built again from its parts (Done, a part added). It stays as it was, on or off, and a
 * group that never had the choice stays without it, so a saved one keeps its look. Only paint that came since switches it
 * on, a part painted in the open group or a painted body added: else the colours just laid on would be gone after Done.
 *
 * Switched off stays off. A group of plain parts starts switched off by itself, though (newPlainGroup), which reads the
 * same: where all its parts have its colour the switch changed nothing yet, so there the paint may switch it on.
 * Not for a group built again after a split or a stretch: the paint of its parts is on new meshes, but it is no new paint.
 */
export function multicolorOfRebuiltGroup(original: WorkplaneShape, parts: readonly WorkplaneShape[]): boolean | undefined {
  const before = typeof original.multicolor === "boolean" ? original.multicolor : undefined;
  if (before === true || original.hole || (original.groupOperation && original.groupOperation !== "group")) return before;
  // Paint of the group's own lies on its one body and would not show with Multicolor on.
  if (original.paint?.length) return before;
  if (before === false && !looksAlikeEitherWay(original)) return before;
  // Told by the paint itself, each old part once: a part taken out of its group and put back has another id.
  const old = (original.groupedShapes ?? []).map(paintText);
  const added = parts.some((part) => {
    if (!showsForeignPaint(part)) return false;
    const known = old.indexOf(paintText(part));
    if (known >= 0) old.splice(known, 1);
    return known < 0;
  });
  return added ? true : before;
}
