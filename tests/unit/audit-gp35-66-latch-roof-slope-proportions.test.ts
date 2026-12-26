import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import {
  resizeAnchorPointForFrame,
  resizeKeepingProportionsFromHeight,
  resizeShapeFromFrameHandle,
  resizeSignsForHandle,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { houseRoofSettings } from "@/lib/houseRoof";
import { latchBox } from "@/lib/latchShape";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeHasNarrow, shapeHasSideDrop, shapeHasSlope } from "@/lib/slopeAlong";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const ALL_ASSETS = [...toolbarShapeAssets, ...libraryShapeAssets];

function makeShape(assetId: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = ALL_ASSETS.find((entry) => entry.id === assetId)!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id: assetId,
    ...overrides,
  } as WorkplaneShape);
}

function dragHandle(
  shape: WorkplaneShape,
  handleKey: string,
  delta: { x?: number; z?: number },
  { shift = false, keepOnSides = true } = {},
) {
  const frame = selectionFrameForShapes([shape], [shape.id])!;
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center.clone()
    .add(frame.xAxis.clone().multiplyScalar((signs.x * frame.width) / 2))
    .add(frame.zAxis.clone().multiplyScalar((signs.z * frame.depth) / 2));
  const target = start.clone()
    .add(frame.xAxis.clone().multiplyScalar(delta.x ?? 0))
    .add(frame.zAxis.clone().multiplyScalar(delta.z ?? 0));
  const transform = {
    startShape: shape,
    items: [{ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() }],
    selectionFrame: frame,
    scaleStartPoint: start,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  const patch = resizeShapeFromFrameHandle(transform, target, handleKey, shift, false, 0, 1000, [], keepOnSides);
  return canonicalizeShape({ ...shape, ...patch } as WorkplaneShape);
}

function dragHeightKeepingProportions(shape: WorkplaneShape, factor: number) {
  const frame = selectionFrameForShapes([shape], [shape.id])!;
  const patches = resizeKeepingProportionsFromHeight(
    [{ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() }],
    frame,
    frame.height * factor,
    false,
    1000,
    1000,
  );
  expect(patches).not.toBeNull();
  return canonicalizeShape({ ...shape, ...patches![0].patch } as WorkplaneShape);
}

describe("Audit gp35-66: latch height, houseRoof pitch, and slope/narrowing under Keep proportions", () => {
  it("does not double-scale latch height on side or Shift+corner handles under Keep proportions", () => {
    const start = makeShape("latch"); // 17.6 x 6.25 x ~25.368
    const expectedWidth = shapeWidth(start) * 1.5;
    const expectedHeight = start.height * 1.5;

    for (const next of [
      dragHandle(start, "right", { x: shapeWidth(start) * 0.5 }),
      dragHandle(start, "near-right", { x: shapeWidth(start) * 0.5, z: shapeDepth(start) * 0.5 }, { shift: true }),
    ]) {
      const box = latchBox(next);
      expect(shapeWidth(next)).toBeCloseTo(expectedWidth, 3);
      expect(next.height).toBeCloseTo(expectedHeight, 3);
      expect(shapeDepth(next)).toBeCloseTo(box.depth, 4);
      expect(next.elevation ?? 0).toBeCloseTo(0, 3);
    }
  });

  it.each([
    ["gable", {}],
    ["gambrel", { houseRoofType: "gambrel" as const }],
  ])("preserves %s houseRoof pitch across proportional handle drags and inspector Keep proportions", (_label, extra) => {
    const start = makeShape("houseRoof", extra);
    const startSettings = houseRoofSettings(start);

    for (const factor of [1.5, 0.5]) {
      const deltaX = shapeWidth(start) * (factor - 1);
      const deltaZ = shapeDepth(start) * (factor - 1);
      for (const next of [
        dragHandle(start, "right", { x: deltaX }),
        dragHandle(start, "near", { z: deltaZ }),
        dragHandle(start, "near-right", { x: deltaX, z: deltaZ }, { shift: true }),
        dragHeightKeepingProportions(start, factor),
        canonicalizeShape({
          ...start,
          ...patchFromInspector(start, { width: shapeWidth(start) * factor }, { resizeAxis: "width" }, true, null),
        }),
      ]) {
        const after = houseRoofSettings(next);
        expect(after.houseRoofPitch).toBeCloseTo(startSettings.houseRoofPitch, 4);
        expect(after.houseRoofLowerPitch).toBeCloseTo(startSettings.houseRoofLowerPitch, 4);
        expect(after.houseRoofOverhang).toBeCloseTo(startSettings.houseRoofOverhang * factor, 4);
        expect(after.houseRoofEdge).toBeCloseTo(startSettings.houseRoofEdge * factor, 4);
      }
    }

    // Control: non-proportional single-axis handle drag still changes pitch and keeps overhang/edge unchanged.
    const free = dragHandle(start, "near", { z: shapeDepth(start) * 0.5 }, { keepOnSides: false });
    const freeSettings = houseRoofSettings(free);
    expect(freeSettings.houseRoofOverhang).toBeCloseTo(startSettings.houseRoofOverhang, 4);
    expect(freeSettings.houseRoofEdge).toBeCloseTo(startSettings.houseRoofEdge, 4);
    expect(freeSettings.houseRoofPitch).toBeLessThan(startSettings.houseRoofPitch - 5);
  });

  it("scales slopeEnd, sideDrop, and narrowEnd proportionally on field and handle Keep proportions", () => {
    const sloped = makeShape("box", {
      width: 40,
      depth: 30,
      height: 20,
      slopeSide: "right",
      slopeEnd: 10,
      sideDrop: 4,
      narrowSide: "back",
      narrowEnd: 20,
    });

    // Inspector field with Keep proportions ON: shrinking 50% must preserve the slope (not collapse slopeEnd=10 to height=10).
    const halfField = canonicalizeShape({
      ...sloped,
      ...patchFromInspector(sloped, { height: 10 }, { resizeAxis: "height" }, true, null),
    });
    expect([shapeWidth(halfField), shapeDepth(halfField), halfField.height]).toEqual([20, 15, 10]);
    expect(halfField.slopeEnd).toBeCloseTo(5, 4);
    expect(halfField.sideDrop).toBeCloseTo(2, 4);
    expect(halfField.narrowEnd).toBeCloseTo(10, 4);
    expect(shapeHasSlope(halfField)).toBe(true);
    expect(shapeHasSideDrop(halfField)).toBe(true);
    expect(shapeHasNarrow(halfField)).toBe(true);

    const doubleField = canonicalizeShape({
      ...sloped,
      ...patchFromInspector(sloped, { width: 80 }, { resizeAxis: "width" }, true, null),
    });
    expect(doubleField.slopeEnd).toBeCloseTo(20, 4);
    expect(doubleField.sideDrop).toBeCloseTo(8, 4);
    expect(doubleField.narrowEnd).toBeCloseTo(40, 4);

    // Viewport handles with Keep proportions ON
    for (const [factor, label] of [[0.5, "half"], [1.5, "1.5x"]] as const) {
      const dx = shapeWidth(sloped) * (factor - 1);
      const dz = shapeDepth(sloped) * (factor - 1);
      for (const next of [
        dragHandle(sloped, "right", { x: dx }),
        dragHandle(sloped, "near", { z: dz }),
        dragHandle(sloped, "near-right", { x: dx, z: dz }, { shift: true }),
        dragHeightKeepingProportions(sloped, factor),
      ]) {
        expect(next.slopeEnd, label).toBeCloseTo(10 * factor, 4);
        expect(next.sideDrop, label).toBeCloseTo(4 * factor, 4);
        expect(next.narrowEnd, label).toBeCloseTo(20 * factor, 4);
        expect(shapeHasSlope(next), label).toBe(true);
      }
    }

    // Control: Keep proportions OFF leaves slopeEnd/narrowEnd unchanged when changing height alone.
    const free = canonicalizeShape({
      ...sloped,
      ...patchFromInspector(sloped, { height: 30 }, { resizeAxis: "height" }, false, null),
    });
    expect(free.slopeEnd).toBeCloseTo(10, 4);
    expect(free.sideDrop).toBeCloseTo(4, 4);
    expect(free.narrowEnd).toBeCloseTo(20, 4);
  });
});
