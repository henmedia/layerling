import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
// @ts-expect-error the tool list is a plain .mjs module
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import {
  DRAWER_CABINET_DEFAULTS,
  DRAWER_CABINET_HANDLES,
  DRAWER_CABINET_LIMITS,
  DRAWER_CABINET_MIN_CELL,
  DRAWER_CABINET_PARTS,
  drawerCabinetCounts,
  drawerCabinetMaxColumns,
  drawerCabinetMaxRows,
  drawerCabinetMeasures,
  drawerCabinetPlan,
  drawerCabinetSizes,
  normalizeDrawerCabinetSettings,
  type DrawerCabinetNumber,
} from "@/lib/drawerCabinet";
import { drawerCabinetOf, drawerCabinetShape, regeneratedDrawerCabinetShape } from "@/lib/editorDrawerCabinet";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { groupMarksOf } from "@/lib/groupMarks";
import { guideSectionForShape } from "@/lib/guideLinks";
import { exportLylProject, importLylProject, type LylProjectDocumentV1 } from "@/lib/lylProject";
import { drawerCabinetAsset, libraryShapeAssets } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { simplifiedMeshShape } from "@/lib/simplifiedMeshShape";
import { ungroupedParts } from "@/lib/ungroupAllLevels";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { DrawerCabinetSettings, WorkplaneShape } from "@/types/layerling";

// The exact kernel (Manifold), which cuts the grooves, loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

type Tool = { name: string; inputSchema: { properties: Record<string, { minimum?: number; maximum?: number; enum?: string[] }> } };
const KEYS = Object.keys(DRAWER_CABINET_LIMITS) as DrawerCabinetNumber[];

