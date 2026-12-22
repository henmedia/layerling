// @vitest-environment jsdom
import path from "node:path";
import { pathToFileURL } from "node:url";
import { strToU8, zipSync } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { importFailureReason, importModelFiles } from "@/lib/modelImport";
import { meshIsClosed } from "@/lib/paintMesh";
import { SLICER_PAINT_MAX_DEPTH, SLICER_PAINT_MAX_TEXT_LENGTH, slicerPaintPieces } from "@/lib/slicerPaint";
import { importedShapesFrom3mf } from "@/lib/threemfImport";

const CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
const PROD = "http://schemas.microsoft.com/3dmanufacturing/production/2015/06";
const SLIC3R = "http://schemas.slic3r.org/3mf/2017/06";
const TRIANGLE = [0, 0, 0, 10, 0, 0, 0, 10, 0];

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await setLanguage("en", false);
});

function boxObject(id: number, size: number, paint: Record<number, string> = {}, attr = "paint_color") {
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
    const p = paint[index] === undefined ? "" : ` ${attr}="${paint[index]}"`;
    return `<triangle v1="${a}" v2="${b}" v3="${c}"${p}/>`;
  }).join("");
  return `<object id="${id}" type="model"><mesh><vertices>${vertices}</vertices><triangles>${triangles}</triangles></mesh></object>`;
}

function pack3mf(objects: string, items: string, extra: Record<string, string> = {}) {
  const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}" xmlns:p="${PROD}" xmlns:slic3rpe="${SLIC3R}"><resources>${objects}</resources><build>${items}</build></model>`;
  const files: Record<string, Uint8Array> = { "3D/3dmodel.model": strToU8(model) };
  for (const [name, text] of Object.entries(extra)) files[name] = strToU8(text);
  const zipped = zipSync(files, { mtime: new Date(2026, 11, 22, 0, 0, 0) });
  return zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength) as ArrayBuffer;
}

