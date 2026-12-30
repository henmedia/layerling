import { describe, expect, it } from "vitest";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { pipeFittingResolvedPatch } from "@/lib/pipeFittingPlan";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";

describe("audit gp48-08: restoreGroupedChildren keeps a part on what it stands on when its own measures keep it higher than its box", () => {
  it("keeps the bottom of a pipe fitting shrunk past its least end lengths", () => {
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
    const expectedBottom = (shrunk.elevation ?? 0) + ((pf.elevation ?? 0) - (group.elevation ?? 0)) * 0.5;
    const restored = restoreGroupedChildren(shrunk);
    const restoredPf = restored.find((s) => s.kind === "pipeFitting")!;
    expect(restoredPf.height).toBeGreaterThan(pf.height * 0.5 + 1);
    expect(restoredPf.elevation ?? 0).toBeCloseTo(expectedBottom, 4);
  });

  it("keeps the bottom of a turning knob shrunk past its least height", () => {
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
    const expectedBottom = (shrunk.elevation ?? 0) + ((knob.elevation ?? 0) - (group.elevation ?? 0)) * 0.4;
    const restored = restoreGroupedChildren(shrunk);
    const restoredKnob = restored.find((s) => s.kind === "turningKnob")!;
    expect(restoredKnob.elevation ?? 0).toBeCloseTo(expectedBottom, 4);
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
