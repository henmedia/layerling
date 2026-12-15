import { describe, expect, it } from "vitest";
import {
  bakeCadMetadataForShapeTransform,
  bakedBoxSelectionFrame,
  cadModifierPrimitiveForAnalyticShape,
  cadModifierPrimitiveForBakedShape,
} from "@/lib/cadBakeMetadata";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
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

describe("audit gp4-11: cadBakeMetadata and sloped legacy rounded box", () => {
  it("drops CAD metadata when baking a deformed shape", () => {
    const tapered = makeBox({
      taperTopScale: 0.5,
      cadBrep: "dummy-brep",
      cadBrepFrame: { x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20 },
      cadDisplayEdges: [{ points: [0, 0, 0, 10, 0, 0] }],
    });
    expect(cadModifierPrimitiveForAnalyticShape(tapered)).toBeNull();
    const baked = bakeCadMetadataForShapeTransform(tapered, {
      centerX: 0,
      minY: 0,
      centerZ: 0,
      width: 20,
      depth: 20,
      height: 20,
      yawDegrees: 0,
    });
    expect(baked.cadPrimitiveFrame).toBeUndefined();
    expect(baked.cadBrep).toBeUndefined();
    expect(baked.cadBrepFrame).toBeUndefined();
    expect(baked.cadDisplayEdges).toBeUndefined();
    expect(baked.cadDisplayEdgesVersion).toBeUndefined();

    const bakedWithFrame = makeBox({
      kind: "mesh",
      taperTopScale: 0.5,
      cadPrimitiveFrame: {
        kind: "box",
        width: 20,
        depth: 20,
        height: 20,
        frame: { x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20 },
      },
    });
    expect(cadModifierPrimitiveForBakedShape(bakedWithFrame)).toBeNull();
  });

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

  it("returns null profile for a legacy rounded box with slope", () => {
    const legacyRoundedSloped = makeBox({ radius: 3, slopeEnd: 10 });
    expect(cadModifierProfileForShape(legacyRoundedSloped)).toBeNull();
  });
});
