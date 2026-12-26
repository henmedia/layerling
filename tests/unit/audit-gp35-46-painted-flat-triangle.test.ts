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

describe("Audit gp35-46: flat triangle in painted colour touching only a plain body", () => {
  it("keeps a painted-colour degenerate triangle on a plain body's edge inside the painted body instead of spawning a stray 1-triangle body", () => {
    const painted = boxFaces([0, 0, 0], 10, [0, 1, 0, 0, 0, 0]);
    const plain = boxFaces([25, 0, 0], 10, [2, 2, 2, 2, 2, 2]);
    // A red (mat=0, colour of the painted body) zero-area triangle lying on an edge of the green plain box.
    const redFlatOnGreen = { pts: [[25, 0, 0], [25, 0, 0], [35, 0, 0]] as Point[], mat: 0 };
    // Control: a green (mat=2, colour of the plain body) zero-area triangle on the green box still stays plain.
    const greenFlatOnGreen = { pts: [[25, 10, 0], [25, 10, 0], [35, 10, 0]] as Point[], mat: 2 };
    const all = [...painted, ...plain, redFlatOnGreen, greenFlatOnGreen];

    const positions = all.flatMap((f) => f.pts.flat());
    const colors = all.map((f) => f.mat);
    const mask = facesOfPaintedBodies(positions, colors)!;
    expect(mask).not.toBeNull();
    expect(mask[24]).toBe(1);
    expect(mask[25]).toBe(0);

    // 3MF import must yield 2 bodies (painted + plain green), never a 3rd 1-triangle red body.
    const verts = all.flatMap((f) => f.pts.map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`)).join("");
    const tris = all.map((f, idx) => `<triangle v1="${idx * 3}" v2="${idx * 3 + 1}" v3="${idx * 3 + 2}" pid="99" p1="${f.mat}"/>`).join("");
    const xml = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}"><resources>
      <basematerials id="99"><base name="Red" displaycolor="${RED}"/><base name="Blue" displaycolor="${BLUE}"/><base name="Green" displaycolor="${GREEN}"/></basematerials>
      <object id="1" type="model" name="Scene"><mesh><vertices>${verts}</vertices><triangles>${tris}</triangles></mesh></object>
    </resources><build><item objectid="1"/></build></model>`;
    const bytes = zipSync({ "3D/3dmodel.model": strToU8(xml) }).slice().buffer as ArrayBuffer;
    const read3mf = importedShapesFrom3mf("flat-red.3mf", bytes, { keepPosition: true });
    expect(read3mf.shapes).toHaveLength(2);

    // OBJ import must also yield 2 bodies, not 3.
    const mtl = "newmtl red\nKd 0.878 0.192 0.192\nnewmtl blue\nKd 0.110 0.494 0.839\nnewmtl green\nKd 0.184 0.620 0.267\n";
    const matName = ["red", "blue", "green"];
    const objLines = ["# Other", "mtllib s.mtl"];
    all.forEach((f, idx) => {
      f.pts.forEach(([x, y, z]) => objLines.push(`v ${x} ${y} ${z}`));
      objLines.push(`usemtl ${matName[f.mat]}`, `f ${idx * 3 + 1} ${idx * 3 + 2} ${idx * 3 + 3}`);
    });
    const readObj = importedShapesFromObj("flat-red.obj", objLines.join("\n"), [mtl], { keepPosition: true });
    expect(readObj.shapes).toHaveLength(2);
  });
});
