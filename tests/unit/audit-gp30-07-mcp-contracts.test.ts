import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error - plain JS MCP definitions
import { shapeSettingSchema, tools } from "../../scripts/layerling-mcp-tools.mjs";
// @ts-expect-error - plain JS MCP shape settings
import { flattenShapeSettings, settingKinds } from "../../scripts/layerling-mcp-shape-settings.mjs";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { mcpValidateMakeLidParams } from "@/lib/layerlingMcpProtocol";
import { MAX_LID_GASKET_DEPTH, MAX_LID_GASKET_RISE, MAX_LID_GASKET_WIDTH, MIN_LID_GASKET_DEPTH, MIN_LID_GASKET_RISE, MIN_LID_GASKET_WIDTH } from "@/lib/lidGasket";
import { LID_SPLITS, LID_TYPES } from "@/lib/lidTool";
import { BRICK_TYPES } from "@/lib/brick";
import type { WorkplaneShape } from "@/types/layerling";

type ToolDef = { name: string; inputSchema: { properties?: Record<string, Record<string, unknown>> } };
const toolList = tools as ToolDef[];
const makeLidProps = toolList.find((t) => t.name === "layerling_make_lid")!.inputSchema.properties!;

describe("Audit gp30-07: MCP contracts and validation for PRs #2939-#2948", () => {
  it("mcpValidateMakeLidParams validates split enum and positive gasket dimensions while accepting valid inputs", () => {
    for (const split of LID_SPLITS) {
      expect(() => mcpValidateMakeLidParams({ split }, LID_TYPES)).not.toThrow();
    }
    expect(() => mcpValidateMakeLidParams({ split: "DOORS", gasketWidth: "2", gasketDepth: "1.6", gasketRise: "0.4" }, LID_TYPES)).not.toThrow();

    expect(() => mcpValidateMakeLidParams({ split: "door" }, LID_TYPES)).toThrow(/split must be one of/);
    expect(() => mcpValidateMakeLidParams({ split: "bogus" }, LID_TYPES)).toThrow(/split must be one of/);
    expect(() => mcpValidateMakeLidParams({ gasketWidth: 0 }, LID_TYPES)).toThrow(/gasketWidth must be greater than 0/);
    expect(() => mcpValidateMakeLidParams({ gasketWidth: -2 }, LID_TYPES)).toThrow(/gasketWidth must be greater than 0/);
    expect(() => mcpValidateMakeLidParams({ gasketDepth: "0" }, LID_TYPES)).toThrow(/gasketDepth must be greater than 0/);
    expect(() => mcpValidateMakeLidParams({ gasketRise: -0.4 }, LID_TYPES)).toThrow(/gasketRise must be greater than 0/);
  });

  it("declares JSON schema bounds for gasket dimensions matching lidGasket constants", () => {
    expect(makeLidProps.gasketWidth).toMatchObject({ type: "number", minimum: MIN_LID_GASKET_WIDTH, maximum: MAX_LID_GASKET_WIDTH });
    expect(makeLidProps.gasketDepth).toMatchObject({ type: "number", minimum: MIN_LID_GASKET_DEPTH, maximum: MAX_LID_GASKET_DEPTH });
    expect(makeLidProps.gasketRise).toMatchObject({ type: "number", minimum: MIN_LID_GASKET_RISE, maximum: MAX_LID_GASKET_RISE });
    expect(makeLidProps.split.enum).toEqual([...LID_SPLITS]);
  });

  it("does not offer removed brick types in MCP schema but still reads them in mcpShapeSummary", () => {
    const schema = shapeSettingSchema as Record<string, { enum?: string[] }>;
    expect(schema.brickType.enum).toEqual([...BRICK_TYPES]);
    for (const removed of ["axle", "pin", "beam", "crank"]) {
      expect(schema.brickType.enum).not.toContain(removed);
      const legacyBrick = {
        id: `legacy-${removed}`,
        name: "Legacy brick",
        kind: "brick",
        color: "#888888",
        x: 0,
        z: 0,
        width: 16,
        depth: 8,
        height: 9.6,
        size: 16,
        rotation: 0,
        brickType: removed,
      } as unknown as WorkplaneShape;
      const summary = mcpShapeSummary(legacyBrick);
      expect(summary.settings?.brickType).toBe(removed);
    }
  });

  it("keeps pictureFrameHingeNoRoom round-trippable, headNeckStraight reachable, and all three SKILL.md copies identical under 26,000 chars", () => {
    expect((settingKinds as Record<string, string[]>).headNeckStraight).toEqual(["head"]);
    const flat = flattenShapeSettings(
      { id: "f1", settings: { pictureFrame: { pictures: "hinge" }, pictureFrameHingeNoRoom: true } },
      { schema: shapeSettingSchema, toolProperties: {}, kind: "pictureFrame" },
    ) as Record<string, unknown>;
    expect(flat.pictureFrame).toEqual({ pictures: "hinge" });
    expect("pictureFrameHingeNoRoom" in flat).toBe(false);

    const copies = [
      ".agents/skills/layerling-mcp-skill/SKILL.md",
      ".claude/skills/layerling-mcp-skill/SKILL.md",
      "docs/skills/layerling-mcp-skill/SKILL.md",
    ].map((file) => readFileSync(file, "utf8").replace(/\r\n/g, "\n"));
    expect(copies[0]).toBe(copies[1]);
    expect(copies[1]).toBe(copies[2]);
    expect(copies[0].length).toBeLessThan(26_000);
  });
});
