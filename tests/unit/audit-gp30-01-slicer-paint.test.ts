// @vitest-environment jsdom
import path from "node:path";
import { pathToFileURL } from "node:url";
import { strToU8, zipSync } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { meshIsClosed } from "@/lib/paintMesh";
import { importedShapesFrom3mf } from "@/lib/threemfImport";

const CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

function boxObject(id: number, size: number, paint: Record<number, string> = {}) {
  const corners = [0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((k) => [i * size, j * size, k * size])));
  const v = (i: number, j: number, k: number) => i * 4 + j * 2 + k;
  const quads = [
    [v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), v(1, 0, 0)],
    [v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)],
    [v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)],
    [v(0, 1, 0), v(0, 1, 1), v(1, 1, 1), v(1, 1, 0)],
    [v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)],
    [v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)],
  ];
  const vertices = corners.map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`).join("");
  const triangles = quads.flatMap(([a, b, c, e]) => [[a, b, c], [a, c, e]]).map(([a, b, c], index) => {
    const p = paint[index] === undefined ? "" : ` paint_color="${paint[index]}"`;
    return `<triangle v1="${a}" v2="${b}" v3="${c}"${p}/>`;
  }).join("");
  return `<object id="${id}" type="model"><mesh><vertices>${vertices}</vertices><triangles>${triangles}</triangles></mesh></object>`;
}

function tinyTetraObject(id: number, extent: number, paintColor: string) {
  const vertices = [
    [0, 0, 0],
    [extent, 0, 0],
    [0, extent, 0],
    [0, 0, extent],
  ].map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`).join("");
  const triangles = [
    `<triangle v1="0" v2="2" v3="1" paint_color="${paintColor}"/>`,
    `<triangle v1="0" v2="1" v3="3"/>`,
    `<triangle v1="1" v2="2" v3="3"/>`,
    `<triangle v1="2" v2="0" v3="3"/>`,
  ].join("");
  return `<object id="${id}" type="model"><mesh><vertices>${vertices}</vertices><triangles>${triangles}</triangles></mesh></object>`;
}

function pack3mf(objects: string, items: string, extra: Record<string, string> = {}) {
  const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}"><resources>${objects}</resources><build>${items}</build></model>`;
  const files: Record<string, Uint8Array> = { "3D/3dmodel.model": strToU8(model) };
  for (const [name, text] of Object.entries(extra)) files[name] = strToU8(text);
  const zipped = zipSync(files, { mtime: new Date(2026, 11, 22, 0, 0, 0) });
  return zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength) as ArrayBuffer;
}

function weldedFaces(positions: readonly number[]) {
  const ids = new Map<string, number>();
  const corner = (at: number) => {
    const key = [positions[at], positions[at + 1], positions[at + 2]].map((v) => v.toFixed(5)).join(",");
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  const faces: number[][] = [];
  for (let at = 0; at < positions.length; at += 9) faces.push([corner(at), corner(at + 3), corner(at + 6)]);
  return faces;
}

describe("Audit gp30-01: tiny split-painted part collapsed by closeSeams", () => {
  it("skips a tiny split-painted part collapsed by closeSeams and keeps the valid body", () => {
    const buf = pack3mf(
      boxObject(1, 20) + tinyTetraObject(2, 4e-7, "481"),
      `<item objectid="1"/><item objectid="2"/>`,
    );
    const res = importedShapesFrom3mf("mixed.3mf", buf);
    expect(res.shapes).toHaveLength(1);
    expect(res.split).toBe(false);
    expect(res.objects).toBe(1);
    expect(res.shapes[0].width).toBeCloseTo(20, 4);
    expect(res.shapes[0].importedMesh?.sourceFormat).toBe("json");
  });

  it("keeps remaining multiple valid bodies with updated object count when a tiny split-painted part collapses", () => {
    const buf = pack3mf(
      boxObject(1, 20, { 2: "801" }) + boxObject(2, 10) + tinyTetraObject(3, 4e-7, "481"),
      `<item objectid="1"/><item objectid="2" transform="1 0 0 0 1 0 0 0 1 40 0 0"/><item objectid="3"/>`,
      {
        "Metadata/model_settings.config": `<?xml version="1.0" encoding="UTF-8"?><config><object id="1"><metadata key="name" value="Main"/><metadata key="extruder" value="1"/></object><object id="2"><metadata key="name" value="Side"/><metadata key="extruder" value="1"/></object></config>`,
        "Metadata/project_settings.config": JSON.stringify({ filament_colour: ["#E8DBB7", "#FF0000"] }),
      },
    );
    const res = importedShapesFrom3mf("three.3mf", buf);
    expect(res.shapes).toHaveLength(2);
    expect(res.split).toBe(true);
    expect(res.objects).toBe(2);
    expect(meshIsClosed(weldedFaces(res.shapes[0].importedMesh!.positions))).toBe(true);
  });

  it("throws a clean 3MF empty-geometry error (not STL) when every split-painted part collapses", () => {
    const buf = pack3mf(
      tinyTetraObject(1, 4e-7, "481") + tinyTetraObject(2, 4e-7, "481"),
      `<item objectid="1"/><item objectid="2"/>`,
    );
    expect(() => importedShapesFrom3mf("all-tiny.3mf", buf)).toThrow("3MF file contains no readable geometry");
  });
});
