import { describe, expect, it } from "vitest";
import { mcpShapeWarning } from "@/lib/mcpShapeWarning";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";

const towerBase = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "latticeTower")!);

describe("audit gp54-04: latticeTower MCP warning", () => {
  it("uses the wall bracket bolt warning when a wall bracket has no room for bolts", () => {
    const bracket = {
      ...towerBase,
      towerPart: "wallBracket" as const,
      towerBracketHeight: 2,
      towerBolt: 4,
      towerMargin: 20,
    };
    const warning = mcpShapeWarning(bracket, DEFAULT_WORKPLANE_WORKSPACE);
    expect(warning).toContain("wider plate edge or a higher bracket");

    const basePlate = {
      ...towerBase,
      towerPart: "basePlate" as const,
      towerBolt: 4,
      towerMargin: 2,
    };
    const plateWarning = mcpShapeWarning(basePlate, DEFAULT_WORKPLANE_WORKSPACE);
    expect(plateWarning).toBe("There is no room for the bolt holes: they need a wider plate edge.");
  });
});
