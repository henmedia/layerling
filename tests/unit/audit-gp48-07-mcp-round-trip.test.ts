import { describe, expect, it } from "vitest";
import { validateEggOpenWallMcpParams, EGG_PARTS } from "@/lib/eggPlan";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { validatePanelScaleMcpParams } from "@/lib/panelScale";
import { PIPE_FITTING_TYPES, validatePipeFittingMcpParams } from "@/lib/pipeFittingSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

// What the bridge reports about a shape can be sent back to it as it is: an assistant that copies a shape does just that.
function reported(kind: string, settings: Partial<WorkplaneShape>): Record<string, unknown> {
  const asset = toolbarShapeAssets.find((one) => one.kind === kind)!;
  return { ...(mcpShapeSummary(makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, settings)).settings ?? {}) };
}

describe("settings the AI bridge reports are accepted back", () => {
  for (const pipeFittingType of PIPE_FITTING_TYPES) for (const pipeFittingCurvedBranch of [false, true]) {
    it(`pipe fitting ${pipeFittingType}${pipeFittingCurvedBranch ? ", curved branch" : ""}`, () => {
      const settings = reported("pipeFitting", { pipeFittingType, pipeFittingCurvedBranch });
      expect(settings.pipeFittingType).toBe(pipeFittingType);
      expect(() => validatePipeFittingMcpParams(settings)).not.toThrow();
    });
  }
  for (const panelScaleType of ["dial", "linear"] as const) it(`panel scale ${panelScaleType}`, () => {
    const settings = reported("panelScale", { panelScaleType });
    expect(() => validatePanelScaleMcpParams(settings)).not.toThrow();
  });
  for (const eggParts of EGG_PARTS) for (const eggOpenWall of [false, true]) it(`egg ${eggParts}, open wall ${eggOpenWall}`, () => {
    const settings = reported("egg", { eggParts, eggOpenWall });
    expect(() => validateEggOpenWallMcpParams(settings)).not.toThrow();
    const halves = eggParts !== "whole" && eggParts !== "crack";
    expect(settings.eggOpenWall === true).toBe(eggOpenWall && halves);
  });
});
