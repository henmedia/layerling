import { describe, expect, it } from "vitest";
import { shapeSettingSchema } from "../../scripts/layerling-mcp-tools.mjs";

describe("audit gp5-42: MCP taper setting descriptions match SHAPES_WITHOUT_TAPER", () => {
  it("lists trapezohedron in every taper and twist setting description", () => {
    for (const key of ["taperTopWidth", "taperTopDepth", "taperBottomWidth", "taperBottomDepth", "extrudeTwist", "extrudeTopOffsetX", "extrudeTopOffsetZ"] as const) {
      expect(shapeSettingSchema[key].description).toContain("trapezohedron");
    }
  });
});
