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

/** The colours of the strokes laid on a body between `before` and `after`: those it has more strokes of than it had. */
function newStrokeColors(before: WorkplaneShape, after: WorkplaneShape): string[] {
  if (before.paint === after.paint || !after.paint?.length) return [];
  const old = (before.paint ?? []).map((stroke) => (stroke.color ? exportColorKey(stroke.color) : null));
  return after.paint.flatMap((stroke) => {
    const color = stroke.color ? exportColorKey(stroke.color) : null;
    if (!color) return [];
    const known = old.indexOf(color);
    if (known < 0) return [color];
    old.splice(known, 1);
    return [];
  });
}

/**
 * The open groups after a step, each with the colours painted on its parts since it was opened (`painted`), for Done to
 * tell new paint from paint a part had. The levels go along with the history, so Undo takes a colour back with its stroke.
 * A part that takes another's place brings no new paint: a half of a painted part, a body cut anew.
 */
export function levelsWithNewPaint<Level extends { childIds: readonly string[]; painted?: readonly string[] }>(levels: Level[], previous: readonly WorkplaneShape[], next: readonly WorkplaneShape[]): Level[] {
  const old = new Map(previous.map((shape) => [shape.id, shape]));
  let changed = false;
  const marked = levels.map((level) => {
    const ids = new Set(level.childIds);
    const colors = next.flatMap((shape) => {
      const before = ids.has(shape.id) ? old.get(shape.id) : undefined;
      return before && before !== shape ? newStrokeColors(before, shape) : [];
    });
    if (!colors.length) return level;
    changed = true;
    return withPaintedColors(level, colors);
  });
  return changed ? marked : levels;
}

/** An open group with more colours painted in it. Done on a group inside it hands on what was painted there. */
export function withPaintedColors<Level extends { painted?: readonly string[] }>(level: Level, colors: readonly string[] | undefined): Level {
  return colors?.length ? { ...level, painted: [...new Set([...(level.painted ?? []), ...colors])] } : level;
}

/** Whether one of these colours shows as paint on a body or a part of it. */
function showsPaintIn(shape: WorkplaneShape, colors: ReadonlySet<string | null>): boolean {
  if (!showsForeignPaint(shape)) return false;
  if (shape.groupedShapes?.length && groupShowsPartColors(shape)) return shape.groupedShapes.some((part) => showsPaintIn(part, colors));
  const own = exportColorKey(shape.color);
  return Boolean(shape.paint?.some((stroke) => stroke.color && exportColorKey(stroke.color) !== own && colors.has(exportColorKey(stroke.color))));
}

/** Whether a group is in one colour whatever the switch says: each part that shows has the group's own colour and no paint. */
function looksAlikeEitherWay(group: WorkplaneShape): boolean {
  const own = exportColorKey(group.color);
  const same = (part: WorkplaneShape): boolean => part.hole || part.hidden || (exportColorKey(part.color) === own && !part.gridfinityLabelColor && !part.paint?.length && (part.groupedShapes ?? []).every(same));
  return (group.groupedShapes ?? []).every(same);
}

/**
 * The Multicolor switch of a group built again from its parts. `painted` are the colours painted on its parts while it was
 * open (Done; none for a split or a stretch, whose parts have their old paint on new meshes): one that shows on a part and
 * is not the colour the group has as a whole switches it on, also where it was switched off, else the paint just laid on
 * would be gone after Done. With nothing painted it stays as it was, on, off or never chosen.
 *
 * Without `painted` (parts added to it or taken out in the object list) a painted body that came in switches it on, as it
 * does in a new group. Switched off stays off then; but a group of plain parts starts switched off by itself
 * (newPlainGroup), which reads the same: where all its parts have its colour the switch changed nothing yet.
 */
export function multicolorOfRebuiltGroup(original: WorkplaneShape, parts: readonly WorkplaneShape[], painted?: readonly string[]): boolean | undefined {
  const before = typeof original.multicolor === "boolean" ? original.multicolor : undefined;
  if (before === true || original.hole || (original.groupOperation && original.groupOperation !== "group")) return before;
  // Paint of the group's own lies on its one body and would be lost with Multicolor on; that of the part stays on the part.
  if (original.paint?.length) return before;
  if (painted) {
    const shown = groupShowsPartColors(original) ? null : exportColorKey(original.color);
    const colors = new Set(painted.filter((color) => color !== shown));
    return parts.some((part) => showsPaintIn(part, colors)) ? true : before;
  }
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
