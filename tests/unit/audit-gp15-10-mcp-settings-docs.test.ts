import { describe, expect, it } from "vitest";
import { shapeSupportsTaper } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { creatableShapeKinds, shapeSettingSchema, tools } from "../../scripts/layerling-mcp-tools.mjs";

const TAPER_AND_TWIST_KEYS = [
  "taperTopWidth",
  "taperTopDepth",
  "taperBottomWidth",
  "taperBottomDepth",
  "extrudeTwist",
  "extrudeTopOffsetX",
  "extrudeTopOffsetZ",
] as const;

describe("audit gp15-10: MCP setting descriptions match code exclusions and options", () => {
  it("lists every non-taperable creatable shape kind in all 7 taper/twist/offset descriptions", () => {
    const excluded = creatableShapeKinds.filter(
      (kind: string) => kind !== "cube" && !shapeSupportsTaper(kind as WorkplaneShape["kind"]),
    );
    expect(excluded.length).toBeGreaterThan(0);

    for (const key of TAPER_AND_TWIST_KEYS) {
      const desc = shapeSettingSchema[key].description;
      const missing = excluded.filter((kind: string) => !new RegExp(`\\b${kind}\\b`).test(desc));
      expect(missing, `${key} description is missing excluded kinds`).toEqual([]);
    }
  });

  it("includes slip in layerling_make_mold shrinkage description", () => {
    const moldTool = tools.find((entry: { name: string }) => entry.name === "layerling_make_mold") as {
      inputSchema: { properties: Record<string, { description?: string }> };
    };
    expect(moldTool).toBeDefined();
    const desc = moldTool.inputSchema.properties.shrinkage.description ?? "";
    expect(desc).toContain("halves and slip");
  });
});
