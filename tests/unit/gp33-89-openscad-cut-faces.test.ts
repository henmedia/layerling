// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { recolourOpenscadCutFaces } from "@/lib/openscadCutFaces";
import { importedShapeFrom3mf, importedShapesFrom3mf } from "@/lib/threemfImport";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The files were written by OpenSCAD 2026.03.28 itself. It colours the faces a difference() cuts in a colour of its own,
 * and each colour of a 3MF became a body: a box with a hole came in as a box without the wall of its hole and that wall
 * turned inside out.
 */
const file = (name: string) => new Uint8Array(readFileSync(join(__dirname, "../fixtures/real-programs", name)));
const read = (bytes: Uint8Array) => importedShapesFrom3mf("part.3mf", bytes.slice().buffer as ArrayBuffer, { keepPosition: true }).shapes;

/** The volume of a body's mesh and the edges that lack their partner. */
function mesh(shape: WorkplaneShape) {
  const p = shape.importedMesh!.positions;
  const edges = new Map<string, number>();
  const corner = (at: number) => `${p[at].toFixed(4)},${p[at + 1].toFixed(4)},${p[at + 2].toFixed(4)}`;
  let volume = 0;
  for (let at = 0; at < p.length; at += 9) {
    volume += (p[at] * (p[at + 4] * p[at + 8] - p[at + 5] * p[at + 7]) - p[at + 1] * (p[at + 3] * p[at + 8] - p[at + 5] * p[at + 6]) + p[at + 2] * (p[at + 3] * p[at + 7] - p[at + 4] * p[at + 6])) / 6;
    for (let side = 0; side < 3; side += 1) {
      const from = corner(at + side * 3), to = corner(at + ((side + 1) % 3) * 3);
      edges.set(`${from}|${to}`, (edges.get(`${from}|${to}`) ?? 0) + 1);
      edges.set(`${to}|${from}`, (edges.get(`${to}|${from}`) ?? 0) - 1);
    }
  }
  return { volume, open: [...edges.values()].filter((count) => count !== 0).length };
}

/** A prism hole of `sides` sides and diameter 6 through 10 mm. */
const hole = (diameter: number, sides: number) => (sides / 2) * (diameter / 2) ** 2 * Math.sin((2 * Math.PI) / sides) * 10;

