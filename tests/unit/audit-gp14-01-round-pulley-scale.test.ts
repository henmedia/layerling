import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import {
  patchWithUniformHeightScale,
  resizeAnchorPointForFrame,
  resizeKeepingProportionsFromHeight,
  resizeSelectionFromHandle,
  resizeShapeFromFrameHandle,
  resizeSignsForHandle,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { resizedCopy } from "@/lib/duplicateResize";
import { mcpPulleySizePatch } from "@/lib/mcpShapeSettings";
import { pulleyFromSize, pulleySizedPatch } from "@/lib/pulleyGeometry";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function roundPulley(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "pulley")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, 0, 0),
    id: "round-pulley",
    x: 0,
    z: 0,
    elevation: 0,
    pulleyGroove: "round",
    pulleyDiameter: 24,
    pulleyRopeDiameter: 4,
    ...overrides,
  } as WorkplaneShape);
}

function apply(shape: WorkplaneShape, patch: Partial<WorkplaneShape>) {
  return canonicalizeShape({ ...shape, ...patch } as WorkplaneShape);
}

function cornerDragShift(shape: WorkplaneShape, factor: number, multi: boolean) {
  const frame = selectionFrameForShapes([shape], [shape.id])!;
  const handleKey = "near-right";
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center.clone().add(
    frame.xAxis.clone().multiplyScalar((signs.x * frame.width) / 2)
      .add(frame.zAxis.clone().multiplyScalar((signs.z * frame.depth) / 2)),
  );
  const delta = frame.xAxis.clone().multiplyScalar(signs.x * frame.width * (factor - 1))
    .add(frame.zAxis.clone().multiplyScalar(signs.z * frame.depth * (factor - 1)));
  const transform = {
    startShape: shape,
    items: [{ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() }],
    selectionFrame: frame,
    scaleStartPoint: start,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  const patch = multi
    ? resizeSelectionFromHandle(transform, start.clone().add(delta), handleKey, true, false, 0, 2000)[0].patch
    : resizeShapeFromFrameHandle(transform, start.clone().add(delta), handleKey, true, false, 0, 2000);
  return apply(shape, patch);
}

describe("round rope pulley uniform scaling parity (gp14-01)", () => {
  it("hits exact 2x width and height across all uniform sizing paths", () => {
    const start = roundPulley();
    const targetW = start.width * 2;
    const targetH = start.height * 2;

    const pctRes = scaleShapesByPercent([start], 200, "each", () => 2000);
    if (!pctRes.ok) throw new Error(pctRes.reason);
    const byPercent = apply(start, pctRes.patches[0].patch);
    const byDuplicate = canonicalizeShape(resizedCopy(start, { width: 2, depth: 2, height: 2 }));
    const bySingleHandle = cornerDragShift(start, 2, false);
    const bySelectionHandle = cornerDragShift(start, 2, true);
    const frame = selectionFrameForShapes([start], [start.id])!;
    const heightPatches = resizeKeepingProportionsFromHeight(
      [{ id: start.id, startShape: start, startCenter: shapeCenter(start), startQuaternion: new THREE.Quaternion() }],
      frame,
      frame.height * 2,
      false,
      2000,
      2000,
    )!;
    const byHeightHandle = apply(start, heightPatches[0].patch);
    const byMcp = apply(start, mcpPulleySizePatch(start, { width: targetW, depth: targetW, height: targetH }));
    const byKeptProportions = apply(start, patchWithUniformHeightScale(start, { width: targetW, depth: targetW, size: targetW }, 2, 0, 0));

    for (const scaled of [byPercent, byDuplicate, bySingleHandle, bySelectionHandle, byHeightHandle, byMcp, byKeptProportions]) {
      expect(shapeWidth(scaled)).toBeCloseTo(targetW, 4);
      expect(scaled.height).toBeCloseTo(targetH, 4);
      expect(scaled.pulleyDiameter).toBeCloseTo(byPercent.pulleyDiameter!, 4);
      expect(scaled.pulleyRopeDiameter).toBeCloseTo(byPercent.pulleyRopeDiameter!, 4);
    }
  });

  it("round-trips 2x -> 0.5x and 10 repeated steps up and down with zero drift", () => {
    for (const overrides of [
      {},
      { pulleyFlange: 0 },
      { pulleyFlangeRise: 2.5 },
    ] as const) {
      const start = roundPulley(overrides);
      const up = apply(start, pulleySizedPatch(start, { width: start.width * 2, depth: start.width * 2, height: start.height * 2 }));
      const back = apply(up, pulleySizedPatch(up, { width: up.width * 0.5, depth: up.width * 0.5, height: up.height * 0.5 }));
      expect(back.width).toBeCloseTo(start.width, 6);
      expect(back.height).toBeCloseTo(start.height, 6);
      expect(back.pulleyDiameter).toBeCloseTo(start.pulleyDiameter!, 6);
      expect(back.pulleyRopeDiameter).toBeCloseTo(start.pulleyRopeDiameter!, 6);

      let cur = start;
      for (let i = 0; i < 10; i++) {
        const res = scaleShapesByPercent([cur], 110, "each", () => 2000);
        if (!res.ok) throw new Error(res.reason);
        cur = apply(cur, res.patches[0].patch);
      }
      for (let i = 0; i < 10; i++) {
        const res = scaleShapesByPercent([cur], 100 / 1.1, "each", () => 2000);
        if (!res.ok) throw new Error(res.reason);
        cur = apply(cur, res.patches[0].patch);
      }
      expect(cur.width).toBeCloseTo(start.width, 4);
      expect(cur.height).toBeCloseTo(start.height, 4);
      expect(cur.pulleyDiameter).toBeCloseTo(start.pulleyDiameter!, 4);
      expect(cur.pulleyRopeDiameter).toBeCloseTo(start.pulleyRopeDiameter!, 4);
    }
  });

  it("keeps single-axis width-only and height-only pulleyFromSize behavior unchanged", () => {
    const start = roundPulley();
    const widthOnly = pulleyFromSize(start, { width: 40 });
    expect(widthOnly.pulleyRopeDiameter).toBeUndefined();
    expect(apply(start, widthOnly).width).toBeCloseTo(40, 6);

    const heightOnly = pulleyFromSize(start, { height: 18 });
    expect(heightOnly.pulleyDiameter).toBeUndefined();
    expect(apply(start, heightOnly).height).toBeCloseTo(18, 6);
  });
});
