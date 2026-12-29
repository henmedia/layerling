import { isUChannel, selectionHoldsFollowingLid, withUChannelLidFollowing, withUChannelLidsFollowing } from "@/lib/bentTubeLid";
import { isSlottedBar, selectionHoldsFollowingFill, withProfileBarFillsFollowing } from "@/lib/profileBarFill";
import { withLinearRailsFollowing, withRailDragged } from "@/lib/editorLinearRail";
import type { WorkplaneShape } from "@/types/layerling";

/* Parts that follow another body: a U channel's lid (Discussion #2929), the fill of a slotted bar (Discussion #3039) and a linear rail's carriages. */

/** Whether a body can have a part that follows it. */
export const hasFollowers = (shape: WorkplaneShape) => isUChannel(shape) || isSlottedBar(shape) || Boolean(shape.linearRail);
/** Whether a body follows another one, as far as it knows. */
export const isFollower = (shape: WorkplaneShape) => Boolean(shape.bentTubeLid || shape.profileBarFill?.of || shape.linearRail || shape.linearCarriage);

/** The shapes of a step with every such part following its body. The same array when nothing needed to change. */
export const withPartsFollowing = (before: readonly WorkplaneShape[], asked: WorkplaneShape[]) => withLinearRailsFollowing(before, withProfileBarFillsFollowing(before, withUChannelLidsFollowing(before, asked)));

/** The same after one body changed; in the middle of a drag, `start` is what there was when it began. */
export const withPartsFollowingOne = (before: readonly WorkplaneShape[], asked: WorkplaneShape[], changedId: string, start: readonly WorkplaneShape[] | null = null) => {
  const rails = withRailDragged(start, before, withProfileBarFillsFollowing(before, withUChannelLidFollowing(asked, changedId)), changedId);
  return withLinearRailsFollowing(rails.before, rails.asked, changedId);
};

/** Whether a selection holds a part that its body sets back to its own measure whatever is pulled. */
export const selectionHoldsFollowingPart = (shapesById: ReadonlyMap<string, WorkplaneShape>, selectedIds: readonly string[], withHidden = false) =>
  selectionHoldsFollowingLid(shapesById, selectedIds, withHidden) || selectionHoldsFollowingFill(shapesById, selectedIds, withHidden);
