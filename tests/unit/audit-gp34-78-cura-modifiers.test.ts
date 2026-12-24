// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { exportLylProject, importLylProject, type LylProjectExportInput } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { importModelFiles } from "@/lib/modelImport";
import { attachProjectAsset, projectAssetFromBytes } from "@/lib/projectAssets";
import { importedShapeFrom3mf, importedShapesFrom3mf } from "@/lib/threemfImport";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A Cura project with a support blocker or a modifier mesh. Cura writes it as an object of type "model" beside the part,
 * both components of one object, and says what it is only in the object's metadata (libSavitar, Scene::toXmlNode).
 */

const FACES = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
const mesh = (x: number, y: number, z: number) => {
  const corners = [[0, 0, 0], [x, 0, 0], [x, y, 0], [0, y, 0], [0, 0, z], [x, 0, z], [x, y, z], [0, y, z]];
  return `<mesh><vertices>${corners.map(([a, b, c]) => `<vertex x="${a}" y="${b}" z="${c}"/>`).join("")}</vertices><triangles>${FACES.map(([a, b, c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join("")}</triangles></mesh>`;
};
const settings = (entries: Record<string, string>) => `<metadatagroup>${Object.entries(entries).map(([name, value]) => `<metadata name="${name}" preserve="true">${value}</metadata>`).join("")}</metadatagroup>`;
const curaFile = (resources: string, items: string) => {
  const zipped = zipSync({
    "3D/3dmodel.model": strToU8(`<?xml version="1.0"?>\n<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:cura="http://software.ultimaker.com/xml/cura/3mf/2015/10" xml:lang="en-US"><resources>${resources}</resources><build>${items}</build></model>`),
  });
  return zipped.slice().buffer as ArrayBuffer;
};
/** One part of 20 x 10 x 5 with a mesh of 8 x 8 x 30 beside it that carries `key`. */
const partWith = (key: string, value = "True") => curaFile(
  `<object id="1" name="part.stl" type="model">${settings({ "cura:drop_to_buildplate": "True", "cura:print_order": "1", mesh_node_objectid: "2" })}<components><component objectid="2" transform="1 0 0 0 1 0 0 0 1 0 0 0"/><component objectid="3" transform="1 0 0 0 1 0 0 0 1 15 0 0"/></components></object>`
  + `<object id="2" type="model">${mesh(20, 10, 5)}</object>`
  + `<object id="3" name="Eraser" type="model">${settings({ [key]: value, "cura:extruder_nr": "0" })}${mesh(8, 8, 30)}</object>`,
  `<item objectid="1" transform="1 0 0 0 1 0 0 0 1 100 100 0"/>`,
);
const size = (shape: WorkplaneShape) => [shape.width, shape.depth, shape.height].map((value) => Math.round(value! * 1000) / 1000);

function input(shapes: WorkplaneShape[], assets: LylProjectExportInput["assets"]): LylProjectExportInput {
  return { projectId: "gp34-78", projectName: "Cura", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 };
}

describe("a Cura project with meshes that are no parts (audit gp34-78)", () => {
  it.each(["cura:anti_overhang_mesh", "cura:support_mesh", "cura:infill_mesh", "cura:cutting_mesh"])("leaves out a mesh with %s", (key) => {
    const { shapes } = importedShapesFrom3mf("part.3mf", partWith(key));
    expect(shapes).toHaveLength(1);
    expect(size(shapes[0])).toEqual([20, 10, 5]);
    expect(shapes[0].importedMesh?.triangleCount).toBe(12);
  });

  it("keeps a mesh where the setting is off, and one with other settings", () => {
    for (const file of [partWith("cura:infill_mesh", "False"), partWith("cura:infill_sparse_density", "50")]) {
      expect(size(importedShapesFrom3mf("part.3mf", file).shapes[0])).toEqual([23, 10, 30]);
    }
  });

  it("a file of nothing else still comes in", () => {
    const only = curaFile(`<object id="1" type="model">${settings({ "cura:support_mesh": "True" })}${mesh(8, 8, 30)}</object>`, `<item objectid="1"/>`);
    expect(size(importedShapesFrom3mf("only.3mf", only).shapes[0])).toEqual([8, 8, 30]);
  });

  it("saved and opened again it is the same part, and one saved before keeps what it showed", async () => {
    const result = (await importModelFiles([new File([new Uint8Array(partWith("cura:anti_overhang_mesh"))], "part.3mf")]))!;
    const [opened] = (await importLylProject(await exportLylProject(input(result.shapes, result.assets)))).shapes;
    expect(size(opened)).toEqual([20, 10, 5]);
    expect(opened.importedMesh?.positions).toEqual(result.shapes[0].importedMesh?.positions);

    const bytes = new Uint8Array(partWith("cura:anti_overhang_mesh"));
    const asset = await projectAssetFromBytes("part.3mf", "3mf", bytes);
    const before = attachProjectAsset(importedShapeFrom3mf("part.3mf", bytes.slice().buffer, { saved: true }), asset.id);
    expect(size(before)).toEqual([23, 10, 30]);
    const [old] = (await importLylProject(await exportLylProject(input([before], [asset])))).shapes;
    expect(size(old)).toEqual([23, 10, 30]);
    expect(old.importedMesh?.triangleCount).toBe(24);
  });
});
