import { readFileSync } from "node:fs";
import manifoldModule from "manifold-3d";
import { describe, expect, it } from "vitest";
import { BRICK_LIBRARY_ENTRIES, BRICK_TYPES, brickEntrySettings, brickHasGrip, brickMeasures, brickNaturalSize, brickSettings } from "@/lib/brick";
import { brickSettingsPatch, brickUpdatePatch } from "@/lib/brickEdit";
import { brickManifold } from "@/lib/brickGeometry";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";
// @ts-expect-error -- the MCP tool list is plain JavaScript without types.
import { lookupSettingSchema, tools } from "../../scripts/layerling-mcp-tools.mjs";
// @ts-expect-error -- plain JavaScript too.
import { flattenShapeSettings } from "../../scripts/layerling-mcp-shape-settings.mjs";

/** The underside's own fit (brickPlayUnder, Discussion #1865): what it changes, what it leaves, and when it follows brickPlay. */

const brick = () => makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.id === "brick")!, { x: 0, z: 0 });

describe("the underside's own fit", () => {
  it("changes the tubes, pins and holes for studs, and nothing else", () => {
    const plain = brickMeasures(brickSettings({ brickPlay: 0 }));
    const under = brickMeasures(brickSettings({ brickPlay: 0, brickPlayUnder: 0.1 }));
    const changed = Object.keys(plain).filter((key) => plain[key as keyof typeof plain] !== under[key as keyof typeof under]);
    expect(changed.sort()).toEqual(["pin", "studHole", "tubeOuter"]);
    expect(under.tubeOuter).toBeCloseTo(plain.tubeOuter - 0.1, 6);
    expect(under.pin).toBeCloseTo(plain.pin - 0.1, 6);
    expect(under.studHole).toBeCloseTo(plain.studHole + 0.1, 6);
  });

  it("follows the fit while none is set, 0 being one that is set", () => {
    expect(brickMeasures(brickSettings({ brickPlay: 0.2 }))).toEqual(brickMeasures(brickSettings({ brickPlay: 0.2, brickPlayUnder: 0.2 })));
    expect(brickSettings({ brickPlay: 0.2 })).not.toHaveProperty("brickPlayUnder");
    expect(brickMeasures(brickSettings({ brickPlay: 0.2, brickPlayUnder: 0 })).pin).toBe(3);
    expect(brickSettings({ brickPlayUnder: 2 }).brickPlayUnder).toBe(0.5);
    expect(brickSettings({ brickPlayUnder: -2 }).brickPlayUnder).toBe(-0.3);
    expect(brickSettings({ brickPlayUnder: Number.NaN })).not.toHaveProperty("brickPlayUnder");
  });

  it("sizes the holes for studs", () => {
    expect(brickNaturalSize({ brickType: "studHoles", brickLength: 1, brickWidth: 1, brickPlay: 0.3, brickPlayUnder: 0.1 }).width).toBeCloseTo(5, 6);
  });

  it("is offered on exactly the parts it changes", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    const sizes = [[1, 1, 3], [2, 1, 1], [1, 2, 3], [2, 2, 3], [3, 1, 1], [3, 1, 6], [3, 2, 6]];
    const parts = [
      ...BRICK_LIBRARY_ENTRIES.map(({ id }) => brickEntrySettings(id)),
      ...BRICK_TYPES.flatMap((brickType) => sizes.map(([brickLength, brickWidth, brickPlates]) => brickSettings({ brickType, brickLength, brickWidth, brickPlates }))),
    ];
    for (const settings of parts) {
      const plain = brickManifold(runtime, settings).volume();
      const changed = brickManifold(runtime, brickSettings({ ...settings, brickPlayUnder: 0.3 })).volume();
      expect.soft(Math.abs(changed - plain) > 1e-3, JSON.stringify(settings)).toBe(brickHasGrip(settings));
    }
  }, 30_000);

  it("is taken away by the panel and by MCP, and survives other changes", () => {
    const own = { ...brick(), brickPlayUnder: 0.1 };
    expect(brickSettingsPatch(own, { brickLength: 6 })).toMatchObject({ brickLength: 6, brickPlayUnder: 0.1 });
    expect(brickSettingsPatch(own, { brickPlayUnder: undefined })).toHaveProperty("brickPlayUnder", undefined);
    expect(brickUpdatePatch(own, { brickPlayUnder: undefined })).toHaveProperty("brickPlayUnder", undefined);
    expect(normalizeShapeCustomizations({ brick: { brickPlayUnder: 0 } }).brick?.brickPlayUnder).toBe(0);
    expect(normalizeShapeCustomizations({ brick: { brickPlayUnder: null, brickLength: 6 } } as never).brick?.brickPlayUnder).toBeUndefined();
  });

  it("goes through the MCP bridge as a number, and as null to follow again", () => {
    const update = (tools as { name: string; inputSchema: { properties: object } }[]).find((entry) => entry.name === "layerling_update_object")!;
    const read = (value: unknown) => flattenShapeSettings({ settings: { brickPlayUnder: value } }, { schema: lookupSettingSchema, toolProperties: update.inputSchema.properties, kind: "brick" });
    expect(read("0.1")).toEqual({ brickPlayUnder: 0.1 });
    expect(read(null)).toEqual({ brickPlayUnder: null });
    // The editor passes over most nulls; this one it keeps.
    for (const action of ["create_shape", "update_object"]) expect(mcpShapeParams(action, { brickPlayUnder: null, brickPlay: null })).toEqual({ brickPlayUnder: null });
    expect(MCP_SHAPE_SETTING_KEYS).toContain("brickPlayUnder");
    // The settings leave out what is not given, so the editor reads the null itself.
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    expect(editor).toContain("if (params.brickPlayUnder === null) patch.brickPlayUnder = undefined;");
  });

  it("comes back from a saved design, and one outside its limits is refused", async () => {
    const save = (brickPlayUnder?: number) => {
      const shapes = [{ ...brick(), brickPlayUnder } as WorkplaneShape];
      return exportLylProject({
        projectId: "p", projectName: "Fit", createdAt: 1, modifiedAt: 2, shapes,
        history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
      });
    };
    for (const under of [-0.3, 0, 0.5, undefined]) expect((await importLylProject(await save(under))).shapes[0].brickPlayUnder).toBe(under);
    await expect((async () => importLylProject(await save(0.6)))()).rejects.toThrow("brickPlayUnder");
  });
});
