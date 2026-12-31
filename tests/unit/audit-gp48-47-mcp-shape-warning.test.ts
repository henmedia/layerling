import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, translate } from "@/lib/i18n";
import { mcpShapeWarning } from "@/lib/mcpShapeWarning";
import { EGG_OPEN_WALL_MAX_CELLS } from "@/lib/eggPlan";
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

describe("GP48-47: shared MCP shape warning helper", () => {
  afterEach(() => {
    setLanguage("en");
  });

  it("warns on egg open wall noRoom and tooMany, and stays silent when cells fit", () => {
    const noRoomEgg = baseShape("egg", {
      eggWidth: 20,
      eggHeight: 30,
      eggParts: "hinge",
      eggOpenWall: true,
      eggOpenWallCell: 60,
      eggOpenWallWeb: 15,
    });
    expect(mcpShapeWarning(noRoomEgg, WS)).toBe(translate("en", "prop.eggOpenWallNoRoom"));

    const tooManyEgg = baseShape("egg", {
      eggWidth: 180,
      eggHeight: 240,
      eggParts: "slip",
      eggOpenWall: true,
      eggOpenWallCell: 4,
      eggOpenWallWeb: 0.8,
    });
    const tooMany = mcpShapeWarning(tooManyEgg, WS);
    expect(tooMany).toBeDefined();
    expect(tooMany).toContain(String(EGG_OPEN_WALL_MAX_CELLS));

    const healthyEgg = baseShape("egg", {
      eggWidth: 45,
      eggHeight: 60,
      eggParts: "hinge",
      eggOpenWall: true,
      eggOpenWallCell: 12,
      eggOpenWallWeb: 2.5,
    });
    expect(mcpShapeWarning(healthyEgg, WS)).toBeUndefined();
  });

  it("warns on panelScale crowdedTicks and labelsThinned, and stays silent on roomy scales", () => {
    const crowded = baseShape("panelScale", {
      height: 1,
      panelScaleType: "linear",
      panelScaleLength: 20,
      panelScaleMin: 0,
      panelScaleMax: 100,
      panelScaleMajorStep: 2,
      panelScaleSubdivisions: 10,
      panelScaleTickWidth: 2,
      panelScaleNumbers: "above",
      panelScaleNumberSize: 6,
    });
    const warning = mcpShapeWarning(crowded, WS);
    expect(warning).toContain(translate("en", "panelScale.crowdedTicks"));
    expect(warning).toContain(translate("en", "panelScale.labelsThinned"));

    const roomy = baseShape("panelScale", {
      height: 1,
      panelScaleType: "linear",
      panelScaleLength: 100,
      panelScaleMin: 0,
      panelScaleMax: 10,
      panelScaleMajorStep: 5,
      panelScaleSubdivisions: 2,
      panelScaleNumbers: "above",
      panelScaleNumberSize: 4,
    });
    expect(mcpShapeWarning(roomy, WS)).toBeUndefined();
  });

  it("warns on hinge leaf collision, snapFit noCatch, braille skipped chars, vesaPlate noRoom, and thread play in English even under non-English UI", () => {
    setLanguage("de");

    const collidingHinge = baseShape("hinge", { width: 40, depth: 40, height: 8, hingeAngle: -100 });
    expect(mcpShapeWarning(collidingHinge, WS)).toBe(translate("en", "prop.hingeAngleCollide"));
    expect(mcpShapeWarning(baseShape("hinge", { width: 40, depth: 40, height: 8, hingeAngle: 0 }), WS)).toBeUndefined();

    const looseSnap = baseShape("snapFit", { snapFitPart: "both", snapFitUndercut: 0.4, snapFitClearance: 0.6 });
    expect(mcpShapeWarning(looseSnap, WS)).toBe(translate("en", "snapFit.noCatch"));
    expect(mcpShapeWarning(baseShape("snapFit", { snapFitPart: "both", snapFitUndercut: 1.5, snapFitClearance: 0.2 }), WS)).toBeUndefined();

    const skippedBraille = baseShape("braille", { brailleText: "Hi €", brailleGrade: "grade1" });
    expect(mcpShapeWarning(skippedBraille, WS)).toBe(translate("en", "braille.skipped", { chars: "€" }));
    expect(mcpShapeWarning(baseShape("braille", { brailleText: "Hi", brailleGrade: "grade1" }), WS)).toBeUndefined();

    const tinyVesa = baseShape("vesaPlate", { width: 30, depth: 30, height: 4, vesaSpacing: 75 });
    expect(mcpShapeWarning(tinyVesa, WS)).toContain("83.5 mm");
    expect(mcpShapeWarning(baseShape("vesaPlate", { width: 100, depth: 100, height: 4, vesaSpacing: 75 }), WS)).toBeUndefined();

    const looseThread = baseShape("thread", { threadRole: "nut", threadDiameter: 6, threadPitch: 1, threadClearance: 1.2 });
    const threadWarning = mcpShapeWarning(looseThread, WS);
    expect(threadWarning).toBeDefined();
    expect(threadWarning).toContain("mm");
    expect(threadWarning).not.toContain("Spiel");
  });

  it("stays silent on ordinary boxes without inspector warnings", () => {
    expect(mcpShapeWarning(baseShape("box"), WS)).toBeUndefined();
  });

  it("wires mcpShapeWarning into both create_shape and update_object in LayerlingEditor.tsx", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const calls = source.match(/mcpShapeWarning\(/g) ?? [];
    expect(calls.length).toBeGreaterThanOrEqual(2);
  });
});
