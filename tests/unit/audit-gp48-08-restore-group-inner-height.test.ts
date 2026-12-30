import { describe, expect, it } from "vitest";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { pipeFittingResolvedPatch } from "@/lib/pipeFittingPlan";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";

describe("audit gp48-08: restoreGroupedChildren preserves vertical center when innerMeasuresScaledPatch clamps height", () => {
  it("keeps pipeFitting centered at its scaled group center when shrunk past minimum end lengths", () => {
    const boxAsset = toolbarShapeAssets.find((a) => a.kind === "box")!;
    const pfAsset = toolbarShapeAssets.find((a) => a.kind === "pipeFitting")!;
    const box = makeShapeFromAsset(boxAsset, -60, 0);
    let pf = makeShapeFromAsset(pfAsset, 20, 0);
    pf = canonicalizeShape({
      ...pf,
      ...pipeFittingResolvedPatch(pf, {
        pipeFittingType: "elbow",
        pipeFittingEndADiameter: 30,
        pipeFittingEndBDiameter: 30,
        pipeFittingEndALength: 15,
        pipeFittingEndBLength: 15,
        pipeFittingAngle: 90,
        pipeFittingBendRadius: 35,
      }),
      elevation: 10,
    });
    const group = groupedShape([box, pf])!;
    // Shrink uniformly by 0.5x so raw stretched height is smaller than pipeFitting's clamped minimum height.
    const shrunk = canonicalizeShape({
      ...group,
      width: shapeWidth(group) * 0.5,
      depth: shapeDepth(group) * 0.5,
      height: group.height * 0.5,
    });
    const expectedCenterY = (shrunk.elevation ?? 0) + (((pf.elevation ?? 0) + pf.height / 2 - (group.elevation ?? 0)) * 0.5);
    const restored = restoreGroupedChildren(shrunk);
    const restoredPf = restored.find((s) => s.kind === "pipeFitting")!;
    const actualCenterY = (restoredPf.elevation ?? 0) + restoredPf.height / 2;
    expect(Math.abs(actualCenterY - expectedCenterY)).toBeLessThan(0.05);
  });

  it("keeps turningKnob centered at its scaled group center when height is clamped by innerMeasuresScaledPatch", () => {
    const boxAsset = toolbarShapeAssets.find((a) => a.kind === "box")!;
    const knobAsset = toolbarShapeAssets.find((a) => a.kind === "turningKnob")!;
    const box = makeShapeFromAsset(boxAsset, -50, 0);
    const knob = canonicalizeShape({ ...makeShapeFromAsset(knobAsset, 20, 0), elevation: 12 });
    const group = groupedShape([box, knob])!;
    const shrunk = canonicalizeShape({
      ...group,
      width: shapeWidth(group) * 0.4,
      depth: shapeDepth(group) * 0.4,
      height: group.height * 0.4,
    });
    const expectedCenterY = (shrunk.elevation ?? 0) + (((knob.elevation ?? 0) + knob.height / 2 - (group.elevation ?? 0)) * 0.4);
    const restored = restoreGroupedChildren(shrunk);
    const restoredKnob = restored.find((s) => s.kind === "turningKnob")!;
    const actualCenterY = (restoredKnob.elevation ?? 0) + restoredKnob.height / 2;
    expect(Math.abs(actualCenterY - expectedCenterY)).toBeLessThan(0.05);
  });

  it("leaves un-resized groups with pipeFitting completely unchanged", () => {
    const boxAsset = toolbarShapeAssets.find((a) => a.kind === "box")!;
    const pfAsset = toolbarShapeAssets.find((a) => a.kind === "pipeFitting")!;
    const box = makeShapeFromAsset(boxAsset, -50, 0);
    const pf = makeShapeFromAsset(pfAsset, 20, 0);
    const group = groupedShape([box, pf])!;
    const restored = restoreGroupedChildren(group);
    const restoredPf = restored.find((s) => s.kind === "pipeFitting")!;
    expect(restoredPf.elevation ?? 0).toBeCloseTo(pf.elevation ?? 0, 4);
    expect(restoredPf.height).toBeCloseTo(pf.height, 4);
  });
});
