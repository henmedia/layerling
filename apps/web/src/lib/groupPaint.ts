import { twistedFaceSources } from "@/lib/editorMeshCore";
import { exportColorKey } from "@/lib/exportColors";
import { groupShowsPartColors, multicolorIsFromPaint } from "@/lib/groupColors";
import { canPaintShape } from "@/lib/paint";
import { paintedBodyMesh } from "@/lib/paintMesh";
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
  let bandCount: number | null | undefined;
  const bands = () => (bandCount === undefined ? (bandCount = twistedFaceSources(shape)?.length ?? null) : bandCount);
  return shape.paint.some((stroke) => Boolean(stroke.color)
    && exportColorKey(stroke.color) !== own
    && (stroke.mode !== "faces" || !shape.importedMesh || stroke.faceCount === shape.importedMesh.triangleCount || stroke.faceCount === bands()));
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

/**
 * A colour painted on a part of an open group since it was opened: `before` is how many strokes of it the part has that
 * are older. More of them than that are new paint. Counted, as an edit moves the strokes and gives them other places.
 */
export type NewPartPaint = { id: string; color: string; before: number };
type LevelWithPaint = { childIds: readonly string[]; painted?: readonly NewPartPaint[] };

/** How many strokes of a colour a body has, those of the bodies in it among them. */
function strokesOf(shape: WorkplaneShape, color: string): number {
  return ownStrokesOf(shape, color) + (shape.groupedShapes ?? []).reduce((sum, part) => sum + strokesOf(part, color), 0);
}
const ownStrokesOf = (shape: WorkplaneShape, color: string) => (shape.paint ?? []).filter((stroke) => stroke.color && exportColorKey(stroke.color) === color).length;

/**
 * The open groups after a step, each with what was painted on its parts since it was opened (`painted`), for Done to tell
 * new paint from paint a part had. The levels go along with the history, so Undo takes a colour back with its stroke. A
 * part that takes another's place, a half of it or a body cut anew, has the new paint of that one and no other.
 */
export function levelsWithNewPaint<Level extends LevelWithPaint>(levels: Level[], previous: readonly WorkplaneShape[], next: readonly WorkplaneShape[]): Level[] {
  const [old, now] = [previous, next].map((shapes) => new Map(shapes.map((shape) => [shape.id, shape])));
  let changed = false;
  const marked = levels.map((level) => {
    let painted = level.painted ?? [];
    const gone = painted.filter(({ id, color, before }) => !now.has(id) && old.has(id) && strokesOf(old.get(id)!, color) > before);
    for (const id of level.childIds) {
      const [was, is] = [old.get(id), now.get(id)];
      if (!is || was === is) continue;
      if (!was) {
        const taken = [...new Set(gone.map(({ color }) => color))].filter((color) => strokesOf(is, color) > 0 && !painted.some((entry) => entry.id === id && entry.color === color));
        if (taken.length) painted = [...painted, ...taken.map((color) => ({ id, color, before: 0 }))];
        continue;
      }
      if (was.paint === is.paint) continue;
      const colors = new Set([...(was.paint ?? []), ...(is.paint ?? [])].flatMap((stroke) => (stroke.color ? exportColorKey(stroke.color) ?? [] : [])));
      for (const color of colors) {
        const known = painted.find((entry) => entry.id === id && entry.color === color);
        const count = strokesOf(is, color);
        const more = ownStrokesOf(is, color) > ownStrokesOf(was, color);
        if (!known && !more) continue;
        let before = known?.before ?? strokesOf(was, color);
        // Fewer strokes and still some: an edit made one of several (a stretch), and the new one is in it.
        if (!more) before = Math.min(before, strokesOf(was, color) > before && count > 0 ? count - 1 : count);
        if (before === known?.before) continue;
        painted = [...painted.filter((entry) => entry !== known), { id, color, before }];
      }
    }
    if (painted === level.painted || (!painted.length && !level.painted)) return level;
    changed = true;
    return { ...level, painted };
  });
  return changed ? marked : levels;
}

/**
 * The level round a group that was closed, with what was painted in that one: `body` is the group built again from `parts`,
 * or the one part left of it, `painted` what its own level had noted.
 */
