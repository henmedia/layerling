import { describe, expect, it } from "vitest";
import * as THREE from "three";
import type { PlacementWorkplane } from "@/lib/placementWorkplane";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";

const BASE_WORKPLANE: PlacementWorkplane = {
  origin: { x: 0, y: 0, z: 0 },
  normal: { x: 0, y: 1, z: 0 },
  xAxis: { x: 1, y: 0, z: 0 },
  zAxis: { x: 0, y: 0, z: 1 },
};
import { resizeAnchorPointForFrame, resizeKeepingProportionsFromHeight, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function made(kind: string, patch: Partial<WorkplaneShape> = {}, id = kind): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.kind === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id, x: 0, z: 0, elevation: 0, ...patch } as WorkplaneShape);
}

function frameOf(shapes: WorkplaneShape[]) {
  return selectionFrameForShapes(shapes, shapes.map((shape) => shape.id), BASE_WORKPLANE)!;
}

function dragItems(shapes: WorkplaneShape[]) {
  return shapes.map((shape) => ({ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() }));
}

function sideDrag(shape: WorkplaneShape, handleKey: string, by: number, keep: boolean, maxSize = 1000) {
  const frame = frameOf([shape]);
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center.clone().add(new THREE.Vector3((signs.x * frame.width) / 2, 0, (signs.z * frame.depth) / 2));
  const transform = {
    startShape: shape,
    items: dragItems([shape]),
    selectionFrame: frame,
    scaleStartPoint: start,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  const point = start.clone().add(new THREE.Vector3(signs.x * by, 0, signs.z * by));
  const patch = resizeShapeFromFrameHandle(transform, point, handleKey, keep, false, 0, maxSize, [], keep);
  return canonicalizeShape({ ...shape, ...patch } as WorkplaneShape);
}

function heightDrag(shape: WorkplaneShape, nextHeight: number) {
  const patches = resizeKeepingProportionsFromHeight(dragItems([shape]), frameOf([shape]), nextHeight, false, 1000, 1000);
  return patches ? canonicalizeShape({ ...shape, ...patches[0].patch } as WorkplaneShape) : null;
}

describe("Audit gp7-01: Keep proportions on side handles and height arrow", () => {
  it("keeps the letter thickness of a single lying text on a side handle while scaling its letter height", () => {
    const text = made("text", { rotationX: 90 });
    const frame = frameOf([text]);
    const pulled = sideDrag(text, "right", frame.width, true);
    expect(shapeWidth(pulled)).toBeCloseTo(shapeWidth(text) * 2, 5);
    expect(shapeDepth(pulled)).toBeCloseTo(shapeDepth(text) * 2, 5);
    expect(pulled.height).toBeCloseTo(text.height, 5);
  });

  it("changes only the thickness when pulling the thickness side handle of a lying text", () => {
    const text = made("text", { rotationX: 90 });
    const frame = frameOf([text]);
    const pulled = sideDrag(text, "near", frame.depth, true);
    expect(pulled.height).toBeCloseTo(text.height * 2, 5);
    expect(shapeWidth(pulled)).toBeCloseTo(shapeWidth(text), 5);
    expect(shapeDepth(pulled)).toBeCloseTo(shapeDepth(text), 5);
  });

  it("stops a Skadis joiner at its first least size on the height arrow and side handle, keeping proportions", () => {
    const joiner = made("skadis", { skadisPart: "joiner", width: 60, depth: 30, height: 60 });
    const fromHeight = heightDrag(joiner, 5)!;
    expect(fromHeight.height / shapeWidth(fromHeight)).toBeCloseTo(joiner.height / shapeWidth(joiner), 5);
    expect(shapeDepth(fromHeight) / shapeWidth(fromHeight)).toBeCloseTo(shapeDepth(joiner) / shapeWidth(joiner), 5);

    const fromSide = sideDrag(joiner, "right", -50, true);
    expect(fromSide.height / shapeWidth(fromSide)).toBeCloseTo(joiner.height / shapeWidth(joiner), 5);
    expect(shapeDepth(fromSide) / shapeWidth(fromSide)).toBeCloseTo(shapeDepth(joiner) / shapeWidth(joiner), 5);
  });
});
