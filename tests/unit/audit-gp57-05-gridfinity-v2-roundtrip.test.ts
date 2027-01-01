import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { withoutStaleBaseplateMagnets } from "@/lib/gridfinityGeometry";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

describe("audit gp57-05: thick-magnet Gridfinity baseplate survives v2.0.0 height clamp", () => {
  it("keeps gridfinityMagnets when a taller-magnet baseplate was saved at v2.0.0's 8.6 mm floor height", async () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "gridfinity")!;
    const plate = canonicalizeShape({
      ...makeShapeFromAsset(asset, { x: 0, z: 0 }, {
        gridfinityType: "baseplate",
        gridfinityMagnets: true,
        gridfinityMagnetDiameter: 8,
        gridfinityMagnetHeight: 4,
        gridfinityMagnetGap: 0.2,
        gridfinityMagnetShape: "round",
      }),
      id: "gf-thick-plate",
    });
    expect(plate.height).toBeCloseTo(10.6, 5);

    // Simulate v2.0.0 opening and re-saving this file: v2.0.0 preserves gridfinityMagnets &
    // gridfinityMagnetHeight, but canonicalizeShape clamps height to its fixed 6x2 mm floor (8.6 mm).
    const v2Clamped: WorkplaneShape = { ...plate, height: 8.6 };
    expect(withoutStaleBaseplateMagnets(v2Clamped).gridfinityMagnets).toBe(true);

    const bytes = await exportLylProject({
      projectId: "p-gf-thick",
      projectName: "Thick Magnet Plate",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
      shapes: [plate],
      history: [editorHistoryEntry([plate], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      compressionLevel: 0,
    });
    const files = unzipSync(bytes);
    const doc = JSON.parse(strFromU8(files["project.json"]));
    doc.states[0].nodes[0].definition.height = 8.6;
    files["project.json"] = strToU8(JSON.stringify(doc));
    const resavedByV2 = zipSync(files, { level: 0 });

    const reopened = await importLylProject(resavedByV2);
    expect(reopened.shapes[0].gridfinityMagnets).toBe(true);
    expect(reopened.shapes[0].gridfinityMagnetHeight).toBe(4);
    expect(reopened.shapes[0].height).toBeCloseTo(10.6, 5);
  });

  it("still drops stale pre-#2236 baseplate magnets without a floor", () => {
    const stale = {
      id: "stale",
      name: "Stale",
      kind: "gridfinity" as const,
      color: "#12a4cc",
      x: 0,
      z: 0,
      size: 84,
      width: 84,
      depth: 42,
      height: 5,
      rotation: 0,
      gridfinityType: "baseplate" as const,
      gridfinityMagnets: true,
    };
    expect(withoutStaleBaseplateMagnets(stale).gridfinityMagnets).toBe(false);
    expect(withoutStaleBaseplateMagnets({ ...stale, height: 7.4, gridfinitySwallowtail: true }).gridfinityMagnets).toBe(false);
  });
});
