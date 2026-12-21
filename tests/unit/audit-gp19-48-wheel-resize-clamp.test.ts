import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { resizeAnchorPointForFrame, resizeSelectionFromHandle, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import { MIN_SHAPE_SIZE, selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneShape } from "@/lib/workplaneShapes";

function box(id: string, width: number, depth: number): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: width, width, depth, height: 10, rotation: 0, rotationX: 0, rotationZ: 0 } as WorkplaneShape;
}

function makeTransform(shapes: WorkplaneShape[], wheelNudge: number): TransformDragState {
  const frame = selectionFrameForShapes(shapes, shapes.map((s) => s.id))!;
  const signs = resizeSignsForHandle("near-right");
  const start = frame.center.clone().add(new THREE.Vector3(frame.width / 2, 0, frame.depth / 2));
  return {
    startShape: shapes[0],
    items: shapes.map((shape) => ({ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() })),
    selectionFrame: frame,
    scaleStartPoint: start,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
    wheelNudge,
  } as unknown as TransformDragState;
}

describe("proportional corner resize with wheel nudge stays within [MIN_SHAPE_SIZE, maxSize] (audit gp19-48)", () => {
  it("clamps single-shape depth to maxSize when depth > width and wheel nudges up", () => {
    const maxSize = 200;
    const transform = makeTransform([box("b1", 20, 200)], 1);
    const patch = resizeShapeFromFrameHandle(transform, transform.scaleStartPoint!, "near-right", true, false, 1, maxSize);
    expect(patch.depth!).toBeLessThanOrEqual(maxSize + 1e-9);
    expect(patch.width!).toBeLessThanOrEqual(maxSize + 1e-9);
    expect(patch.depth! / patch.width!).toBeCloseTo(10, 6);
  });

  it("clamps single-shape depth to MIN_SHAPE_SIZE when depth < width and wheel nudges down", () => {
    const transform = makeTransform([box("b1", 100, MIN_SHAPE_SIZE)], -5);
    const patch = resizeShapeFromFrameHandle(transform, transform.scaleStartPoint!, "near-right", true, false, 0, 200);
    expect(patch.depth!).toBeGreaterThanOrEqual(MIN_SHAPE_SIZE - 1e-9);
    expect(patch.width!).toBeGreaterThanOrEqual(MIN_SHAPE_SIZE - 1e-9);
  });

  it("clamps selection depth to maxSize when depth > width and wheel nudges up", () => {
    const maxSize = 200;
    const shapes = [box("b1", 20, 200), box("b2", 10, 100)];
    const transform = makeTransform(shapes, 1);
    const result = resizeSelectionFromHandle(transform, transform.scaleStartPoint!, "near-right", true, false, 1, maxSize);
    const b1 = result.find((entry) => entry.id === "b1")!.patch;
    expect(b1.depth!).toBeLessThanOrEqual(maxSize + 1e-9);
    expect(b1.width!).toBeLessThanOrEqual(maxSize + 1e-9);
    expect(b1.depth! / b1.width!).toBeCloseTo(10, 6);
  });

  it("applies proportional wheel nudge once instead of twice when in range", () => {
    const transform = makeTransform([box("b1", 20, 40)], 0.5);
    const patch = resizeShapeFromFrameHandle(transform, transform.scaleStartPoint!, "near-right", true, false, 0, 200);
    expect(patch.width).toBeCloseTo(20.5, 6);
    expect(patch.depth).toBeCloseTo(41, 6);
  });
});
