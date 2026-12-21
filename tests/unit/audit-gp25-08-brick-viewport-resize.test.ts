import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  builtDraft,
  cornerKeepsBothSides,
  heightPatchesKeepingCenter,
  heightResizeLandedFaceY,
  patchWithResizeAnchor,
  resizeAnchorPointForFrame,
  resizeKeepingProportionsFromHeight,
  resizeShapeAlongFrameNormal,
  resizeShapeFromFrameHandle,
  resizeSignsForHandle,
  selectionWorldYBounds,
  turnedLengthKeepingBottom,
  type TransformDragItem,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { quaternionForShape, shapeCenter } from "@/components/workplane/ViewportOverlays";
import { brickNaturalSize, brickSettings } from "@/lib/brick";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { pulleySizedPatch } from "@/lib/pulleyGeometry";
import { worldBoxOfShapes } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeAsset(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.id === id)!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id: `${id}-1`,
    x: 0,
    z: 0,
    elevation: 0,
    ...overrides,
  } as WorkplaneShape);
}

function dragItem(shape: WorkplaneShape): TransformDragItem {
  return {
    id: shape.id,
    startShape: shape,
    startCenter: shapeCenter(shape),
    startQuaternion: quaternionForShape(shape),
  };
}

function worldBounds(shape: WorkplaneShape) {
  const box = worldBoxOfShapes([shape]);
  return {
    minX: box.min.x,
    maxX: box.max.x,
    minY: box.min.y,
    maxY: box.max.y,
    minZ: box.min.z,
    maxZ: box.max.z,
  };
}

function unstretched(shape: WorkplaneShape) {
  const own = brickNaturalSize(shape);
  expect(shapeWidth(shape)).toBeCloseTo(own.width, 6);
  expect(shapeDepth(shape)).toBeCloseTo(own.depth, 6);
  expect(shape.height).toBeCloseTo(own.height, 6);
  const s = brickSettings(shape);
  expect(Number.isInteger(s.brickLength) && Number.isInteger(s.brickWidth) && Number.isInteger(s.brickPlates)).toBe(true);
}