export function withPaintOfClosedGroup<Level extends LevelWithPaint>(level: Level, groupId: string, body: WorkplaneShape, parts: readonly WorkplaneShape[], painted: readonly NewPartPaint[] = []): Level {
  const earlier = (level.painted ?? []).filter(({ id }) => id === groupId);
  const colors = new Set([...earlier, ...painted].map(({ color }) => color));
  if (!colors.size) return level;
  const noted = [...colors].flatMap((color) => {
    const fresh = parts.reduce((sum, part) => {
      const entry = painted.find(({ id, color: other }) => id === part.id && other === color);
      return sum + (entry ? Math.max(0, strokesOf(part, color) - entry.before) : 0);
    }, 0);
    const before = Math.min(earlier.find((entry) => entry.color === color)?.before ?? Infinity, Math.max(0, strokesOf(body, color) - fresh));
    return strokesOf(body, color) > before ? [{ id: body.id, color, before }] : [];
  });
  return { ...level, painted: [...(level.painted ?? []).filter(({ id }) => id !== groupId && id !== body.id), ...noted] };
}

/** Whether a group is painted as one body and that paint shows. */
function showsOwnPaint(group: WorkplaneShape): boolean {
  const seen = { ...group, hidden: false };
  return !groupShowsPartColors(seen) && showsForeignPaint(seen) && paintShows(seen, () => true);
}

/** Whether paint of the body's own shows in a colour `asked` for: not where the eraser or another colour took all of it. */
function paintShows(shape: WorkplaneShape, asked: (color: string | null) => boolean): boolean {
  const own = exportColorKey(shape.color);
  const shows = (color: string | null | undefined) => Boolean(color) && exportColorKey(color!) !== own && asked(exportColorKey(color!));
  if (!shape.paint?.some((stroke) => shows(stroke.color))) return false;
  const painted = paintedBodyMesh(shape);
  return !painted || painted.colors.some(shows);
}

/** Whether one of these colours shows as paint on a body or a part of it. */
function showsPaintIn(shape: WorkplaneShape, colors: ReadonlySet<string | null>): boolean {
  if (!showsForeignPaint(shape)) return false;
  if (shape.groupedShapes?.length && groupShowsPartColors(shape)) return shape.groupedShapes.some((part) => showsPaintIn(part, colors));
  return paintShows(shape, (color) => colors.has(color));
}

/** Whether a group is in one colour whatever the switch says: each part that shows has the group's own colour and no paint. */
function looksAlikeEitherWay(group: WorkplaneShape): boolean {
  const own = exportColorKey(group.color);
  const same = (part: WorkplaneShape): boolean => part.hole || part.hidden || (exportColorKey(part.color) === own && !part.gridfinityLabelColor && !part.paint?.length && (part.groupedShapes ?? []).every(same));
  return (group.groupedShapes ?? []).every(same);
}

/**
 * The Multicolor switch of a group built again from its parts. `painted` is what was painted on its parts while it was open
 * (Done; nothing for a split or a stretch, whose parts have their old paint on new meshes): a colour still on that part
 * and showing, and not the colour the group has as a whole, switches it on, also where it was switched off, else the
 * paint just laid on would be gone after Done. With nothing painted it stays as it was, on, off or never chosen.
 *
 * Without `painted` (parts added to it or taken out in the object list) a painted body that came in switches it on, as it
 * does in a new group. Switched off stays off then; but a group of plain parts starts switched off by itself
 * (newPlainGroup), which reads the same: where all its parts have its colour the switch changed nothing yet.
 */
export function multicolorOfRebuiltGroup(original: WorkplaneShape, parts: readonly WorkplaneShape[], painted?: readonly NewPartPaint[]): boolean | undefined {
  const before = typeof original.multicolor === "boolean" ? original.multicolor : undefined;
  if (before === true || original.hole || (original.groupOperation && original.groupOperation !== "group")) return before;
  // Paint of the group's own lies on its one body and would be lost with Multicolor on; that of the part stays on the part.
  if (showsOwnPaint(original)) return before;
  if (painted) {
    const shown = groupShowsPartColors(original) ? null : exportColorKey(original.color);
    return parts.some((part) => showsPaintIn(part, new Set(painted
      .filter(({ id, color, before: older }) => id === part.id && color !== shown && strokesOf(part, color) > older)
      .map(({ color }) => color)))) ? true : before;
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

/**
 * Whether paint alone has the group built again in Multicolor, `multicolor` being what multicolorOfRebuiltGroup said:
 * a group that showed its parts' colours, also one saved without the choice, does so for the reason it had, and one in
 * one colour was switched on by the paint.
 */
export function rebuiltMulticolorIsFromPaint(original: WorkplaneShape, multicolor: boolean | undefined): boolean {
  return multicolor === true && (!groupShowsPartColors(original) || multicolorIsFromPaint(original));
}
