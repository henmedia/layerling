import { describe, expect, it } from "vitest";
import { BRICK_KEYS, brickNaturalSize, brickSettings } from "@/lib/brick";
import { brickSettingsPatch, brickUpdatePatch } from "@/lib/brickEdit";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import type { WorkplaneShape } from "@/types/layerling";

function legacyBrick(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const settings = brickSettings(overrides);
  const size = brickNaturalSize(settings);
  return canonicalizeShape({
    id: "brick-legacy",
    name: "Legacy brick",
    kind: "brick",
    color: "#c9302c",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    width: size.width,
    depth: size.depth,
    height: size.height,
    size: Math.max(size.width, size.depth),
    ...settings,
    ...overrides,
  });
}

describe("audit gp18-11: brickV2 version gate wiring", () => {
  it("sets brickV2 on newly created bricks and preserves it across clone, canonicalize, edit and save/open without touching legacy bricks", async () => {
    const legacy = legacyBrick({ brickType: "pinHole", brickLength: 6, brickWidth: 2 });
    expect(legacy.brickV2).toBeUndefined();

    // Save/open of legacy brick keeps brickV2 undefined.
    const legacyBytes = await exportLylProject({
      projectId: "p-old",
      projectName: "Old",
      createdAt: 1,
      modifiedAt: 2,
      shapes: [legacy],
      history: [editorHistoryEntry([legacy], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const legacyRestored = (await importLylProject(legacyBytes)).shapes[0];
    expect(legacyRestored.brickV2).toBeUndefined();

    // Newly created brick from makeShapeFromAsset gets brickV2: true.
    const brickAsset = toolbarShapeAssets.find((a) => a.kind === "brick")!;
    const fresh = makeShapeFromAsset(brickAsset, { x: 0, z: 0, elevation: 0 }, { brickType: "pinHole", brickLength: 6, brickWidth: 2 });
    expect(fresh.brickV2).toBe(true);
    expect(sceneShape(fresh).brickV2).toBe(true);
    expect(brickSettings(fresh).brickV2).toBe(true);
    expect(brickSettings(legacy).brickV2).toBeUndefined();

    // workplaneShapesEqual distinguishes legacy vs v2.
    expect(workplaneShapesEqual(legacy, canonicalizeShape({ ...legacy, brickV2: true }))).toBe(false);

    // Same settings sent again change nothing on either legacy or v2 bricks.
    const sameLegacy = canonicalizeShape({ ...legacy, ...brickSettingsPatch(legacy, { brickLength: legacy.brickLength }) });
    expect(workplaneShapesEqual(legacy, sameLegacy)).toBe(true);
    expect(sameLegacy.brickV2).toBeUndefined();

    const sameFresh = canonicalizeShape({ ...fresh, ...brickSettingsPatch(fresh, { brickLength: fresh.brickLength }) });
    expect(workplaneShapesEqual(fresh, sameFresh)).toBe(true);
    expect(sameFresh.brickV2).toBe(true);

    const mcpSameLegacy = canonicalizeShape({ ...legacy, ...brickUpdatePatch(legacy, { brickLength: legacy.brickLength }) });
    expect(workplaneShapesEqual(legacy, mcpSameLegacy)).toBe(true);
    expect(mcpSameLegacy.brickV2).toBeUndefined();

    const mcpSameFresh = canonicalizeShape({ ...fresh, ...brickUpdatePatch(fresh, { brickLength: fresh.brickLength }) });
    expect(workplaneShapesEqual(fresh, mcpSameFresh)).toBe(true);
    expect(mcpSameFresh.brickV2).toBe(true);

    // Save/open of v2 brick preserves brickV2: true.
    const freshBytes = await exportLylProject({
      projectId: "p-new",
      projectName: "New",
      createdAt: 1,
      modifiedAt: 2,
      shapes: [fresh],
      history: [editorHistoryEntry([fresh], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const freshRestored = (await importLylProject(freshBytes)).shapes[0];
    expect(freshRestored.brickV2).toBe(true);

    // Not a user/MCP default setting; canonicalize drops false or non-brick brickV2.
    expect(BRICK_KEYS as readonly string[]).not.toContain("brickV2");
    expect(MCP_SHAPE_SETTING_KEYS as readonly string[]).not.toContain("brickV2");
    expect(canonicalizeShape({ ...legacy, brickV2: false as unknown as true }).brickV2).toBeUndefined();
    const boxAsset = toolbarShapeAssets.find((a) => a.kind === "box")!;
    const box = makeShapeFromAsset(boxAsset);
    expect(canonicalizeShape({ ...box, brickV2: true }).brickV2).toBeUndefined();
  });
});
