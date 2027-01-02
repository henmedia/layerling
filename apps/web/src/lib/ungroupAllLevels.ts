import { groupBeforeEdgeTreatments, wasGroupBeforeEdgeTreatments } from "@/lib/edgeTreatmentHistory";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { withReadableAngles } from "@/lib/geometryRotation";
import { groupHeld } from "@/lib/shapeLock";
import { hasSeparableSketchOutlines } from "@/lib/sketchOutlineParts";
import { shapeHasShapeDeform } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function isParametricPartGroup(shape: WorkplaneShape) {
  return Boolean(shape.sbcBoard || shape.fan || shape.stepperMotor || shape.linearRail || shape.linearCarriage || shape.foldingHandle || shape.frenchCleat || shape.drawerCabinet || shape.energyChain || shape.toolInsert || shape.lightLetters || shape.qrCode);
}

/**
 * Whether ungrouping every level takes this part of a group apart too: a plain group that is not locked. A bundle, a
 * hull, an intersection and a loft are bodies of their own and stay whole, as do parametric part-groups and wrapped,
 * deformed or textured groups whose parts would lose that transformation.
 */
function opensFurther(part: WorkplaneShape) {
  if (groupHeld(part) || (part.groupOperation ?? "group") !== "group") return false;
  if (isParametricPartGroup(part) || part.cylinderWrap || part.surfaceTexture || shapeHasShapeDeform(part)) return false;
  return Boolean(part.groupedShapes?.length) || wasGroupBeforeEdgeTreatments(part);
}

/** Whether a group holds groups that ungrouping every level takes apart too; with edge features it looks beneath them. */
export function hasGroupsInside(group: WorkplaneShape): boolean {
  const opened = group.groupedShapes?.length ? group : groupBeforeEdgeTreatments(group);
  if (!opened || isParametricPartGroup(opened)) return false;
  return Boolean(opened.groupedShapes?.some(opensFurther));
}

/**
 * A group without the part that only waits in it: a linear rail or carriage switched to Hole keeps its solid with worked
 * edges hidden among its parts (`editorLinearRail.ts`), and whoever takes the group apart gets none of that.
 */
export function withoutWaitingPart(group: WorkplaneShape): WorkplaneShape {
  if (!(group.linearRail || group.linearCarriage) || !group.groupedShapes?.some((part) => part.hidden)) return group;
  return { ...group, groupedShapes: group.groupedShapes.filter((part) => !part.hidden) };
}

/** The parts of one group where they stand; a group with a fillet or chamfer takes its edge features back first (#514). */
export function ungroupedParts(group: WorkplaneShape): WorkplaneShape[] {
  const opened = group.groupedShapes?.length ? group : groupBeforeEdgeTreatments(group);
  return opened ? restoreGroupedChildren(withoutWaitingPart(opened)).map(withReadableAngles) : [];
}

/** The parts of a group with the groups inside it taken apart as well, down to the last one. */
export function ungroupAllLevels(group: WorkplaneShape): WorkplaneShape[] {
  const opened = group.groupedShapes?.length ? group : groupBeforeEdgeTreatments(group);
  if (opened && isParametricPartGroup(opened)) return ungroupedParts(group);
  return ungroupedParts(group).flatMap((part) => opensFurther(part) ? ungroupAllLevels(part) : [part]);
}

/**
 * Whether Ungroup is enabled for the current selection: at least one group (or treated group),
 * or a single extruded sketch body with several outlines (Discussion #3219), and nothing selected is locked or shape-locked.
 * Callers can pass a precomputed `separatesSketch` flag so outline analysis stays memoized.
 */
export function canUngroupSelection(
  selectedShapes: readonly WorkplaneShape[],
  separatesSketch = selectedShapes.length === 1 && hasSeparableSketchOutlines(selectedShapes[0]),
): boolean {
  if (selectedShapes.some((shape) => shape.locked || groupHeld(shape))) return false;
  const hasGroup = selectedShapes.some((shape) => Boolean(shape.groupedShapes?.length) || wasGroupBeforeEdgeTreatments(shape));
  return hasGroup || separatesSketch;
}
