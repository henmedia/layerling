// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { importedShapeFromObj, importedShapesFromObj } from "@/lib/objImport";
import { projectAssetFromBytes } from "@/lib/projectAssets";
import { importedShapeFrom3mf, importedShapesFrom3mf } from "@/lib/threemfImport";
import { localizedError } from "@/lib/userErrors";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function zip3mf(xml: string): ArrayBuffer {
  const zipped = zipSync({ "3D/3dmodel.model": strToU8(xml) });
  return zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength) as ArrayBuffer;
}

const cubeMesh = (s: number) => {
  const verts = [
    [0, 0, 0], [s, 0, 0], [s, s, 0], [0, s, 0],
    [0, 0, s], [s, 0, s], [s, s, s], [0, s, s],
  ].map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`).join("");
  const tris = [
    [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5],
    [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7],
  ].map(([a, b, c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join("");
  return `<mesh><vertices>${verts}</vertices><triangles>${tris}</triangles></mesh>`;
};

async function roundTripSavedAsset(shape: WorkplaneShape, bytes: Uint8Array, fileName: string, format: "3mf" | "obj") {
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

describe("Audit gp35-76: reject 3MF unknown units, 3MF malformed transforms, and OBJ corners beyond single precision while keeping 1.214.0 saved designs openable", () => {
  it("rejects unknown 3MF units on fresh import with localized error.threemfBroken, while saved designs still open", async () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?><model unit="yard" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model">${cubeMesh(10)}</object></resources><build><item objectid="1"/></build></model>`;
    const buffer = zip3mf(xml);

    let message = "";
    try {
      importedShapesFrom3mf("yard.3mf", buffer);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toMatch(/^3MF .*unknown unit/i);
    expect(localizedError(message)).not.toBe(message);

    // Saved 1.214.0 design with unknown unit still opens as millimetres.
    const savedShape = importedShapeFrom3mf("yard.3mf", buffer, { saved: true });
    expect(savedShape.width).toBeCloseTo(10, 4);
    const restored = await roundTripSavedAsset(savedShape, new Uint8Array(buffer), "yard.3mf", "3mf");
    expect(restored.width).toBeCloseTo(10, 4);
    expect(restored.importedMesh?.positions).toEqual(savedShape.importedMesh?.positions);
  });

  it("rejects malformed 3MF transforms on item and component on fresh import, while saved designs still open", async () => {
    const badItemXml = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model">${cubeMesh(10)}</object></resources><build><item objectid="1" transform="1 2 3"/></build></model>`;
    const badCompXml = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model">${cubeMesh(10)}</object><object id="2" type="model"><components><component objectid="1" transform="1 0 0 NaN 1 0 0 0 1 0 0 0"/></components></object></resources><build><item objectid="2"/></build></model>`;

    for (const [name, xml] of [["bad-item.3mf", badItemXml], ["bad-comp.3mf", badCompXml]] as const) {
      const buffer = zip3mf(xml);
      let message = "";
      try {
        importedShapesFrom3mf(name, buffer);
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }
      expect(message, name).toMatch(/^3MF .*invalid transform/i);
      expect(localizedError(message), name).not.toBe(message);

      // Saved 1.214.0 design still opens with identity fallback.
      const savedShape = importedShapeFrom3mf(name, buffer, { saved: true });
      expect(savedShape.width, name).toBeCloseTo(10, 4);
      const restored = await roundTripSavedAsset(savedShape, new Uint8Array(buffer), name, "3mf");
      expect(restored.width, name).toBeCloseTo(10, 4);
      expect(restored.importedMesh?.positions, name).toEqual(savedShape.importedMesh?.positions);
    }
  });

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
