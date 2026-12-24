// @vitest-environment jsdom
// Antigravity round 40, fork A: the 3MF reader looks up each triangle's PrusaSlicer volume once (the first entry whose
// range holds it, as find() did), groups triangles by item and colour without a string per triangle, and writes the
// transform without small lists per vertex; the 3MF writer looks up each face colour once. Results stay the same.
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { paintedWorldMesh } from "@/lib/paintMesh";
import { exportMeshesTo3mf, type ThreeMfExportMesh } from "@/lib/threemfExport";
import { importedShapesFrom3mf } from "@/lib/threemfImport";

const CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";

/** A cube of edge `size` as 12 triangles; triangle 2k and 2k+1 make side k. */
function cubeXml(size: number) {
  let vertices = "";
  for (const x of [0, size]) for (const y of [0, size]) for (const z of [0, size]) vertices += `<vertex x="${x}" y="${y}" z="${z}"/>`;
  const v = (i: number, j: number, k: number) => i * 4 + j * 2 + k;
  const quads = [
    [v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), v(1, 0, 0)],
    [v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)],
    [v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)],
    [v(0, 1, 0), v(0, 1, 1), v(1, 1, 1), v(1, 1, 0)],
    [v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)],
    [v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)],
  ];
  const triangles = quads.map(([a, b, c, d]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/><triangle v1="${a}" v2="${c}" v3="${d}"/>`).join("");
  return `<mesh><vertices>${vertices}</vertices><triangles>${triangles}</triangles></mesh>`;
}

function pack(files: Record<string, string>) {
  const bytes = zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function prusaCube(volumes: string, transform = "") {
  return pack({
    "3D/3dmodel.model": `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}"><resources><object id="1" type="model">${cubeXml(10)}</object></resources><build><item objectid="1"${transform}/></build></model>`,
    "Metadata/Slic3r_PE_model.config": `<?xml version="1.0" encoding="UTF-8"?><config><object id="1" instances_count="1"><metadata type="object" key="extruder" value="1"/>${volumes}</object></config>`,
    "Metadata/Slic3r_PE.config": "; filament_colour = #FF0000;#00FF00;#0000FF\n",
  });
}

const triangles = (shape: { importedMesh?: { triangleCount?: number } }) => shape.importedMesh?.triangleCount ?? 0;

describe("round 40 fork A: 3MF reader", () => {
  it("gives a triangle in overlapping volume ranges to the earlier entry, and leaves out a modifier", () => {
    const result = importedShapesFrom3mf("a.3mf", prusaCube(
      `<volume firstid="0" lastid="5"><metadata type="volume" key="extruder" value="2"/></volume>`
      + `<volume firstid="3" lastid="11"><metadata type="volume" key="extruder" value="3"/></volume>`
      + `<volume firstid="10" lastid="40"><metadata type="volume" key="modifier" value="1"/></volume>`,
    ));
    // The halves of the cube are closed only together: one body, the second volume's colour its paint.
    expect(result.shapes).toHaveLength(1);
    const byColor = new Map<string, number>();
    for (const color of paintedWorldMesh(result.shapes[0])!.faceColors) byColor.set(color, (byColor.get(color) ?? 0) + 1);
    // 0..5 are the first volume's (green), 6..9 the second's (blue); 10 and 11 sit in the second volume first.
    expect(byColor.get("#00ff00")).toBe(6);
    expect(byColor.get("#0000ff")).toBe(6);
    expect(triangles(result.shapes[0])).toBe(12);
  });

  it("places the cube by the item's transform, turned to Y up", () => {
    const plain = importedShapesFrom3mf("a.3mf", prusaCube(""), { keepPosition: true }).shapes[0];
    const moved = importedShapesFrom3mf("a.3mf", prusaCube("", ` transform="0 1 0 -1 0 0 0 0 1 5 6 7"`), { keepPosition: true }).shapes[0];
    // Turned a quarter about Z and moved by (5, 6, 7) mm: the box keeps its size, Z up becomes Y up (elevation 7, z -11).
    expect([moved.width, moved.depth, moved.height]).toEqual([plain.width, plain.depth, plain.height]);
    expect(moved.elevation).toBeCloseTo(7, 9);
    expect(moved.x).toBeCloseTo(0, 9);
    expect(moved.z).toBeCloseTo(-11, 9);
  });
});

function cube(name: string, color: string | undefined): ThreeMfExportMesh {
  const corners: [number, number, number][] = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  const quads = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]];
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (const [a, b, c, d] of quads) {
    for (const triangle of [[a, b, c], [a, c, d]]) {
      faces.push([vertices.length, vertices.length + 1, vertices.length + 2]);
      triangle.forEach((corner) => vertices.push(corners[corner]));
    }
  }
  return { name, color, vertices, faces };
}

describe("round 40 fork A: 3MF writer", () => {
  it("writes each face in the slot of its colour, a face without one in the body's", () => {
    const body = cube("A", "#ff8800");
    const faceColors = body.faces.map((_, index) => (index < 4 ? "#FF0000" : index < 8 ? "#0000ff" : undefined));
    const model = strFromU8(unzipSync(exportMeshesTo3mf([{ ...body, faceColors } as ThreeMfExportMesh]))["3D/3dmodel.model"]);
    const groups = [...model.matchAll(/<m:colorgroup id="(\d+)"><m:color color="([^"]+)"/g)].map((match) => [match[1], match[2].toLowerCase()]);
    const colorOfGroup = new Map(groups.map(([id, color]) => [id, color]));
    const written = [...model.matchAll(/<triangle [^>]*pid="(\d+)"/g)].map((match) => colorOfGroup.get(match[1]));
    expect(written).toHaveLength(12);
    expect(written.slice(0, 4).every((color) => color === "#ff0000")).toBe(true);
    expect(written.slice(4, 8).every((color) => color === "#0000ff")).toBe(true);
    expect(written.slice(8).every((color) => color === "#ff8800")).toBe(true);
  });
});
