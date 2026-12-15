import { describe, expect, it } from "vitest";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { normalizePictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
// @ts-expect-error - the bridge is plain JavaScript without types.
import { lookupSettingSchema, tools } from "../../scripts/layerling-mcp-tools.mjs";
// @ts-expect-error - same.
import { flattenShapeSettings, unknownShapeSettings } from "../../scripts/layerling-mcp-shape-settings.mjs";

const pictureFrameAsset = toolbarShapeAssets.find((asset) => asset.kind === "pictureFrame")!;
const toolProperties = (name: string) =>
  (tools as Array<{ name: string; inputSchema: { properties: Record<string, unknown> } }>).find((tool) => tool.name === name)!.inputSchema.properties;

describe("audit gp3-03: read-only pictureFrameHangersNoRoom round-trip in MCP settings", () => {
  it("accepts a pictureFrame settings block read from read_scene when sent back to update_object or create_shape", () => {
    const narrow = normalizePictureFrameSettings({ profileWidth: 10, profileHeight: 8, hangers: "center" });
    const shape = { ...makeShapeFromAsset(pictureFrameAsset, { x: 0, z: 0, elevation: 0 }), pictureFrame: narrow };
    const summary = mcpShapeSummary(shape);

    expect(summary.settings?.pictureFrameHangersNoRoom).toBe(true);
    expect(typeof summary.settings?.pictureFrame).toBe("string");

    for (const toolName of ["layerling_update_object", "layerling_create_shape"]) {
      const opts = { schema: lookupSettingSchema, toolProperties: toolProperties(toolName), kind: "pictureFrame" };
      expect(unknownShapeSettings({ id: shape.id, settings: summary.settings }, opts)).toEqual([]);
      const flattened = flattenShapeSettings({ id: shape.id, settings: summary.settings }, opts);
      expect(flattened.pictureFrame).toBe(summary.settings?.pictureFrame);
      expect("pictureFrameHangersNoRoom" in flattened).toBe(false);
    }
  });

  it("still rejects genuinely unknown setting names alongside read-only markers", () => {
    const opts = { schema: lookupSettingSchema, toolProperties: toolProperties("layerling_update_object"), kind: "pictureFrame" };
    expect(unknownShapeSettings({ id: "f1", settings: { pictureFrameHangersNoRoom: true, inventedKey: 1 } }, opts)).toEqual(["inventedKey"]);
    expect(() => flattenShapeSettings({ id: "f1", settings: { pictureFrameHangersNoRoom: true, inventedKey: 1 } }, opts)).toThrow(/Unknown setting: inventedKey/);
  });
});
