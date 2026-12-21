import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { shapeMeshFootprint } from "@/components/SketchWorkspace";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { roundSideCount } from "@/lib/roundSideCount";
import type { WorkplaneShape } from "@/types/layerling";

function headShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "head-1",
    name: "Head",
    kind: "head",
    color: "#d9a066",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    size: 150,
    width: 150,
    depth: 190,
    height: 230,
    headCrown: 0.45,
    headJaw: 0.72,
    headNeck: 0.62,
    headTop: 0,
    ...overrides,
  };
}

describe("Audit gp5-09: head in kind lists", () => {
  it("reports sides and sidesFollowSize in MCP summary when head sides follow size", () => {
    const entry = mcpShapeSummary(headShape());
    expect(entry.settings?.sidesFollowSize).toBe(true);
    expect(entry.settings?.sides).toBe(roundSideCount(undefined, 150, 190));

    const fixed = mcpShapeSummary(headShape({ sides: 32 }));
    expect(fixed.settings?.sidesFollowSize).toBeUndefined();
    expect(fixed.settings?.sides).toBe(32);
  });

  it("includes head in LayerlingEditor MCP_FOLLOWING_SIDE_KINDS so sidesFollowSize: true clears fixed sides", () => {
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const match = editor.match(/const MCP_FOLLOWING_SIDE_KINDS = new Set<string>\(\[([^\]]+)\]\);/);
    expect(match?.[1]).toContain('"head"');
  });

  it("treats head as a round sketch reference instead of computing a mesh footprint or falling back to a rectangle", () => {
    expect(shapeMeshFootprint(headShape())).toBeNull();
    expect(shapeMeshFootprint(headShape({ width: 300, depth: 300 }))).toBeNull();
  });
});
