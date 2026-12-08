import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { resizeAnchorPointForFrame, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// Round 24, point 7: a pipe clamp keeps its frame when a corner is dragged (Discussion #2523), with Shift too.
function made(kind: string): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.kind === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: kind, x: 0, z: 0, elevation: 0 } as WorkplaneShape);
}

function pull(shape: WorkplaneShape, handleKey: string, by: THREE.Vector3, shiftKey: boolean) {
  const frame = selectionFrameForShapes([shape], [shape.id])!;
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center.clone().add(new THREE.Vector3((signs.x * frame.width) / 2, 0, (signs.z * frame.depth) / 2));
  const transform = {
    startShape: shape,
    items: [{ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() }],
    selectionFrame: frame,
    scaleStartPoint: start,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  return canonicalizeShape({ ...shape, ...resizeShapeFromFrameHandle(transform, start.clone().add(by), handleKey, shiftKey, false, 0, 1000) } as WorkplaneShape);
}

describe("pipe clamp corner drag with Shift (round 24, point 7)", () => {
  it("changes neither its footprint nor its height", () => {
    const clamp = made("pipeClamp");
    for (const handle of ["near-right", "far-left", "near-left", "far-right"]) {
      const signs = resizeSignsForHandle(handle);
      const pulled = pull(clamp, handle, new THREE.Vector3(signs.x * 15, 0, signs.z * 15), true);
      expect(shapeWidth(pulled)).toBeCloseTo(shapeWidth(clamp), 6);
      expect(shapeDepth(pulled)).toBeCloseTo(shapeDepth(clamp), 6);
      expect(pulled.height).toBeCloseTo(clamp.height, 6);
      expect(pulled.elevation ?? 0).toBeCloseTo(clamp.elevation ?? 0, 6);
    }
  });

  it("still lets a box grow in height with Shift on a corner", () => {
    const box = made("box");
    const pulled = pull(box, "near-right", new THREE.Vector3(10, 0, 10), true);
    expect(pulled.height).toBeGreaterThan(box.height);
  });
});
