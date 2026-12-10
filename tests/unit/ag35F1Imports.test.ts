// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { orderedCorners, paperSizeInPicture, PAPER_FORMATS, uprightPaperCorners, type PaperCorners } from "@/lib/paperPhoto";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { importedShapesFromObj } from "@/lib/objImport";
import { importedShapeFromSvgWithReport, resolveSvgStylesAndRects } from "@/lib/svgImport";

// Antigravity, round 35: findings 21, 26 and 27.

describe("27: corner handles turned round by one place", () => {
  // A4 lying crosswise in the picture: 297 across, 210 down.
  const sheet: PaperCorners = [{ x: 10, y: 10 }, { x: 307, y: 10 }, { x: 307, y: 220 }, { x: 10, y: 220 }];
  it("starts again at the top left, so the long sides are read as long", () => {
    for (let shift = 0; shift < 4; shift += 1) {
      const turned = [0, 1, 2, 3].map((index) => sheet[(index + shift) % 4]) as unknown as PaperCorners;
      const put = uprightPaperCorners(turned);
      expect(put).toEqual(sheet);
      expect(paperSizeInPicture(put!, { short: PAPER_FORMATS.a4.short, long: PAPER_FORMATS.a4.long })).toEqual({ width: 297, height: 210 });
    }
  });
  it("leaves corners already in order as they are", () => {
    expect(orderedCorners(sheet)).toEqual(sheet);
  });
});

const CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
const MATERIAL = "http://schemas.microsoft.com/3dmanufacturing/material/2015/02";

function cube(size: number, at = 0) {
  const vertices: string[] = [];
  for (const x of [0, size]) for (const y of [0, size]) for (const z of [0, size]) vertices.push(`<vertex x="${x + at}" y="${y}" z="${z}"/>`);
  const v = (i: number, j: number, k: number) => i * 4 + j * 2 + k;
  const quads = [
    [v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), v(1, 0, 0)], [v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)],
    [v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)], [v(0, 1, 0), v(0, 1, 1), v(1, 1, 1), v(1, 1, 0)],
    [v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)], [v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)],
  ];
  return { vertices, triangles: quads.flatMap(([a, b, c, d]) => [[a, b, c], [a, c, d]]) };
}

function package3mf(model: string) {
  const bytes = zipSync({ "3D/3dmodel.model": strToU8(model) });
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/** A cube in red and, in blue, three triangles all on one point (a marker gone flat). */
function cubeWithFlatMarker(markerAt = 5) {
  const body = cube(10);
  const vertices = [...body.vertices, ...[0, 1, 2].map(() => `<vertex x="${markerAt}" y="${markerAt}" z="${markerAt}"/>`)];
  const triangles = [
    ...body.triangles.map(([a, b, c]) => `<triangle v1="${a}" v2="${b}" v3="${c}" pid="1" p1="0"/>`),
    `<triangle v1="8" v2="9" v3="10" pid="1" p1="1"/>`,
  ];
  return `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}" xmlns:m="${MATERIAL}"><resources>
    <basematerials id="1"><base name="Red" displaycolor="#FF0000"/><base name="Blue" displaycolor="#0000FF"/></basematerials>
    <object id="2" type="model"><mesh><vertices>${vertices.join("")}</vertices><triangles>${triangles.join("")}</triangles></mesh></object>
  </resources><build><item objectid="2"/></build></model>`;
}

describe("21: a part without a size in a 3MF or OBJ", () => {
  it("3MF: is left out, the other part comes in alone and keeps its own mesh", () => {
    const result = importedShapesFrom3mf("marker.3mf", package3mf(cubeWithFlatMarker()));
    expect(result.shapes).toHaveLength(1);
    expect(result.shapes[0].width).toBeCloseTo(10, 4);
    expect(result.shapes[0].color?.toLowerCase()).toBe("#ff0000");
    expect(result.shapes[0].importedMesh?.sourceFormat).toBe("json");
    expect(result.shapes[0].importedMesh?.triangleCount).toBe(12);
  });

  it("3MF: a file with nothing of a size says so as a 3MF", () => {
    const flat = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}"><resources><object id="1" type="model"><mesh><vertices>
      <vertex x="1" y="1" z="1"/><vertex x="1" y="1" z="1"/><vertex x="1" y="1" z="1"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh></object></resources><build><item objectid="1"/></build></model>`;
    expect(() => importedShapesFrom3mf("flat.3mf", package3mf(flat))).toThrow(/^3MF file contains no readable geometry/);
  });

  it("3MF: a transform that carries a corner past what a number holds is refused", () => {
    const body = cube(10);
    const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}"><resources><object id="1" type="model"><mesh><vertices>${body.vertices.join("")}</vertices><triangles>${body.triangles.map(([a, b, c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join("")}</triangles></mesh></object></resources><build><item objectid="1" transform="1e308 0 0 0 1 0 0 0 1 0 0 0"/></build></model>`;
    expect(() => importedShapesFrom3mf("huge.3mf", package3mf(model))).toThrow(/3MF contains a non-finite vertex/);
  });

  it("OBJ: is left out, the other part comes in alone and keeps its own mesh", () => {
    const lines = ["mtllib x.mtl"];
    for (const x of [0, 10]) for (const y of [0, 10]) for (const z of [0, 10]) lines.push(`v ${x} ${y} ${z}`);
    lines.push("usemtl red");
    const body = cube(10);
    body.triangles.forEach(([a, b, c]) => lines.push(`f ${a + 1} ${b + 1} ${c + 1}`));
    lines.push("v 5 5 5", "v 5 5 5", "v 5 5 5", "usemtl blue", "f 9 10 11");
    const result = importedShapesFromObj("marker.obj", lines.join("\n"), ["newmtl red\nKd 1 0 0\nnewmtl blue\nKd 0 0 1"]);
    expect(result.shapes).toHaveLength(1);
    expect(result.split).toBe(false);
    expect(result.shapes[0].width).toBeCloseTo(10, 4);
    expect(result.shapes[0].importedMesh?.sourceFormat).toBe("json");
    expect(result.shapes[0].importedMesh?.triangleCount).toBe(12);
  });
});