describe("3MF files of OpenSCAD: the colour of cut faces (package 89)", () => {
  it.each([
    ["openscad-cutred.3mf", "#ff0000"],
    ["openscad-cutred-tomorrow-night.3mf", "#ff0000"],
  ])("a red box with a hole is one closed red body: %s", (name, color) => {
    const shapes = read(file(name));
    expect(shapes.map((shape) => shape.color)).toEqual([color]);
    expect(mesh(shapes[0]).open).toBe(0);
    expect(mesh(shapes[0]).volume).toBeCloseTo(6000 - hole(6, 24), 1);
  });

  it.each(["openscad-cavity.3mf", "openscad-cavity-colorgroup.3mf"])("a hollow inside an uncoloured cube is no body of its own: %s", (name) => {
    const shapes = read(file(name));
    expect(shapes.map((shape) => shape.color)).toEqual(["#f9d72c"]);
    expect(mesh(shapes[0])).toEqual({ volume: expect.closeTo(8000 - 1000, 3), open: 0 });
  });

  it("each hollow goes to the body round it, a hole's wall to the body it is in", () => {
    const shapes = read(file("openscad-cav2.3mf"));
    expect(shapes.map((shape) => shape.color)).toEqual(["#f9d72c", "#0000ff"]);
    expect(shapes.map((shape) => mesh(shape).open)).toEqual([0, 0]);
    expect(mesh(shapes[0]).volume).toBeCloseTo(6000 - 64 - hole(4, 16), 1);
    expect(mesh(shapes[1]).volume).toBeCloseTo(6000 - 64, 1);
  });

  it("a body its author gave that very colour stays a body in it, and a cutter's own colour is paint on the hole's wall", () => {
    expect(read(file("openscad-userback.3mf")).map((shape) => shape.color)).toEqual(["#ff0000", "#9dcb51"]);
    const [cut, ...more] = read(file("openscad-cutblue.3mf"));
    expect(more).toEqual([]);
    expect([cut.color, cut.paint?.map((stroke) => stroke.color)]).toEqual(["#f9d72c", ["#0000ff"]]);
    expect(mesh(cut).open).toBe(0);
  });

  it("a design, which reads the kept file again when it opens, gets the very same mesh", () => {
    const bytes = file("openscad-cutred.3mf");
    const again = importedShapeFrom3mf("part.3mf", bytes.slice().buffer as ArrayBuffer, { saved: true });
    expect(again.importedMesh).toEqual(read(bytes)[0].importedMesh);
  });

  it("the same colours in a file of another program are colours", () => {
    const parts = unzipSync(file("openscad-cutred.3mf"));
    parts["3D/3dmodel.model"] = strToU8(strFromU8(parts["3D/3dmodel.model"]).replace(/OpenSCAD \(https[^<]*/, "Another program"));
    expect(read(zipSync(parts)).map((shape) => [shape.color, shape.paint?.map((stroke) => stroke.color)])).toEqual([["#ff0000", ["#9dcb51"]]]);
  });

  it("without its metadata a file counts as OpenSCAD's by the exact name of its object only", () => {
    const named = (name: string) => {
      const parts = unzipSync(file("openscad-cutred.3mf"));
      const model = strFromU8(parts["3D/3dmodel.model"]).replace(/<metadata name="Application">[^<]*<\/metadata>/, "").replace(/(<object\b[^>]*\bname=")[^"]*/g, `$1${name}`);
      expect(model).toContain(`name="${name}"`);
      expect(model).not.toContain("Application");
      return read(zipSync({ ...parts, "3D/3dmodel.model": strToU8(model) })).flatMap((shape) => [shape.color, ...(shape.paint ?? []).map((stroke) => stroke.color)]);
    };
    expect(named("OpenSCAD Model")).toEqual(["#ff0000"]);
    expect(named("OpenSCAD Model 1")).toEqual(["#ff0000"]);
    expect(named("OpenSCAD mount")).toEqual(["#ff0000", "#9dcb51"]);
  });
});

/** The twelve triangles of a box, two per side in the order bottom, top, front, back, left, right; `inwards` turned round. */
function box(min: [number, number, number], size: number, inwards = false) {
  const at = (n: number) => [min[0] + (n & 1) * size, min[1] + ((n >> 1) & 1) * size, min[2] + ((n >> 2) & 1) * size];
  return [[0, 2, 3], [0, 3, 1], [4, 5, 7], [4, 7, 6], [0, 1, 5], [0, 5, 4], [2, 6, 7], [2, 7, 3], [0, 4, 6], [0, 6, 2], [1, 3, 7], [1, 7, 5]]
    .flatMap(([a, b, c]) => (inwards ? [a, c, b] : [a, b, c]).flatMap(at));
}

/** The keys after the change, one string per part when all its faces agree. Each part: its triangles, its key or one per triangle. */
function recoloured(...parts: [number[], string | string[]][]) {
  const positions: number[] = [];
  const keys: string[] = [];
  parts.forEach(([mesh, key]) => {
    for (const value of mesh) positions.push(value);
    for (let face = 0; face < mesh.length / 9; face += 1) keys.push(typeof key === "string" ? key : key[face]);
  });
  recolourOpenscadCutFaces(positions, keys.map((_, index) => index), keys, "cut");
  let from = 0;
  return parts.map(([mesh]) => [...new Set(keys.slice(from, (from += mesh.length / 9)))].join("+"));
}
/** A box's keys with the sides named in the cut colour. */
const cutAt = (key: string, ...sides: number[]) => Array.from({ length: 12 }, (_, face) => (sides.includes(face >> 1) ? "cut" : key));

describe("OpenSCAD's cut faces: which body they belong to (package 89, cross-read)", () => {
  it("the hollow of a body that keeps the cut colour stays with it", () => {
    expect(recoloured([box([0, 0, 0], 10), "red"], [box([20, 0, 0], 10), "cut"], [box([23, 3, 3], 4, true), "cut"])).toEqual(["red", "cut", "cut"]);
  });

  it("a hollow belongs to the body round it, not to one that stands in the hollow beside it", () => {
    // From the first hollow every way up and outwards leads through the second, tall and wide, with the blue body in it.
    const parts: [number[], string][] = [[box([0, 0, 0], 100), "red"], [box([10, 10, 2], 2, true), "cut"], [box([2, 2, 10], 80, true), "cut"], [box([4, 4, 12], 76), "blue"], [box([20, 20, 30], 5, true), "cut"]];
    expect(recoloured(...parts)).toEqual(["red", "red", "red", "blue", "blue"]);
  });

  it("two bodies that touch along an edge keep their cut faces apart, whichever sides are cut", () => {
    for (let one = 0; one < 6; one += 1) {
      for (let other = 0; other < 6; other += 1) {
        expect(recoloured([box([0, 0, 0], 10), cutAt("red", one)], [box([10, 10, 0], 10), cutAt("blue", other)])).toEqual(["red", "blue"]);
        // Also where they touch with a whole side.
        expect(recoloured([box([0, 0, 0], 10), cutAt("red", one)], [box([10, 0, 0], 10), cutAt("blue", other)])).toEqual(["red", "blue"]);
      }
    }
    // One its author coloured so stays, too.
    expect(recoloured([box([0, 0, 0], 10), cutAt("red", 1)], [box([10, 10, 0], 10), "cut"])).toEqual(["red", "cut"]);
  });

  it("a face without an area, at an edge where bodies touch, hands its colour to none of them", () => {
    // Red's, along the edge it shares with blue, whose faces there are cut ones.
    const flat = [10, 10, 0, 10, 10, 10, 10, 10, 5];
    expect(recoloured([[...box([0, 0, 0], 10), ...flat], "red"], [box([10, 10, 0], 10), cutAt("blue", 0, 2, 4)])).toEqual(["red", "blue"]);
    expect(recoloured([[...box([0, 0, 0], 10), ...flat], "red"], [box([10, 10, 0], 10), cutAt("blue", 1, 3, 5)])).toEqual(["red", "blue"]);
  });

  it("a hollow is found in its body wherever it stands, also below an edge between two faces", () => {
    // The line up from a hollow ran through the edge two faces share and counted both: the body seemed not to be round it.
    const around = [box([0, 0, 0], 100), "blue"] as [number[], string];
    for (let at = 0; at < 40; at += 1) {
      const place: [number, number, number] = [27.01 + (at % 8) * 0.25, 20 + Math.floor(at / 8) * 0.25, 50];
      expect(recoloured([box([200, 0, 0], 10), "red"], around, [box(place, 3, true), "cut"])).toEqual(["red", "blue", "blue"]);
    }
    // Exactly below the diagonal of the top, by a hollow whose first corners give round numbers.
    const [x, y, z] = [50 - 0.3581 * 50, 50 - 0.4783 * 50, 50];
    const tiny = box([0, 0, 0], 1, true);
    const middle = [0, 1, 2].map((axis) => (tiny[axis] + tiny[axis + 3] + tiny[axis + 6]) / 3);
    const moved = tiny.map((value, index) => value - middle[index % 3] + [x, y, z][index % 3]);
    expect(recoloured([box([200, 0, 0], 10), "red"], around, [moved, "cut"])).toEqual(["red", "blue", "blue"]);
  });

  it("a small hollow far from the origin is still a hollow", () => {
    for (let at = 1; at < 9; at += 1) {
      expect(recoloured([box([1e6, 1e6, 1e6], 10), "red"], [box([1e6 + at, 1e6 + at, 1e6 + at], 0.01, true), "cut"])).toEqual(["red", "red"]);
    }
  });

  it("many hollows in a fine mesh beside another body are all found in time", () => {
    // A box of 10,000 squares a side: 120,000 triangles round 1,000 hollows, 120 million pairs.
    const n = 100;
    const fine: number[] = [];
    const whole = box([0, 0, 0], 100);
    for (let face = 0; face < 12; face += 2) {
      const a = whole.slice(face * 9, face * 9 + 3), b = whole.slice(face * 9 + 3, face * 9 + 6), d = whole.slice(face * 9 + 15, face * 9 + 18);
      const at = (i: number, j: number) => a.map((value, axis) => value + ((b[axis] - value) * i + (d[axis] - value) * j) / n);
      for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) for (const [p, q] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) fine.push(...at(p, q));
    }
    const hollows = Array.from({ length: 1000 }, (_, at): [number[], string] => [box([5 + (at % 10) * 9, 5 + (Math.floor(at / 10) % 10) * 9, 5 + Math.floor(at / 100) * 9], 1, true), "cut"]);
    const started = performance.now();
    const keys = recoloured([box([200, 0, 0], 10), "red"], [fine, "blue"], ...hollows);
    expect(performance.now() - started).toBeLessThan(10_000);
    expect(new Set(keys.slice(1))).toEqual(new Set(["blue"]));
  }, 300_000);
});
