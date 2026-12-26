import { describe, expect, it } from "vitest";
import { BLEND_RADIUS, drawnBlendRadius } from "@/lib/blendLimits";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const part = (id: string, x: number): WorkplaneShape => canonicalizeShape({
  id, name: id, kind: "box", color: "#e64b3c", x, z: 0, elevation: 0, rotation: 0, size: 20, width: 20, depth: 20, height: 20,
} as WorkplaneShape);

const blend = (scale: number): WorkplaneShape => canonicalizeShape({
  ...part("blend", 0), kind: "group", groupOperation: "blend", blendRadius: 4,
  width: 40 * scale, depth: 20 * scale, height: 20 * scale, size: 40 * scale,
  groupedBaseWidth: 40, groupedBaseDepth: 20, groupedBaseHeight: 20,
  groupedShapes: [part("a", -10), part("b", 10)],
} as WorkplaneShape);

describe("audit gp35-51: drawnBlendRadius stays within BLEND_RADIUS at extreme scales", () => {
  it("clamps shrunk and enlarged blends to [min, max] so MCP roundtrips succeed", () => {
    const shrunk = blend(0.1);
    const huge = blend(30);
    expect(drawnBlendRadius(shrunk)).toBe(BLEND_RADIUS.min);
    expect(drawnBlendRadius(huge)).toBe(BLEND_RADIUS.max);
    expect(mcpShapeSummary(shrunk)).toMatchObject({ blendRadius: BLEND_RADIUS.min });
    expect(mcpShapeSummary(huge)).toMatchObject({ blendRadius: BLEND_RADIUS.max });
    // Normal scales stay identical.
    expect(drawnBlendRadius(blend(1))).toBe(4);
    expect(drawnBlendRadius(blend(2))).toBe(8);
    expect(drawnBlendRadius(blend(0.5))).toBe(2);
  });
});
