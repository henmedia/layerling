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
import { quaternionForShape } from "@/lib/editorBooleans";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const KNOB_ASSET = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.kind === "turningKnob")!;

function makeKnob(patch: Partial<WorkplaneShape>): WorkplaneShape {
  return canonicalizeShape({
    ...makeShapeFromAsset(KNOB_ASSET, 0, 0),
    id: "knob-1",
    x: 0,
    z: 0,
    elevation: 12,
    ...patch,
  });
}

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

describe("Audit gp48-13: turningKnob proportional corner handle matches scaleShapesByPercent and typed size", () => {
  it.each(["star", "fluted", "wing", "pointer"] as const)(
    "matches scaleShapesByPercent and typed size for upright %s grip at 0.4x, 0.5x, and 1.5x",
    (grip) => {
      const knob = makeKnob({ turningKnobGrip: grip });
      for (const factor of [0.4, 0.5, 1.5]) {
        const pctRes = scaleShapesByPercent([knob], factor * 100, "each", () => 10_000);
        expect(pctRes.ok).toBe(true);
        if (!pctRes.ok) continue;
        const byPct = canonicalizeShape({ ...knob, ...pctRes.patches[0].patch });
        const byTyped = canonicalizeShape({ ...knob, ...patchFromInspector(knob, { width: shapeWidth(knob) * factor }, { resizeAxis: "width" }, true, null) });
        const byHandle = dragCornerShift(knob, factor);

        expect(shapeWidth(byHandle)).toBeCloseTo(shapeWidth(byPct), 3);
        expect(shapeDepth(byHandle)).toBeCloseTo(shapeDepth(byPct), 3);
        expect(byHandle.height).toBeCloseTo(byPct.height, 3);
        expect(shapeWidth(byHandle)).toBeCloseTo(shapeWidth(byTyped), 3);
        expect(shapeDepth(byHandle)).toBeCloseTo(shapeDepth(byTyped), 3);
        expect(byHandle.height).toBeCloseTo(byTyped.height, 3);
      }
    },
  );

  it.each(["star", "fluted", "wing", "pointer"] as const)(
    "matches scaleShapesByPercent for lying (rotationX=90) %s grip at 0.4x, 0.5x, and 1.5x",
    (grip) => {
      const knob = makeKnob({ turningKnobGrip: grip, rotationX: 90 });
      for (const factor of [0.4, 0.5, 1.5]) {
        const pctRes = scaleShapesByPercent([knob], factor * 100, "each", () => 10_000);
        expect(pctRes.ok).toBe(true);
        if (!pctRes.ok) continue;
        const byPct = canonicalizeShape({ ...knob, ...pctRes.patches[0].patch });
        const byHandle = dragCornerShift(knob, factor);

        expect(shapeWidth(byHandle)).toBeCloseTo(shapeWidth(byPct), 3);
        expect(shapeDepth(byHandle)).toBeCloseTo(shapeDepth(byPct), 3);
        expect(byHandle.height).toBeCloseTo(byPct.height, 3);
      }
    },
  );
});
