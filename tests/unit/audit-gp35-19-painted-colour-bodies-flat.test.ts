// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { facesOfPaintedBodies } from "@/lib/paintedColourBodies";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { importedShapesFromObj } from "@/lib/objImport";

const CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
const RED = "#e03131";
const BLUE = "#1c7ed6";
const GREEN = "#2f9e44";

type Point = [number, number, number];
const BOX_TRIS: [number, number, number][] = [
  [0, 2, 3], [0, 3, 1], [4, 5, 7], [4, 7, 6],
  [0, 1, 5], [0, 5, 4], [2, 6, 7], [2, 7, 3],
  [0, 4, 6], [0, 6, 2], [1, 3, 7], [1, 7, 5],
];

function boxFaces(min: Point, size: number, sideColors: number[]) {
  const at = (n: number): Point => [min[0] + (n & 1) * size, min[1] + ((n >> 1) & 1) * size, min[2] + ((n >> 2) & 1) * size];
  return BOX_TRIS.map((tri, i) => ({ pts: tri.map(at), mat: sideColors[i >> 1] ?? sideColors[0] }));
}

describe("Audit gp35-19: degenerate triangles of plain bodies stay out of painted bodies", () => {
  it("keeps a degenerate triangle on a plain single-colour body out of a sibling painted body in facesOfPaintedBodies and 3MF/OBJ imports", () => {
    const painted = boxFaces([0, 0, 0], 10, [0, 1, 0, 0, 0, 0]);
    const plain = boxFaces([25, 0, 0], 10, [2, 2, 2, 2, 2, 2]);
    const degenOnPlain = { pts: [[25, 0, 0], [25, 0, 0], [35, 0, 0]] as Point[], mat: 2 };
    const degenOnPainted = { pts: [[0, 0, 0], [0, 0, 0], [10, 0, 0]] as Point[], mat: 0 };
    const all = [...painted, ...plain, degenOnPlain, degenOnPainted];

    const positions = all.flatMap((f) => f.pts.flat());
    const colors = all.map((f) => f.mat);
    const mask = facesOfPaintedBodies(positions, colors)!;
    expect(mask).not.toBeNull();
    // Painted box faces = 1, plain box faces = 0.
    expect(Array.from(mask.slice(0, 12))).toEqual(Array(12).fill(1));
    expect(Array.from(mask.slice(12, 24))).toEqual(Array(12).fill(0));
    // Degenerate triangle on plain box stays with plain box (0), while degenerate triangle on painted box stays painted (1).
    expect(mask[24]).toBe(0);
    expect(mask[25]).toBe(1);

    // 3MF import: painted box keeps its 10 mm width and only blue paint (no phantom green stroke, no 35 mm width!).
    const verts = all.flatMap((f) => f.pts.map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`)).join("");
    const tris = all.map((f, idx) => `<triangle v1="${idx * 3}" v2="${idx * 3 + 1}" v3="${idx * 3 + 2}" pid="99" p1="${f.mat}"/>`).join("");
    const xml = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}"><resources>
      <basematerials id="99"><base name="Red" displaycolor="${RED}"/><base name="Blue" displaycolor="${BLUE}"/><base name="Green" displaycolor="${GREEN}"/></basematerials>
      <object id="1" type="model" name="Scene"><mesh><vertices>${verts}</vertices><triangles>${tris}</triangles></mesh></object>
    </resources><build><item objectid="1"/></build></model>`;
    const bytes = zipSync({ "3D/3dmodel.model": strToU8(xml) }).slice().buffer as ArrayBuffer;
    const read3mf = importedShapesFrom3mf("degen.3mf", bytes, { keepPosition: true });
    expect(read3mf.shapes).toHaveLength(2);
    const paintedShape = read3mf.shapes.find((s) => s.paint?.length)!;
    const plainShape = read3mf.shapes.find((s) => !s.paint?.length)!;
    expect(paintedShape.width).toBeCloseTo(10, 4);
    expect(paintedShape.paint!.map((s) => s.color)).toEqual([BLUE]);
    expect(plainShape.color).toBe(GREEN);
    expect(plainShape.width).toBeCloseTo(10, 4);

    // OBJ import: same scene keeps both bodies at 10 mm and without phantom green paint.
    const mtl = "newmtl red\nKd 0.878 0.192 0.192\nnewmtl blue\nKd 0.110 0.494 0.839\nnewmtl green\nKd 0.184 0.620 0.267\n";
    const matName = ["red", "blue", "green"];
    const objLines = ["# Other", "mtllib s.mtl"];
    all.forEach((f, idx) => {
      f.pts.forEach(([x, y, z]) => objLines.push(`v ${x} ${y} ${z}`));
      objLines.push(`usemtl ${matName[f.mat]}`, `f ${idx * 3 + 1} ${idx * 3 + 2} ${idx * 3 + 3}`);
    });
    const readObj = importedShapesFromObj("degen.obj", objLines.join("\n"), [mtl], { keepPosition: true });
    expect(readObj.shapes).toHaveLength(2);
    const paintedObj = readObj.shapes.find((s) => s.paint?.length)!;
    expect(paintedObj.width).toBeCloseTo(10, 4);
    expect(paintedObj.paint).toHaveLength(1);
  });

  it("keeps a degenerate triangle on a shared edge with the body matching its colour", () => {
    const painted = boxFaces([0, 0, 0], 10, [0, 1, 0, 0, 0, 0]);
    const plainTouching = boxFaces([10, 0, 0], 10, [2, 2, 2, 2, 2, 2]);
    // Degenerate green triangle sitting right on the shared face x = 10.
    const sharedEdgeDegen = { pts: [[10, 0, 0], [10, 0, 0], [10, 10, 0]] as Point[], mat: 2 };
    const all = [...painted, ...plainTouching, sharedEdgeDegen];
    const mask = facesOfPaintedBodies(all.flatMap((f) => f.pts.flat()), all.map((f) => f.mat))!;
    expect(mask[24]).toBe(0);
  });
});
