import { describe, expect, it } from "vitest";
import { groupRoundHoles, opensForHoles } from "@/lib/groupHoles";
import { groupCanKeepParts, groupKeepsPartsOnResize, offersGroupResize } from "@/lib/groupScale";
import { sceneShape } from "@/lib/shapeCatalog";
import { normalizeToolInsertSettings, TOOL_INSERT_DEFAULTS, type ToolInsertRecord } from "@/lib/toolInsert";
import type { WorkplaneShape } from "@/types/layerling";

const SAMPLE_TOOL_INSERT: ToolInsertRecord = {
  settings: normalizeToolInsertSettings({ ...TOOL_INSERT_DEFAULTS, pocketDepth: 10 }),
  pockets: {
    rings: [{ nodes: [{ x: 10, y: 10, corner: true }, { x: 50, y: 10, corner: true }, { x: 50, y: 30, corner: true }, { x: 10, y: 30, corner: true }] }],
    box: { minX: 10, minY: 10, maxX: 50, maxY: 30 },
  },
};

function makeGroup(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const tray = sceneShape({
    id: "tray",
    name: "Insert tray",
    kind: "box",
    color: "#3f7d58",
    x: 0,
    z: 0,
    elevation: 0,
    width: 80,
    depth: 50,
    height: 15,
  });
  const grip = sceneShape({
    id: "grip",
    name: "Grip recess",
    kind: "cylinder",
    color: "#3f7d58",
    x: 0,
    z: 0,
    elevation: 5,
    width: 18,
    depth: 18,
    height: 12,
    hole: true,
  });
  return {
    ...sceneShape({
      id: "group-1",
      name: "Tool insert",
      kind: "box",
      color: "#3f7d58",
      x: 0,
      z: 0,
      elevation: 0,
      width: 80,
      depth: 50,
      height: 15,
      groupOperation: "group",
      groupedShapes: [tray, grip],
    }),
    ...extra,
  };
}

describe("Audit gp30-08: toolInsert groups are excluded from opensForHoles and offersGroupResize", () => {
  it("excludes toolInsert groups from round-hole editing and keep-parts resize", () => {
    const toolInsertGroup = makeGroup({ toolInsert: SAMPLE_TOOL_INSERT, groupResize: "keepParts" });
    expect(opensForHoles(toolInsertGroup)).toBe(false);
    expect(groupRoundHoles(toolInsertGroup)).toEqual([]);
    expect(offersGroupResize(toolInsertGroup)).toBe(false);
    expect(groupCanKeepParts(toolInsertGroup)).toBe(false);
    expect(groupKeepsPartsOnResize(toolInsertGroup)).toBe(false);
  });

  it("still opens ordinary groups with round holes for hole editing and keep-parts resize", () => {
    const plainGroup = makeGroup({ groupResize: "keepParts" });
    expect(opensForHoles(plainGroup)).toBe(true);
    expect(groupRoundHoles(plainGroup)).toHaveLength(1);
    expect(groupRoundHoles(plainGroup)[0].diameter).toBeCloseTo(18, 3);
    expect(offersGroupResize(plainGroup)).toBe(true);
    expect(groupCanKeepParts(plainGroup)).toBe(true);
    expect(groupKeepsPartsOnResize(plainGroup)).toBe(true);
  });
});
