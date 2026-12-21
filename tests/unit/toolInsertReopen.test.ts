import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import { toolInsertOf } from "@/lib/editorToolInsert";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { groupMarksOf } from "@/lib/groupMarks";
import { exportLylProject, importLylProject, type LylProjectDocumentV1 } from "@/lib/lylProject";
import { MESSAGES_DE as de } from "@/lib/messages.de";
import { MESSAGES_EN as en } from "@/lib/messages.en";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canTakeGroupRotationAsZero } from "@/lib/rotationZero";
import { MAX_KEPT_POCKETS, normalizeToolInsertRecord, normalizeToolInsertSettings, TOOL_INSERT_DEFAULTS, type ToolInsertRecord } from "@/lib/toolInsert";
import { hasGroupsInside } from "@/lib/ungroupAllLevels";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { workplaneShapesEqual as shapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #2427: a Gridfinity tool insert can have magnet holes, and an insert keeps its settings and pockets, so its
 * window can be opened again from the properties panel to change it. Here: the kept record, how it is saved, opened and
 * carried, and the MCP tool's new parameter. The insert built with magnets is in tests/e2e/toolInsert.e2e.ts.
 */

type Tool = { name: string; description: string; inputSchema: { properties: Record<string, { type?: string }> } };

const square = (x: number, y: number, side: number) => ({
  nodes: [
    { x, y, corner: true },
    { x: x + side, y, corner: true },
    { x: x + side, y: y + side, corner: true },
    { x, y: y + side, corner: true },
  ],
});

const record = (): ToolInsertRecord => ({
  settings: normalizeToolInsertSettings({ ...TOOL_INSERT_DEFAULTS, base: "gridfinity", magnets: true, pocketDepth: 14, grips: [{ id: "grip-3", x: 20, y: 15 }] }),
  pockets: { rings: [square(10, 10, 30), square(60, 12, 20)], box: { minX: 10, minY: 10, maxX: 80, maxY: 40 } },
});

function insertShape(kept: ToolInsertRecord = record()): WorkplaneShape {
  const box = toolbarShapeAssets.find((asset) => asset.kind === "box")!;
  return { ...makeShapeFromAsset(box, { x: 0, z: 0, elevation: 0 }, { width: 80, depth: 40, height: 20 }), id: "insert-1", name: "Tool insert", toolInsert: kept };
}

async function exported(shapes: WorkplaneShape[]) {
  return exportLylProject({
    projectId: "insert",
    projectName: "Insert",
    createdAt: 1_700_000_000_000,
    modifiedAt: 1_700_000_100_000,
    shapes,
    history: [editorHistoryEntry(shapes, [])],
    historyIndex: 0,
    assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
  });
}

describe("the tool insert's magnets", () => {
  it("are off unless asked for, and only true counts", () => {
    expect(TOOL_INSERT_DEFAULTS.magnets).toBe(false);
    expect(normalizeToolInsertSettings({}).magnets).toBe(false);
    expect(normalizeToolInsertSettings({ magnets: true }).magnets).toBe(true);
    expect(normalizeToolInsertSettings({ magnets: "yes" as unknown as boolean }).magnets).toBe(false);
  });

  it("are a parameter of the MCP tool, said to be for a Gridfinity block", () => {
    const tool = (tools as Tool[]).find((entry) => entry.name === "layerling_create_tool_insert")!;
    expect(tool.inputSchema.properties.magnets).toMatchObject({ type: "boolean" });
    expect(tool.description).toMatch(/`magnets` true/);
    expect(tool.description).toMatch(/toolInsert/);
  });
});

describe("the kept tool insert", () => {
  it("is read back with its settings and pockets, the box round them worked out anew", () => {
    const kept = normalizeToolInsertRecord({ ...record(), pockets: { rings: record().pockets.rings, box: { minX: 0, minY: 0, maxX: 1, maxY: 1 } } });
    expect(kept?.settings).toMatchObject({ base: "gridfinity", magnets: true, pocketDepth: 14, grips: [{ id: "grip-3", x: 20, y: 15 }] });
    expect(kept?.pockets.rings).toHaveLength(2);
    expect(kept?.pockets.box).toEqual({ minX: 10, minY: 10, maxX: 80, maxY: 40 });
  });

  it("keeps a curve's handles and leaves out what is no number", () => {
    const curved = { nodes: [{ x: 0, y: 0, corner: false, handleOut: { x: 5, y: -3 }, handleIn: { x: "a", y: 1 } }, { x: 10, y: 0, corner: true, handleIn: { x: 8, y: -3 } }, { x: 5, y: 8, corner: true }] };
    const kept = normalizeToolInsertRecord({ settings: {}, pockets: { rings: [curved] } });
    expect(kept?.pockets.rings[0].nodes[0]).toEqual({ x: 0, y: 0, corner: false, handleOut: { x: 5, y: -3 } });
    expect(kept?.pockets.rings[0].nodes[1]).toEqual({ x: 10, y: 0, corner: true, handleIn: { x: 8, y: -3 } });
    expect(kept?.settings).toEqual(TOOL_INSERT_DEFAULTS);
  });

  it("is refused without a pocket, with a broken one, or with too many", () => {
    expect(normalizeToolInsertRecord(null)).toBeNull();
    expect(normalizeToolInsertRecord({ settings: {}, pockets: { rings: [] } })).toBeNull();
    expect(normalizeToolInsertRecord({ settings: {}, pockets: { rings: [{ nodes: [{ x: 0, y: 0 }, { x: 1, y: 0 }] }] } })).toBeNull();
    expect(normalizeToolInsertRecord({ settings: {}, pockets: { rings: [{ nodes: [{ x: 0, y: 0 }, { x: 1, y: Number.NaN }, { x: 1, y: 1 }] }] } })).toBeNull();
    expect(normalizeToolInsertRecord({ settings: {}, pockets: { rings: Array.from({ length: MAX_KEPT_POCKETS + 1 }, () => square(0, 0, 1)) } })).toBeNull();
  });

  it("is what toolInsertOf reads off a shape, and nothing for any other", () => {
    expect(toolInsertOf(insertShape())?.settings.magnets).toBe(true);
    expect(toolInsertOf({ ...insertShape(), toolInsert: undefined })).toBeNull();
    expect(toolInsertOf(null)).toBeNull();
  });

  it("is carried when an opened group is closed again, and counts when shapes are compared", () => {
    const shape = insertShape();
    expect(groupMarksOf(shape).toolInsert).toEqual(shape.toolInsert);
    expect(groupMarksOf(shape).toolInsert).not.toBe(shape.toolInsert);
    const deeper = { ...shape, toolInsert: { ...record(), settings: { ...record().settings, pocketDepth: 20 } } };
    expect(shapesEqual(shape, { ...shape, toolInsert: record() })).toBe(true);
    expect(shapesEqual(shape, deeper)).toBe(false);
  });

  it("stays whole: its turn is not taken as zero, and ungrouping every level leaves it one part", () => {
    // Made anew, an insert takes the turn of the old one; with the turn moved into its parts it would come back unturned.
    const part = (id: string, x: number) => ({ ...insertShape(), id, x, toolInsert: undefined });
    const group: WorkplaneShape = { ...insertShape(), groupOperation: "group", groupedShapes: [part("a", -10), part("b", 10)] };
    expect(canTakeGroupRotationAsZero({ ...group, toolInsert: undefined })).toBe(true);
    expect(canTakeGroupRotationAsZero(group)).toBe(false);
    const around: WorkplaneShape = { ...group, id: "around", toolInsert: undefined, groupedShapes: [group, part("c", 40)] };
    expect(hasGroupsInside(around)).toBe(false);
    expect(hasGroupsInside({ ...around, groupedShapes: [{ ...group, toolInsert: undefined }, part("c", 40)] })).toBe(true);
  });

  it("shows in the MCP summary as its settings and the number of pockets", () => {
    expect(mcpShapeSummary(insertShape()).toolInsert).toEqual({ settings: record().settings, pockets: 2 });
  });

  it("is saved and opened with the project, and a damaged one is refused", async () => {
    const opened = await importLylProject(await exported([insertShape()]));
    expect(toolInsertOf(opened.shapes[0])).toEqual(record());
    const files = unzipSync(await exported([insertShape()]));
    const document = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
    document.states.forEach((state) => state.nodes.forEach((node) => {
      if (node.definition.toolInsert) Object.assign(node.definition, { toolInsert: { settings: {}, pockets: { rings: [] } } });
    }));
    files["project.json"] = strToU8(JSON.stringify(document));
    await expect(importLylProject(zipSync(files))).rejects.toThrow(/toolInsert/);
  });

  it("has the window's and the card's words in every language", () => {
    for (const key of ["toolInsert.magnets", "toolInsert.update", "toolInsert.keptPockets", "toolInsert.edit", "toolInsert.cardHint", "status.toolInsertUpdated"] as const) {
      expect(en[key], key).toBeTruthy();
      expect(de[key], key).toBeTruthy();
      expect(de[key], key).not.toBe(en[key]);
    }
  });
});
