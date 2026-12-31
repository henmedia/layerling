import { afterEach, describe, expect, it } from "vitest";
import { CAGED_LADDER_THIN } from "@/lib/cagedLadder";
import { ENTRY_STAIRS_THIN } from "@/lib/entryStairs";
import { setLanguage, translate } from "@/lib/i18n";
import { mcpShapeWarning } from "@/lib/mcpShapeWarning";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const WS = DEFAULT_WORKPLANE_WORKSPACE;

function baseShape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: `test-${kind}`,
    kind,
    name: kind,
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 40,
    height: 40,
    rotation: 0,
    color: "#3b82f6",
    ...extra,
  };
}

describe("GP48-50: mcpShapeWarning branches for cagedLadder, entryStairs, gratingPlatform", () => {
  afterEach(() => {
    setLanguage("en");
  });

  it("forwards cagedLadder layout warnings in English and stays silent on healthy ladders", () => {
    setLanguage("de");
    const thinNarrowLadder = baseShape("cagedLadder", {
      height: 60,
      ladderWidth: 8,
      ladderRail: 0.25,
      ladderRung: 0.25,
      ladderRungSpacing: 4,
      ladderCage: true,
      ladderCageWidth: 6,
    });
    const warning = mcpShapeWarning(thinNarrowLadder, WS);
    expect(warning).toBeDefined();
    expect(warning).toContain(translate("en", "cagedLadder.cageNarrow"));
    expect(warning).toContain(translate("en", "cagedLadder.thin", { width: `${CAGED_LADDER_THIN} mm` }));

    const healthyLadder = baseShape("cagedLadder", {
      height: 80,
      ladderWidth: 16,
      ladderRail: 1.5,
      ladderRung: 1.2,
      ladderRungSpacing: 10,
      ladderFirstRung: 8,
      ladderBrackets: 2,
      ladderBracketBottom: 10,
      ladderBracketTop: 10,
      ladderBracketThickness: 1.2,
      ladderCage: false,
    });
    expect(mcpShapeWarning(healthyLadder, WS)).toBeUndefined();
  });

  it("forwards entryStairs layout warnings in English and stays silent on healthy stairs", () => {
    setLanguage("de");
    const badStairs = baseShape("entryStairs", {
      stairsStyle: "wood",
      stairsRise: 12,
      stairsRisers: 4,
      stairsPlank: 5,
      stairsRailing: "both",
      stairsRailThickness: 0.25,
    });
    const warning = mcpShapeWarning(badStairs, WS);
    expect(warning).toBeDefined();
    expect(warning).toContain(translate("en", "entryStairs.plankThick"));
    expect(warning).toContain(translate("en", "entryStairs.thin", { width: `${ENTRY_STAIRS_THIN} mm` }));

    const healthyStairs = baseShape("entryStairs", {
      stairsStyle: "concrete",
      stairsRise: 20,
      stairsRisers: 4,
      stairsWidth: 30,
      stairsTread: 6,
      stairsLanding: 12,
      stairsRailing: "none",
    });
    expect(mcpShapeWarning(healthyStairs, WS)).toBeUndefined();
  });

  it("forwards gratingPlatform layout warnings in English and stays silent on healthy platforms", () => {
    setLanguage("de");
    const filledPlatform = baseShape("gratingPlatform", {
      platformLength: 20,
      platformWidth: 20,
      platformFrame: 12,
      platformMinimum: 0.8,
    });
    expect(mcpShapeWarning(filledPlatform, WS)).toContain(
      translate("en", "gratingPlatform.frameFills", { width: "0.8 mm" }),
    );

    const thinBarsPlatform = baseShape("gratingPlatform", {
      platformLength: 60,
      platformWidth: 40,
      platformFrame: 2,
      platformGrating: "open",
      platformBar: 0.4,
      platformGap: 2,
      platformCrossBar: 0.8,
      platformCrossSpacing: 10,
      platformMinimum: 0.8,
    });
    expect(mcpShapeWarning(thinBarsPlatform, WS)).toContain(
      translate("en", "gratingPlatform.thinBars", { width: "0.8 mm" }),
    );

    const healthyPlatform = baseShape("gratingPlatform", {
      platformLength: 60,
      platformWidth: 40,
      platformThickness: 3,
      platformFrame: 3,
      platformGrating: "open",
      platformBar: 1.5,
      platformGap: 2,
      platformCrossBar: 1.2,
      platformCrossSpacing: 10,
      platformMinimum: 0.8,
      platformRailFront: false,
      platformRailBack: false,
      platformRailLeft: false,
      platformRailRight: false,
    });
    expect(mcpShapeWarning(healthyPlatform, WS)).toBeUndefined();
  });
});
