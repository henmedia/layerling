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
  it("takes cone size, corner radius and knuckle width along, and keeps the leaf within what the pin allows", () => {
    const shape = { ...hinge(), hingeConeSize: 4, hingeCornerRadius: 2, hingeKnuckleWidth: 6 } as WorkplaneShape;
    const up = hingeScaledPatch(shape, { width: shape.width * 2, depth: (shape.depth ?? shape.width) * 2, height: shape.height * 2 });
    expect(up.hingeCornerRadius).toBeCloseTo(4, 6);
    expect(up.hingeKnuckleWidth).toBeCloseTo(12, 6);
    expect(up.hingeConeSize).toBeGreaterThan(4);
    const down = hingeScaledPatch(shape, { width: shape.width / 2, depth: (shape.depth ?? shape.width) / 2, height: shape.height / 2 });
    expect(down.hingeLeafThickness).toBeLessThanOrEqual(1.2);
    expect(down.hingeKnuckleWidth).toBeGreaterThanOrEqual(1);
  });
  it("writes the leaf even when it was left to its default, and finds the depth in size", () => {
    const shape = { ...hinge(), hingeLeafThickness: undefined, depth: undefined, size: 60 } as WorkplaneShape;
    const patch = hingeScaledPatch(shape, { width: shape.width * 2, depth: 120, height: shape.height * 2 });
    expect(patch.hingeLeafThickness).toBeGreaterThan(0);
    expect(patch.hingePinDiameter).toBeDefined();
  });
  it("accepts sizes snapped to a grid within a few per cent, not a real stretch", () => {
    const shape = hinge();
    const depth = shape.depth ?? shape.width;
    expect(hingeScaledPatch(shape, { width: shape.width * 2, depth: depth * 2.03, height: shape.height * 2 }).hingePinDiameter).toBeDefined();
    expect(hingeScaledPatch(shape, { width: shape.width * 2, depth: depth * 1.5, height: shape.height * 2 }).hingePinDiameter).toBeUndefined();
  });
  it("keeps a cone within one knuckle's length, the leaf above its least, and refuses a stretch that only averages out", () => {
    const cone = { ...hinge(), hingeStyle: "cone", hingeKnuckles: 15, hingeConeSize: 10, hingeLeafThickness: 0.6, width: 40, depth: 40, height: 16 } as WorkplaneShape;
    const up = hingeScaledPatch(cone, { width: 80, depth: 80, height: 32 });
    expect(up.hingeConeSize).toBeLessThan(10);
    const small = { ...cone, width: 20, depth: 20, height: 4, hingeConeSize: undefined } as WorkplaneShape;
    expect(hingeScaledPatch(small, { width: 10, depth: 10, height: 2 }).hingeLeafThickness).toBeGreaterThanOrEqual(0.4 - 1e-9);
    const plain = hinge();
    expect(hingeScaledPatch(plain, { width: plain.width * 1.9, depth: (plain.depth ?? plain.width) * 2.1, height: plain.height * 2 }).hingePinDiameter).toBeUndefined();
  });
  it("works out a cone's room from the knuckle width it will have", () => {
    const cone = { ...hinge(), hingeStyle: "cone", hingeKnuckleWidth: 6, hingeConeSize: 5, width: 40, depth: 40, height: 16 } as WorkplaneShape;
    const up = hingeScaledPatch(cone, { width: 80, depth: 80, height: 32 });
    expect(up.hingeKnuckleWidth).toBeCloseTo(12, 6);
    expect(up.hingeConeSize).toBeCloseTo(10, 6);
  });
  it("leaves a cone's room to the plan when the patch itself clears the knuckle width", () => {
    const cone = { ...hinge(), hingeStyle: "cone", hingeKnuckleWidth: 10, hingeKnuckles: 15, hingeConeSize: 8, width: 40, depth: 40, height: 16 } as WorkplaneShape;
    const patch = hingeScaledPatch(cone, { width: 80, depth: 80, height: 32, hingeKnuckleWidth: undefined });
    expect(patch.hingeKnuckleWidth).toBeUndefined();
    expect(patch.hingeConeSize).toBeLessThan(6);
  });
});
