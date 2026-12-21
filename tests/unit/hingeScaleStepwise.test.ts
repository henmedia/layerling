import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { resizeAnchorPointForFrame, resizeSelectionFromHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { hingeScaledPatch } from "@/lib/hingeGeometry";
import type { WorkplaneShape } from "@/types/layerling";

function hinge(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "hinge")!;
  return { ...makeShapeFromAsset(asset, 0, 0), id: "h", hingePinDiameter: 3, hingeLeafThickness: 1.2, ...extra } as WorkplaneShape;
}
const box = { id: "box", name: "box", kind: "box", color: "#d41721", x: 0, z: -60, elevation: 0, size: 100, width: 100, depth: 20, height: 20, rotation: 0, rotationX: 0, rotationZ: 0 } as WorkplaneShape;

/** A drag on one handle of the selection frame, from where the handle stood, as the 3D view makes it. */
function pullFrom(shapes: WorkplaneShape[], handleKey: string, shiftKey = false) {
  const frame = selectionFrameForShapes(shapes, shapes.map((shape) => shape.id))!;
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center.clone().add(new THREE.Vector3((signs.x * frame.width) / 2, 0, (signs.z * frame.depth) / 2));
  const transform = {
    items: shapes.map((shape) => ({ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() })),
    selectionFrame: frame, scaleStartPoint: start, scaleSigns: signs, scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  return (by: THREE.Vector3) => resizeSelectionFromHandle(transform, start.clone().add(by), handleKey, shiftKey, false, 0, 1000).find((entry) => entry.id === "h")!.patch;
}

/** The drag applied move by move to the shape as it stands, the way updateShape does it (shapeWithInspectorPatch). */
function stepwise(start: WorkplaneShape, drag: (by: THREE.Vector3) => Partial<WorkplaneShape>, moves: number) {
  let current = start;
  for (let i = 1; i <= moves; i++) current = { ...current, ...hingeScaledPatch(current, drag(new THREE.Vector3(i, 0, 0))) } as WorkplaneShape;
  return current;
}

describe("a hinge's pin and leaf move only with a real scale all round (Discussion #2845)", () => {
  it("leaves them alone when only one size changes by a few per cent", () => {
    const shape = hinge();
    const depth = shape.depth ?? shape.width;
    expect(hingeScaledPatch(shape, { width: shape.width, depth, height: shape.height * 1.04 }).hingePinDiameter).toBeUndefined();
    expect(hingeScaledPatch(shape, { width: shape.width * 1.03, depth, height: shape.height }).hingePinDiameter).toBeUndefined();
    // Two up and one a little down is no scale either.
    expect(hingeScaledPatch(shape, { width: shape.width * 1.02, depth: depth * 1.02, height: shape.height * 0.99 }).hingePinDiameter).toBeUndefined();
  });

  it("still takes a small all-round scale whose sizes the grid rounded apart", () => {
    const shape = { ...hinge(), width: 40, depth: 40, height: 8 } as WorkplaneShape;
    const patch = hingeScaledPatch(shape, { width: 41.5, depth: 41.5, height: 8.5 });
    expect(patch.hingePinDiameter).toBeCloseTo(3 * (8.5 / 8), 6);
  });

  it("a turned hinge stretched along one axis by a drag keeps its pin, move by move as in one go", () => {
    const start = hinge({ rotationZ: 90, x: 0, z: 0 });
    const drag = pullFrom([box, start], "right");
    const once = { ...start, ...hingeScaledPatch(start, drag(new THREE.Vector3(40, 0, 0))) } as WorkplaneShape;
    const moved = stepwise(start, drag, 40);
    expect(moved.hingePinDiameter).toBeCloseTo(once.hingePinDiameter as number, 6);
    expect(moved.hingePinDiameter).toBeCloseTo(3, 6);
  });

  it("a drag with Shift that scales all round grows the pin once, from the start shape, not again on every move", () => {
    const start = hinge({ x: 0, z: 0 });
    const drag = pullFrom([start], "right-near", true);
    const once = { ...start, ...hingeScaledPatch(start, drag(new THREE.Vector3(40, 0, 0))) } as WorkplaneShape;
    const moved = stepwise(start, drag, 40);
    expect(once.hingePinDiameter).toBeGreaterThan(3.5);
    expect(moved.hingePinDiameter).toBeCloseTo(once.hingePinDiameter as number, 6);
    expect(moved.hingeLeafThickness).toBeCloseTo(once.hingeLeafThickness as number, 6);
  });
});
