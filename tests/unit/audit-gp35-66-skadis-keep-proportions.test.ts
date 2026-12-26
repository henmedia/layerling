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
import { scaleShapesByPercent, worldBoxOfShapes } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import {
  OPEN_GRID_FULL,
  OPEN_GRID_LITE,
  openGridIsLite,
  skadisDepthForHolder,
  skadisHolderDepth,
  skadisHookDepth,
} from "@/lib/skadisGeometry";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeSkadis(assetId: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === assetId)!;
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

function applyPercent(shape: WorkplaneShape, percent: number) {
  const result = scaleShapesByPercent([shape], percent, "each", () => 1000);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.reason);
  return canonicalizeShape({ ...shape, ...result.patches[0].patch } as WorkplaneShape);
}

describe("Audit gp35-66: SKADIS cup/bin fixed hooks and openGrid Full/Lite under Keep proportions", () => {
  it("scales SKADIS bin holder depth without stretching its fixed hooks in inspector Keep proportions", () => {
    const bin = makeSkadis("skadisBin"); // 80 x 58.4 x 50 (holder 50, hooks 8.4)
    const hookDepth = skadisHookDepth(bin.skadisClearance);

    const byWidth = canonicalizeShape({
      ...bin,
      ...patchFromInspector(bin, { width: 120 }, { resizeAxis: "width" }, true, null),
    });
    expect(shapeWidth(byWidth)).toBeCloseTo(120, 4);
    expect(skadisHolderDepth(shapeDepth(byWidth), byWidth.skadisClearance)).toBeCloseTo(75, 4);
    expect(shapeDepth(byWidth)).toBeCloseTo(75 + hookDepth, 4);
    expect(byWidth.height).toBeCloseTo(75, 4);
    expect(byWidth.skadisWall).toBe(bin.skadisWall);

    const byHolder = canonicalizeShape({
      ...bin,
      ...patchFromInspector(bin, { depth: skadisDepthForHolder(75, bin.skadisClearance) }, { resizeAxis: "depth" }, true, null),
    });
    expect(shapeWidth(byHolder)).toBeCloseTo(120, 4);
    expect(skadisHolderDepth(shapeDepth(byHolder), byHolder.skadisClearance)).toBeCloseTo(75, 4);
    expect(byHolder.height).toBeCloseTo(75, 4);

    const byHeight = canonicalizeShape({
      ...bin,
      ...patchFromInspector(bin, { height: 75 }, { resizeAxis: "height" }, true, null),
    });
    expect(shapeWidth(byHeight)).toBeCloseTo(120, 4);
    expect(skadisHolderDepth(shapeDepth(byHeight), byHeight.skadisClearance)).toBeCloseTo(75, 4);
    expect(byHeight.height).toBeCloseTo(75, 4);
  });

  it.each([
    ["plain cup", makeSkadis("skadisCup")],
    ["snap-lock cup", makeSkadis("skadisCup", { skadisSnapLock: true })],
  ])("keeps %s round with fixed hooks on all viewport handles under Keep proportions", (_label, cup) => {
    const hookDepth = skadisHookDepth(cup.skadisClearance);
    for (const next of [
      dragHandle(cup, "right", { x: 30 }),
      dragHandle(cup, "near", { z: 30 }),
      dragHandle(cup, "near-right", { x: 30, z: 30 }, { shift: true }),
      dragHeightKeepingProportions(cup, 1.5),
    ]) {
      expect(shapeWidth(next)).toBeCloseTo(90, 4);
      expect(skadisHolderDepth(shapeDepth(next), next.skadisClearance)).toBeCloseTo(90, 4);
      expect(shapeDepth(next)).toBeCloseTo(90 + hookDepth, 4);
      expect(next.height).toBeCloseTo(135, 4);
    }
  });

  it("keeps SKADIS bin holder ratio and fixed hooks on all viewport handles under Keep proportions", () => {
    const bin = makeSkadis("skadisBin"); // 80 x 58.4 x 50 (holder 50)
    const hookDepth = skadisHookDepth(bin.skadisClearance);
    for (const next of [
      dragHandle(bin, "right", { x: 40 }),
      dragHandle(bin, "near", { z: 25 }),
      dragHandle(bin, "near-right", { x: 40, z: 25 }, { shift: true }),
      dragHeightKeepingProportions(bin, 1.5),
    ]) {
      expect(shapeWidth(next)).toBeCloseTo(120, 4);
      expect(skadisHolderDepth(shapeDepth(next), next.skadisClearance)).toBeCloseTo(75, 4);
      expect(shapeDepth(next)).toBeCloseTo(75 + hookDepth, 4);
      expect(next.height).toBeCloseTo(75, 4);
    }
  });

  it("keeps SKADIS cup round and bin hooks fixed under scaleShapesByPercent (MCP scale)", () => {
    const cup = makeSkadis("skadisCup");
    const cupSnap = makeSkadis("skadisCup", { skadisSnapLock: true });
    const bin = makeSkadis("skadisBin");
    const hookDepth = skadisHookDepth(cup.skadisClearance);

    for (const start of [cup, cupSnap]) {
      const grown = applyPercent(start, 150);
      expect(shapeWidth(grown)).toBeCloseTo(90, 4);
      expect(skadisHolderDepth(shapeDepth(grown), grown.skadisClearance)).toBeCloseTo(90, 4);
      expect(shapeDepth(grown)).toBeCloseTo(90 + hookDepth, 4);
      expect(grown.height).toBeCloseTo(135, 4);

      const shrunk = applyPercent(start, 50);
      expect(shapeWidth(shrunk)).toBeCloseTo(30, 4);
      expect(skadisHolderDepth(shapeDepth(shrunk), shrunk.skadisClearance)).toBeCloseTo(30, 4);
      expect(shapeDepth(shrunk)).toBeCloseTo(30 + hookDepth, 4);
      expect(shrunk.height).toBeCloseTo(45, 4);
    }

    const binGrown = applyPercent(bin, 150);
    expect(shapeWidth(binGrown)).toBeCloseTo(120, 4);
    expect(skadisHolderDepth(shapeDepth(binGrown), binGrown.skadisClearance)).toBeCloseTo(75, 4);
    expect(binGrown.height).toBeCloseTo(75, 4);

    const binShrunk = applyPercent(bin, 50);
    expect(shapeWidth(binShrunk)).toBeCloseTo(40, 4);
    expect(skadisHolderDepth(shapeDepth(binShrunk), binShrunk.skadisClearance)).toBeCloseTo(25, 4);
    expect(binShrunk.height).toBeCloseTo(25, 4);

    // Tilted cup stays anchored on the plate after scaling.
    const tilted = makeSkadis("skadisCup", { rotationX: 30 });
    const seated = { ...tilted, elevation: (tilted.elevation ?? 0) - worldBoxOfShapes([tilted]).min.y };
    for (const pct of [50, 150]) {
      const scaled = applyPercent(seated, pct);
      expect(worldBoxOfShapes([scaled]).min.y).toBeCloseTo(0, 2);
      expect(skadisHolderDepth(shapeDepth(scaled), scaled.skadisClearance)).toBeCloseTo(shapeWidth(scaled), 4);
    }
  });

  it("keeps openGrid Full (6.8 mm) and Lite (4.0 mm) thickness unchanged across field, handle, and MCP scaling", () => {
    const full = makeSkadis("skadisOpenGrid"); // 112 x 6.8 x 112
    const lite = makeSkadis("skadisOpenGrid", { width: 56, height: 56, depth: OPEN_GRID_LITE });

    // Field with Keep proportions ON
    const fullField = canonicalizeShape({
      ...full,
      ...patchFromInspector(full, { width: 56 }, { resizeAxis: "width" }, true, null),
    });
    expect([shapeWidth(fullField), shapeDepth(fullField), fullField.height]).toEqual([56, OPEN_GRID_FULL, 56]);
    expect(openGridIsLite("openGrid", shapeDepth(fullField))).toBe(false);

    const liteField = canonicalizeShape({
      ...lite,
      ...patchFromInspector(lite, { width: 112 }, { resizeAxis: "width" }, true, null),
    });
    expect([shapeWidth(liteField), shapeDepth(liteField), liteField.height]).toEqual([112, OPEN_GRID_LITE, 112]);
    expect(openGridIsLite("openGrid", shapeDepth(liteField))).toBe(true);

    // Handles with Keep proportions ON
    for (const next of [
      dragHandle(full, "right", { x: -56 }),
      dragHandle(full, "near-right", { x: -56, z: -3.4 }, { shift: true }),
      dragHeightKeepingProportions(full, 0.5),
    ]) {
      expect([shapeWidth(next), shapeDepth(next), next.height]).toEqual([56, OPEN_GRID_FULL, 56]);
    }
    for (const next of [
      dragHandle(lite, "right", { x: 56 }),
      dragHandle(lite, "near-right", { x: 56, z: 4 }, { shift: true }),
      dragHeightKeepingProportions(lite, 2),
    ]) {
      expect([shapeWidth(next), shapeDepth(next), next.height]).toEqual([112, OPEN_GRID_LITE, 112]);
    }
    // Dragging the fixed thickness (near) handle does not flip Full <-> Lite.
    const fullNear = dragHandle(full, "near", { z: -3.4 });
    expect([shapeWidth(fullNear), shapeDepth(fullNear), fullNear.height]).toEqual([112, OPEN_GRID_FULL, 112]);
    const liteNear = dragHandle(lite, "near", { z: 4 });
    expect([shapeWidth(liteNear), shapeDepth(liteNear), liteNear.height]).toEqual([56, OPEN_GRID_LITE, 56]);

    // MCP scale (scaleShapesByPercent)
    const fullHalf = applyPercent(full, 50);
    expect([shapeWidth(fullHalf), shapeDepth(fullHalf), fullHalf.height]).toEqual([56, OPEN_GRID_FULL, 56]);
    const liteDouble = applyPercent(lite, 200);
    expect([shapeWidth(liteDouble), shapeDepth(liteDouble), liteDouble.height]).toEqual([112, OPEN_GRID_LITE, 112]);
  });

  it("leaves non-proportional single-axis handle drags on SKADIS holders unchanged (control)", () => {
    const bin = makeSkadis("skadisBin"); // 80 x 58.4 x 50
    const pulled = dragHandle(bin, "near", { z: 20 }, { keepOnSides: false });
    expect(shapeWidth(pulled)).toBeCloseTo(80, 4);
    expect(shapeDepth(pulled)).toBeCloseTo(78.4, 4);
    expect(pulled.height).toBeCloseTo(50, 4);
  });
});
