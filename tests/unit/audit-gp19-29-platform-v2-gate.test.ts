import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { GRATING_PLATFORM_DEFAULTS, GRATING_PLATFORM_KEYS, gratingPlatformNaturalSize, gratingPlatformSettings } from "@/lib/gratingPlatform";
import { gratingPlatformSettingsPatch, gratingPlatformUpdatePatch } from "@/lib/gratingPlatformEdit";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, cloneWorkplaneShapeTreeWithFreshIds, workplaneShapesEqual } from "@/lib/workplaneShapes";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import type { WorkplaneShape } from "@/types/layerling";

function legacyPlatform(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const settings = gratingPlatformSettings(overrides);
  const size = gratingPlatformNaturalSize(settings);
  return canonicalizeShape({
    id: "platform-legacy",
    name: "Legacy platform",
    kind: "gratingPlatform",
    color: "#8f969c",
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

describe("audit gp19-29: platformV2 version gate wiring", () => {
  it("sets platformV2 on newly created platforms and preserves it across clone, canonicalize, edit, MCP and save/open without touching legacy platforms", async () => {
    const legacy = legacyPlatform({ platformGrating: "open", platformLength: 20 });
    expect(legacy.platformV2).toBeUndefined();

    // Save/open of legacy platform keeps platformV2 undefined.
    const pack = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "p-plat",
      projectName: "Platform",
      createdAt: 1,
      modifiedAt: 2,
      shapes,
      history: [editorHistoryEntry(shapes, [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const legacyRestored = (await importLylProject(await pack([legacy]))).shapes[0]!;
    expect(legacyRestored.platformV2).toBeUndefined();

    // Newly created platform from makeShapeFromAsset gets platformV2: true.
    const asset = toolbarShapeAssets.find((a) => a.kind === "gratingPlatform")!;
    const fresh = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, { platformGrating: "open", platformLength: 20 });
    expect(fresh.platformV2).toBe(true);
    expect(sceneShape(fresh).platformV2).toBe(true);
    expect(gratingPlatformSettings(fresh).platformV2).toBe(true);
    expect(gratingPlatformSettings(legacy).platformV2).toBeUndefined();

    // Duplicate preserves both legacy and v2 flags.
    expect(cloneWorkplaneShapeTreeWithFreshIds(legacy, "dup").platformV2).toBeUndefined();
    expect(cloneWorkplaneShapeTreeWithFreshIds(fresh, "dup").platformV2).toBe(true);

    // workplaneShapesEqual distinguishes legacy vs v2.
    expect(workplaneShapesEqual(legacy, canonicalizeShape({ ...legacy, platformV2: true }))).toBe(false);

    // Same settings sent again change nothing on either legacy or v2 platforms.
    const sameLegacy = canonicalizeShape({ ...legacy, ...gratingPlatformSettingsPatch(legacy, { platformLength: legacy.platformLength }) });
    expect(workplaneShapesEqual(legacy, sameLegacy)).toBe(true);
    expect(sameLegacy.platformV2).toBeUndefined();

    const sameFresh = canonicalizeShape({ ...fresh, ...gratingPlatformSettingsPatch(fresh, { platformLength: fresh.platformLength }) });
    expect(workplaneShapesEqual(fresh, sameFresh)).toBe(true);
    expect(sameFresh.platformV2).toBe(true);

    const mcpSameLegacy = canonicalizeShape({ ...legacy, ...gratingPlatformUpdatePatch(legacy, { platformLength: legacy.platformLength }) });
    expect(workplaneShapesEqual(legacy, mcpSameLegacy)).toBe(true);
    expect(mcpSameLegacy.platformV2).toBeUndefined();

    const mcpSameFresh = canonicalizeShape({ ...fresh, ...gratingPlatformUpdatePatch(fresh, { platformLength: fresh.platformLength }) });
    expect(workplaneShapesEqual(fresh, mcpSameFresh)).toBe(true);
    expect(mcpSameFresh.platformV2).toBe(true);

    // Save/open of v2 platform preserves platformV2: true.
    const freshRestored = (await importLylProject(await pack([fresh]))).shapes[0]!;
    expect(freshRestored.platformV2).toBe(true);

    // Rejects non-boolean platformV2 in saved project files (bypassing export's sceneShape sanitizer).
    const rawZip = unzipSync(await pack([fresh]));
    const projectJson = JSON.parse(strFromU8(rawZip["project.json"]!));
    projectJson.states[0].nodes[0].definition.platformV2 = "yes";
    rawZip["project.json"] = strToU8(JSON.stringify(projectJson));
    await expect(importLylProject(zipSync(rawZip))).rejects.toThrow(/platformV2/);

    // Not a user default or MCP setting; canonicalize strips false and non-gratingPlatform platformV2.
    expect(Object.keys(GRATING_PLATFORM_DEFAULTS)).not.toContain("platformV2");
    expect(GRATING_PLATFORM_KEYS as readonly string[]).not.toContain("platformV2");
    expect(MCP_SHAPE_SETTING_KEYS as readonly string[]).not.toContain("platformV2");
    expect(canonicalizeShape({ ...legacy, platformV2: false as unknown as true }).platformV2).toBeUndefined();
    const boxAsset = toolbarShapeAssets.find((a) => a.kind === "box")!;
    const box = makeShapeFromAsset(boxAsset);
    expect(canonicalizeShape({ ...box, platformV2: true }).platformV2).toBeUndefined();
  });
});
