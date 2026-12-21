// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { sliceMeshContours, type SectionMesh } from "@/lib/sectionSvg";
import { importedShapesFrom3mf } from "@/lib/threemfImport";

describe("slicing flat indices in file order", () => {
  it("skips degenerate triangles, keeps the upper boundary and visits the final triangle on every axis", () => {
    for (const axis of ["x", "y", "z"] as const) {
      const along = (height: number, x: number, y: number): [number, number, number] =>
        axis === "x" ? [height, x, y] : axis === "y" ? [x, height, y] : [x, y, height];
      const vertices: [number, number, number][] = [];
      const faces: [number, number, number][] = [];
      for (let i = 0; i < 129; i++) {
        const h = i < 64 ? -4 : i < 128 ? 5 : 0;
        const j = vertices.length;
        vertices.push(along(h, i, 0), along(h + 1, i, 1), along(h + 1, i + 0.5, 0));
        faces.push([j, j + 1, j + 2]);
      }
      const mesh: SectionMesh = { vertices, faces: [[0, 0, 1], ...faces] };
      const last = { vertices, faces: faces.slice(-1) };
      for (const offset of [1, 0.01, 0.5]) {
        const actual = sliceMeshContours(mesh, axis, offset);
        expect(actual).toHaveLength(1);
        expect(actual).toEqual(sliceMeshContours(last, axis, offset));
      }
      expect(sliceMeshContours(mesh, axis, 0)).toEqual([]);
      expect(sliceMeshContours(mesh, axis, 6)).toHaveLength(64);
      expect(sliceMeshContours(mesh, axis, -3)).toHaveLength(64);
    }
  });

  it("leaves out a face that names a point the mesh does not have", () => {
    const vertices: [number, number, number][] = [[0, -1, 0], [1, 1, 0], [0, 1, 1]];
    const whole = sliceMeshContours({ vertices, faces: [[0, 1, 2]] }, "y", 0);
    expect(whole).toHaveLength(1);
    for (const missing of [999, -1]) {
      expect(sliceMeshContours({ vertices, faces: [[1, 2, missing]] }, "y", 0)).toEqual([]);
      expect(sliceMeshContours({ vertices, faces: [[0, 1, 2], [0, 1, missing]] }, "y", 0)).toEqual(whole);
    }
  });

  it("retains the segment direction of open and reversed faces", () => {
    const vertices: [number, number, number][] = [[0, -1, 0], [1, 1, 0], [0, 1, 1]];
    const segment = [{ u: 0.5, v: 0 }, { u: 0, v: 0.5 }];
    for (const face of [[0, 1, 2], [1, 2, 0], [2, 0, 1]] as const) {
      expect(sliceMeshContours({ vertices, faces: [face] }, "y", 0)).toEqual([{ closed: false, points: segment }]);
      const reversed = [face[2], face[1], face[0]] as const;
      expect(sliceMeshContours({ vertices, faces: [reversed] }, "y", 0)).toEqual([{ closed: false, points: [...segment].reverse() }]);
    }
  });
});

it("counts only colours of nonempty parts when naming multiple 3MF objects", () => {
  const mesh = '<mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="1" y="0" z="0"/><vertex x="0" y="1" z="1"/></vertices>' +
    '<triangles><triangle v1="0" v2="1" v3="2" pid="7" p1="0"/><triangle v1="0" v2="0" v3="0" pid="7" p1="1"/></triangles></mesh>';
  const items = Array.from({ length: 80 }, (_, i) => '<item objectid="1" transform="1 0 0 0 1 0 0 0 1 ' + i * 2 + ' 0 0"/>');
  const xml = '<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">' +
    '<resources><basematerials id="7"><base name="Red" displaycolor="#FF0000"/><base name="Blue" displaycolor="#0000FF"/></basematerials>' +
    '<object id="1" name="Wing" type="model">' + mesh + '</object></resources><build>' + items.join("") + '</build></model>';
  const bytes = zipSync({ "3D/3dmodel.model": strToU8(xml) });
  const result = importedShapesFrom3mf("kit.3mf", bytes.slice().buffer as ArrayBuffer);
  expect(result.objects).toBe(80);
  expect(result.shapes).toHaveLength(80);
  expect(new Set(result.shapes.map((shape) => shape.name))).toEqual(new Set(["kit Wing"]));
  expect(result.shapes.every((shape) => shape.color === "#ff0000")).toBe(true);
});

it("reuses explicit 3MF colours only until the property or its index changes", () => {
  const mesh = '<mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="1" y="0" z="0"/><vertex x="0" y="1" z="1"/></vertices>' +
    '<triangles>' + ['pid="7" p1="1"', 'pid="7" p1="1"', 'pid="8" p1="1"', 'p1="1"', '', 'pid="7" p1="0"']
      .map((attrs) => '<triangle v1="0" v2="1" v3="2" ' + attrs + '/>').join("") + '</triangles></mesh>';
  const xml = '<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources>' +
    '<basematerials id="7"><base name="Red" displaycolor="#FF0000"/><base name="Blue" displaycolor="#0000FF"/></basematerials>' +
    '<basematerials id="8"><base name="Red" displaycolor="#FF0000"/><base name="Green" displaycolor="#00FF00"/></basematerials>' +
    '<object id="1" type="model" pid="7" pindex="0">' + mesh + '</object></resources><build><item objectid="1"/></build></model>';
  const bytes = zipSync({ "3D/3dmodel.model": strToU8(xml) });
  const result = importedShapesFrom3mf("kit.3mf", bytes.slice().buffer as ArrayBuffer);
  expect(result.shapes.map((shape) => [shape.color, shape.importedMesh!.positions.length / 9]))
    .toEqual([["#0000ff", 3], ["#00ff00", 1], ["#ff0000", 2]]);
});
