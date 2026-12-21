/**
 * Where Split's Fit printer keeps its planes clear of a picture frame's keyhole slots (Discussion #2873). A frame with
 * one hanger has its slot in the middle of the top bar, right where a frame cut in two is cut: the cut face there is the
 * slot's hollow with thin walls beside it, which leaves no room for a dowel, so the top piece had no connector. With two
 * hangers the middle is solid and both pieces had theirs.
 *
 * The plane moves beside the slot, by as far as the connectors reach into the piece and a wall more, where the plate
 * still has room for the longer piece (splitFitPositionsClearOf). The knuckles of the hinge between two pictures
 * (Discussion #2883) are kept whole the same way. Nothing changes for a frame without either.
 */

import { shapePlacementOf } from "@/lib/editorMeshCore";
import { PICTURE_FRAME_KEYHOLE } from "@/lib/pictureFrame/frameHangers";
import { PICTURE_FRAME_TURN } from "@/lib/pictureFrame/frameHolders";
import { pictureFrameHingeBoxes, pictureFrameKeyholeBoxes, pictureFrameTurnBoxes } from "@/lib/pictureFrameShape";
import type { SplitFitKeepClear } from "@/lib/splitFit";
import type { AlignAxis, WorkplaneShape } from "@/types/layerling";

/**
 * The stretches along X, Y and Z that Fit printer keeps its planes out of for these shapes: each keyhole slot and
 * turn-button pocket of a printed picture frame among them, widened by `reach` (splitFitConnectorReach) and the wall
 * on both sides. Turn buttons are secondary so a tight plate still clears a keyhole slot first.
 */
export function pictureFrameSplitKeepClear(shapes: readonly WorkplaneShape[], reach: number): SplitFitKeepClear[] {
  const clear = Math.max(0, reach);
  const spansOf = (
    place: (point: readonly [number, number, number]) => [number, number, number],
    box: { min: [number, number, number]; max: [number, number, number] },
    widen: number,
    secondary: boolean,
  ): SplitFitKeepClear[] => {
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((bits) => place([
      bits & 1 ? box.max[0] : box.min[0],
      bits & 2 ? box.max[1] : box.min[1],
      bits & 4 ? box.max[2] : box.min[2],
    ]));
    const along = (index: 0 | 1 | 2, axis: AlignAxis): SplitFitKeepClear => ({
      axis,
      min: Math.min(...corners.map((corner) => corner[index])) - widen,
      max: Math.max(...corners.map((corner) => corner[index])) + widen,
      ...(secondary ? { secondary: true } : {}),
    });
    return [along(0, "x"), along(1, "y"), along(2, "z")];
  };
  return shapes.flatMap((shape) => {
    if (shape.hole || shape.kind !== "pictureFrame" || !shape.pictureFrame) return [];
    const { place } = shapePlacementOf(shape);
    return [
      ...pictureFrameKeyholeBoxes(shape).flatMap((box) => spansOf(place, box, clear + PICTURE_FRAME_KEYHOLE.wall, false)),
      ...pictureFrameHingeBoxes(shape).flatMap((box) => spansOf(place, box, clear, false)),
      ...pictureFrameTurnBoxes(shape).flatMap((box) => spansOf(place, box, clear + PICTURE_FRAME_TURN.wall, true)),
    ];
  });
}
