import type { WorkplaneShape } from "@/types/layerling";
import { shapeHasShapeDeform } from "@/lib/workplaneShapes";
import { groupIsResized } from "@/lib/editorMeshCore";

/**
 * Whether a group shows each part in its own colour ("Multicolor" in
 * similar tools) instead of one colour for the whole group.
 *
 * A bundle keeps its parts' colours until Multicolor is switched off. Without an explicit choice a
 * group keeps what it always did: parts that stay separate bodies show their
 * own colour, a group that was cut into one mesh shows the group colour.
 */
export function groupShowsPartColors(shape: WorkplaneShape): boolean {
  if (!shape.groupedShapes?.length) return false;
  // A bundle keeps its parts' colours unless Multicolor is switched off for it.
  if (shape.groupOperation === "bundle") return shape.multicolor ?? true;
  // A hull is one body round its parts: there is no part of it to show in its own colour (#863).
  if (shape.groupOperation === "hull" || shape.groupOperation === "blend" || shape.groupOperation === "loft") return false;
  return shape.multicolor ?? !shape.importedMesh;
}

/** Whether paint alone switched a group's Multicolor on; the mark says nothing on a group in one colour. */
export function multicolorIsFromPaint(shape: WorkplaneShape): boolean {
  return shape.multicolor === true && shape.multicolorFromPaint === true;
}

/**
 * The Multicolor choice of a group for the same group built again. Both fields are always there, so a mark the new body
 * brings along does not stay beside a choice made by hand.
 */
export function multicolorChoiceOf(shape: WorkplaneShape): Pick<WorkplaneShape, "multicolor" | "multicolorFromPaint"> {
  return { multicolor: shape.multicolor, multicolorFromPaint: multicolorIsFromPaint(shape) || undefined };
}

/** The Multicolor choice made by hand, with the switch, Shift+M or an assistant. */
export function multicolorByHand(multicolor: boolean): Pick<WorkplaneShape, "multicolor" | "multicolorFromPaint"> {
  return { multicolor, multicolorFromPaint: undefined };
}

/** A plain group of two parts or more that is a solid, not one mesh and not tapered or deformed; its parts are not looked at. */
function isPlainSolidGroup(shape: WorkplaneShape): boolean {
  if (!shape.groupedShapes || shape.groupedShapes.length < 2 || shape.hole || shape.importedMesh) return false;
  if (shape.groupOperation && shape.groupOperation !== "group") return false;
  return !shapeHasShapeDeform(shape);
}

/**
 * Whether a group is drawn as one merged body (display only, the saved group keeps its parts): a plain
 * group of plain, visible, unlocked solids, or of plain groups made of such solids. Bundles, hulls, lofts,
 * holes, imported meshes and a tapered or deformed group, at any depth, keep showing their parts. A group
 * made from now on starts with Multicolor off when this holds (groupStartsInOneColour); a saved one keeps the colours
 * it showed (#1029).
 * A group with groups in it is merged only while it shows one colour. It used to show its parts always, so a box grouped into another group drew its
 * edge across the top it shares with a wedge beside it (Mike G, object grouping bug).
 */
export function groupDisplayMergeable(shape: WorkplaneShape): boolean {
  if (!isPlainSolidGroup(shape)) return false;
  const parts = shape.groupedShapes!;
  // With Multicolor on, the merged body takes its colours from its parts as they are drawn, and a group among them may
  // itself be drawn merged, in white vertex colours: such a group keeps showing its parts (Antigravity, round 1).
  if (groupShowsPartColors(shape) && parts.some((part) => part.groupedShapes?.length)) return false;
  return parts.every((part) => mergeablePart(part));
}

/**
 * Whether a group made from now on starts in one colour: one that is drawn as one body does, and so does one with a
 * group in it that was resized as a whole. Such a group is drawn from its parts, but it is plain solids all the same: left
 * without a choice it counted as Multicolor, and the STEP export then keeps the parts apart (Issue #3163).
 */
export function groupStartsInOneColour(shape: WorkplaneShape): boolean {
  const group = { ...shape, multicolor: false };
  return groupDisplayMergeable(group) || (isPlainSolidGroup(group) && group.groupedShapes!.every((part) => mergeablePart(part, true)));
}

function mergeablePart(part: WorkplaneShape, resizedToo = false): boolean {
  if (part.hidden || part.hole || part.locked || part.importedMesh) return false;
  if (!part.groupedShapes?.length) return true;
  if (part.groupOperation && part.groupOperation !== "group") return false;
  // A group resized after it was made is not opened for the merged body (displayMergeSolids), so the group round it
  // is not merged either (Antigravity).
  if (!resizedToo && groupIsResized(part)) return false;
  return !shapeHasShapeDeform(part) && part.groupedShapes.every((inner) => mergeablePart(inner, resizedToo));
}

/** Whether the "Multicolor" switch applies to this shape at all. */
export function canToggleGroupColors(shape: WorkplaneShape): boolean {
  return Boolean(shape.groupedShapes?.length) && shape.groupOperation !== "hull" && shape.groupOperation !== "blend" && shape.groupOperation !== "loft" && !shape.hole;
}

/**
 * The colour to hand down to the parts when a group or bundle is set to solid or given a colour.
 * Parts of a group keep their own colours, so Multicolor can bring them back after the group
 * was shown in one colour; only a hull, which is one body, takes the colour into its parts.
 */
export function colorForParts(shape: WorkplaneShape, color: string | undefined): string | undefined {
  return shape.groupedShapes?.length && shape.groupOperation !== "hull" && shape.groupOperation !== "blend" && shape.groupOperation !== "loft" ? undefined : color;
}
