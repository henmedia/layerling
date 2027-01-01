import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import {
  exportLylProject,
  forgetProjectPackingCaches,
  importLylProject,
  LYL_NODE_POOL_FORMAT_VERSION,
  LYL_SETTING_PICTURES_FORMAT_VERSION,
  type LylProjectDocumentV1,
} from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

function vaseWithPhotoWall(photoData: string): WorkplaneShape {
  return {
    id: "vase-photo-1",
    name: "Lamp",
    kind: "vase",
    size: 120,
    width: 120,
    depth: 120,
    height: 150,
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    color: "#cccccc",
    vase: {
      purpose: "lampe",
      body: "hohl",
      wall: 1.2,
      lamp: "stehend",
      diameter: 120,
      height: 150,
      photoWall: {
        count: 1,
        width: 60,
        height: 50,
        thinnest: 0.8,
        thickest: 2.4,
        photos: [{ photo: { width: 64, height: 64, data: photoData } }],
      },
    } as never,
  };
}

describe("Audit gp52-12: photo setting-picture assets require format 7", () => {
  it("writes formatVersion 7 and minimumReaderVersion 7 for a vase photoWall asset (fresh and cached)", async () => {
    forgetProjectPackingCaches();
    const photoData = "A".repeat(4096);
    const vase = vaseWithPhotoWall(photoData);
    const entry = {
      shapes: [vase],
      selectedIds: [vase.id],
      fingerprint: "fp-photo-1",
      at: Date.now(),
    };

    // First export (fresh state serialization)
    const firstBytes = await exportLylProject({
      projectId: "proj-photo-1",
      projectName: "Photo Lamp",
      shapes: [vase],
      assets: [],
      history: { entries: [entry], index: 0 },
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
    });
    const firstDoc = JSON.parse(strFromU8(unzipSync(firstBytes)["project.json"])) as LylProjectDocumentV1;
    expect(firstDoc.formatVersion).toBe(LYL_NODE_POOL_FORMAT_VERSION);
    expect(firstDoc.minimumReaderVersion).toBe(LYL_NODE_POOL_FORMAT_VERSION);

    // Second export (reuses serializedStateCache for `entry`)
    const secondBytes = await exportLylProject({
      projectId: "proj-photo-1",
      projectName: "Photo Lamp",
      shapes: [vase],
      assets: [],
      history: { entries: [entry], index: 0 },
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
    });
    const secondDoc = JSON.parse(strFromU8(unzipSync(secondBytes)["project.json"])) as LylProjectDocumentV1;
    expect(secondDoc.formatVersion).toBe(LYL_NODE_POOL_FORMAT_VERSION);
    expect(secondDoc.minimumReaderVersion).toBe(LYL_NODE_POOL_FORMAT_VERSION);

    // Round-trip restores the photo intact
    const restored = await importLylProject(secondBytes);
    const restoredPhoto = ((restored.shapes[0].vase as Record<string, unknown>).photoWall as {
      photos: Array<{ photo: { data?: string } }>;
    }).photos[0].photo;
    expect(restoredPhoto.data).toBe(photoData);
  });

  it("keeps formatVersion 5 for legacy imageOwn/patternImage setting pictures", async () => {
    forgetProjectPackingCaches();
    const vase: WorkplaneShape = {
      id: "vase-pattern-1",
      name: "Vase",
      kind: "vase",
      size: 100,
      width: 100,
      depth: 100,
      height: 140,
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      color: "#cccccc",
      vase: {
        patternImage: { width: 64, height: 64, data: "B".repeat(4096) },
      } as never,
    };
    const bytes = await exportLylProject({
      projectId: "proj-pattern-1",
      projectName: "Pattern Vase",
      shapes: [vase],
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
    });
    const doc = JSON.parse(strFromU8(unzipSync(bytes)["project.json"])) as LylProjectDocumentV1;
    expect(doc.formatVersion).toBe(LYL_SETTING_PICTURES_FORMAT_VERSION);
    expect(doc.minimumReaderVersion).toBe(LYL_SETTING_PICTURES_FORMAT_VERSION);
  });
});
