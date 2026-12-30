import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { validatePipeFittingMcpParams } from "@/lib/pipeFittingSettings";
import { pipeFittingMcpUpdatePatch } from "@/lib/pipeFittingPlan";
import * as panelScaleModule from "@/lib/panelScale";
import * as eggPlanModule from "@/lib/eggPlan";
// @ts-expect-error plain JS MCP bridge module
import { kindNotes } from "../../scripts/layerling-mcp-shape-settings.mjs";
// @ts-expect-error plain JS MCP bridge module
import { shapeSettingSchema } from "../../scripts/layerling-mcp-tools.mjs";

const ROOT = join(process.cwd());

describe("audit gp48-07: AI bridge validation, summaries, descriptions, and SKILL.md", () => {
  it("keeps all three SKILL.md copies identical and under 26,000 characters", () => {
    const paths = [
      ".agents/skills/layerling-mcp-skill/SKILL.md",
      ".claude/skills/layerling-mcp-skill/SKILL.md",
      "docs/skills/layerling-mcp-skill/SKILL.md",
    ];
    const contents = paths.map((p) => readFileSync(join(ROOT, p), "utf8"));
    expect(contents[1]).toBe(contents[0]);
    expect(contents[2]).toBe(contents[0]);
    expect(contents[0].length).toBeLessThan(26_000);
  });

  it("describes coupler, curved branch, panelScale, and eggOpenWall accurately in MCP kindNotes and schema", () => {
    const notes = kindNotes as Record<string, string>;
    expect(notes.pipeFitting).toContain("coupler");
    expect(notes.pipeFitting).toContain("pipeFittingCurvedBranch");
    expect(notes.pipeFitting).toContain("pipeFittingMiddleLength");
    expect(notes.panelScale).toContain("dial");
    expect(notes.panelScale).toContain("linear");
    expect(notes.egg).toContain("eggOpenWall");

    const schema = shapeSettingSchema as Record<string, { description?: string; minimum?: number; maximum?: number }>;
    expect(schema.pipeFittingType.description).not.toMatch(/at Y = 0|along \+Y/);
    expect(schema.panelScaleAngle.minimum).toBe(30);
    expect(schema.panelScaleAngle.maximum).toBe(360);
    expect(schema.eggOpenWallCell.minimum).toBe(4);
    expect(schema.eggOpenWallCell.maximum).toBe(60);
  });

  it("reports only active resolved panelScale settings in mcpShapeSummary", () => {
    const asset = toolbarShapeAssets.find((a) => a.kind === "panelScale")!;
    const dial = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, { panelScaleType: "dial", panelScaleDiameter: 30, panelScaleAngle: 270 });
    const dialSummary = mcpShapeSummary(dial).settings ?? {};
    expect(dialSummary.panelScaleType).toBe("dial");
    expect(dialSummary.panelScaleDiameter).toBe(30);
    expect(dialSummary.panelScaleLength).toBeUndefined();

    const linear = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, { panelScaleType: "linear", panelScaleLength: 80, panelScaleNumbers: "outside" });
    const linearSummary = mcpShapeSummary(linear).settings ?? {};
    expect(linearSummary.panelScaleType).toBe("linear");
    expect(linearSummary.panelScaleLength).toBe(80);
    expect(linearSummary.panelScaleNumbers).toBe("left");
    expect(linearSummary.panelScaleDiameter).toBeUndefined();
    expect(linearSummary.panelScaleAngle).toBeUndefined();
    expect(linearSummary.panelScaleArc).toBeUndefined();
  });

  it("refuses contradictory pipeFitting settings via MCP validation", () => {
    expect(() => validatePipeFittingMcpParams({ pipeFittingType: "elbow", pipeFittingCurvedBranch: true })).toThrow(/tee and wye/i);
    expect(() => validatePipeFittingMcpParams({ pipeFittingType: "coupler", pipeFittingCurvedBranch: true })).toThrow(/tee and wye/i);
    expect(() => validatePipeFittingMcpParams({ pipeFittingType: "elbow", pipeFittingMiddleLength: 20 })).toThrow(/coupler/i);
    expect(() => validatePipeFittingMcpParams({ pipeFittingType: "coupler", pipeFittingAngle: 45 })).toThrow(/coupler/i);
    expect(() => validatePipeFittingMcpParams({ pipeFittingType: "wye", pipeFittingCurvedBranch: true, pipeFittingAngle: 45 })).toThrow(/60.*90/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingType: "wye", pipeFittingCurvedBranch: false, pipeFittingAngle: 75 })).toThrow(/30.*60/);

    const asset = toolbarShapeAssets.find((a) => a.kind === "pipeFitting")!;
    const coupler = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, { pipeFittingType: "coupler" });
    expect(() => pipeFittingMcpUpdatePatch(coupler, { pipeFittingCurvedBranch: true }, { pipeFittingCurvedBranch: true })).toThrow(/tee and wye/i);
    expect(() => pipeFittingMcpUpdatePatch(coupler, { pipeFittingMiddleLength: 30 }, { pipeFittingMiddleLength: 30 })).not.toThrow();
  });

  it("refuses invalid or contradictory panelScale settings via MCP validation", () => {
    const validate = (panelScaleModule as Record<string, unknown>).validatePanelScaleMcpParams as
      | ((params: Record<string, unknown>, currentType?: string) => void)
      | undefined;
    expect(typeof validate).toBe("function");
    expect(() => validate!({ panelScaleType: "bogus" })).toThrow(/panelScaleType/);
    expect(() => validate!({ panelScaleType: "linear", panelScaleArc: true })).toThrow(/dial/i);
    expect(() => validate!({ panelScaleType: "dial", panelScaleNumbers: "left" })).toThrow(/outside|none/i);
    expect(() => validate!({ panelScaleAngle: 10 })).toThrow(/30.*360/);
    expect(() => validate!({ panelScaleSteps: 2.5 })).toThrow(/integer|whole/i);
    expect(() => validate!({ panelScaleType: "dial", panelScaleAngle: 270, panelScaleSteps: 10, panelScaleArc: true })).not.toThrow();
  });

  it("refuses eggOpenWall on solid whole/crack eggs and out-of-range cell/web/seed via MCP validation", () => {
    const validate = (eggPlanModule as Record<string, unknown>).validateEggOpenWallMcpParams as
      | ((params: Record<string, unknown>, currentParts?: string) => void)
      | undefined;
    expect(typeof validate).toBe("function");
    expect(() => validate!({ eggOpenWall: true })).toThrow(/screw.*hinge.*broken/i);
    expect(() => validate!({ eggParts: "whole", eggOpenWall: true })).toThrow(/whole/i);
    expect(() => validate!({ eggParts: "crack", eggOpenWall: true })).toThrow(/crack/i);
    expect(() => validate!({ eggParts: "hinge", eggOpenWall: true, eggOpenWallCell: 2 })).toThrow(/4.*60/);
    expect(() => validate!({ eggParts: "hinge", eggOpenWall: true, eggOpenWallWeb: 0.2 })).toThrow(/0\.8.*20/);
    expect(() => validate!({ eggParts: "hinge", eggOpenWall: true, eggOpenWallSeed: 0 })).toThrow(/1.*9999/);
    expect(() => validate!({ eggParts: "hinge", eggOpenWall: true, eggOpenWallCell: 10, eggOpenWallWeb: 2, eggOpenWallSeed: 3 })).not.toThrow();
  });
});
