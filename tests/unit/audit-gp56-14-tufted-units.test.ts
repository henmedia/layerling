import { describe, expect, it } from "vitest";
import { propertyUsesLengthUnit } from "@/components/workplane/ShapeInspector";

/** Audit gp56-14: beside Spacing and Depth in inches, the other lengths of the pattern Tufted stood in millimetres. */
describe("audit gp56-14: the lengths of the pattern Tufted follow the unit", () => {
  it.each(["surfaceTuftHeight", "surfaceTuftSeamWidth", "surfaceTuftSurfaceSize", "surfaceTuftSurfaceDepth", "surfaceTuftButtonSize", "surfaceTuftButtonSurfaceSize", "surfaceTuftButtonSurfaceDepth"])("%s is a length", (id) => {
    expect(propertyUsesLengthUnit(id)).toBe(true);
  });

  it.each(["surfaceTuftPuff", "surfaceTuftCurve", "surfaceTuftFolds", "surfaceTuftSeamDepth", "surfaceTuftButtonHeight"])("%s is a percentage", (id) => {
    expect(propertyUsesLengthUnit(id)).toBe(false);
  });
});
