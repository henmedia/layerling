import { describe, expect, it } from "vitest";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import {
  resizeAnchorPointForFrame,
  resizeShapeFromFrameHandle,
  resizeSignsForHandle,
  type TransformDragItem,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { CAGED_LADDER_KEYS, CAGED_LADDER_LIMITS, cagedLadderSettings } from "@/lib/cagedLadder";
import { quaternionForShape } from "@/lib/editorBooleans";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const LADDER_ASSET = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.kind === "cagedLadder")!;

function dragCornerShift(shape: WorkplaneShape, factor: number): WorkplaneShape {
  const frame = selectionFrameForShapes([shape], [shape.id])!;
  const signs = resizeSignsForHandle("right-near");
  const anchor = resizeAnchorPointForFrame(frame, signs);
  const startPoint = anchor.clone()
    .addScaledVector(frame.xAxis, signs.x * frame.width)
    .addScaledVector(frame.zAxis, signs.z * frame.depth);
  const currentPoint = anchor.clone()
    .addScaledVector(frame.xAxis, signs.x * frame.width * factor)
    .addScaledVector(frame.zAxis, signs.z * frame.depth * factor);
  const item: TransformDragItem = {
    id: shape.id,
    startShape: shape,
    startCenter: shapeCenter(shape),
    startQuaternion: quaternionForShape(shape),
  };
  const transform: TransformDragState = {
    id: shape.id,
    ids: [shape.id],
    kind: "scale",
    handleKey: "right-near",
    rotationAxis: "y",
    pointerId: 1,
    startShape: shape,
    items: [item],
    selectionFrame: frame,
    startScreenAngle: 0,
    startClientX: 0,
    startClientY: 0,
    scalePlaneY: anchor.y,
    scaleSigns: signs,
    scaleAnchorPoint: anchor,
    scaleStartPoint: startPoint,
  };
  const patch = resizeShapeFromFrameHandle(transform, currentPoint, "right-near", true, false, 0, 10_000);
  return canonicalizeShape({ ...shape, ...patch });
}

describe("Audit gp48-13: cagedLadder scales its mm measures on proportional typed size and handle drags", () => {
  it("matches scaleShapesByPercent on typed width with Keep Proportions and Shift corner drag", () => {
    const ladder = canonicalizeShape({ ...makeShapeFromAsset(LADDER_ASSET, 0, 0), id: "lad-1", x: 0, z: 0, elevation: 10 });
    for (const factor of [0.4, 1.5, 2.5]) {
      const pctRes = scaleShapesByPercent([ladder], factor * 100, "each", () => 10_000);
      expect(pctRes.ok).toBe(true);
      if (!pctRes.ok) continue;
      const byPct = canonicalizeShape({ ...ladder, ...pctRes.patches[0].patch });
      const byTyped = canonicalizeShape({ ...ladder, ...patchFromInspector(ladder, { width: shapeWidth(ladder) * factor }, { resizeAxis: "width" }, true, null) });
      const byHandle = dragCornerShift(ladder, factor);

      for (const candidate of [byTyped, byHandle]) {
        expect(shapeWidth(candidate)).toBeCloseTo(shapeWidth(byPct), 3);
        expect(shapeDepth(candidate)).toBeCloseTo(shapeDepth(byPct), 3);
        expect(candidate.height).toBeCloseTo(byPct.height, 3);
        const expectedSettings = cagedLadderSettings(byPct);
        const actualSettings = cagedLadderSettings(candidate);
        for (const key of CAGED_LADDER_KEYS) {
          if (key === "ladderCage" || CAGED_LADDER_LIMITS[key].whole) continue;
          expect(actualSettings[key]).toBeCloseTo(expectedSettings[key] as number, 3);
        }
      }
    }
  });
});