describe("26: SVG import", () => {
  const box = (svg: string) => {
    const { shape } = importedShapeFromSvgWithReport("drawing.svg", svg);
    return { width: shape.width, depth: shape.depth };
  };

  it("leaves out a clip path standing outside <defs>", () => {
    const clipped = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <clipPath id="c"><rect x="0" y="0" width="200" height="200"/></clipPath>
      <g clip-path="url(#c)"><rect x="50" y="50" width="20" height="30"/></g></svg>`;
    const size = box(clipped);
    expect(size.width).toBeCloseTo(20, 3);
    expect(size.depth).toBeCloseTo(30, 3);
  });

  it("applies the classes of a <style> block (an unfilled frame stays out)", () => {
    const styled = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <defs><style>/* Illustrator */ .cls-1{fill:none;} .cls-2,.cls-3{fill:#ff0000;}</style></defs>
      <rect class="cls-1" x="0" y="0" width="200" height="200"/>
      <rect class="cls-2" x="10" y="10" width="40" height="20"/></svg>`;
    const size = box(styled);
    expect(size.width).toBeCloseTo(40, 3);
    expect(size.depth).toBeCloseTo(20, 3);
  });

  it("lets an inline style and an id rule outrank a class rule", () => {
    const markup = resolveSvgStylesAndRects(`<svg xmlns="http://www.w3.org/2000/svg"><style>rect{fill:blue} .a{fill:red} #b{fill:green}</style>
      <rect class="a" width="1" height="1"/><rect id="b" class="a" width="1" height="1"/><rect class="a" fill="black" width="1" height="1"/><rect width="1" height="1"/></svg>`);
    const rects = Array.from(new DOMParser().parseFromString(markup, "image/svg+xml").getElementsByTagName("rect"));
    expect(rects.map((rect) => rect.getAttribute("fill"))).toEqual(["red", "green", "red", "blue"]);
  });

  it("clamps a rect's corner radii as SVG does (a pill shape)", () => {
    const pill = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect x="0" y="0" width="100" height="40" rx="999"/></svg>`;
    const size = box(pill);
    expect(size.width).toBeCloseTo(100, 2);
    expect(size.depth).toBeCloseTo(40, 2);
    const markup = resolveSvgStylesAndRects(pill);
    const rect = new DOMParser().parseFromString(markup, "image/svg+xml").getElementsByTagName("rect")[0];
    expect([rect.getAttribute("rx"), rect.getAttribute("ry")]).toEqual(["50", "20"]);
  });

  it("leaves a drawing without style blocks or rounded rects as it is", () => {
    const plain = `<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10" rx="2" ry="2"/><path d="M0 0L1 1"/></svg>`;
    expect(resolveSvgStylesAndRects(plain)).toBe(plain);
  });
});
