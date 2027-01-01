import { describe, expect, it } from "vitest";
import { latticeTowerLayout } from "@/lib/latticeTower";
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

  it("keeps wall bracket bolt holes clear of the rings at small towerReach", () => {
    const cases = [
      { towerPart: "wallBracket" as const, towerFace: 30, towerLeg: 4, towerPlate: 4, towerMargin: 8, towerBolt: 4, towerReach: 6.15, towerBracketHeight: 8 },
      { towerPart: "wallBracket" as const, towerFace: 20, towerLeg: 8, towerPlate: 3, towerMargin: 6, towerBolt: 3.2, towerReach: 1, towerBracketHeight: 6 },
      { towerPart: "wallBracket" as const, towerFace: 30, towerLeg: 4, towerPlate: 4, towerMargin: 16, towerBolt: 4, towerReach: 6.15, towerBracketHeight: 8 },
      { towerPart: "wallBracket" as const, towerFace: 30, towerLeg: 4, towerPlate: 3, towerMargin: 8, towerBolt: 3.2, towerReach: 8.3, towerBracketHeight: 6 },
    ];
    for (const fields of cases) {
      const layout = latticeTowerLayout(fields);
      const rings = layout.rods;
      const bolts = layout.holes.slice(2);
      for (const bolt of bolts) {
        const bx = bolt.from.x;
        const bz0 = Math.min(bolt.from.z, bolt.to.z);
        const bz1 = Math.max(bolt.from.z, bolt.to.z);
        for (const ring of rings) {
          const cz = Math.max(bz0, Math.min(bz1, ring.from.z));
          const dist = Math.hypot(bx - ring.from.x, cz - ring.from.z);
          expect(dist).toBeGreaterThanOrEqual(ring.radius + bolt.radius - 1e-6);
        }
      }
    }
    // Narrow margin with overlapping wall strip warns noBolts instead of cutting the ring.
    expect(latticeTowerLayout(cases[0]).warnings).toContain("noBolts");
    // Wide margin still places both bolts cleanly outside the rings.
    expect(latticeTowerLayout(cases[2]).holes.length).toBe(4);
    expect(latticeTowerLayout(cases[2]).warnings).not.toContain("noBolts");
  });
});
