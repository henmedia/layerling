// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneShapes";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { projectAssetFromBytes } from "@/lib/projectAssets";
import { importedShapeFrom3mf, importedShapesFrom3mf } from "@/lib/threemfImport";
import type { WorkplaneShape } from "@/types/layerling";

function zip3mf(xml: string): ArrayBuffer {
  const zipped = zipSync({ "3D/3dmodel.model": strToU8(xml) });
  return zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength) as ArrayBuffer;
}

const cubeMesh = (x0: number, y0: number, z0: number, s: number) => {
  const verts = [
    [x0, y0, z0], [x0 + s, y0, z0], [x0 + s, y0 + s, z0], [x0, y0 + s, z0],
    [x0, y0, z0 + s], [x0 + s, y0, z0 + s], [x0 + s, y0 + s, z0 + s], [x0, y0 + s, z0 + s],
  ].map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`).join("");
  const tris = [
    [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5],
    [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7],
  ].map(([a, b, c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join("");
  return `<mesh><vertices>${verts}</vertices><triangles>${tris}</triangles></mesh>`;
};

const model = (resources: string, build: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources>${resources}</resources><build>${build}</build></model>`;

async function roundTripLyl(shape: WorkplaneShape, assetBytes: ArrayBuffer, fileName: string) {
  const asset = await projectAssetFromBytes(fileName, "3mf", new Uint8Array(assetBytes));
  const attached: WorkplaneShape = shape.importedMesh?.sourceFormat === "3mf"
    ? { ...shape, id: "part", importedMesh: { ...shape.importedMesh, assetId: asset.id } }
    : { ...shape, id: "part" };
  const archive = await exportLylProject({
    projectId: "p-saved-3mf",
    projectName: "Saved 3MF",
    createdAt: 1,
    modifiedAt: 2,
    shapes: [attached],
    history: [editorHistoryEntry([attached], [])],
    historyIndex: 0,
    assets: shape.importedMesh?.sourceFormat === "3mf" ? [asset] : [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
  });
  const restored = await importLylProject(archive);
  return restored.shapes[0];
}

describe("Audit gp35-76: saved 1.214.0 3MF compatibility for cycles and zero-scale components", () => {
  const selfCycleXml = model(
    `<object id="1" type="model">${cubeMesh(0, 0, 0, 10)}</object>`
    + `<object id="2" type="model"><components><component objectid="1"/><component objectid="2" transform="1 0 0 0 1 0 0 0 1 20 0 0"/></components></object>`,
    `<item objectid="2"/>`,
  );

  const zeroSiblingXml = model(
    `<object id="1" type="model">${cubeMesh(50, 50, 50, 10)}</object>`
    + `<object id="2" type="model"><components><component objectid="1"/><component objectid="1" transform="0 0 0 0 0 0 0 0 0 0 0 0"/></components></object>`,
    `<item objectid="2"/>`,
  );

  it("reopens a 1.214.0 saved design whose kept 3MF has a self-referential cycle", async () => {
    const buffer = zip3mf(selfCycleXml);
    expect(() => importedShapesFrom3mf("cycle.3mf", buffer)).toThrow(/^3MF .*cyclic/i);
    // 1.214.0 walked to MAX_COMPONENT_DEPTH (16), producing 16 stacked cubes (310 x 10 x 10 mm, 192 triangles).
    const savedShape = importedShapeFrom3mf("cycle.3mf", buffer, { saved: true });
    expect(savedShape.importedMesh?.triangleCount).toBe(192);
    expect(savedShape.width).toBeCloseTo(310, 4);
    const restored = await roundTripLyl(savedShape, buffer, "cycle.3mf");
    expect(restored.importedMesh?.triangleCount).toBe(192);
    expect(restored.width).toBeCloseTo(310, 4);
    expect(restored.importedMesh?.baseWidth).toBeCloseTo(310, 4);
    expect(restored.importedMesh?.positions).toEqual(savedShape.importedMesh?.positions);
  });

  it("reopens a 1.214.0 saved design with a zero-scale component without stretching it, and keeps new imports exact on reopen", async () => {
    const buffer = zip3mf(zeroSiblingXml);

    // Direction 1: 1.214.0 saved design (kept 3MF source asset, baseWidth 60, 24 triangles) opens identically.
    const legacySaved = importedShapeFrom3mf("zero.3mf", buffer, { saved: true });
    expect(legacySaved.importedMesh?.triangleCount).toBe(24);
    expect(legacySaved.width).toBeCloseTo(60, 4);
    expect(legacySaved.importedMesh?.baseWidth).toBeCloseTo(60, 4);
    const reopenedLegacy = await roundTripLyl(legacySaved, buffer, "zero.3mf");
    expect(reopenedLegacy.importedMesh?.triangleCount).toBe(24);
    expect(reopenedLegacy.width).toBeCloseTo(60, 4);
    expect(reopenedLegacy.importedMesh?.baseWidth).toBeCloseTo(60, 4);
    expect(reopenedLegacy.importedMesh?.positions).toEqual(legacySaved.importedMesh?.positions);

    // Direction 2: New import skips the collapsed sibling and carries its own mesh ("json"), so saving and reopening keeps 10 mm / 12 tris.
    const fresh = importedShapesFrom3mf("zero.3mf", buffer).shapes[0];
    expect(fresh.importedMesh?.sourceFormat).toBe("json");
    expect(fresh.importedMesh?.triangleCount).toBe(12);
    expect(fresh.width).toBeCloseTo(10, 4);
    const reopenedFresh = await roundTripLyl(fresh, buffer, "zero.3mf");
    expect(reopenedFresh.importedMesh?.triangleCount).toBe(12);
    expect(reopenedFresh.width).toBeCloseTo(10, 4);
    expect(reopenedFresh.importedMesh?.baseWidth).toBeCloseTo(10, 4);
    expect(reopenedFresh.importedMesh?.positions).toEqual(fresh.importedMesh?.positions);
  });
});
