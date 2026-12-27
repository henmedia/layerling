import { beforeAll, describe, expect, it } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import { normalizeRuinSettings } from "@/lib/brickRuin";
import { openedRuinHouse, ruinPreview, ruinResult } from "@/lib/editorBrickRuin";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { shapePivotWorld } from "@/lib/rotationPivot";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { LOOSE_BRICK_NAME, looseBricks } from "@/lib/surfaceTextureLooseBricks";
import { looseBricksBundle, surfaceTextureInput } from "@/lib/surfaceTextureShape";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  setManifoldAssetBase(new URL("../../apps/web/public/", import.meta.url).href);
  runtime = await getManifoldRuntime();
});

function makeShape(kind: "box" | "sphere", at: Partial<WorkplaneShape> = {}) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...at });
}

describe("audit gp39-02: ruin preserves lock, pivot and metadata", () => {
  it("keeps locked, rotationPivot and preserved metadata on multi-part and single-part ruins", async () => {
    const wall = makeShape("box", { id: "wall", name: "Wall", width: 40, depth: 6, size: 40, height: 20 });
    const settings = normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1 });
    const { bricks } = looseBricks(runtime, surfaceTextureInput(wall), settings);
    const dummyExtrude = async () => makeShape("box");
    const baseHouse = (await looseBricksBundle(wall, bricks, settings, { color: "#b35b3a", name: LOOSE_BRICK_NAME }, null, dummyExtrude))!;
    const house = canonicalizeShape({
      ...baseHouse,
      locked: true,
      finish: "matte",
      transparent: true,
      listFolder: "Ruins",
      pinnedSizes: { width: true },
      rotationPivot: [5, 4, 2],
    });
    const pivotBefore = shapePivotWorld(house)!;
    const opened = openedRuinHouse(house);

    // Multi-part ruin (some bricks stay)
    const partialCover = makeShape("sphere", { id: "c1", x: 15, z: 0, elevation: 10, width: 20, depth: 20, size: 20, height: 20 });
    const partialRes = await ruinResult(opened, partialCover, normalizeRuinSettings({ ragged: 0 }));
    const partial = ruinPreview(opened, partialRes)!;
    expect(partial.locked).toBe(true);
    expect(partial.finish).toBe("matte");
    expect(partial.transparent).toBe(true);
    expect(partial.listFolder).toBe("Ruins");
    expect(partial.pinnedSizes).toEqual({ width: true });
    expect(partial.surfaceTexture).toBeUndefined();
    const partialPivot = shapePivotWorld(partial)!;
    expect(partialPivot.x).toBeCloseTo(pivotBefore.x, 4);
    expect(partialPivot.y).toBeCloseTo(pivotBefore.y, 4);
    expect(partialPivot.z).toBeCloseTo(pivotBefore.z, 4);

    // Single-part ruin (all bricks fall, wall: false -> only wall stays)
    const fullCover = makeShape("box", { id: "c2", x: 0, z: 0, elevation: -5, width: 100, depth: 100, size: 100, height: 50 });
    const singleRes = await ruinResult(opened, fullCover, normalizeRuinSettings({ ragged: 0, wall: false }));
    const single = ruinPreview(opened, singleRes)!;
    expect(single.groupedShapes).toBeUndefined();
    expect(single.locked).toBe(true);
    expect(single.finish).toBe("matte");
    expect(single.transparent).toBe(true);
    expect(single.listFolder).toBe("Ruins");
    expect(single.pinnedSizes).toEqual({ width: true });
    expect(single.surfaceTexture).toBeUndefined();
    expect(single.edgeTreatmentHistory).toBeUndefined();
    const singlePivot = shapePivotWorld(single)!;
    expect(singlePivot.x).toBeCloseTo(pivotBefore.x, 4);
    expect(singlePivot.y).toBeCloseTo(pivotBefore.y, 4);
    expect(singlePivot.z).toBeCloseTo(pivotBefore.z, 4);

    // The wall left alone keeps its own edge steps, so its fillet can still be changed.
    const steps = [{ id: "h1", createdAt: 1, feature: { kind: "fillet", amount: 1, edgeCount: 1 }, before: wall }] as unknown as WorkplaneShape["edgeTreatmentHistory"];
    const rounded = { ...opened, wall: { ...opened.wall, edgeTreatmentHistory: steps } };
    expect(ruinPreview(rounded, singleRes)!.edgeTreatmentHistory).toHaveLength(1);
  });
});
