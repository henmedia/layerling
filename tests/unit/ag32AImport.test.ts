// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { checkedTypefaceData } from "@/lib/customFonts";
import { DxfImportError, sketchProfileFromDxf } from "@/lib/dxfImport";
import { readLylCardText } from "@/lib/lylProject";
import { importedShapesFromObj, MAX_OBJ_MATERIAL_PARTS } from "@/lib/objImport";
import { ellipsePieces } from "@/lib/svgSketch";
import { importedShapesFrom3mf } from "@/lib/threemfImport";

// Antigravity round 32, points 1, 22, 23, 24 and 25.1.

const card = () => zipSync({ "project.json": [strToU8(JSON.stringify({ metadata: { projectName: "Card", description: "" } })), { level: 0 }] });

/** The offset of the first central directory entry of a package. */
function centralEntry(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = bytes.byteLength - 22;
  while (view.getUint32(eocd, true) !== 0x06054b50) eocd -= 1;
  return { view, offset: view.getUint32(eocd + 16, true) };
}

describe("unzipArchive checks as unzipBounded (point 1)", () => {
  it("reads a sound package", async () => {
    expect(await readLylCardText(card())).toEqual({ projectName: "Card", description: "" });
  });

  it("refuses a stored entry whose packed size is not its size", async () => {
    const bytes = card();
    const { view, offset } = centralEntry(bytes);
    view.setUint32(offset + 20, view.getUint32(offset + 20, true) + 40, true);
    expect(await readLylCardText(bytes)).toBeNull();
  });

  it("refuses an entry whose local header is not where the directory points", async () => {
    const bytes = card();
    const { view, offset } = centralEntry(bytes);
    view.setUint32(offset + 42, 3, true);
    expect(await readLylCardText(bytes)).toBeNull();
  });
});

const dxf = (header: string, entities: string) => [
  "0", "SECTION", "2", "HEADER", header, "0", "ENDSEC",
  "0", "SECTION", "2", "ENTITIES", entities, "0", "ENDSEC", "0", "EOF",
].filter(Boolean).join("\n");

function splineDxf(degree: number) {
  const count = degree + 1;
  const lines = ["0", "SPLINE", "8", "0", "70", "8", "71", String(degree)];
  for (let index = 0; index < count + degree + 1; index += 1) lines.push("40", index < count ? "0" : "1");
  for (let index = 0; index < count; index += 1) lines.push("10", String(Math.cos(index)), "20", String(Math.sin(index)));
  return dxf("", lines.join("\n"));
}

