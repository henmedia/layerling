import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { resizeAnchorPointForFrame, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { meshForShape } from "@/lib/editorMeshCore";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Thirty-fifth whole-project check, package 01: a shaped cylinder with an opening changes its height with its width (Discussion #3065). */

const boxOf = (shape: WorkplaneShape) => meshForShape(shape).vertices.reduce((box, v) => box.expandByPoint(new THREE.Vector3(...v)), new THREE.Box3());

function pull(shape: WorkplaneShape, handleKey: string, by: THREE.Vector3) {
  const frame = selectionFrameForShapes([shape], [shape.id])!;
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center.clone().add(new THREE.Vector3((signs.x * frame.width) / 2, 0, (signs.z * frame.depth) / 2));
  const transform = {
    startShape: shape,
    items: [{ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() }],
    selectionFrame: frame, scaleStartPoint: start, scaleSigns: signs, scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  return canonicalizeShape({ ...shape, ...resizeShapeFromFrameHandle(transform, start.clone().add(by), handleKey, false, false, 0, 1000) } as WorkplaneShape);
}

describe("a shaped cylinder with an opening, lying on its side, made narrower", () => {
  it.each([[90, 0], [-90, 0], [90, 40]])("stays on the plate, and its foot where it was: turned %d and %d", (rotationX, x) => {
    const lying = canonicalizeShape({
      ...makeShapeFromAsset(shapeDefaultsAsset("shapedCylinder")!), id: "s", x, z: 0, width: 100, depth: 100, size: 100, height: 40, shapedTop: 25, shapedWall: 12, rotationX,
    } as WorkplaneShape);
    const shape = { ...lying, elevation: (lying.elevation ?? 0) - boxOf(lying).min.y };
    const next = pull(shape, "right", new THREE.Vector3(-50, 0, 0));
    expect(next.width).toBeCloseTo(50, 3);
    expect(Math.abs(next.height - shape.height)).toBeGreaterThan(0.5);
    const [before, after] = [boxOf(shape), boxOf(next)];
    expect(after.min.y).toBeCloseTo(before.min.y, 2);
    // The foot is where the body's own underside looks to: the back for 90 degrees, the front for -90.
    const foot = rotationX > 0 ? "min" : "max";
    expect(after[foot].z).toBeCloseTo(before[foot].z, 2);
  });
});
