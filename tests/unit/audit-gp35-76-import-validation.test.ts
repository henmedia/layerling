// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { strToU8 } from "fflate";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { importedShapeFromObj, importedShapesFromObj } from "@/lib/objImport";
import { projectAssetFromBytes } from "@/lib/projectAssets";
import { localizedError } from "@/lib/userErrors";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

async function roundTripSavedAsset(shape: WorkplaneShape, bytes: Uint8Array, fileName: string, format: "obj") {
  const asset = await projectAssetFromBytes(fileName, format, bytes);
  const attached: WorkplaneShape = {
    ...shape,
    id: "part",
    importedMesh: { ...shape.importedMesh!, assetId: asset.id },
  };
  const archive = await exportLylProject({
    projectId: "saved-compat",
    projectName: fileName,
    createdAt: 1,
    modifiedAt: 2,
    shapes: [attached],
    history: [editorHistoryEntry([attached], [])],
    historyIndex: 0,
    assets: [asset],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
  });
  return (await importLylProject(archive)).shapes[0];
}

describe("Audit gp35-76: reject OBJ corners beyond single precision while keeping 1.214.0 saved designs openable", () => {
  it("rejects OBJ corners beyond single precision (Float32) on fresh import, while saved 1.214.0 designs still open", async () => {
    const extremeObj = [
      "v 1e100 0 1e100",
      "v 1.5e100 0 1e100",
      "v 1e100 10 1.5e100",
      "f 1 2 3",
    ].join("\n");
    const spanOverflowObj = [
      "v 0 -2e38 0",
      "v 10 -2e38 0",
      "v 0 2e38 10",
      "f 1 2 3",
    ].join("\n");

    for (const [name, source] of [["extreme.obj", extremeObj], ["span.obj", spanOverflowObj]] as const) {
      let message = "";
      try {
        importedShapesFromObj(name, source);
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }
      expect(message, name).toMatch(/^OBJ /);
      expect(localizedError(message), name).not.toBe(message);
    }

    // Saved 1.214.0 design holding an OBJ with an out-of-range Float64 vertex still opens via lylProject.
    const extremeUnusedObj = [
      "v 1e100 0 1e100",
      "v 0 0 0",
      "v 10 0 0",
      "v 0 10 10",
      "f 2 3 4",
    ].join("\n");
    expect(() => importedShapesFromObj("extreme-unused.obj", extremeUnusedObj)).toThrow(/^OBJ /);
    const savedObj = importedShapeFromObj("extreme-unused.obj", extremeUnusedObj, true, true);
    expect(savedObj.importedMesh?.triangleCount).toBe(1);
    const restored = await roundTripSavedAsset(savedObj, strToU8(extremeUnusedObj), "extreme-unused.obj", "obj");
    expect(restored.importedMesh?.triangleCount).toBe(1);
    expect(restored.width).toBeCloseTo(10, 4);
    expect(restored.importedMesh?.positions).toEqual(savedObj.importedMesh?.positions);
    expect(importedShapeFromObj("extreme.obj", extremeObj, true, true).importedMesh?.triangleCount).toBe(1);
  });
});
