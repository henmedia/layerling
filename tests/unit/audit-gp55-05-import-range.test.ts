// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { beforeEach, describe, expect, it } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { importFailureReason, importModelFiles } from "@/lib/modelImport";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A damaged model file often has one corner far away (a few changed bits of its number). Such a body came in and was
 * saved, and the whole design was refused when it was opened again: a body of a design is at most 1e9 mm long.
 */
const stl = (far: string) => `solid x
facet normal 0 0 1
outer loop
vertex 0 0 0
vertex 10 0 0
vertex 0 10 ${far}
endloop
endfacet
endsolid x
`;
const binaryStl = (far: number) => {
  const view = new DataView(new ArrayBuffer(84 + 50));
  view.setUint32(80, 1, true);
  [0, 0, 0, 10, 0, 0, 0, 10, far].forEach((value, index) => view.setFloat32(96 + index * 4, value, true));
  return new Uint8Array(view.buffer);
};
const obj = (far: string) => `v 0 0 0\nv 10 0 0\nv 0 10 ${far}\nf 1 2 3\n`;
const threemf = (far: string) => zipSync({ "3D/3dmodel.model": strToU8(`<?xml version="1.0"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="10" y="0" z="0"/><vertex x="0" y="10" z="${far}"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh></object></resources><build><item objectid="1"/></build></model>`) });
const file = (name: string, content: string | Uint8Array) => new File([content as BlobPart], name);
const reopened = async (shapes: WorkplaneShape[], assets: never[]) => (await importLylProject(await exportLylProject({
  projectId: "p", projectName: "Range", createdAt: 1, modifiedAt: 2, shapes, assets, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
}))).shapes;

describe("a model file with a corner out of every range", () => {
  beforeEach(() => setLanguage("en"));

  it.each([
    ["a.stl", stl("1e20")],
    ["b.stl", binaryStl(3e30)],
    ["a.obj", obj("-1e12")],
    ["a.3mf", threemf("1e15")],
  ])("is not brought in, and the message says it is damaged: %s", async (name, content) => {
    const result = await importModelFiles([file(name, content), file("good.stl", stl("5"))]);
    expect(result!.importedFileNames).toEqual(["good.stl"]);
    expect(result!.shapes).toHaveLength(1);
    expect(result!.assets).toHaveLength(1);
    expect(result!.failures.map((failure) => failure.fileName)).toEqual([name]);
    expect(importFailureReason(result!.failures[0])).toBe("The mesh is damaged: it has incomplete triangles or invalid coordinates.");
    expect(await reopened(result!.shapes, result!.assets as never[])).toHaveLength(1);
  });

  it("comes in up to the size a design holds, and opens again", async () => {
    const result = await importModelFiles([file("a.stl", stl("999999936")), file("a.obj", obj("999999936"))]);
    expect(result!.failures).toEqual([]);
    const shapes = await reopened(result!.shapes, result!.assets as never[]);
    expect(shapes.map((shape) => shape.height)).toEqual(result!.shapes.map((shape) => shape.height));
    expect(shapes).toHaveLength(2);
  });
});
