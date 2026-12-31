import { describe, expect, it } from "vitest";
import { eggPlan, validateEggOpenWallMcpParams } from "@/lib/eggPlan";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { validatePanelScaleMcpParams } from "@/lib/panelScale";
import { pipeFittingFieldsOf, pipeFittingPlan } from "@/lib/pipeFittingPlan";
import { validatePipeFittingMcpParams } from "@/lib/pipeFittingSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";

describe("Audit gp48-54: AI bridge validation vs silent clamping (eggs, dial scale, pipe connectors)", () => {
  it("refuses out-of-range pipeFitting wall, clearance, end diameters, end lengths and non-positive bend radius", () => {
    expect(() => validatePipeFittingMcpParams({ pipeFittingWall: 50 })).toThrow(/0\.8.*12/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingWall: 0.2 })).toThrow(/0\.8.*12/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingClearance: 5 })).toThrow(/0.*2/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingClearance: -0.1 })).toThrow(/0.*2/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingEndADiameter: 2 })).toThrow(/5.*400/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingEndBDiameter: 500 })).toThrow(/5.*400/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingEndCDiameter: 1 })).toThrow(/5.*400/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingEndALength: 2 })).toThrow(/5.*200/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingEndBLength: 300 })).toThrow(/5.*200/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingEndCLength: 0 })).toThrow(/5.*200/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingBendRadius: 0 })).toThrow(/greater than 0|positive/i);
    expect(() => validatePipeFittingMcpParams({ pipeFittingBendRadius: -10 })).toThrow(/greater than 0|positive/i);
  });

  it("refuses out-of-range egg parameters and eggOpenWallWeb exceeding 60% of cell size", () => {
    expect(() => validateEggOpenWallMcpParams({ eggWidth: 0.5 })).toThrow(/1.*1000/);
    expect(() => validateEggOpenWallMcpParams({ eggParts: "screw", eggWidth: 10 })).toThrow(/20.*1000/);
    expect(() => validateEggOpenWallMcpParams({ eggParts: "screw", eggHeight: 20 })).toThrow(/30.*1000/);
    expect(() => validateEggOpenWallMcpParams({ eggWidest: 0.9 })).toThrow(/0\.3.*0\.6/);
    expect(() => validateEggOpenWallMcpParams({ eggBase: 0.9 })).toThrow(/0.*0\.7/);
    expect(() => validateEggOpenWallMcpParams({ eggHole: 0.2 })).toThrow(/0\.5.*20/);
    expect(() => validateEggOpenWallMcpParams({ eggHole: 30 })).toThrow(/0\.5.*20/);
    expect(() => validateEggOpenWallMcpParams({ eggWall: 0.2 })).toThrow(/0\.8.*10/);
    expect(() => validateEggOpenWallMcpParams({ eggGap: 1.5 })).toThrow(/0\.05.*0\.6/);
    expect(() => validateEggOpenWallMcpParams({ eggNeck: 50 })).toThrow(/4.*40/);
    expect(() => validateEggOpenWallMcpParams({ eggPitch: 10 })).toThrow(/1\.5.*8/);
    expect(() => validateEggOpenWallMcpParams({ eggBead: 0.5 })).toThrow(/0\.05.*0\.25/);
    expect(() => validateEggOpenWallMcpParams({ eggTeeth: 2 })).toThrow(/3.*24/);
    expect(() => validateEggOpenWallMcpParams({ eggTeeth: 5.5 })).toThrow(/integer/i);
    expect(() => validateEggOpenWallMcpParams({ eggToothHeight: 0.9 })).toThrow(/0\.02.*0\.6/);
    expect(() => validateEggOpenWallMcpParams({ eggCrackAt: 0.95 })).toThrow(/0\.1.*0\.9/);
    expect(() => validateEggOpenWallMcpParams({ eggCrackWidth: 20 })).toThrow(/0\.2.*10/);
    expect(() => validateEggOpenWallMcpParams({ eggCrackDepth: 20 })).toThrow(/0\.2.*10/);
    // Web > 0.6 * cell was previously accepted (<= 20) and silently clamped to 3.6 mm.
    expect(() => validateEggOpenWallMcpParams({ eggParts: "screw", eggOpenWall: true, eggOpenWallCell: 6, eggOpenWallWeb: 10 })).toThrow(/3\.6/);
  });

  it("reports resolved values for pipeFitting and panelScale, and documents dynamic egg/pipeFitting bounds", () => {
    // panelScale already rejects static out-of-range values:
    expect(() => validatePanelScaleMcpParams({ panelScaleDiameter: 2 })).toThrow(/6.*300/);
    expect(() => validatePanelScaleMcpParams({ panelScaleTickWidth: 10 })).toThrow(/0\.3.*5/);

    // pipeFitting MCP summary matches built pipeFittingPlan even when dynamically clamped (e.g. bend radius):
    const pfAsset = toolbarShapeAssets.find((one) => one.kind === "pipeFitting")!;
    const elbow = makeShapeFromAsset(pfAsset, { x: 0, z: 0, elevation: 0 }, { pipeFittingType: "elbow", pipeFittingBendRadius: 5 });
    const pfSummary = mcpShapeSummary(elbow).settings ?? {};
    const pfPlan = pipeFittingPlan(pipeFittingFieldsOf(elbow));
    expect(pfSummary.pipeFittingBendRadius).toBe(pfPlan.bendRadius);

    // egg valid params still pass:
    expect(() => validateEggOpenWallMcpParams({ eggParts: "screw", eggWidth: 45, eggHeight: 60, eggHole: 0, eggOpenWall: true, eggOpenWallCell: 10, eggOpenWallWeb: 2 })).not.toThrow();
    const eggAsset = toolbarShapeAssets.find((one) => one.kind === "egg")!;
    const egg = makeShapeFromAsset(eggAsset, { x: 0, z: 0, elevation: 0 }, { eggParts: "screw", eggWidth: 45, eggHeight: 60 });
    expect(eggPlan(egg).eggWidth).toBe(45);
  });

  it("lets a broken egg be smaller than halves with a joint, and answers with the hole and neck as built", () => {
    expect(() => validateEggOpenWallMcpParams({ eggParts: "broken", eggWidth: 12, eggHeight: 16 })).not.toThrow();
    expect(() => validateEggOpenWallMcpParams({ eggParts: "screw", eggWidth: 12 })).toThrow(/20/);
    const asset = toolbarShapeAssets.find((one) => one.kind === "egg")!;
    const make = (extra: Record<string, unknown>) => makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, extra as never);
    const holed = make({ eggParts: "whole", eggWidth: 40, eggHeight: 55, eggHole: 18 });
    expect(mcpShapeSummary(holed).settings?.eggHole).toBe(12);
    const necked = make({ eggParts: "screw", eggWidth: 45, eggHeight: 40, eggNeck: 30 });
    const neck = mcpShapeSummary(necked).settings?.eggNeck as number;
    expect(neck).toBeCloseTo(eggPlan(necked).joint!.neck, 2);
    expect(neck).toBeLessThan(30);
    // Values with room stay exactly as they were given.
    expect(mcpShapeSummary(make({ eggParts: "screw", eggWidth: 60, eggHeight: 80, eggHole: 4, eggNeck: 9 })).settings).toMatchObject({ eggHole: 4, eggNeck: 9 });
  });
});
