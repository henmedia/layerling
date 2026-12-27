import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  resizeAnchorPointForFrame,
  resizeKeepingProportionsFromHeight,
  resizeShapeFromFrameHandle,
  resizeSignsForHandle,
  type TransformDragItem,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { quaternionForShape, shapeCenter } from "@/components/workplane/ViewportOverlays";
import { brickNaturalSize, brickSettings, type BrickFields } from "@/lib/brick";
import { horizontalPlacementWorkplane, normalizePlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplaneFrame";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBrick(fields: BrickFields, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.kind === "brick")!;
  const settings = brickSettings(fields);
  const base = { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), id: "brick-1", ...settings } as WorkplaneShape;
  const nat = brickNaturalSize(settings);
  return canonicalizeShape({
    ...base,
    width: nat.width,
    depth: nat.depth,
    height: nat.height,
    size: Math.max(nat.width, nat.depth),
    ...extra,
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

function pullHandle(
  shape: WorkplaneShape,
  handleKey: string,
  by: THREE.Vector3,
  plane: PlacementWorkplane,
  options: { shiftKey?: boolean; altKey?: boolean; keepOnSides?: boolean } = {},
) {
  const frame = selectionFrameForShapes([shape], [shape.id], plane)!;
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center
    .clone()
    .addScaledVector(frame.xAxis, (signs.x * frame.width) / 2)
    .addScaledVector(frame.zAxis, (signs.z * frame.depth) / 2);
  const transform = {
    id: shape.id,
    ids: [shape.id],
    startShape: shape,
    items: [dragItem(shape)],
    selectionFrame: frame,
    handleKey,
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
    0,
    1000,
    [],
    options.keepOnSides ?? false,
    plane,
  );
  return { frame, after: canonicalizeShape({ ...shape, ...patch }) };
}

describe("Audit gp39-07: wall height-drag anchor and Alt-centered proportional resize on bricks", () => {
  it("keeps the wall face pinned when dragging a brick's height handle with Keep proportions on a wall", () => {
    const wall = normalizePlacementWorkplane({
      origin: { x: 0, y: 40, z: 0 },
      normal: { x: 0, y: 0, z: 1 },
      xAxis: { x: 1, y: 0, z: 0 },
      zAxis: { x: 0, y: -1, z: 0 },
    });
    const brick = makeBrick({ brickLength: 4, brickWidth: 2, brickPlates: 3 }, { rotationX: 90 });
    const frame = selectionFrameForShapes([brick], [brick.id], wall)!;
    const heldFace = (f: typeof frame, fromBottom: boolean) => f.center.dot(frame.yAxis) + (fromBottom ? f.max.y : f.min.y);

    for (const fromBottom of [false, true]) {
      const patches = resizeKeepingProportionsFromHeight([dragItem(brick)], frame, frame.height * 1.8, fromBottom, 1000, 1000, [], wall)!;
      const after = canonicalizeShape({ ...brick, ...patches[0].patch });
      const afterFrame = selectionFrameForShapes([after], [after.id], wall)!;
      expect(after.brickPlates).toBe(6);
      expect(heldFace(afterFrame, fromBottom), `fromBottom=${fromBottom}`).toBeCloseTo(heldFace(frame, fromBottom), 3);
    }
  });

  it("keeps the world center pinned during Alt + Shift/Keep proportions drags on upright and lying bricks", () => {
    const flat = horizontalPlacementWorkplane();
    const upright = makeBrick({ brickLength: 4, brickWidth: 2, brickPlates: 3 });
    for (const handle of ["right", "near", "near-right"] as const) {
      const signs = resizeSignsForHandle(handle);
      const { frame, after } = pullHandle(
        upright,
        handle,
        new THREE.Vector3(signs.x * 25, 0, signs.z * 18),
        flat,
        { shiftKey: true, altKey: true, keepOnSides: true },
      );
      const afterFrame = selectionFrameForShapes([after], [after.id], flat)!;
      expect(afterFrame.center.distanceTo(frame.center), `upright ${handle}`).toBeLessThan(0.01);
    }

    const lyingSlope = makeBrick({ brickType: "slope", brickLength: 2, brickWidth: 2, brickPlates: 3 }, { rotationX: 90 });
    for (const handle of ["near", "near-right"] as const) {
      const signs = resizeSignsForHandle(handle);
      const { frame, after } = pullHandle(
        lyingSlope,
        handle,
        new THREE.Vector3(signs.x * 25, 0, signs.z * 18),
        flat,
        { shiftKey: true, altKey: true, keepOnSides: true },
      );
      const afterFrame = selectionFrameForShapes([after], [after.id], flat)!;
      expect(afterFrame.center.distanceTo(frame.center), `lying ${handle}`).toBeLessThan(0.01);
    }
  });
});