async function exported(shapes: WorkplaneShape[]) {
  return exportLylProject({
    projectId: "cabinet",
    projectName: "Cabinet",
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

/** Every mix of the smallest and the largest value of each measure. */
const CORNERS: DrawerCabinetSettings[] = Array.from({ length: 2 ** KEYS.length }, (_, bits) => normalizeDrawerCabinetSettings({
  ...DRAWER_CABINET_DEFAULTS,
  ...Object.fromEntries(KEYS.map((key, index) => [key, DRAWER_CABINET_LIMITS[key][bits & (1 << index) ? "max" : "min"]])),
})!);

describe("drawer cabinet settings (Discussion #3322)", () => {
  it("holds every measure within its limits and takes the default for what is no number", () => {
    expect(normalizeDrawerCabinetSettings(DRAWER_CABINET_DEFAULTS)).toEqual(DRAWER_CABINET_DEFAULTS);
    expect(normalizeDrawerCabinetSettings({ part: "door", handle: "bell", width: 9999, play: "0,4", gap: "", depth: Number.NaN, columns: 2.4 })).toEqual({
      ...DRAWER_CABINET_DEFAULTS,
      width: DRAWER_CABINET_LIMITS.width.max,
      play: 0.4,
      columns: 2,
    });
    expect(normalizeDrawerCabinetSettings(null)).toBeNull();
  });

  it("leaves compartments of a usable size and a drawer with room in it, at every end of the limits", () => {
    for (const settings of CORNERS) {
      const label = JSON.stringify(settings);
      expect(normalizeDrawerCabinetSettings(settings), label).toEqual(settings);
      const { cell, room, shelfDepth } = drawerCabinetMeasures(settings);
      expect(cell.width, label).toBeGreaterThanOrEqual(DRAWER_CABINET_MIN_CELL.width);
      expect(cell.height, label).toBeGreaterThanOrEqual(DRAWER_CABINET_MIN_CELL.height);
      expect(Math.min(room.width, room.height, room.depth, shelfDepth), label).toBeGreaterThan(5);
    }
  });

  it("offers exactly as many compartments as fit, and takes that many", () => {
    const settings = { ...DRAWER_CABINET_DEFAULTS, width: 20 * 4 + 2 * 3 + 12, height: 15 * 5 + 2 * 4 + 8 };
    expect([drawerCabinetMaxColumns(settings), drawerCabinetMaxRows(settings)]).toEqual([4, 5]);
    expect(normalizeDrawerCabinetSettings({ ...settings, columns: 12, rows: 12 })).toMatchObject({ columns: 4, rows: 5 });
    expect(drawerCabinetMaxColumns({ ...settings, width: settings.width - 0.1 })).toBe(3);
  });
});

describe("drawer cabinet parts (Discussion #3322)", () => {
  it("lays down every wall it takes and one drawer, none over another", () => {
    for (const settings of CORNERS.slice(0, 256)) {
      const plan = drawerCabinetPlan({ ...settings, part: "all" });
      const counts = drawerCabinetCounts(plan.settings);
      expect(plan.places).toHaveLength(counts.deck + counts.side + counts.back + counts.shelf + counts.divider + 1);
      const boxes = plan.places.map((place) => ({ ...place, ...plan.bodies[place.body], x: place.x, z: place.z }));
      boxes.forEach((a, index) => boxes.slice(index + 1).forEach((b) => {
        const apart = Math.max(Math.abs(a.x - b.x) - (a.width + b.width) / 2, Math.abs(a.z - b.z) - (a.depth + b.depth) / 2);
        expect(apart, JSON.stringify(plan.settings)).toBeGreaterThan(4.99);
      }));
    }
  });

  it("makes only the walls, or only a drawer, and puts all drawers into the finished cabinet", () => {
    const names = (part: DrawerCabinetSettings["part"]) => {
      const plan = drawerCabinetPlan({ ...DRAWER_CABINET_DEFAULTS, part });
      return plan.places.map((place) => plan.bodies[place.body].name);
    };
    expect(names("walls")).not.toContain("Drawer");
    expect(names("drawer")).toEqual(["Drawer"]);
    expect(names("assembled").filter((name) => name === "Drawer")).toHaveLength(9);
    expect(drawerCabinetSizes(DRAWER_CABINET_DEFAULTS).drawers).toBe(9);
    expect(drawerCabinetSizes({ ...DRAWER_CABINET_DEFAULTS, part: "assembled", handle: "none" }).size).toEqual({ width: 160, depth: 100, height: 120 });
  });
});

describe("drawer cabinet shape (Discussion #3322)", () => {
  it("is a group of named parts with its settings; ungrouped once, each part is a body of its own", async () => {
    for (const part of DRAWER_CABINET_PARTS) {
      const settings = { ...DRAWER_CABINET_DEFAULTS, part, columns: 2, rows: 2 };
      const shape = await drawerCabinetShape(settings);
      expect(drawerCabinetOf(shape)).toEqual(settings);
      expect(groupMarksOf(shape).drawerCabinet).toEqual(settings);
      expect(guideSectionForShape(shape)).toBe("drawerCabinet");
      const { size } = drawerCabinetSizes(settings);
      expect(shape.elevation).toBe(0);
      for (const key of ["width", "depth", "height"] as const) expect(shape[key], `${part} ${key}`).toBeCloseTo(size[key], 1);
      if (part === "drawer") continue;
      const parts = ungroupedParts(shape);
      const plan = drawerCabinetPlan(settings);
      expect(parts.map((entry) => entry.name)).toEqual(plan.places.map((place) => plan.bodies[place.body].name));
      const ids = (entry: WorkplaneShape): string[] => [entry.id, ...(entry.groupedShapes ?? []).flatMap(ids)];
      const all = parts.flatMap(ids);
      expect(new Set(all).size).toBe(all.length);
    }
  });

  it("is made again where it lies: same id and name, its middle and its bottom where they were", async () => {
    const old = { ...(await drawerCabinetShape(DRAWER_CABINET_DEFAULTS)), id: "cabinet-1", name: "Screws", x: 30, z: -12, elevation: 5 };
    const other: DrawerCabinetSettings = { ...DRAWER_CABINET_DEFAULTS, part: "assembled", width: 200, handle: "notch" };
    const next = await regeneratedDrawerCabinetShape(old, other);
    expect(next).toMatchObject({ id: "cabinet-1", name: "Screws" });
    expect(drawerCabinetOf(next)).toEqual(other);
    expect(next.x).toBeCloseTo(30, 6);
    expect(next.z).toBeCloseTo(-12, 6);
    expect(next.elevation).toBeCloseTo(5, 6);
    expect(next.width).toBeCloseTo(200, 2);
    expect(simplifiedMeshShape(next, new Array(36).fill(0).map((_, index) => (index % 7) - 3))!.drawerCabinet).toBeUndefined();
  });

  it("is in the shape library with the systems, with an MCP tool whose limits are the shape's", () => {
    expect(libraryShapeAssets.map((asset) => asset.id)).toContain(drawerCabinetAsset.id);
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "systems")!.shapes).toContain("drawerCabinet");
    const tool = (tools as Tool[]).find((entry) => entry.name === "layerling_create_drawer_cabinet")!;
    expect(tool.inputSchema.properties.part.enum).toEqual(DRAWER_CABINET_PARTS);
    expect(tool.inputSchema.properties.handle.enum).toEqual(DRAWER_CABINET_HANDLES);
    for (const [key, limits] of Object.entries(DRAWER_CABINET_LIMITS)) {
      expect(tool.inputSchema.properties[key], key).toMatchObject({ minimum: limits.min, maximum: limits.max });
    }
  });

  it("is saved and opened with its settings, and a project with a cabinet out of range is refused", async () => {
    const settings: DrawerCabinetSettings = { ...DRAWER_CABINET_DEFAULTS, columns: 2, rows: 4, handle: "none" };
    const shape = await drawerCabinetShape(settings);
    const opened = await importLylProject(await exported([shape]));
    expect(drawerCabinetOf(opened.shapes[0])).toEqual(settings);
    for (const [patch, message] of [[{ wall: 1 }, /drawerCabinet\.wall/], [{ rows: 1.5 }, /drawerCabinet\.rows/], [{ handle: "bell" }, /drawerCabinet\.handle/], [{ part: "door" }, /drawerCabinet\.part/]] as const) {
      const files = unzipSync(await exported([shape]));
      const document = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
      document.states.forEach((state) => state.nodes.forEach((node) => {
        if (node.definition.drawerCabinet) Object.assign(node.definition, { drawerCabinet: { ...DRAWER_CABINET_DEFAULTS, ...patch } });
      }));
      files["project.json"] = strToU8(JSON.stringify(document));
      await expect(importLylProject(zipSync(files))).rejects.toThrow(message);
    }
  });
});
