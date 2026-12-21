import { describe, expect, it } from "vitest";
// @ts-expect-error - plain JS MCP bridge module
import { lookupSettingSchema, tools } from "../../scripts/layerling-mcp-tools.mjs";
// @ts-expect-error - plain JS MCP bridge module
import { flattenShapeSettings, unknownShapeSettings } from "../../scripts/layerling-mcp-shape-settings.mjs";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import type { PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import type { WorkplaneShape } from "@/types/layerling";

const toolProperties = (name: string) =>
  (tools as Array<{ name: string; inputSchema: { properties: Record<string, unknown> } }>).find((tool) => tool.name === name)!.inputSchema.properties;

function makePictureFrame(pictureFrame: PictureFrameSettings): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === "pictureFrame")!;
  return {
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    pictureFrame,
  };
}

describe("Audit gp26-07: pictureFrame read_scene settings round-trip through MCP flattenShapeSettings", () => {
  const schema = lookupSettingSchema as Record<string, unknown>;
  const createProps = toolProperties("layerling_create_shape");
  const updateProps = toolProperties("layerling_update_object");

  it("accepts and strips pictureFrameTurnButtons read-only marker emitted when turn buttons fit", () => {
    const summary = mcpShapeSummary(makePictureFrame({ turnButtons: "one" }));
    expect(summary.settings?.pictureFrameTurnButtons).toBeGreaterThan(0);
    expect(unknownShapeSettings({ settings: summary.settings }, { schema, toolProperties: createProps })).toEqual([]);
    const flattened = flattenShapeSettings(
      { kind: "pictureFrame", settings: summary.settings },
      { schema, toolProperties: createProps, kind: "pictureFrame" },
    );
    expect(flattened.pictureFrame).toBe(summary.settings?.pictureFrame);
    expect("pictureFrameTurnButtons" in flattened).toBe(false);
  });

  it("accepts and strips pictureFrameTurnButtonsNoRoom read-only marker emitted when moulding has no room", () => {
    const summary = mcpShapeSummary(makePictureFrame({ turnButtons: "one", profileWidth: 8, profileHeight: 6 }));
    expect(summary.settings?.pictureFrameTurnButtonsNoRoom).toBe(true);
    expect(unknownShapeSettings({ settings: summary.settings }, { schema, toolProperties: updateProps })).toEqual([]);
    const flattened = flattenShapeSettings(
      { id: "pf-1", settings: summary.settings },
      { schema, toolProperties: updateProps, kind: "pictureFrame" },
    );
    expect(flattened.pictureFrame).toBe(summary.settings?.pictureFrame);
    expect("pictureFrameTurnButtonsNoRoom" in flattened).toBe(false);
  });

  it("still strips pictureFrameHangersNoRoom and rejects genuinely unknown pictureFrame settings", () => {
    const summary = mcpShapeSummary(makePictureFrame({ hangers: "center", profileWidth: 8, profileHeight: 6 }));
    expect(summary.settings?.pictureFrameHangersNoRoom).toBe(true);
    const flattened = flattenShapeSettings(
      { kind: "pictureFrame", settings: summary.settings },
      { schema, toolProperties: createProps, kind: "pictureFrame" },
    );
    expect("pictureFrameHangersNoRoom" in flattened).toBe(false);
    expect(() =>
      flattenShapeSettings(
        { kind: "pictureFrame", settings: { pictureFrameMadeUp: 1 } },
        { schema, toolProperties: createProps, kind: "pictureFrame" },
      ),
    ).toThrow(/Unknown setting: pictureFrameMadeUp/);
  });
});
