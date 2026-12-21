import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { resizeAnchorPointForFrame, resizeShapeAlongFrameNormal, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { brickNaturalSize, brickSettings } from "@/lib/brick";
import { brickFromSize, brickSizedPatch } from "@/lib/brickResize";
import { pulleySizedPatch } from "@/lib/pulleyGeometry";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// A building brick dragged or typed to a size is never stretched: it takes the whole studs and plates nearest to it.
function made(id: string): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.id === id)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id, x: 0, z: 0, elevation: 0 } as WorkplaneShape);
}

function pull(shape: WorkplaneShape, handleKey: string, by: THREE.Vector3) {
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
  return canonicalizeShape({ ...shape, ...resizeShapeFromFrameHandle(transform, start.clone().add(by), handleKey, false, false, 0, 1000) } as WorkplaneShape);
}

function unstretched(shape: WorkplaneShape) {
  const own = brickNaturalSize(shape);
  expect(shapeWidth(shape)).toBeCloseTo(own.width, 6);
  expect(shapeDepth(shape)).toBeCloseTo(own.depth, 6);
  expect(shape.height).toBeCloseTo(own.height, 6);
}

describe("building brick resize in whole studs and plates", () => {
  it("takes the nearest whole studs and plates for a size", () => {
    const brick = made("brick");
    // 2 × 4 studs, 3 plates: 31.8 × 15.8 mm, 11.4 mm with its studs.
    expect(brickFromSize(brick, { width: 40 })).toMatchObject({ brickLength: 5, brickWidth: 2, brickPlates: 3 });
    expect(brickFromSize(brick, { width: 35 })).toMatchObject({ brickLength: 4 });
    expect(brickFromSize(brick, { depth: 20.1 })).toMatchObject({ brickWidth: 3 });
    expect(brickFromSize(brick, { height: 20 })).toMatchObject({ brickPlates: 6 });
    // Never below one stud or one plate, never past the limits.
    expect(brickFromSize(brick, { width: 1, height: 0.5 })).toMatchObject({ brickLength: 1, brickPlates: 1 });
    expect(brickFromSize(brick, { width: 5000 })).toMatchObject({ brickLength: 48 });
  });

  it("grows a stud longer from a side handle and keeps the other side where it was", () => {
    const brick = made("brick");
    const left = brick.x - shapeWidth(brick) / 2;
    const pulled = pull(brick, "right", new THREE.Vector3(9, 0, 0));
    expect(pulled.brickLength).toBe(5);
    unstretched(pulled);
    expect(pulled.x - shapeWidth(pulled) / 2).toBeCloseTo(left, 6);
    expect(pulled.elevation ?? 0).toBeCloseTo(0, 6);
  });

  it("takes both sides from a corner and stays whole for every small pull", () => {
    const brick = made("brick");
    for (let step = -20; step <= 40; step += 3) {
      const pulled = pull(brick, "near-right", new THREE.Vector3(step, 0, step / 2));
      unstretched(pulled);
      const near = brickSettings(pulled);
      expect(Number.isInteger(near.brickLength) && Number.isInteger(near.brickWidth)).toBe(true);
    }
  });

  it("keeps a round brick round when one side is dragged", () => {
    const round = made("brick-round");
    const pulled = pull(round, "right", new THREE.Vector3(16, 0, 0));
    unstretched(pulled);
    expect(shapeDepth(pulled)).toBeCloseTo(shapeWidth(pulled), 6);
    expect(pulled.brickLength).toBe(brickSettings(round).brickLength + 2);
  });

  it("grows in whole plates from the height arrow and keeps its underside", () => {
    const brick = made("brick");
    const frame = selectionFrameForShapes([brick], [brick.id])!;
    const patch = resizeShapeAlongFrameNormal(brick, frame, frame.height + 4, false);
    const grown = canonicalizeShape({ ...brick, ...patch } as WorkplaneShape);
    expect(grown.brickPlates).toBe(4);
    unstretched(grown);
    expect(grown.elevation ?? 0).toBeCloseTo(0, 6);
  });

  it("takes a typed size as whole studs, and leaves other shapes as they were", () => {
    const brick = made("brick");
    const typed = { ...brick, ...pulleySizedPatch(brick, { width: 50 }) } as WorkplaneShape;
    expect(typed.brickLength).toBe(6);
    unstretched(typed);
    const box = made("box");
    expect(pulleySizedPatch(box, { width: 50 })).toEqual({ width: 50 });
    expect(brickSizedPatch(box, { width: 50 })).toEqual({ width: 50 });
  });

  it("sets back a brick stretched before to the part it is", () => {
    const stretched = { ...made("brick"), width: 45 } as WorkplaneShape;
    const fitted = { ...stretched, ...brickSizedPatch(stretched, { width: 45 }) } as WorkplaneShape;
    expect(fitted.brickLength).toBe(6);
    unstretched(fitted);
  });
});
