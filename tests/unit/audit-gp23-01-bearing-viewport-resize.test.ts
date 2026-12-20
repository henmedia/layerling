import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import {
  resizeAnchorPointForFrame,
  resizeKeepingProportionsFromHeight,
  resizeShapeAlongFrameNormal,
  resizeShapeFromFrameHandle,
  resizeSignsForHandle,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { worldBoxOfShapes } from "@/lib/scaleByPercent";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBearing(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "bearing")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id: "bearing-1",
    ...overrides,
  });
}

function dragSideHandle(shape: WorkplaneShape, targetWidth: number, maxSize = 500) {
  const frame = selectionFrameForShapes([shape], [shape.id])!;
  const handleKey = "right";
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center.clone().add(frame.xAxis.clone().multiplyScalar((signs.x * frame.width) / 2));
  const delta = frame.xAxis.clone().multiplyScalar(signs.x * (targetWidth - frame.width));
  const transform = {
    startShape: shape,
    items: [{ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() }],
    selectionFrame: frame,
    scaleStartPoint: start,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  const patch = resizeShapeFromFrameHandle(transform, start.clone().add(delta), handleKey, false, false, 0, maxSize);
  return canonicalizeShape({ ...shape, ...patch });
}

describe("Audit gp23-01: bearing viewport resize anchoring at limits", () => {
  it("keeps the opposite edge anchored when dragging a side handle past min or max outer diameter", () => {
    const start = makeBearing(); // x=0, width=22 -> left edge at -11
    const small = dragSideHandle(start, 4);
    expect(small.bearingOuterDiameter).toBe(8);
    expect(shapeWidth(small)).toBe(8);
    expect(small.x - shapeWidth(small) / 2).toBeCloseTo(-11, 4);

    const large = dragSideHandle(start, 350, 500);
    expect(large.bearingOuterDiameter).toBe(300);
    expect(shapeWidth(large)).toBe(300);
    expect(large.x - shapeWidth(large) / 2).toBeCloseTo(-11, 4);
  });

  it("keeps the anchored top face fixed when dragging the bottom height handle past min or max axial width", () => {
    const start = makeBearing(); // y = 0..7
    const frame = selectionFrameForShapes([start], [start.id])!;

    const tooThin = canonicalizeShape({ ...start, ...resizeShapeAlongFrameNormal(start, frame, 1, true) });
    expect(tooThin.bearingWidth).toBe(2);
    expect(tooThin.height).toBe(2);
    expect((tooThin.elevation ?? 0) + tooThin.height).toBeCloseTo(7, 4);

    const tooTall = canonicalizeShape({ ...start, ...resizeShapeAlongFrameNormal(start, frame, 120, true) });
    expect(tooTall.bearingWidth).toBe(100);
    expect(tooTall.height).toBe(100);
    expect((tooTall.elevation ?? 0) + tooTall.height).toBeCloseTo(7, 4);
  });

  it("keeps a lying bearing anchored on the plate when dragging the height handle past min outer diameter", () => {
    // Lying on its side (rotationX: 90): spans y = 0..22, center y = 11, elevation = 7.5.
    const lying = makeBearing({ rotationX: 90, elevation: 7.5 });
    expect(worldBoxOfShapes([lying]).min.y).toBeCloseTo(0, 4);
    const frame = selectionFrameForShapes([lying], [lying.id], horizontalPlacementWorkplane())!;

    const shrunk = canonicalizeShape({ ...lying, ...resizeShapeAlongFrameNormal(lying, frame, 4, false) });
    expect(shrunk.bearingOuterDiameter).toBe(8);
    expect(worldBoxOfShapes([shrunk]).min.y).toBeCloseTo(0, 4);
  });

  it("stops proportional height drag when bearing outer diameter hits its minimum, preserving aspect ratio and anchor", () => {
    const start = makeBearing(); // 22 x 22 x 7, top at y = 7
    const frame = selectionFrameForShapes([start], [start.id])!;
    const patches = resizeKeepingProportionsFromHeight(
      [{ id: start.id, startShape: start, startCenter: shapeCenter(start), startQuaternion: new THREE.Quaternion() }],
      frame,
      1,
      true,
      500,
      500,
    );
    expect(patches).not.toBeNull();
    const after = canonicalizeShape({ ...start, ...patches![0].patch });
    expect(after.bearingOuterDiameter).toBeCloseTo(8, 4);
    // Exact proportion: 7 * (8 / 22) = 2.545454...
    expect(after.bearingWidth).toBeCloseTo(7 * (8 / 22), 3);
    expect((after.elevation ?? 0) + after.height).toBeCloseTo(7, 4);
  });

  it("leaves in-range handle drags unchanged", () => {
    const start = makeBearing();
    const widened = dragSideHandle(start, 30);
    expect(widened.bearingOuterDiameter).toBe(30);
    expect(widened.x - shapeWidth(widened) / 2).toBeCloseTo(-11, 4);

    const frame = selectionFrameForShapes([start], [start.id])!;
    const taller = canonicalizeShape({ ...start, ...resizeShapeAlongFrameNormal(start, frame, 12, false) });
    expect(taller.bearingWidth).toBe(12);
    expect(taller.elevation).toBeCloseTo(0, 4);
  });
});
