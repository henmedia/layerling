import { groupDisplayMergeable } from "@/lib/groupColors";
import { isNonSolidShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * What the T key does with a selection (#276): if any part that can be see-through already is,
 * all of them become opaque, otherwise all become see-through. A mixed selection thus goes
 * opaque first and see-through on the next press. Holes are always see-through and locked parts
 * stay as they are, so neither takes part. `null` when nothing in the selection can change.
 */
export function nextSelectionTransparency(shapes: Array<Pick<WorkplaneShape, "hole" | "locked" | "transparent">>): boolean | null {
  const changeable = shapes.filter((shape) => !shape.locked && !shape.hole);
  if (!changeable.length) return null;
  return !changeable.some((shape) => Boolean(shape.transparent));
}

const isShownSolid = (shape: WorkplaneShape) => !shape.hole && !shape.hidden && !isNonSolidShape(shape);

/**
 * Whether a group was switched opaque and shows it: one drawn as one body, and any group or bundle in one colour, which
 * hands it to its parts as it hands them its colour, as with a group in it that was resized (#3163). A bundle or a group
 * with Multicolor on that is drawn by its parts leaves them their own looks.
 */
export function toldOpaque(shape: WorkplaneShape): boolean {
  return shape.transparent === false && !shape.hole && (shape.multicolor === false || groupDisplayMergeable(shape));
}

/** Whether a solid is seen through as it is drawn: by its own setting, or, where a group or bundle draws its parts, because every one of them is. */
function solidSeenThrough(shape: WorkplaneShape): boolean {
  if (shape.transparent) return true;
  // One mesh of its own (a cut, a hull, a loft) or one merged body told to be opaque says itself what it is.
  if (!shape.groupedShapes?.length || shape.importedMesh || shape.groupOperation === "hull" || shape.groupOperation === "blend" || shape.groupOperation === "loft") return false;
  if (toldOpaque(shape)) return false;
  return allSeenThrough(shape.groupedShapes.filter(isShownSolid));
}

const allSeenThrough = (solids: readonly WorkplaneShape[]) => solids.length > 0 && solids.every(solidSeenThrough);

/** Whether a body made of these is see-through: every solid that goes into it is. A hole's own look never counts. */
export function solidsAllSeeThrough(shapes: readonly WorkplaneShape[]): boolean {
  return allSeenThrough(shapes.filter((shape) => !shape.locked && isShownSolid(shape)));
}

/**
 * A body newly made of `sources`, see-through when all their solids are. A group that draws its parts in their own
 * looks is left as it is: they show through it anyway.
 */
export function withSharedSeeThrough(made: WorkplaneShape, sources: readonly WorkplaneShape[]): WorkplaneShape {
  if (made.hole || made.transparent !== undefined) return made;
  const drawnAsOne = Boolean(made.importedMesh) || made.multicolor === false || made.groupOperation === "loft";
  return drawnAsOne && solidsAllSeeThrough(sources) ? { ...made, transparent: true } : made;
}

/**
 * The see-through setting of a group built again from its parts: one it had from its parts follows them, one set on the
 * group itself stays, and so does that of a group saved before it took its parts' look (opaque over see-through parts).
 */
export function rebuiltGroupTransparency(original: WorkplaneShape, rebuilt: WorkplaneShape): boolean | undefined {
  if (original.hole || original.groupOperation === "bundle") return original.transparent;
  const fromParts = solidsAllSeeThrough((original.groupedShapes ?? []).map((part) => ({ ...part, locked: false })));
  // Without a setting it may be seen through all the same, drawn by its parts; one cut body saved opaque is not.
  const seenThrough = original.transparent !== false && solidSeenThrough(original);
  return seenThrough === fromParts ? rebuilt.transparent : original.transparent;
}

/**
 * What switching see-through on or off writes on a body. Off is said outright on a group whose parts are see-through:
 * left out, a group drawn as one body takes their look again (mergedGroupLook) and could not be made opaque.
 */
export function transparencySetting(shape: WorkplaneShape, seeThrough: boolean): boolean | undefined {
  if (seeThrough) return true;
  return shape.groupedShapes?.length && !shape.hole && solidSeenThrough({ ...shape, transparent: undefined }) ? false : undefined;
}
