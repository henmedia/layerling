import { beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { splitSolidByColors, type ColorSplitMesh, type ColorSplitPiece } from "@/lib/colorSplit";
import type { Vec3 } from "@/lib/editorMeshCore";

/*
 * Split by colour with the real Manifold kernel: a painted body comes apart into a closed solid per colour that fill it
 * together, each colour where its paint lies, the colour with the most area being what is left.
 */

type Kernel = Awaited<ReturnType<typeof Module>>;
type Solid = ReturnType<Kernel["Manifold"]["cube"]>;
let kernel: Kernel;

beforeAll(async () => {
  kernel = await Module();
  kernel.setup();
});

const RED = "#ff0000";
const BLUE = "#0000ff";
const GREY = "#808080";

/** A solid's mesh with a colour for each face from its middle. */
function painted(solid: Solid, colorAt: (middle: Vec3) => string): ColorSplitMesh {
  const mesh = solid.getMesh();
  const vertices: Vec3[] = [];
  for (let at = 0; at < mesh.vertProperties.length; at += mesh.numProp) vertices.push([mesh.vertProperties[at], mesh.vertProperties[at + 1], mesh.vertProperties[at + 2]]);
  const faces: [number, number, number][] = [];
  const colors: string[] = [];
  for (let at = 0; at < mesh.triVerts.length; at += 3) {
    const face: [number, number, number] = [mesh.triVerts[at], mesh.triVerts[at + 1], mesh.triVerts[at + 2]];
    faces.push(face);
    const middle = [0, 1, 2].map((axis) => face.reduce((sum, corner) => sum + vertices[corner][axis], 0) / 3) as Vec3;
    colors.push(colorAt(middle));
  }
  return { vertices, faces, colors };
}

function split(mesh: ColorSplitMesh, depth = 0) {
  const created: Array<{ delete?: () => void }> = [];
  const result = splitSolidByColors(kernel, mesh, { depth }, created);
  return result;
}

function pieceOf(pieces: ColorSplitPiece[], color: string) {
  const piece = pieces.find((entry) => entry.color === color);
  expect(piece, color).toBeDefined();
  return piece!;
}

describe("split by colour (real Manifold kernel)", () => {
  it("cuts a painted ball into its cap, a spot and the rest, which fill it together", () => {
    const ball = kernel.Manifold.sphere(30, 160);
    const mesh = painted(ball, ([x, y, z]) => (z > 12 ? RED : Math.hypot(x - 30, y, z) < 7 ? BLUE : GREY));
    const result = split(mesh);
    if ("error" in result) throw new Error(result.error);
    expect(result.base).toBe(GREY);
    expect(result.pieces.map((piece) => piece.color).sort()).toEqual([BLUE, GREY, RED].sort());
    const total = result.pieces.reduce((sum, piece) => sum + piece.solid.volume(), 0);
    expect(total).toBeCloseTo(ball.volume(), 0);
    for (const piece of result.pieces) {
      expect(piece.solid.status()).toBe("NoError");
      expect(piece.solid.decompose().length, piece.color).toBe(1);
    }
    // The cap reaches the top of the ball, the spot the side where it was painted.
    expect(pieceOf(result.pieces, RED).solid.boundingBox().max[2]).toBeCloseTo(30, 0);
    const spot = pieceOf(result.pieces, BLUE).solid.boundingBox();
    expect(spot.max[0]).toBeCloseTo(30, 0);
    expect(spot.max[1] - spot.min[1]).toBeLessThan(16);
  }, 120_000);

  it("keeps the seam on the surface along the paint's edge", () => {
    const ball = kernel.Manifold.sphere(30, 160);
    const mesh = painted(ball, ([, , z]) => (z > 12 ? RED : GREY));
    const result = split(mesh);
    if ("error" in result) throw new Error(result.error);
    // Every corner of the red piece on the ball's surface lies above the paint's edge, give or take its triangles.
    const red = pieceOf(result.pieces, RED).solid.getMesh();
    let lowest = Infinity;
    for (let at = 0; at < red.vertProperties.length; at += red.numProp) {
      const [x, y, z] = [red.vertProperties[at], red.vertProperties[at + 1], red.vertProperties[at + 2]];
      if (Math.abs(Math.hypot(x, y, z) - 30) < 0.2) lowest = Math.min(lowest, z);
    }
    expect(lowest).toBeGreaterThan(10.5);
    expect(lowest).toBeLessThan(13);
  }, 120_000);

  it("sets a small square painted on a block in as a plug, as deep as given or about half its side", () => {
    const block = kernel.Manifold.cube([40, 40, 20], true).refine(40);
    const square = ([x, y, z]: Vec3) => (z > 9.99 && Math.abs(x) < 5 && Math.abs(y) < 5 ? RED : GREY);
    const auto = split(painted(block, square));
    if ("error" in auto) throw new Error(auto.error);
    const plug = pieceOf(auto.pieces, RED).solid.boundingBox();
    expect(plug.max[2]).toBeCloseTo(10, 1);
    // A 10 x 10 square: 5 mm deep.
    expect(plug.max[2] - plug.min[2]).toBeGreaterThan(4);
    expect(plug.max[2] - plug.min[2]).toBeLessThan(6.5);
    expect(plug.max[0] - plug.min[0]).toBeLessThan(12);
    const shallow = split(painted(block, square), 1.5);
    if ("error" in shallow) throw new Error(shallow.error);
    const inlay = pieceOf(shallow.pieces, RED).solid.boundingBox();
    expect(inlay.max[2] - inlay.min[2]).toBeGreaterThan(1);
    expect(inlay.max[2] - inlay.min[2]).toBeLessThan(2.3);
    expect(shallow.pieces.reduce((sum, piece) => sum + piece.solid.volume(), 0)).toBeCloseTo(block.volume(), 0);
  }, 120_000);

  it("gives two spots of one colour one piece of two parts", () => {
    const block = kernel.Manifold.cube([60, 30, 20], true).refine(30);
    const result = split(painted(block, ([x, y, z]) => (z > 9.99 && Math.abs(y) < 4 && (Math.abs(x - 15) < 4 || Math.abs(x + 15) < 4) ? RED : GREY)));
    if ("error" in result) throw new Error(result.error);
    expect(result.pieces).toHaveLength(2);
    expect(pieceOf(result.pieces, RED).solid.decompose()).toHaveLength(2);
  }, 120_000);

  it("names a speck too small to cut and leaves it with the rest", () => {
    // Triangles half a millimetre across: a speck of one or two of them.
    const block = kernel.Manifold.cube([40, 40, 20], true).refine(80);
    const result = split(painted(block, ([x, y, z]) => (z > 9.99 && Math.abs(x) < 5 && Math.abs(y) < 5 ? RED : z > 9.99 && Math.hypot(x - 15, y - 15) < 0.3 ? BLUE : GREY)));
    if ("error" in result) throw new Error(result.error);
    expect(result.fine).toEqual([BLUE]);
    expect(result.pieces.map((piece) => piece.color).sort()).toEqual([GREY, RED].sort());
  }, 120_000);

  it("says so for a body of one colour and for a mesh that does not close", () => {
    const block = kernel.Manifold.cube([10, 10, 10], true);
    expect(split(painted(block, () => GREY))).toEqual({ error: "oneColor" });
    const open = painted(block, ([, , z]) => (z > 4.9 ? RED : GREY));
    const withoutTop = { ...open, faces: open.faces.filter((_, face) => open.colors[face] !== RED || face % 2 === 0), colors: open.colors.filter((color, face) => color !== RED || face % 2 === 0) };
    expect(split(withoutTop)).toEqual({ error: "notClosed" });
  }, 120_000);
});
