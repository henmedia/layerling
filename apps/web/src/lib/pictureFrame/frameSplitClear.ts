/**
 * Where Split's Fit printer keeps its planes clear of a picture frame's keyhole slots (Discussion #2873). A frame with
 * one hanger has its slot in the middle of the top bar, right where a frame cut in two is cut: the cut face there is the
 * slot's hollow with thin walls beside it, which leaves no room for a dowel, so the top piece had no connector. With two
 * hangers the middle is solid and both pieces had theirs.
 *
 * The plane moves beside the slot, by as far as the connectors reach into the piece and a wall more, where the plate
 * still has room for the longer piece (splitFitPositionsClearOf). Nothing changes for a frame without hangers.
 */

import { shapePlacementOf } from "@/lib/editorMeshCore";
import { PICTURE_FRAME_KEYHOLE } from "@/lib/pictureFrame/frameHangers";
import { pictureFrameKeyholeBoxes } from "@/lib/pictureFrameShape";
import type { SplitFitKeepClear } from "@/lib/splitFit";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * The stretches along X and along the scene's z that Fit printer keeps its planes out of for these shapes: each keyhole
 * slot of a picture frame among them, widened by `reach` (splitFitConnectorReach) and the slot's wall on both sides.
 */
export function pictureFrameSplitKeepClear(shapes: readonly WorkplaneShape[], reach: number): SplitFitKeepClear[] {
  const widen = Math.max(0, reach) + PICTURE_FRAME_KEYHOLE.wall;
  return shapes.flatMap((shape) => {
    if (shape.kind !== "pictureFrame" || !shape.pictureFrame) return [];
    const { place } = shapePlacementOf(shape);
    return pictureFrameKeyholeBoxes(shape).flatMap((box) => {
      const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((bits) => place([
        bits & 1 ? box.max[0] : box.min[0],
        bits & 2 ? box.max[1] : box.min[1],
        bits & 4 ? box.max[2] : box.min[2],
      ]));
      const along = (index: 0 | 2, axis: "x" | "z"): SplitFitKeepClear => ({
        axis,
        min: Math.min(...corners.map((corner) => corner[index])) - widen,
        max: Math.max(...corners.map((corner) => corner[index])) + widen,
      });
      return [along(0, "x"), along(2, "z")];
    });
  });
}
