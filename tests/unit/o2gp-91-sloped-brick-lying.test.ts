import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { quaternionForShape, shapeCenter } from "@/components/workplane/ViewportOverlays";
import { resizeAnchorPointForFrame, resizeShapeAlongFrameNormal, resizeShapeFromFrameHandle, resizeSignsForHandle } from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { worldBoxOfShapes } from "@/lib/scaleByPercent";
import { makeShapeFromAsset, libraryShapeAssets, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// A sloped or ridged brick one row deep has no studs and is 1.8 mm lower. Pulled to or from that length while it lies on
// its side, it sank 0.9 mm under the plate or rose above it, for it was placed by its old height.
const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.kind === "brick")!;
const brick = (patch: Partial<WorkplaneShape>) => {
  const made = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 13, z: -7 }, patch as never), ...patch, id: "s" } as WorkplaneShape);
  return canonicalizeShape({ ...made, elevation: (made.elevation ?? 0) - worldBoxOfShapes([made]).min.y } as WorkplaneShape);
};
const frameOf = (shape: WorkplaneShape) => selectionFrameForShapes([shape], [shape.id], horizontalPlacementWorkplane())!;
/** The middle of the brick's own base: where it would sit on the brick below. */
const base = (shape: WorkplaneShape) => shapeCenter(shape).add(new THREE.Vector3(0, ((shape.mirrorY ? 1 : -1) * shape.height) / 2, 0).applyQuaternion(quaternionForShape(shape)));

function pullNear(start: WorkplaneShape, by: number) {
  const frame = frameOf(start);
  const signs = resizeSignsForHandle("near-mid");
  const from = frame.center.clone().addScaledVector(frame.zAxis, (signs.z * frame.depth) / 2);
  const transform = { startShape: start, items: [{ id: "s", startShape: start, startCenter: shapeCenter(start), startQuaternion: new THREE.Quaternion() }], selectionFrame: frame, scaleStartPoint: from, scaleSigns: signs, scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs) };
  return canonicalizeShape({ ...start, ...resizeShapeFromFrameHandle(transform as never, from.clone().addScaledVector(frame.zAxis, signs.z * by), "near-mid", false, false, 0, 1000) } as WorkplaneShape);
}

describe("a sloped brick lying on its side keeps its place when its row of studs comes or goes", () => {
  for (const [brickType, by] of [["slope", -6], ["ridge", 25.4]] as const) {
    for (const mirrorY of [false, true]) {
      it(`${brickType}${mirrorY ? ", mirrored" : ""}: the top handle`, () => {
        const start = brick({ brickType, rotationX: 90, mirrorY });
        const frame = frameOf(start);
        const next = canonicalizeShape({ ...start, ...resizeShapeAlongFrameNormal(start, frame, frame.height + by, false) } as WorkplaneShape);
        expect(Math.abs(next.height - start.height)).toBeCloseTo(1.8, 6);
        expect(worldBoxOfShapes([next]).min.y).toBeCloseTo(0, 3);
        expect(base(next).z).toBeCloseTo(base(start).z, 3);
        expect(next.x).toBeCloseTo(start.x, 3);
      });
    }

    it(`${brickType}: a side handle of a slanting one`, () => {
      const start = brick({ brickType, rotationX: 30, rotation: 20, rotationZ: 10 });
      const next = pullNear(start, by);
      expect(Math.abs(next.height - start.height)).toBeCloseTo(1.8, 6);
      const moved = base(next).sub(base(start));
      const across = new THREE.Vector3(0, 0, 1).applyQuaternion(quaternionForShape(start));
      // The base slides along its own length only, by half of what was added.
      expect(moved.clone().addScaledVector(across, -moved.dot(across)).length()).toBeLessThan(0.002);
      expect(Math.abs(moved.dot(across))).toBeCloseTo(Math.abs((next.depth ?? 0) - (start.depth ?? 0)) / 2, 2);
    });
  }

  for (const [brickType, by] of [["slope", -6], ["ridge", 25.4]] as const) {
    for (const [how, patch] of [["upright", {}], ["mirrored upside down", { mirrorY: true }], ["turned upside down", { rotationX: 180 }]] as const) {
      it(`${brickType}, ${how}: a side handle leaves it standing where it stood`, () => {
        const start = brick({ brickType, ...patch });
        const next = pullNear(start, by);
        expect(Math.abs(next.height - start.height)).toBeCloseTo(1.8, 6);
        expect(worldBoxOfShapes([next]).min.y).toBeCloseTo(0, 3);
      });
    }
  }

  it("a plain brick and an upright sloped one stay as they were", () => {
    const upright = brick({ brickType: "slope" });
    const frame = frameOf(upright);
    const patch = resizeShapeAlongFrameNormal(upright, frame, frame.height + 9.6, false);
    expect(patch.elevation).toBeCloseTo(0, 6);
    const lying = brick({ brickType: "block", rotationX: 90 });
    const next = canonicalizeShape({ ...lying, ...resizeShapeAlongFrameNormal(lying, frameOf(lying), frameOf(lying).height + 17, false) } as WorkplaneShape);
    expect(next.height).toBe(lying.height);
    expect(worldBoxOfShapes([next]).min.y).toBeCloseTo(0, 3);
  });
});