function pullHandle(
  shape: WorkplaneShape,
  handleKey: string,
  by: THREE.Vector3,
  options: { shiftKey?: boolean; altKey?: boolean; keepOnSides?: boolean; step?: number } = {},
) {
  const wp = horizontalPlacementWorkplane();
  const frame = selectionFrameForShapes([shape], [shape.id], wp)!;
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center
    .clone()
    .addScaledVector(frame.xAxis, (signs.x * frame.width) / 2)
    .addScaledVector(frame.zAxis, (signs.z * frame.depth) / 2);
  const transform = {
    startShape: shape,
    items: [dragItem(shape)],
    selectionFrame: frame,
    scaleStartPoint: start,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  const patch = resizeShapeFromFrameHandle(
    transform,
    start.clone().add(by),
    handleKey,
    options.shiftKey ?? false,
    options.altKey ?? false,
    options.step ?? 0,
    1000,
    [],
    options.keepOnSides ?? false,
  );
  return canonicalizeShape({ ...shape, ...patch } as WorkplaneShape);
}

describe("Audit gp25-08: brick viewport handle resize, orientation, Keep proportions, and typed anchoring", () => {
  it("holds a brick on its original side until negative height reaches least plate height (GP24-03 flip rule)", () => {
    const wp = horizontalPlacementWorkplane();
    const brick = makeAsset("brick"); // 3 plates + studs = 11.4, least 1 plate + studs = 5.0
    const least = brickNaturalSize({ ...brick, brickPlates: 1 }).height;
    const frame = selectionFrameForShapes([brick], [brick.id], wp)!;

    for (const stay of [-0.5, -(least - 0.5)]) {
      const top = canonicalizeShape({ ...brick, ...resizeShapeAlongFrameNormal(brick, frame, stay, false) });
      unstretched(top);
      expect(worldBounds(top).minY, `top @ ${stay}`).toBeCloseTo(0, 3);
      expect(worldBounds(top).maxY, `top @ ${stay}`).toBeCloseTo(least, 3);

      const bottom = canonicalizeShape({ ...brick, ...resizeShapeAlongFrameNormal(brick, frame, stay, true) });
      unstretched(bottom);
      expect(worldBounds(bottom).maxY, `bottom @ ${stay}`).toBeCloseTo(brick.height, 3);
      expect(worldBounds(bottom).minY, `bottom @ ${stay}`).toBeCloseTo(brick.height - least, 3);
    }

    const flippedTop = canonicalizeShape({ ...brick, ...resizeShapeAlongFrameNormal(brick, frame, -least, false) });
    unstretched(flippedTop);
    expect(worldBounds(flippedTop).maxY).toBeCloseTo(0, 3);
    expect(worldBounds(flippedTop).minY).toBeCloseTo(-least, 3);

    const flippedBottom = canonicalizeShape({ ...brick, ...resizeShapeAlongFrameNormal(brick, frame, -least, true) });
    unstretched(flippedBottom);
    expect(worldBounds(flippedBottom).minY).toBeCloseTo(brick.height, 3);
    expect(worldBounds(flippedBottom).maxY).toBeCloseTo(brick.height + least, 3);
  });

  it("scales a brick proportionally in multi-selection height drags with a 150 mm box", () => {
    const wp = horizontalPlacementWorkplane();
    const brick = makeAsset("brick"); // 3 plates = 11.4
    const tallBox = makeAsset("box", { id: "tall-box", x: 120, height: 150, elevation: 0 });
    const frame = selectionFrameForShapes([brick, tallBox], [brick.id, tallBox.id], wp)!;
    expect(frame.height).toBeCloseTo(150, 3);

    // Dragging selection height UP from 150 to 200 (1.333x) must grow brick to 4 plates (14.6 mm), not shrink it!
    const grown = canonicalizeShape({ ...brick, ...resizeShapeAlongFrameNormal(brick, frame, 200, false) });
    unstretched(grown);
    expect(grown.brickPlates).toBe(4);
    expect(worldBounds(grown).minY).toBeCloseTo(0, 3);

    // Dragging selection height DOWN from 150 to 60 (0.4x) shrinks brick to 1 plate (5.0 mm) anchored at y = 0.
    const shrunk = canonicalizeShape({ ...brick, ...resizeShapeAlongFrameNormal(brick, frame, 60, false) });
    unstretched(shrunk);
    expect(shrunk.brickPlates).toBe(1);
    expect(worldBounds(shrunk).minY).toBeCloseTo(0, 3);

    // Landed face matches actual canonicalized top of the brick.
    const landed = heightResizeLandedFaceY([dragItem(brick)], [{ id: brick.id, patch: resizeShapeAlongFrameNormal(brick, frame, 200, false) }], 200, false);
    expect(landed).toBeCloseTo(brickNaturalSize({ ...brick, brickPlates: 4 }).height, 4);
  });

  it("anchors upside-down, lying, and tilted bricks cleanly on height handle drags", () => {
    const wp = horizontalPlacementWorkplane();
    const base = makeAsset("brick"); // 31.8 x 15.8 x 11.4

    // Upside-down (rotationX: 180): y = 0..11.4.
    const upsideDown = canonicalizeShape({ ...base, rotationX: 180, elevation: 0 });
    const udFrame = selectionFrameForShapes([upsideDown], [upsideDown.id], wp)!;
    const udTop = canonicalizeShape({ ...upsideDown, ...resizeShapeAlongFrameNormal(upsideDown, udFrame, 20, false) });
    unstretched(udTop);
    expect(udTop.brickPlates).toBe(6);
    expect(worldBounds(udTop).maxY).toBeCloseTo(11.4, 3);

    const udBottom = canonicalizeShape({ ...upsideDown, ...resizeShapeAlongFrameNormal(upsideDown, udFrame, 20, true) });
    unstretched(udBottom);
    expect(udBottom.brickPlates).toBe(6);
    expect(worldBounds(udBottom).minY).toBeCloseTo(0, 3);

    // Lying on side (rotationX: 90): own depth (15.8) runs vertically, y = 0..15.8.
    const lyingX = canonicalizeShape({ ...base, rotationX: 90, elevation: (shapeDepth(base) - base.height) / 2 });
    expect(worldBounds(lyingX).minY).toBeCloseTo(0, 3);
    const lxFrame = selectionFrameForShapes([lyingX], [lyingX.id], wp)!;
    const lxTop = canonicalizeShape({ ...lyingX, ...resizeShapeAlongFrameNormal(lyingX, lxFrame, 25, false) });
    unstretched(lxTop);
    expect(lxTop.brickWidth).toBe(3);
    expect(worldBounds(lxTop).minY).toBeCloseTo(0, 3);

    const lxBottom = canonicalizeShape({ ...lyingX, ...resizeShapeAlongFrameNormal(lyingX, lxFrame, 25, true) });
    unstretched(lxBottom);
    expect(lxBottom.brickWidth).toBe(3);
    expect(worldBounds(lxBottom).maxY).toBeCloseTo(shapeDepth(base), 3);

    // Lying on end (rotationZ: 90): own width (31.8) runs vertically, y = 0..31.8.
    const lyingZ = canonicalizeShape({ ...base, rotationZ: 90, elevation: (shapeWidth(base) - base.height) / 2 });
    const lzFrame = selectionFrameForShapes([lyingZ], [lyingZ.id], wp)!;
    const lzTop = canonicalizeShape({ ...lyingZ, ...resizeShapeAlongFrameNormal(lyingZ, lzFrame, 41, false) });
    unstretched(lzTop);
    expect(lzTop.brickLength).toBe(5);
    expect(worldBounds(lzTop).minY).toBeCloseTo(0, 3);

    // Tilted 45 deg: base stays pinned on height drag.
    const tilted = canonicalizeShape({ ...base, rotationX: 45, elevation: 10 });
    const tFrame = selectionFrameForShapes([tilted], [tilted.id], wp)!;
    const tBaseBefore = tFrame.center.clone().addScaledVector(tFrame.yAxis, tFrame.min.y);
    const tAfter = canonicalizeShape({ ...tilted, ...resizeShapeAlongFrameNormal(tilted, tFrame, 20, false) });
    unstretched(tAfter);
    expect(tAfter.brickPlates).toBe(6);
    const tAfterFrame = selectionFrameForShapes([tAfter], [tAfter.id], wp)!;
    const tBaseAfter = tAfterFrame.center.clone().addScaledVector(tAfterFrame.yAxis, tAfterFrame.min.y);
    expect(tBaseAfter.distanceTo(tBaseBefore)).toBeLessThan(1e-3);
  });

  it("handles Keep proportions on side handles, Shift+corner deadband, fixed axes, lying bricks, and Plate 2+", () => {
    const brick = makeAsset("brick"); // 4x2x3: 31.8 x 15.8 x 11.4
    const leftBefore = worldBounds(brick).minX;

    // Side handle with Keep proportions ON grows depth and height alongside width, keeping left edge fixed.
    const sideKept = pullHandle(brick, "right", new THREE.Vector3(16, 0, 0), { keepOnSides: true });
    unstretched(sideKept);
    expect(sideKept.brickLength).toBe(6);
    expect(sideKept.brickWidth).toBe(3);
    expect(sideKept.brickPlates).toBe(5);
    expect(worldBounds(sideKept).minX).toBeCloseTo(leftBefore, 3);

    // Tall brick dragged +2 mm with Shift+corner: width/depth stay 4x2 so height must not jump to 13 plates.
    const tall = makeAsset("brick", { brickPlates: 12, ...brickNaturalSize({ brickPlates: 12 }) });
    const smallShift = pullHandle(tall, "near-right", new THREE.Vector3(2, 0, 1), { shiftKey: true });
    unstretched(smallShift);
    expect(smallShift.brickLength).toBe(4);
    expect(smallShift.brickWidth).toBe(2);
    expect(smallShift.brickPlates).toBe(12);

    // Pin has fixed width/depth (6x6 collar): Shift+corner must not grow its height.
    const pin = makeAsset("brick-pin");
    const pinShift = pullHandle(pin, "near-right", new THREE.Vector3(10, 0, 10), { shiftKey: true });
    unstretched(pinShift);
    expect(pinShift.brickLength).toBe(2);

    // Axle has fixed depth (4.8 mm): dragging near handle past far edge must not flip/teleport the axle.
    const axle = makeAsset("brick-axle");
    const axlePulled = pullHandle(axle, "near", new THREE.Vector3(0, 0, -8));
    unstretched(axlePulled);
    expect(axlePulled.z).toBeCloseTo(0, 3);

    // Lying brick (rotationX: 90): small pull within same stud count must not slide the brick.
    const lying = canonicalizeShape({ ...brick, rotationX: 90, elevation: (shapeDepth(brick) - brick.height) / 2 });
    const lyingBefore = worldBounds(lying);
    const lyingNudge = pullHandle(lying, "right", new THREE.Vector3(2, 0, 0));
    unstretched(lyingNudge);
    expect(lyingNudge.brickLength).toBe(4);
    expect(worldBounds(lyingNudge).minX).toBeCloseTo(lyingBefore.minX, 3);
    expect(worldBounds(lyingNudge).maxX).toBeCloseTo(lyingBefore.maxX, 3);

    const lyingGrowX = pullHandle(lying, "right", new THREE.Vector3(9, 0, 0));
    unstretched(lyingGrowX);
    expect(lyingGrowX.brickLength).toBe(5);
    expect(worldBounds(lyingGrowX).minX).toBeCloseTo(lyingBefore.minX, 3);

    const lyingGrowZ = pullHandle(lying, "near", new THREE.Vector3(0, 0, 4));
    unstretched(lyingGrowZ);
    expect(lyingGrowZ.brickPlates).toBe(4);
    expect(worldBounds(lyingGrowZ).minZ).toBeCloseTo(lyingBefore.minZ, 3);

    // Plate 2+ (x = 280): side drag, Alt symmetric, and Alt height drag stay anchored cleanly.
    const plate2 = makeAsset("brick", { x: 280, z: 20, elevation: 0 });
    const p2Left = worldBounds(plate2).minX;
    const p2Side = pullHandle(plate2, "right", new THREE.Vector3(9, 0, 0));
    unstretched(p2Side);
    expect(p2Side.brickLength).toBe(5);
    expect(worldBounds(p2Side).minX).toBeCloseTo(p2Left, 3);

    const p2Alt = pullHandle(plate2, "right", new THREE.Vector3(8, 0, 0), { altKey: true });
    unstretched(p2Alt);
    expect(p2Alt.x).toBeCloseTo(280, 3);

    const p2Frame = selectionFrameForShapes([plate2], [plate2.id], horizontalPlacementWorkplane())!;
    const p2AltHeight = heightPatchesKeepingCenter(
      [dragItem(plate2)],
      p2Frame,
      [{ id: plate2.id, patch: resizeShapeAlongFrameNormal(plate2, p2Frame, 20, false) }],
      horizontalPlacementWorkplane(),
    );
    const p2Tall = canonicalizeShape({ ...plate2, ...p2AltHeight[0].patch });
    unstretched(p2Tall);
    expect((worldBounds(p2Tall).minY + worldBounds(p2Tall).maxY) / 2).toBeCloseTo(selectionWorldYBounds(p2Frame).height / 2, 3);
  });

  it("anchors bottom drags and negative flips cleanly in resizeKeepingProportionsFromHeight", () => {
    const wp = horizontalPlacementWorkplane();
    const brick = makeAsset("brick"); // 4x2x3: 31.8 x 15.8 x 11.4, y = 0..11.4
    const frame = selectionFrameForShapes([brick], [brick.id], wp)!;

    // Bottom handle pulled to 15 mm: top face must stay at 11.4.
    const bottomGrown = resizeKeepingProportionsFromHeight([dragItem(brick)], frame, 15, true, 180, 260)!;
    const afterBottom = canonicalizeShape({ ...brick, ...bottomGrown[0].patch });
    unstretched(afterBottom);
    expect(worldBounds(afterBottom).maxY).toBeCloseTo(11.4, 3);

    // Bottom handle dragged below least size (1 mm): must stop cleanly with top face still at 11.4.
    const bottomSmall = resizeKeepingProportionsFromHeight([dragItem(brick)], frame, 1, true, 180, 260)!;
    const afterSmall = canonicalizeShape({ ...brick, ...bottomSmall[0].patch });
    unstretched(afterSmall);
    expect(worldBounds(afterSmall).maxY).toBeCloseTo(11.4, 3);

    // Top handle dragged slightly past bottom (-1 mm, below least height): must stay on original side (minY === 0).
    const topStay = resizeKeepingProportionsFromHeight([dragItem(brick)], frame, -1, false, 180, 260)!;
    const afterStay = canonicalizeShape({ ...brick, ...topStay[0].patch });
    unstretched(afterStay);
    expect(worldBounds(afterStay).minY).toBeCloseTo(0, 3);

    // Top handle dragged well past bottom (-15 mm): flips cleanly with top face sitting at y = 0.
    const topFlip = resizeKeepingProportionsFromHeight([dragItem(brick)], frame, -15, false, 180, 260)!;
    const afterFlip = canonicalizeShape({ ...brick, ...topFlip[0].patch });
    unstretched(afterFlip);
    expect(worldBounds(afterFlip).maxY).toBeCloseTo(0, 3);

    // Upside-down brick (rotationX: 180, y = 0..11.4): anchor at top (11.4) stays pinned on resizingFromBottom=false.
    const upsideDown = canonicalizeShape({ ...brick, rotationX: 180, elevation: 0 });
    const udFrame = selectionFrameForShapes([upsideDown], [upsideDown.id], wp)!;
    const udKept = resizeKeepingProportionsFromHeight([dragItem(upsideDown)], udFrame, 15, false, 180, 260)!;
    const afterUd = canonicalizeShape({ ...upsideDown, ...udKept[0].patch });
    unstretched(afterUd);
    expect(worldBounds(afterUd).maxY).toBeCloseTo(11.4, 3);
  });

  it("keeps the fixed edge on typed sizes (patchWithResizeAnchor, builtDraft, turnedLengthKeepingBottom) and reports cornerKeepsBothSides false", () => {
    const brick = makeAsset("brick"); // 31.8 x 15.8 x 11.4, left at -15.9, top at 11.4
    expect(builtDraft(brick, { height: 20 }).height).toBeCloseTo(6 * 3.2 + 1.8, 6);
    expect(cornerKeepsBothSides(brick)).toBe(false);

    // Typing width = 45 with right-handle anchor must snap to 47.8 (6 studs) AND keep left edge at -15.9.
    const widthAnchor = { shapeId: brick.id, handleKey: "right", signs: { x: 1, z: 0 }, pressedY: null } as const;
    const anchoredW = pulleySizedPatch(brick, patchWithResizeAnchor(brick, { width: 45, size: 45 }, "width", widthAnchor));
    const afterW = canonicalizeShape({ ...brick, ...anchoredW });
    unstretched(afterW);
    expect(afterW.brickLength).toBe(6);
    expect(worldBounds(afterW).minX).toBeCloseTo(-15.9, 3);

    // Typing height = 20 with bottom-handle anchor must snap to 21.0 (6 plates) AND keep top face at 11.4.
    const heightAnchor = { shapeId: brick.id, handleKey: "bottom-height", signs: { x: 0, z: 0 }, pressedY: "bottom" as const };
    const anchoredH = pulleySizedPatch(brick, patchWithResizeAnchor(brick, { height: 20 }, "height", heightAnchor));
    const afterH = canonicalizeShape({ ...brick, ...anchoredH });
    unstretched(afterH);
    expect(afterH.brickPlates).toBe(6);
    expect(worldBounds(afterH).maxY).toBeCloseTo(11.4, 3);

    // Tilted brick typing height with Keep proportions (turnedLengthKeepingBottom) keeps world bottom pinned.
    const tilted = canonicalizeShape({ ...brick, rotationX: 45, elevation: 10 });
    const tiltedMinY = worldBounds(tilted).minY;
    const tiltedPatch = pulleySizedPatch(tilted, turnedLengthKeepingBottom(tilted, { height: 20, width: 55.8, depth: 27.7 }, "base"));
    const afterTilted = canonicalizeShape({ ...tilted, ...tiltedPatch });
    unstretched(afterTilted);
    expect(worldBounds(afterTilted).minY).toBeCloseTo(tiltedMinY, 3);
  });
});
