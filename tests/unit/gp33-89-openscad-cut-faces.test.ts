// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { importedShapeFrom3mf, importedShapesFrom3mf } from "@/lib/threemfImport";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The files were written by OpenSCAD 2026.03.28 itself. It colours the faces a difference() cuts in a colour of its own,
 * and each colour of a 3MF becomes a body: a box with a hole came in as a box without the wall of its hole and that wall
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

  it("a body its author gave that very colour stays a body in it, and a cutter's own colour stays a colour", () => {
    expect(read(file("openscad-userback.3mf")).map((shape) => shape.color)).toEqual(["#ff0000", "#9dcb51"]);
    expect(read(file("openscad-cutblue.3mf")).map((shape) => shape.color)).toEqual(["#f9d72c", "#0000ff"]);
  });

  it("a design, which reads the kept file again when it opens, gets the very same mesh", () => {
    const bytes = file("openscad-cutred.3mf");
    const again = importedShapeFrom3mf("part.3mf", bytes.slice().buffer as ArrayBuffer, { saved: true });
    expect(again.importedMesh).toEqual(read(bytes)[0].importedMesh);
  });

  it("the same colours in a file of another program are read as before", () => {
    const parts = unzipSync(file("openscad-cutred.3mf"));
    parts["3D/3dmodel.model"] = strToU8(strFromU8(parts["3D/3dmodel.model"]).replace(/OpenSCAD \(https[^<]*/, "Another program"));
    expect(read(zipSync(parts)).map((shape) => shape.color)).toEqual(["#ff0000", "#9dcb51"]);
  });
});
