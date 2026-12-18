import { describe, expect, it } from "vitest";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { hingeScaledPatch } from "@/lib/hingeGeometry";
import { pulleySizedPatch } from "@/lib/pulleyGeometry";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import type { WorkplaneShape } from "@/types/layerling";

function hinge(): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "hinge");
  if (!asset) throw new Error("no hinge asset");
  return { ...makeShapeFromAsset(asset, 0, 0), hingePinDiameter: 3, hingeLeafThickness: 1.2 } as WorkplaneShape;
}

describe("a hinge scaled the same all round takes its pin and leaf along (Discussion #2845)", () => {
  it("scales pin and leaf with a uniform patch", () => {
    const shape = hinge();
    const patch = hingeScaledPatch(shape, { width: shape.width * 2, depth: (shape.depth ?? shape.width) * 2, height: shape.height * 2 });
    expect(patch.hingePinDiameter).toBeCloseTo(6, 6);
    expect(patch.hingeLeafThickness).toBeCloseTo(2.4, 6);
  });
  it("leaves them alone when one or two sizes change", () => {
    const shape = hinge();
    expect(hingeScaledPatch(shape, { height: shape.height * 2 }).hingePinDiameter).toBeUndefined();
    expect(hingeScaledPatch(shape, { width: shape.width * 2, height: shape.height * 2 }).hingePinDiameter).toBeUndefined();
  });
  it("is part of the pulley's sizing hook and the percentage scale", () => {
    const shape = hinge();
    expect(pulleySizedPatch(shape, { width: shape.width * 2, depth: (shape.depth ?? shape.width) * 2, height: shape.height * 2 }).hingePinDiameter).toBeCloseTo(6, 6);
    const result = scaleShapesByPercent([shape], 200, "each", () => 1000);
    if (!result.ok) throw new Error("not ok");
    expect(result.patches[0].patch.hingePinDiameter).toBeCloseTo(6, 6);
  });
});
