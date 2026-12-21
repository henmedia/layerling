import { describe, expect, it } from "vitest";
import { libraryShapeAssets, makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, cloneWorkplaneShapeTreeWithFreshIds, workplaneShapesEqual } from "@/lib/workplaneShapes";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { normalizeVaseSettings, vaseSettingsChanges, vaseSettingsInFrame } from "@/lib/vaseSettings";
import { vaseSettingsFromRequest } from "@/lib/vaseRelief";
import { vaseDrawingPatch, vaseDrawingSettings } from "@/lib/vaseShape";
import type { WorkplaneShape } from "@/types/layerling";

function legacyVase(overrides: Record<string, unknown> = {}): WorkplaneShape {
  const settings = normalizeVaseSettings(overrides);
  return canonicalizeShape({
    id: "vase-legacy",
    name: "Legacy vase",
    kind: "vase",
    color: "#2e8b8b",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    width: settings.diameter,
    depth: settings.diameter,
    height: settings.height,
    size: settings.diameter,
    vase: settings,
  });
}

describe("Audit gp19-43: vaseV2 version gate wiring", () => {
  it("sets vaseV2 on newly created vases and preserves it across copy, duplicate, edit, MCP and save/open without touching legacy vases", async () => {
    const legacy = legacyVase({ profile: "bauchig", body: "hohl", quality: "entwurf" });
    expect(legacy.vase?.vaseV2).toBeUndefined();

    // Save/open of legacy vase keeps vaseV2 undefined.
    const legacyBytes = await exportLylProject({
      projectId: "p-vase-old",
      projectName: "Old Vase",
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
    expect(legacyRestored.vase?.vaseV2).toBeUndefined();

    // Newly created vase, planter, and lampshade from makeShapeFromAsset get vaseV2: true.
    for (const id of ["vase", "planter", "lampshade"]) {
      const asset = libraryShapeAssets.find((a) => a.id === id) ?? toolbarShapeAssets.find((a) => a.id === id)!;
      const created = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
      expect(created.vase?.vaseV2, id).toBe(true);
      expect(sceneShape(created).vase?.vaseV2, `${id} sceneShape`).toBe(true);
      expect(vaseSettingsInFrame(created.vase, created.width, created.depth, created.height).vaseV2, `${id} inFrame`).toBe(true);
    }

    const vaseAsset = toolbarShapeAssets.find((a) => a.kind === "vase")!;
    const fresh = makeShapeFromAsset(vaseAsset, { x: 0, z: 0, elevation: 0 });
    expect(fresh.vase?.vaseV2).toBe(true);

    // workplaneShapesEqual distinguishes legacy vs v2.
    expect(workplaneShapesEqual(legacy, canonicalizeShape({ ...legacy, vase: normalizeVaseSettings({ ...legacy.vase, vaseV2: true }) }))).toBe(false);

    // Copy / duplicate preserves vaseV2 on new and leaves it absent on legacy.
    expect(cloneWorkplaneShapeTreeWithFreshIds(fresh, "copy").vase?.vaseV2).toBe(true);
    expect(cloneWorkplaneShapeTreeWithFreshIds(legacy, "copy").vase?.vaseV2).toBeUndefined();

    // MCP updates preserve vaseV2 on new and never add it to legacy (even if requested).
    const mcpFresh = normalizeVaseSettings(vaseSettingsFromRequest({ twist: 30 }, fresh.vase));
    expect(mcpFresh.vaseV2).toBe(true);
    const mcpFreshTryDrop = normalizeVaseSettings(vaseSettingsFromRequest({ vaseV2: false }, fresh.vase));
    expect(mcpFreshTryDrop.vaseV2).toBe(true);
    const mcpLegacy = normalizeVaseSettings(vaseSettingsFromRequest({ twist: 30 }, legacy.vase));
    expect(mcpLegacy.vaseV2).toBeUndefined();
    const mcpLegacyTryAdd = normalizeVaseSettings(vaseSettingsFromRequest({ vaseV2: true }, legacy.vase));
    expect(mcpLegacyTryAdd.vaseV2).toBeUndefined();

    // vaseSettingsChanges omits the internal version flag.
    expect(vaseSettingsChanges(fresh.vase)).not.toHaveProperty("vaseV2");

    // Drawing board patch preserves vaseV2 on new and leaves it absent on legacy.
    const freshDrawing = vaseDrawingSettings({ width: fresh.width, depth: fresh.depth, height: fresh.height, vase: { ...fresh.vase!, quality: "entwurf" } });
    expect(vaseDrawingPatch(fresh, { ...freshDrawing, quality: "entwurf" }).vase.vaseV2).toBe(true);
    const legacyDrawing = vaseDrawingSettings({ width: legacy.width, depth: legacy.depth, height: legacy.height, vase: legacy.vase });
    expect(vaseDrawingPatch(legacy, legacyDrawing).vase.vaseV2).toBeUndefined();

    // Save/open of v2 vase preserves vaseV2: true.
    const freshBytes = await exportLylProject({
      projectId: "p-vase-new",
      projectName: "New Vase",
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
    expect(freshRestored.vase?.vaseV2).toBe(true);

    // normalizeVaseSettings drops non-true vaseV2.
    expect(normalizeVaseSettings({ vaseV2: false }).vaseV2).toBeUndefined();
    expect(normalizeVaseSettings({ vaseV2: "ja" }).vaseV2).toBeUndefined();
  });
});
