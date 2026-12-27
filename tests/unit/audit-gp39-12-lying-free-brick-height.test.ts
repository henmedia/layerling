import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import { brickNaturalSize, brickSettings, type BrickFields } from "@/lib/brick";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplaneFrame";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { worldBoxOfShapes } from "@/lib/scaleByPercent";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeLyingFreeBrick(fields: BrickFields): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.kind === "brick")!;
  const settings = brickSettings(fields);
  const base = { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), id: "brick-lying", ...settings } as WorkplaneShape;
  const nat = brickNaturalSize(settings);
  const turned = canonicalizeShape({
    ...base,
    width: nat.width,
    depth: nat.depth,
    height: nat.height,
    size: Math.max(nat.width, nat.depth),
    rotationX: 90,
  } as WorkplaneShape);
  // Rest the lying brick cleanly on the build plate (world min.y === 0).
  const box = worldBoxOfShapes([turned]);
  return canonicalizeShape({ ...turned, elevation: (turned.elevation ?? 0) - box.min.y } as WorkplaneShape);
}

describe("Audit gp39-12: typing height on a lying free-scale brick keeps it on the plate", () => {
  it("preserves world bottom (min.y === 0) and exact typed height when Keep proportions is on", () => {
    const flat = horizontalPlacementWorkplane();
    const brick = makeLyingFreeBrick({ brickScale: "free", brickPitch: 12, brickLength: 4, brickWidth: 2, brickPlates: 3, brickPlay: 0.2 });
    const startBox = worldBoxOfShapes([brick]);
    expect(startBox.min.y).toBeCloseTo(0, 4);

    const targetHeight = Math.round(brick.height * 2 * 10) / 10;
    const patch = patchFromInspector(brick, { height: targetHeight }, { resizeAxis: "height" }, true, null, flat, false);
    const after = canonicalizeShape({ ...brick, ...patch });
    const afterBox = worldBoxOfShapes([after]);

    expect(after.height).toBeCloseTo(targetHeight, 2);
    expect(shapeWidth(after)).toBeGreaterThan(shapeWidth(brick));
    expect(shapeDepth(after)).toBeGreaterThan(shapeDepth(brick));
    expect(afterBox.min.y).toBeCloseTo(0, 3);
  });

  it("still preserves world center when Grow from center is on", () => {
    const flat = horizontalPlacementWorkplane();
    const brick = makeLyingFreeBrick({ brickScale: "free", brickPitch: 12, brickLength: 4, brickWidth: 2, brickPlates: 3 });
    const startCenter = worldBoxOfShapes([brick]).getCenter(new THREE.Vector3());

    const targetHeight = Math.round(brick.height * 2 * 10) / 10;
    const patch = patchFromInspector(brick, { height: targetHeight }, { resizeAxis: "height" }, true, null, flat, true);
    const after = canonicalizeShape({ ...brick, ...patch });
    const afterCenter = worldBoxOfShapes([after]).getCenter(new THREE.Vector3());

    expect(after.height).toBeCloseTo(targetHeight, 2);
    expect(afterCenter.y).toBeCloseTo(startCenter.y, 3);
  });
});
