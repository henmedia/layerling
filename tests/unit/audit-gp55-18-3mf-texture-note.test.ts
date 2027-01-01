// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { importModelFiles } from "@/lib/modelImport";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { t } from "@/lib/i18n";

/* A 3MF whose colours lie in a picture (m:texture2dgroup) came in without them, and nothing said so. */
const TEXTURE = `<m:texture2d id="3" path="/3D/Textures/a.png" contenttype="image/png"/>
  <m:texture2dgroup id="4" texid="3"><m:tex2coord u="0" v="0"/><m:tex2coord u="1" v="1"/></m:texture2dgroup>
  <m:colorgroup id="5"><m:color color="#FF0000"/><m:color color="#00FF0000"/></m:colorgroup>
  <m:multiproperties id="6" pids="5 4"><m:multi pindices="0 1"/></m:multiproperties>
  <m:multiproperties id="7" pids="4 5"><m:multi pindices="0 0"/><m:multi pindices="0 1"/></m:multiproperties>`;

function mesh(of: readonly string[], closed: boolean) {
  const end = (name: string) => (closed ? `></${name}>` : "/>");
  const corners = [[0, 0, 0], [10, 0, 0], [0, 10, 0], [0, 0, 10]].map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"${end("vertex")}`).join("");
  const faces = [[0, 2, 1], [0, 1, 3], [1, 2, 3], [0, 3, 2]].map(([a, b, c], index) => `<triangle v1="${a}" v2="${b}" v3="${c}" ${of[index] ?? ""}${end("triangle")}`).join("");
  return `<mesh><vertices>${corners}</vertices><triangles>${faces}</triangles></mesh>`;
}

type Part = { attributes?: string; triangles?: string[]; left?: boolean };

function file(parts: readonly Part[], closed: boolean, more: Record<string, Uint8Array> = {}) {
  const objects = parts.map(({ attributes = "", triangles = [] }, index) => `<object id="${index + 20}" type="model" ${attributes}>${mesh(triangles, closed)}</object>`).join("");
  const items = parts.map(({ left }, index) => (left ? "" : `<item objectid="${index + 20}" transform="1 0 0 0 1 0 0 0 1 ${index * 20} 0 0"/>`)).join("");
  return zipSync({
    "3D/3dmodel.model": strToU8(`<?xml version="1.0"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02"><resources>${TEXTURE}${objects}</resources><build>${items}</build></model>`),
    ...more,
  }).slice().buffer as ArrayBuffer;
}

const RED = 'pid="5" p1="0"';

describe.each([["the fast scanner", false], ["the parser", true]])("audit gp55-18: colours of a 3MF in a picture, read by %s", (_, closed) => {
  const note = () => t("status.import3mfTexture", { name: "scan.3mf" });
  it.each<[string, Part[]]>([
    ["an object's", [{ attributes: 'pid="4" pindex="0"' }]],
    ["one triangle's", [{ attributes: 'pid="5" pindex="0"', triangles: ['pid="4" p1="0" p2="1" p3="1"'] }]],
    ["two bodies', said once", [{ attributes: 'pid="4" pindex="0"' }, { attributes: 'pid="4" pindex="1"' }]],
    ["a layer over a colour", [{ attributes: 'pid="6" pindex="0"' }]],
    ["a layer under a wholly transparent colour", [{ attributes: 'pid="7" pindex="1"' }]],
  ])("%s: the bodies come in, and the import says what is missing", async (_name, parts) => {
    const buffer = file(parts, closed);
    const imported = await importModelFiles([new File([buffer], "scan.3mf")]);
    expect(imported?.failures).toEqual([]);
    expect(imported?.shapes).toHaveLength(parts.length);
    expect(imported?.notes.filter((text) => text === note())).toHaveLength(1);
  });

  it.each<[string, Part[], Record<string, Uint8Array>?]>([
    ["no triangle uses", [{ attributes: 'pid="5" pindex="0"' }]],
    ["every triangle has a colour instead of", [{ attributes: 'pid="4" pindex="0"', triangles: [RED, RED, RED, RED] }]],
    ["only an object outside the build uses", [{ attributes: 'pid="5" pindex="0"' }, { attributes: 'pid="4" pindex="0"', left: true }]],
    ["a colour covers", [{ attributes: 'pid="7" pindex="0"' }]],
    ["is the file's thumbnail", [{}], { "Metadata/thumbnail.png": new Uint8Array([137, 80, 78, 71]) }],
  ])("says nothing of a picture that %s", async (_name, parts, more) => {
    const buffer = file(parts, closed, more);
    expect(importedShapesFrom3mf("scan.3mf", buffer).textureColors).toBe(false);
    expect((await importModelFiles([new File([buffer], "scan.3mf")]))?.notes).not.toContain(note());
  });
});
