import { describe, expect, it } from "vitest";
import {
  bakeCadMetadataForShapeTransform,
  bakedBoxSelectionFrame,
} from "@/lib/cadBakeMetadata";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "box-1",
    name: "Box",
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    width: 20,
    depth: 20,
    height: 20,
    size: 20,
    rotation: 0,
    ...extra,
  };
}

describe("audit gp4-11: baked box selection frame", () => {
  it("returns a valid unit quaternion for a mirrored baked box", () => {
    const mirrored = makeBox({ mirrorX: true });
    const baked = bakeCadMetadataForShapeTransform(mirrored, {
      centerX: 0,
      minY: 0,
      centerZ: 0,
      width: 20,
      depth: 20,
      height: 20,
      yawDegrees: 0,
    });
    const meshBox: WorkplaneShape = {
      ...mirrored,
      kind: "mesh",
      mirrorX: undefined,
      cadPrimitiveFrame: baked.cadPrimitiveFrame,
    };
    const frame = bakedBoxSelectionFrame(meshBox);
    expect(frame).not.toBeNull();
    expect(frame!.quaternion.length()).toBeCloseTo(1, 6);
  });
});