function balancedSplit4(depth: number, leafHex: string): string {
  let sub = leafHex;
  for (let d = 0; d < depth; d += 1) sub = sub + sub + sub + sub + "3";
  return sub;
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

describe("Audit gp30-01: hostile slicer paint limits & real slicer format parity", () => {
  it("refuses a long repeated '3' paint_color string cleanly and translates the failure", async () => {
    const hostile = pack3mf(boxObject(1, 20, { 0: "3".repeat(50_000) }), `<item objectid="1"/>`);
    const start = performance.now();
    expect(() => importedShapesFrom3mf("hostile.3mf", hostile)).toThrow(/^3MF /);
    expect(performance.now() - start).toBeLessThan(2000);

    await setLanguage("de", false);
    const file = new File([hostile], "hostile.3mf");
    const imported = await importModelFiles([file]);
    expect(imported!.shapes).toHaveLength(0);
    expect(imported!.failures).toHaveLength(1);
    expect(importFailureReason(imported!.failures[0])).toBe("Die 3MF-Datei enthält fehlerhafte Daten.");
    await setLanguage("en", false);
  });

  it("refuses paint strings exceeding text length, split depth, or piece-count limits directly in slicerPaintPieces", () => {
    expect(slicerPaintPieces("3".repeat(SLICER_PAINT_MAX_TEXT_LENGTH + 1), TRIANGLE)?.exceeded).toBe(true);
    const deep: string[] = [];
    for (let i = 0; i <= SLICER_PAINT_MAX_DEPTH; i += 1) deep.push("1", "4");
    deep.push("8");
    expect(slicerPaintPieces(deep.reverse().join(""), TRIANGLE)?.exceeded).toBe(true);
    // Piece budget checked before expanding further children.
    expect(slicerPaintPieces(balancedSplit4(4, "4"), TRIANGLE, { maxPieces: 100 })?.exceeded).toBe(true);
    // Invalid short non-hex text still returns null (ignored, not exceeded).
    expect(slicerPaintPieces("4G", TRIANGLE)).toBeNull();
  });

  it("refuses discarded split-paint work that bypasses MAX_GATHERED_TRIANGLES", () => {
    const tree = balancedSplit4(6, "0");
    const verts: string[] = [];
    const tris: string[] = [];
    for (let i = 0; i < 160; i += 1) {
      const base = i * 3;
      verts.push(
        `<vertex x="${i}" y="0" z="0"/>`,
        `<vertex x="${i + 0.8}" y="0" z="0"/>`,
        `<vertex x="${i}" y="0.8" z="0"/>`,
      );
      tris.push(`<triangle v1="${base}" v2="${base + 1}" v3="${base + 2}" paint_color="${tree}"/>`);
    }
    const obj = `<object id="1" type="model"><mesh><vertices>${verts.join("")}</vertices><triangles>${tris.join("")}</triangles></mesh></object>`;
    const hostile = pack3mf(obj, `<item objectid="1"/>`);
    expect(() => importedShapesFrom3mf("discard-bomb.3mf", hostile)).toThrow(/^3MF /);
  });

  it("imports real painted 3MFs from Bambu Studio, OrcaSlicer, and PrusaSlicer identically", () => {
    // 1. Bambu Studio: paint_color on split & whole triangles + model_settings.config + project_settings.config
    const bambuBuf = pack3mf(
      boxObject(1, 20, { 2: "801", 3: "0C", 5: "8" }, "paint_color"),
      `<item objectid="1"/>`,
      {
        "Metadata/model_settings.config": `<?xml version="1.0" encoding="UTF-8"?><config><object id="1"><metadata key="name" value="BambuBox"/><metadata key="extruder" value="1"/></object></config>`,
        "Metadata/project_settings.config": JSON.stringify({ filament_colour: ["#E8DBB7", "#FF0000", "#1C7ED6"] }),
      },
    );
    const bambu = importedShapesFrom3mf("bambu.3mf", bambuBuf);
    expect(bambu.shapes).toHaveLength(1);
    expect(bambu.shapes[0].color).toBe("#e8dbb7");
    expect(bambu.shapes[0].importedMesh?.triangleCount).toBe(14);
    expect(meshIsClosed(weldedFaces(bambu.shapes[0].importedMesh!.positions))).toBe(true);
    expect(bambu.shapes[0].paint?.map((s) => s.color)).toEqual(["#ff0000", "#1c7ed6"]);

    // 2. OrcaSlicer: production extension p:path external object model + paint_color + component transform
    // "0C8403" read right-to-left: 3 (4-way split), 0 (fil 0), 4 (fil 1), 8 (fil 2 = #00aa00), C+0 (fil 3 = #0000ff).
    const orcaPart = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}"><resources>${boxObject(1, 15, { 2: "0C8403", 4: "8" }, "paint_color")}</resources><build/></model>`;
    const orcaBuf = pack3mf(
      `<object id="2" type="model"><components><component p:path="/3D/Objects/object_1.model" objectid="1" transform="1 0 0 0 1 0 0 0 1 5 5 0"/></components></object>`,
      `<item objectid="2"/>`,
      {
        "3D/Objects/object_1.model": orcaPart,
        "Metadata/model_settings.config": `<?xml version="1.0" encoding="UTF-8"?><config><object id="2"><metadata key="name" value="OrcaPart"/><metadata key="extruder" value="1"/><part id="1" subtype="normal_part"><metadata key="extruder" value="1"/></part></object></config>`,
        "Metadata/project_settings.config": JSON.stringify({ filament_colour: ["#FFFFFF", "#00AA00", "#0000FF"] }),
      },
    );
    const orca = importedShapesFrom3mf("orca.3mf", orcaBuf);
    expect(orca.shapes).toHaveLength(1);
    expect(orca.shapes[0].color).toBe("#ffffff");
    expect(meshIsClosed(weldedFaces(orca.shapes[0].importedMesh!.positions))).toBe(true);
    expect(orca.shapes[0].paint?.map((s) => s.color)).toEqual(["#00aa00", "#0000ff"]);

    // 3. PrusaSlicer: slic3rpe:mmu_segmentation + Slic3r_PE_model.config + Slic3r_PE.config
    const prusaBuf = pack3mf(
      boxObject(1, 20, { 0: "801", 1: "0C" }, "slic3rpe:mmu_segmentation"),
      `<item objectid="1"/>`,
      {
        "Metadata/Slic3r_PE_model.config": `<?xml version="1.0" encoding="UTF-8"?><config><object id="1"><metadata type="object" key="name" value="PrusaBox"/><metadata type="object" key="extruder" value="1"/><volume firstid="0" lastid="11"><metadata type="volume" key="volume_type" value="ModelPart"/></volume></object></config>`,
        "Metadata/Slic3r_PE.config": "; generated by PrusaSlicer\n; filament_colour = #CCCCCC;#E03131;#2F9E44\n",
      },
    );
    const prusa = importedShapesFrom3mf("prusa.3mf", prusaBuf);
    expect(prusa.shapes).toHaveLength(1);
    expect(prusa.shapes[0].color).toBe("#cccccc");
    expect(prusa.shapes[0].importedMesh?.triangleCount).toBe(14);
    expect(meshIsClosed(weldedFaces(prusa.shapes[0].importedMesh!.positions))).toBe(true);
    expect(prusa.shapes[0].paint?.map((s) => s.color)).toEqual(["#e03131", "#2f9e44"]);
  });
});
