import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { buildGroupedShapeFromSelection, exportBodiesWithLooseHoles, unionOverlappingExportMeshes } from "@/lib/editorBooleans";
import { drawingBoreRows, generateDrawing } from "@/lib/drawingExport";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { withHoleMode } from "@/lib/workplaneShapes";

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);

describe("audit gp9-07: technical drawing bore touching another vertical wall at a vertex", () => {
  it("still detects a circular bore when its rim kisses a boss corner at a single vertex", async () => {
    const boxAsset = toolbarShapeAssets.find((a) => a.kind === "box")!;
    const cylAsset = toolbarShapeAssets.find((a) => a.kind === "cylinder")!;
    // Plate 50x30x12 with a 10x10x8 boss centred at (0, 0, y=12..20) and a Ø10 through-bore at (10, 5):
    // the bore rim (r=5) kisses the boss corner at (5, 12, 5) at a single vertex.
    const base = makeShapeFromAsset(boxAsset, { x: 0, z: 0, elevation: 0 }, { width: 50, depth: 30, height: 12 });
    const boss = makeShapeFromAsset(boxAsset, { x: 0, z: 0, elevation: 12 }, { width: 10, depth: 10, height: 8 });
    const bore = withHoleMode(makeShapeFromAsset(cylAsset, { x: 10, z: 5, elevation: -1 }, { width: 10, depth: 10, height: 14 }), true);
    const grouped = await buildGroupedShapeFromSelection([base, boss, bore], 500_000);
    expect(grouped.group).toBeTruthy();

    const { solids, meshes: cutMeshes, cut, holeCutsFailed } = await exportBodiesWithLooseHoles([grouped.group!]);
    expect(holeCutsFailed).toBe(0);
    const { meshes } = await unionOverlappingExportMeshes(solids, cutMeshes, cut);
    const drawing = generateDrawing(meshes, "boss-touching-bore");
    const rows = drawingBoreRows(drawing);

    expect(rows).toHaveLength(1);
    expect(rows[0]!.view).toBe("Top");
    expect(rows[0]!.diameter).toBeCloseTo(10, 1);
    expect(rows[0]!.x).toBeCloseTo(35, 1);
    expect(rows[0]!.y).toBeCloseTo(10, 1);
  });
});
