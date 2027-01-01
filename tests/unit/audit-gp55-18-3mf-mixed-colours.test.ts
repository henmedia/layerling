// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { importedShapeFrom3mf, importedShapesFrom3mf } from "@/lib/threemfImport";

/** A tetrahedron; `of` are the property attributes of its four triangles. */
function mesh(of: readonly string[] = [], closed = false) {
  const end = (name: string) => (closed ? `></${name}>` : "/>");
  const corners = [[0, 0, 0], [10, 0, 0], [0, 10, 0], [0, 0, 10]].map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"${end("vertex")}`).join("");
  const faces = [[0, 2, 1], [0, 1, 3], [1, 2, 3], [0, 3, 2]].map(([a, b, c], index) => `<triangle v1="${a}" v2="${b}" v3="${c}" ${of[index] ?? ""}${end("triangle")}`).join("");
  return `<mesh><vertices>${corners}</vertices><triangles>${faces}</triangles></mesh>`;
}

const COLOURS = `
  <basematerials id="5"><base name="Red PLA" displaycolor="#FF0000"/><base name="Blue PLA" displaycolor="#0000FFFF"/></basematerials>
  <m:colorgroup id="8"><m:color color="#00FF00"/><m:color color="#00FF0000"/></m:colorgroup>
  <m:compositematerials id="6" matid="5" matindices="0 1"><m:composite values="1 0"/><m:composite values="0 1"/><m:composite values="0.5 0.5"/><m:composite values="0 3"/></m:compositematerials>
  <m:multiproperties id="7" pids="5"><m:multi pindices="0"/><m:multi pindices="1"/></m:multiproperties>
  <m:multiproperties id="9" pids="5 8"><m:multi pindices="0 0"/><m:multi pindices="1 1"/><m:multi pindices="1"/></m:multiproperties>
  <m:multiproperties id="10" pids="6 4"><m:multi pindices="1 0"/></m:multiproperties>`;

function packed(objects: readonly { attributes: string; triangles?: string[] }[], closed = false) {
  const resources = objects.map(({ attributes, triangles }, index) => `<object id="${index + 20}" type="model" ${attributes}>${mesh(triangles, closed)}</object>`).join("");
  const items = objects.map((_, index) => `<item objectid="${index + 20}" transform="1 0 0 0 1 0 0 0 1 ${index * 20} 0 0"/>`).join("");
  const file = zipSync({
    "3D/3dmodel.model": strToU8(`<?xml version="1.0"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02"><resources>${COLOURS}${resources}</resources><build>${items}</build></model>`),
  });
  return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
}

function read(...of: Parameters<typeof packed>) {
  return importedShapesFrom3mf("parts.3mf", packed(...of)).shapes;
}

describe.each([["read by the fast scanner", false], ["read by the parser", true]])("audit gp55-18: mixed colours of a 3MF, %s", (_, closed) => {
  it.each([
    ["the only layer of several", 'pid="7" pindex="1"', "#0000ff"],
    ["the top layer", 'pid="9" pindex="0"', "#00ff00"],
    ["the layer below a wholly transparent one", 'pid="9" pindex="1"', "#0000ff"],
    ["a layer without an index: its first colour", 'pid="9" pindex="2"', "#00ff00"],
    ["a mix below a layer without a colour", 'pid="10" pindex="0"', "#0000ff"],
    ["a mix of one material only", 'pid="6" pindex="1"', "#0000ff"],
    ["a mix of two in equal shares", 'pid="6" pindex="2"', "#800080"],
    ["shares that do not add up to one", 'pid="6" pindex="3"', "#0000ff"],
    ["a material, as before", 'pid="5" pindex="1"', "#0000ff"],
    ["a colour, as before", 'pid="8" pindex="0"', "#00ff00"],
  ])("%s", (_name, attributes, color) => {
    const [body, other] = read([{ attributes }, { attributes: 'pid="5" pindex="0"' }], closed);
    expect(body.color.toLowerCase()).toBe(color);
    expect(other.color.toLowerCase()).toBe("#ff0000");
  });

  it("leaves a saved design's body, rebuilt from the file kept in it, corner for corner as it was", () => {
    const plain = [{ attributes: "" }, { attributes: "" }];
    const coloured = [{ attributes: 'pid="7" pindex="0"', triangles: ['pid="6" p1="1"', 'pid="7" p1="0"', 'pid="9" p1="0"', 'pid="6" p1="2"'] }, { attributes: 'pid="10" pindex="0"' }];
    const positions = (objects: typeof coloured) => [...importedShapeFrom3mf("parts.3mf", packed(objects, closed), { saved: true }).importedMesh!.positions];
    expect(positions(coloured)).toEqual(positions(plain as typeof coloured));
    expect(positions(coloured)).toHaveLength(2 * 4 * 9);
  });

  it("of its triangles", () => {
    const shapes = read([{ attributes: 'pid="7" pindex="0"', triangles: ['pid="7" p1="0"', 'pid="7" p1="0"', 'pid="6" p1="1"', 'pid="6" p1="1"'] }], closed);
    const found = new Set(shapes.flatMap((shape) => [shape.color, ...(shape.paint ?? []).map((stroke) => stroke.color)]).map((color) => color.toLowerCase()));
    expect([...found].sort()).toEqual(["#0000ff", "#ff0000"]);
  });
});
