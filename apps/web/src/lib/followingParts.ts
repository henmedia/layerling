import { isUChannel, selectionHoldsFollowingLid, withUChannelLidFollowing, withUChannelLidsFollowing } from "@/lib/bentTubeLid";
import { isSlottedBar, selectionHoldsFollowingFill, withProfileBarFillsFollowing } from "@/lib/profileBarFill";
import type { WorkplaneShape } from "@/types/layerling";

/* Parts that follow another body: a U channel's lid (Discussion #2929) and the fill of a slotted bar (Discussion #3039). */

/** Whether a body can have a part that follows it. */
export const hasFollowers = (shape: WorkplaneShape) => isUChannel(shape) || isSlottedBar(shape);
/** Whether a body follows another one, as far as it knows. */
export const isFollower = (shape: WorkplaneShape) => Boolean(shape.bentTubeLid || shape.profileBarFill?.of);

/** The shapes of a step with every such part following its body. The same array when nothing needed to change. */
export const withPartsFollowing = (before: readonly WorkplaneShape[], asked: WorkplaneShape[]) => withProfileBarFillsFollowing(before, withUChannelLidsFollowing(before, asked));

/** The same after one body changed. */
export const withPartsFollowingOne = (before: readonly WorkplaneShape[], asked: WorkplaneShape[], changedId: string) => withProfileBarFillsFollowing(before, withUChannelLidFollowing(asked, changedId));

/** Whether a selection holds a part that its body sets back to its own measure whatever is pulled. */
export const selectionHoldsFollowingPart = (shapesById: ReadonlyMap<string, WorkplaneShape>, selectedIds: readonly string[], withHidden = false) =>
  selectionHoldsFollowingLid(shapesById, selectedIds, withHidden) || selectionHoldsFollowingFill(shapesById, selectedIds, withHidden);