describe("DXF (point 22)", () => {
  it("refuses a spline of very high degree at once", () => {
    const started = performance.now();
    expect(() => sketchProfileFromDxf(splineDxf(6000))).toThrow(DxfImportError);
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it("refuses coordinates that the unit runs past a double", () => {
    // A square from -1e306 to 1e306 in metres: its corners become infinite, its extent infinite, its middle NaN.
    const corners = [[-1e306, -1e306], [1e306, -1e306], [1e306, 1e306], [-1e306, 1e306]].flatMap(([x, y]) => ["10", String(x), "20", String(y)]);
    const text = dxf("9\n$INSUNITS\n70\n6", ["0", "LWPOLYLINE", "8", "0", "90", "4", "70", "1", ...corners].join("\n"));
    try {
      sketchProfileFromDxf(text);
      throw new Error("read");
    } catch (error) {
      expect(error).toBeInstanceOf(DxfImportError);
      expect((error as DxfImportError).reason).toBe("unreadable");
    }
  });

  it("still reads the same circle in millimetres", () => {
    const result = sketchProfileFromDxf(dxf("9\n$INSUNITS\n70\n4", ["0", "CIRCLE", "8", "0", "10", "100", "20", "0", "40", "5"].join("\n")));
    expect(result.width).toBeCloseTo(10, 6);
    expect(result.profile.points.every((point) => Number.isFinite(point.x) && Number.isFinite(point.z))).toBe(true);
  });
});

describe("SVG (point 23)", () => {
  it("does not hang on huge or infinite angles", () => {
    expect(ellipsePieces(new THREE.EllipseCurve(0, 0, 5, 5, 0, Infinity, false, 0))).toEqual([]);
    expect(ellipsePieces(new THREE.EllipseCurve(0, 0, 5, 5, 0, 2 ** 60, false, 0)).length).toBeGreaterThan(0);
  });

  it("keeps an ordinary arc as before", () => {
    const pieces = ellipsePieces(new THREE.EllipseCurve(0, 0, 5, 5, 0, Math.PI * 2, false, 0));
    expect(pieces).toHaveLength(4);
  });
});

describe("OBJ and 3MF (point 24)", () => {
  it("brings an OBJ with more materials than bodies allowed in as one body", () => {
    const lines: string[] = [];
    const count = MAX_OBJ_MATERIAL_PARTS + 1;
    for (let index = 0; index < count; index += 1) {
      lines.push(`v ${index} 0 0`, `v ${index + 1} 0 0`, `v ${index} 1 0`, `usemtl m${index}`, `f ${3 * index + 1} ${3 * index + 2} ${3 * index + 3}`);
    }
    const result = importedShapesFromObj("many.obj", lines.join("\n"));
    expect(result.shapes).toHaveLength(1);
    expect(result.droppedVertexColors).toBe(true);
  });

  it("keeps an OBJ's materials as bodies under the limit", () => {
    const lines: string[] = [];
    for (let index = 0; index < 3; index += 1) {
      lines.push(`v ${index * 3} 0 0`, `v ${index * 3 + 1} 0 0`, `v ${index * 3} 1 0`, `usemtl color_${index + 1}`, `f ${3 * index + 1} ${3 * index + 2} ${3 * index + 3}`);
    }
    const result = importedShapesFromObj("three.obj", lines.join("\n"));
    expect(result.shapes).toHaveLength(3);
    expect(result.droppedVertexColors).toBe(false);
  });

  const model = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources>${body}</resources><build><item objectid="top"/></build></model>`;
  const triangle = `<object id="1" type="model"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="1" y="0" z="0"/><vertex x="0" y="1" z="0"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh></object>`;

  it("refuses a 3MF whose components repeat beyond reading instead of visiting 4^16 times", () => {
    let body = triangle;
    let previous = "1";
    for (let level = 0; level < 16; level += 1) {
      const id = level === 15 ? "top" : `c${level}`;
      body += `<object id="${id}" type="model"><components>${`<component objectid="${previous}"/>`.repeat(4)}</components></object>`;
      previous = id;
    }
    const bytes = zipSync({ "3D/3dmodel.model": strToU8(model(body)) });
    const started = performance.now();
    expect(() => importedShapesFrom3mf("bomb.3mf", bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer)).toThrow(/repeats its parts/);
    expect(performance.now() - started).toBeLessThan(5000);
  });

  it("reads a 3MF beside a G-code it does not need", () => {
    const body = `${triangle}<object id="top" type="model"><components><component objectid="1"/></components></object>`;
    const bytes = zipSync({ "3D/3dmodel.model": strToU8(model(body)), "Metadata/plate_1.gcode": new Uint8Array(1024) });
    const result = importedShapesFrom3mf("sliced.3mf", bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    expect(result.shapes).toHaveLength(1);
  });
});

describe("custom fonts (point 25.1)", () => {
  const font = (o: string, extra: Record<string, unknown> = {}) => ({
    resolution: 1000,
    boundingBox: { xMin: 0, yMin: -200, xMax: 1000, yMax: 800 },
    underlineThickness: 50,
    glyphs: { A: { ha: 600, x_min: 0, x_max: 600, o } },
    ...extra,
  });

  it("refuses an outline with numbers past a double or missing numbers", () => {
    expect(() => checkedTypefaceData(font("m 1e400 0 l 10 10"), "font")).toThrow(/invalid outline/);
    expect(() => checkedTypefaceData(font("m 0 0 l 10"), "font")).toThrow(/invalid outline/);
    expect(() => checkedTypefaceData(font("l 0 0"), "font")).toThrow(/invalid outline/);
  });

  it("refuses a non-finite ascender", () => {
    expect(() => checkedTypefaceData(font("m 0 0 l 10 10", { ascender: "x" }), "font")).toThrow(/ascender/);
  });

  it("takes a sound typeface", () => {
    expect(() => checkedTypefaceData(font("m 0 0 l 10 10 q 1 2 3 4 b 1 2 3 4 5 6 "), "font")).not.toThrow();
    expect(() => checkedTypefaceData(font(""), "font")).not.toThrow();
  });
});
