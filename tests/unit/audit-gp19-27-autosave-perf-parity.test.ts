import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { forgetDeflatedProjectEntries } from "@/lib/boundedProjectZip";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp19-27: autosave setting-picture guard, clean group ID cache, and lazy project.json", () => {
  it("still extracts large imageOwn and nested patternImage assets while skipping dense paint arrays and preserving round-trip output", async () => {
    const bigPic = "A".repeat(2400);
    const shortPic = "B".repeat(512);
    const bigPattern = "C".repeat(2200);

    const painted = canonicalizeShape({
      id: "painted-1",
      name: "Painted",
      kind: "box",
      color: "#3366cc",
      x: 0,
      z: 0,
      size: 10,
      width: 10,
      depth: 10,
      height: 10,
      rotation: 0,
      paint: [{
        color: "#ff0000",
        mode: "brush",
        size: [10, 10, 10],
        diameter: 2,
        path: Array.from({ length: 64 }, (_, i) => [i, 0, 10] as [number, number, number]),
        normals: Array.from({ length: 64 }, () => [0, 0, 1] as [number, number, number]),
      }],
    });

    const textured = canonicalizeShape({
      id: "textured-1",
      name: "Textured",
      kind: "box",
      color: "#cccccc",
      x: 20,
      z: 0,
      size: 10,
      width: 10,
      depth: 10,
      height: 10,
      rotation: 0,
      surfaceTexture: {
        pattern: "noise",
        layers: [
          {
            imageOwn: { data: bigPic, width: 8, height: 8 },
          },
          {
            patternImage: { data: bigPattern, width: 8, height: 8 },
          },
        ],
      } as unknown as WorkplaneShape["surfaceTexture"],
      vase: {
        imageOwn: { data: shortPic, width: 4, height: 4 },
      } as unknown as WorkplaneShape["vase"],
    });

    const grouped = canonicalizeShape({
      id: "group-1",
      name: "Group",
      kind: "box",
      color: "#888888",
      x: 40,
      z: 0,
      size: 10,
      width: 10,
      depth: 10,
      height: 10,
      rotation: 0,
      groupedShapes: [
        canonicalizeShape({ id: "child-dup", name: "C1", kind: "box", color: "#888", x: 0, z: 0, size: 5, width: 5, depth: 5, height: 5, rotation: 0 }),
        canonicalizeShape({ id: "child-dup", name: "C2", kind: "box", color: "#888", x: 5, z: 0, size: 5, width: 5, depth: 5, height: 5, rotation: 0 }),
      ],
    });

    const shapes = [painted, textured, grouped];
    const history = [editorHistoryEntry(shapes, [])];
    const baseInput = {
      projectId: "gp19-27-parity",
      projectName: "Parity",
      createdAt: 1700000000000,
      modifiedAt: 1700000001000,
      shapes,
      history,
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: "1.0 mm" as const,
      placementElevation: 0,
      placementWorkplane: horizontalPlacementWorkplane(),
      sketchPlacementWorkplane: horizontalPlacementWorkplane(),
      compressionLevel: 1 as const,
    };

    forgetDeflatedProjectEntries();
    const first = await exportLylProject(baseInput);
    const second = await exportLylProject(baseInput);

    expect(Array.from(second)).toEqual(Array.from(first));

    const archive = unzipSync(first);
    const doc = JSON.parse(strFromU8(archive["project.json"])) as {
      formatVersion: number;
      assets: Array<{ mediaType: string; path: string }>;
    };
    expect(doc.formatVersion).toBe(5);
    const pictureAssets = doc.assets.filter((asset) => asset.mediaType === "application/vnd.layerling.setting-picture");
    expect(pictureAssets).toHaveLength(2);

    const restored = await importLylProject(first);
    const restoredTextured = restored.shapes.find((shape) => shape.id === "textured-1") as unknown as {
      surfaceTexture: { layers: Array<{ imageOwn?: { data?: string }; patternImage?: { data?: string } }> };
      vase: { imageOwn?: { data?: string } };
    };
    expect(restoredTextured.surfaceTexture.layers[0].imageOwn?.data).toBe(bigPic);
    expect(restoredTextured.surfaceTexture.layers[1].patternImage?.data).toBe(bigPattern);
    expect(restoredTextured.vase.imageOwn?.data).toBe(shortPic);

    const restoredGroup = restored.shapes.find((shape) => shape.id === "group-1");
    const childIds = restoredGroup?.groupedShapes?.map((child) => child.id) ?? [];
    expect(new Set(childIds).size).toBe(2);
  });

  it("extracts a setting picture nested on the same shape that also carries dense paint", async () => {
    const bigPic = "D".repeat(2500);
    const shape = canonicalizeShape({
      id: "mixed-1",
      name: "Mixed",
      kind: "box",
      color: "#3366cc",
      x: 0,
      z: 0,
      size: 10,
      width: 10,
      depth: 10,
      height: 10,
      rotation: 0,
      paint: [{
        color: "#ff0000",
        mode: "brush",
        size: [10, 10, 10],
        diameter: 2,
        path: [[0, 0, 10], [1, 1, 10]],
        normals: [[0, 0, 1], [0, 0, 1]],
      }],
      surfaceTexture: { imageOwn: { data: bigPic, width: 4, height: 4 } } as unknown as WorkplaneShape["surfaceTexture"],
    });
    const packed = await exportLylProject({
      projectId: "gp19-27-mixed",
      projectName: "Mixed",
      createdAt: 1700000000000,
      modifiedAt: 1700000001000,
      shapes: [shape],
      history: [editorHistoryEntry([shape], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: "1.0 mm" as const,
      placementElevation: 0,
      placementWorkplane: horizontalPlacementWorkplane(),
      sketchPlacementWorkplane: horizontalPlacementWorkplane(),
      compressionLevel: 1 as const,
    });
    const doc = JSON.parse(strFromU8(unzipSync(packed)["project.json"])) as { assets: Array<{ mediaType: string }> };
    expect(doc.assets.filter((asset) => asset.mediaType === "application/vnd.layerling.setting-picture")).toHaveLength(1);
    const restored = await importLylProject(packed);
    const st = (restored.shapes[0] as unknown as { surfaceTexture?: { imageOwn?: { data?: string } } }).surfaceTexture;
    expect(st?.imageOwn?.data).toBe(bigPic);
    expect(restored.shapes[0].paint?.[0].path).toHaveLength(2);
  });
});
