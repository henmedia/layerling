import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject, type LylProjectExportInput } from "@/lib/lylProject";
import { importModelFiles } from "@/lib/modelImport";
import { attachProjectAsset, projectAssetFromBytes } from "@/lib/projectAssets";
import { importedShapeFromStl } from "@/lib/stlImport";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * An export of layerling is called "layerling design" when the design has no name. FreeCAD writes the object's name into
 * the first line of a text STL ("solid layerling design"), and such a file was taken for one of layerling's own old
 * Y-up files: it came in lying on its side.
 */

const FACES = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
/** 80 wide, 60 deep, 20 high with Z up. */
function textStl(firstLine: string) {
  const corners = [[0, 0, 0], [80, 0, 0], [80, 60, 0], [0, 60, 0], [0, 0, 20], [80, 0, 20], [80, 60, 20], [0, 60, 20]];
  const facets = FACES.map((face) => `  facet normal 0.000000 0.000000 1.000000\n    outer loop\n${face.map((corner) => `      vertex ${corners[corner].map((value) => value.toFixed(6)).join(" ")}\n`).join("")}    endloop\n  endfacet\n`).join("");
  return new TextEncoder().encode(`${firstLine}\n${facets}endsolid Mesh\n`);
}
const read = (firstLine: string, options = {}) => importedShapeFromStl("part.stl", textStl(firstLine).buffer as ArrayBuffer, options);
const size = (shape: WorkplaneShape) => [shape.width, shape.depth, shape.height];

function input(shapes: WorkplaneShape[], assets: LylProjectExportInput["assets"]): LylProjectExportInput {
  return { projectId: "gp34-78", projectName: "STL", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 };
}

describe("a text STL whose name holds the word layerling (audit gp34-78)", () => {
  it.each(["solid layerling design", "solid my_layerling_box", "solid Layerling-v2", "solid  exported from layerling.stl", "solid layerlingfacet", "solid layerling facet box"])("%s stands as every other STL", (line) => {
    expect(size(read(line))).toEqual([80, 60, 20]);
  });

  it.each(["solid layerling", "solid layerling_design", "solid layerling \r", "\uFEFFsolid layerling", "  solid layerling"])("layerling's own old header stays Y up (%j)", (line) => {
    expect(size(read(line))).toEqual([80, 20, 60]);
  });

  it("saved and opened again it stands the same, and one saved before stands as it did", async () => {
    const bytes = textStl("solid layerling design");
    const result = (await importModelFiles([new File([bytes as BlobPart], "part.stl")]))!;
    expect(size(result.shapes[0])).toEqual([80, 60, 20]);
    const [opened] = (await importLylProject(await exportLylProject(input(result.shapes, result.assets)))).shapes;
    expect(size(opened)).toEqual([80, 60, 20]);
    expect(opened.importedMesh).toMatchObject({ baseWidth: 80, baseDepth: 60, baseHeight: 20 });

    const asset = await projectAssetFromBytes("part.stl", "stl", bytes);
    const before = attachProjectAsset(read("solid layerling design", { saved: true }), asset.id);
    expect(size(before)).toEqual([80, 20, 60]);
    const [old] = (await importLylProject(await exportLylProject(input([before], [asset])))).shapes;
    expect(size(old)).toEqual([80, 20, 60]);
    expect(old.importedMesh).toMatchObject({ baseWidth: 80, baseDepth: 20, baseHeight: 60 });
  });
});
