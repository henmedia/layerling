// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { importedShapesFrom3mf } from "@/lib/threemfImport";

/*
 * A 3MF may place an object through a mirroring matrix (a negative determinant), on the build item or on a component.
 * The corners were moved but each triangle kept its order, so the body came in inside out: its volume negative. And a
 * triangle whose corner is no whole number ran into a TypeError instead of the import's own message.
 */

const CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";

/** A cube of 10 mm from the origin, its faces looking out (12 triangles). */
function cubeMesh() {
  const size = 10;
  const vertices: string[] = [];
  for (const x of [0, size]) for (const y of [0, size]) for (const z of [0, size]) vertices.push(`<vertex x="${x}" y="${y}" z="${z}"/>`);
  const v = (i: number, j: number, k: number) => i * 4 + j * 2 + k;
  const quads = [
    [v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), v(1, 0, 0)],
    [v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)],
    [v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)],
    [v(0, 1, 0), v(0, 1, 1), v(1, 1, 1), v(1, 1, 0)],
    [v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)],
    [v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)],
  ];
  const triangles = quads.flatMap(([a, b, c, d]) => [`<triangle v1="${a}" v2="${b}" v3="${c}"/>`, `<triangle v1="${a}" v2="${c}" v3="${d}"/>`]);
  return `<mesh><vertices>${vertices.join("")}</vertices><triangles>${triangles.join("")}</triangles></mesh>`;
}

function package3mf(body: string) {
  const text = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}">${body}</model>`;
  const bytes = zipSync({ "3D/3dmodel.model": strToU8(text) });
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/** The volume the triangles enclose: positive when they look out. */
function signedVolume(positions: readonly number[]) {
  let volume = 0;
  for (let o = 0; o < positions.length; o += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(o, o + 9);
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

const MIRROR_X = "-1 0 0 0 1 0 0 0 1 0 0 0";
const MIRROR_Y = "1 0 0 0 -1 0 0 0 1 0 0 0";
const TURN_Z = "0 1 0 -1 0 0 0 0 1 5 0 0";

function volumeOf(body: string) {
  const result = importedShapesFrom3mf("part.3mf", package3mf(body));
  expect(result.shapes).toHaveLength(1);
  return signedVolume(result.shapes[0].importedMesh!.positions);
}

describe("3MF import: mirroring transforms", () => {
  it("reads a plain and a turned cube as before", () => {
    expect(volumeOf(`<resources><object id="1" type="model">${cubeMesh()}</object></resources><build><item objectid="1"/></build>`)).toBeCloseTo(1000, 6);
    expect(volumeOf(`<resources><object id="1" type="model">${cubeMesh()}</object></resources><build><item objectid="1" transform="${TURN_Z}"/></build>`)).toBeCloseTo(1000, 6);
  });

  it("keeps a cube mirrored on the build item looking out", () => {
    expect(volumeOf(`<resources><object id="1" type="model">${cubeMesh()}</object></resources><build><item objectid="1" transform="${MIRROR_X}"/></build>`)).toBeCloseTo(1000, 6);
  });

  it("keeps a cube mirrored on a component looking out", () => {
    expect(volumeOf(`<resources><object id="1" type="model">${cubeMesh()}</object>
      <object id="2" type="model"><components><component objectid="1" transform="${MIRROR_Y}"/></components></object>
      </resources><build><item objectid="2" transform="${TURN_Z}"/></build>`)).toBeCloseTo(1000, 6);
  });

  it("takes two mirrors, one inside the other, for none", () => {
    expect(volumeOf(`<resources><object id="1" type="model">${cubeMesh()}</object>
      <object id="2" type="model"><components><component objectid="1" transform="${MIRROR_Y}"/></components></object>
      </resources><build><item objectid="2" transform="${MIRROR_X}"/></build>`)).toBeCloseTo(1000, 6);
  });

  it("scales a mirrored cube with its matrix", () => {
    expect(volumeOf(`<resources><object id="1" type="model">${cubeMesh()}</object></resources><build><item objectid="1" transform="2 0 0 0 -1 0 0 0 1 0 0 0"/></build>`)).toBeCloseTo(2000, 6);
  });
});

describe("3MF import: triangle corners that are no index", () => {
  const withTriangle = (triangle: string) => package3mf(`<resources><object id="1" type="model"><mesh>
    <vertices><vertex x="0" y="0" z="0"/><vertex x="10" y="0" z="0"/><vertex x="0" y="10" z="0"/></vertices>
    <triangles>${triangle}</triangles></mesh></object></resources><build><item objectid="1"/></build>`);

  it.each([
    ["a word", `<triangle v1="0" v2="x" v3="2"/>`],
    ["a fraction", `<triangle v1="0" v2="1.5" v3="2"/>`],
    ["past the end", `<triangle v1="0" v2="1" v3="3"/>`],
  ])("refuses %s with the import's own message", (_, triangle) => {
    expect(() => importedShapesFrom3mf("part.3mf", withTriangle(triangle))).toThrow("3MF triangle references out-of-range vertex");
  });
});
