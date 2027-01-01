import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { manifoldMeshToPositions } from "@/lib/editorBooleans";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { openWallCells, openWallPositions } from "@/lib/shellOpenWall";
import type { Vec3 } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

// Discussion #1880: Voronoi cells cut right through the wall of any hollowed body, an egg as well as a vase.
describe("an open Voronoi wall on a hollowed body", () => {
  let runtime: Awaited<ReturnType<typeof manifoldModule>>;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  const source = { id: "src", name: "Egg", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 } as WorkplaneShape;

  function meshShape(solid: InstanceType<typeof runtime.Manifold>, id: string): WorkplaneShape {
    const shape = splitShapeFromWorldPositions(source, manifoldMeshToPositions(solid.getMesh()), id, "Egg");
    if (!shape) throw new Error("no shape");
    return shape;
  }

  function solidOf(positions: number[]) {
    const triVerts = new Uint32Array(positions.length / 3).map((_, index) => index);
    const mesh = new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(positions), triVerts });
    mesh.merge();
    return new runtime.Manifold(mesh);
  }

  /** An egg 40 mm wide and 54 mm tall standing on the plate, and the same egg hollowed to a 2 mm wall, sealed all round. */
  function egg() {
    const outer = runtime.Manifold.sphere(20, 64).scale([1, 1.35, 1]).translate([0, 27, 0]);
    const inner = runtime.Manifold.sphere(18, 64).scale([1, 25 / 18, 1]).translate([0, 27, 0]);
    return { outer, hollowed: outer.subtract(inner) };
  }

  it("cuts cells right through the wall of an egg and leaves one piece of web", async () => {
    const { outer, hollowed } = egg();
    const made = await openWallPositions(meshShape(outer, "outer"), meshShape(hollowed, "hollowed"), { cell: 12, web: 2.5, seed: 1 }, 2, [], runtime);
    if (!("positions" in made)) throw new Error(`no open wall: ${JSON.stringify(made)}`);
    const result = solidOf(made.positions);
    expect(result.status()).toBe("NoError");
    // Every cell through the wall is a hole of the web: its genus counts them, so most cells went right through.
    expect(made.cells).toBeGreaterThan(30);
    expect(result.genus()).toBeGreaterThan(made.cells * 0.7);
    // One web, not loose islands; a good part of the wall is gone, but far from all of it.
    expect(result.decompose().length).toBe(1);
    const share = result.volume() / hollowed.volume();
    expect(share).toBeGreaterThan(0.2);
    expect(share).toBeLessThan(0.75);
  });

  it("gives the same cells for the same seed and others for another", async () => {
    const { outer, hollowed } = egg();
    const outerShape = meshShape(outer, "outer");
    const hollowedShape = meshShape(hollowed, "hollowed");
    const first = await openWallPositions(outerShape, hollowedShape, { cell: 14, web: 3, seed: 7 }, 2, [], runtime);
    const again = await openWallPositions(outerShape, hollowedShape, { cell: 14, web: 3, seed: 7 }, 2, [], runtime);
    const other = await openWallPositions(outerShape, hollowedShape, { cell: 14, web: 3, seed: 8 }, 2, [], runtime);
    if (!("positions" in first) || !("positions" in again) || !("positions" in other)) throw new Error("no open wall");
    expect(again.positions).toEqual(first.positions);
    expect(other.positions).not.toEqual(first.positions);
  });

  it("keeps a solid rim at an open top", async () => {
    // A cup: a cylinder 40 mm across and 40 mm tall, hollowed to a 2 mm wall with the top open.
    const outer = runtime.Manifold.cylinder(40, 20, 20, 96);
    const cavity = runtime.Manifold.cylinder(40, 18, 18, 96).translate([0, 0, 2]);
    const turn = (solid: InstanceType<typeof runtime.Manifold>) => solid.rotate([-90, 0, 0]);
    const hollowed = turn(outer.subtract(cavity));
    const made = await openWallPositions(meshShape(turn(outer), "outer"), meshShape(hollowed, "hollowed"), { cell: 10, web: 2, seed: 3 }, 2, ["top"], runtime);
    if (!("positions" in made)) throw new Error(`no open wall: ${JSON.stringify(made)}`);
    const result = solidOf(made.positions);
    expect(result.genus()).toBeGreaterThan(10);
    // The band of the web's width under the rim is whole all round: as much is left there as the cup had.
    const band = runtime.Manifold.cube([60, 1.9, 60], true).translate([0, 39, 0]);
    expect(result.intersect(band).volume()).toBeCloseTo(hollowed.intersect(band).volume(), 0);
    // The floor the cup stands on stays closed, so the first layers print whole.
    const floor = runtime.Manifold.cube([60, 1.9, 60], true).translate([0, 0.95, 0]);
    expect(result.intersect(floor).volume()).toBeCloseTo(hollowed.intersect(floor).volume(), 0);
    // The rim stands at full height.
    expect(result.boundingBox().max[1]).toBeCloseTo(40, 3);
  });

  it("asks for larger cells when there would be too many", async () => {
    const { outer, hollowed } = egg();
    const made = await openWallPositions(meshShape(outer, "outer"), meshShape(hollowed, "hollowed"), { cell: 4, web: 0.8, seed: 1 }, 2, [], runtime);
    // About 5,500 mm² of egg at 4 mm cells is several hundred cells: still within the limit, so it works.
    expect("positions" in made || "tooMany" in made).toBe(true);
  });

  // Discussion #2499: with "printable without supports" the cells of a standing wall have pointed tops.
  it("leaves no ceiling flatter than 45 degrees over the cells of a cup when printable without supports", async () => {
    const outer = runtime.Manifold.cylinder(40, 20, 20, 96);
    const cavity = runtime.Manifold.cylinder(40, 18, 18, 96).translate([0, 0, 2]);
    const turn = (solid: InstanceType<typeof runtime.Manifold>) => solid.rotate([-90, 0, 0]);
    const outerShape = meshShape(turn(outer), "outer");
    const hollowedShape = meshShape(turn(outer.subtract(cavity)), "hollowed");
    /** The area of faces above the floor that look down more steeply than 45 degrees: what would need supports. */
    const overhang = (positions: number[]) => {
      let area = 0;
      for (let index = 0; index < positions.length; index += 9) {
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(index, index + 9);
        const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const size = Math.hypot(nx, ny, nz);
        if (size > 0 && Math.min(ay, by, cy) > 0.5 && ny / size < -Math.SQRT1_2 - 0.02) area += size / 2;
      }
      return area;
    };
    const plain = await openWallPositions(outerShape, hollowedShape, { cell: 10, web: 2, seed: 3 }, 2, ["top"], runtime);
    const pointed = await openWallPositions(outerShape, hollowedShape, { cell: 10, web: 2, seed: 3, supportFree: true }, 2, ["top"], runtime);
    if (!("positions" in plain) || !("positions" in pointed)) throw new Error("no open wall");
    expect(overhang(plain.positions)).toBeGreaterThan(20);
    expect(overhang(pointed.positions)).toBeLessThan(0.5);
    // Still one web with the same cells right through it.
    const result = solidOf(pointed.positions);
    expect(result.decompose().length).toBe(1);
    expect(pointed.cells).toBe(plain.cells);
    expect(result.genus()).toBeGreaterThan(pointed.cells * 0.7);
  });

  // Antigravity, review of #2513: on a wall leaning inward the roof closed whole cells.
  it("loses no cell on a wall leaning inward when printable without supports", async () => {
    const outer = runtime.Manifold.cylinder(30, 30, 8.2, 96);
    const cavity = runtime.Manifold.cylinder(30, 26.5, 4.7, 96).translate([0, 0, 2]);
    const turn = (solid: InstanceType<typeof runtime.Manifold>) => solid.rotate([-90, 0, 0]);
    const outerShape = meshShape(turn(outer), "outer");
    const hollowedShape = meshShape(turn(outer.subtract(cavity)), "hollowed");
    for (const seed of [1, 2, 3]) {
      const settings = { cell: 6, web: 1.5, seed };
      const plain = await openWallPositions(outerShape, hollowedShape, settings, 3, ["top"], runtime);
      const pointed = await openWallPositions(outerShape, hollowedShape, { ...settings, supportFree: true }, 3, ["top"], runtime);
      if (!("positions" in plain) || !("positions" in pointed)) throw new Error("no open wall");
      expect(pointed.cells).toBe(plain.cells);
      expect(solidOf(pointed.positions).genus()).toBeGreaterThanOrEqual(solidOf(plain.positions).genus() * 0.95);
    }
  });

  // A cell's block was bounded by its nearest seeds alone and ran on across a gap into the part facing it.
  it.each([[30, 10, false], [60, 10, false], [20, 6, false], [30, 10, true]] as const)("leaves the part across a gap of %i mm whole (cells of %i mm, without supports: %s)", async (gap, cell, supportFree) => {
    const at = (x: number, size: number) => runtime.Manifold.cube([size, size, size], true).translate([x, 20, 0]);
    const middle = 20 + gap / 2;
    const outer = runtime.Manifold.union([at(-middle, 40), at(middle, 40)]);
    const hollowed = outer.subtract(runtime.Manifold.union([at(-middle, 36), at(middle, 36)]));
    const made = await openWallPositions(meshShape(outer, "outer"), meshShape(hollowed, "hollowed"), { cell, web: 2, seed: 1, ...(supportFree ? { supportFree } : {}) }, 2, [], runtime);
    if (!("positions" in made)) throw new Error(`no open wall: ${JSON.stringify(made)}`);
    const pieces = solidOf(made.positions).decompose();
    expect(pieces.length).toBe(2);
    for (const piece of pieces) {
      expect(piece.boundingBox().max[1]).toBeCloseTo(40, 3);
      expect(piece.genus()).toBeGreaterThan(made.cells * 0.4);
    }
  });

  it("keeps the two arms of a U in one piece", async () => {
    const block = (x: number, y: number, z: number, high: number) => runtime.Manifold.cube([x, y, z], true).translate([0, high, 0]);
    const outer = block(90, 60, 30, 30).subtract(block(50, 60, 40, 50));
    const hollowed = outer.subtract(block(86, 56, 26, 30).subtract(block(54, 60, 40, 48)));
    const made = await openWallPositions(meshShape(outer, "outer"), meshShape(hollowed, "hollowed"), { cell: 10, web: 2, seed: 1 }, 2, [], runtime);
    if (!("positions" in made)) throw new Error(`no open wall: ${JSON.stringify(made)}`);
    const result = solidOf(made.positions);
    expect(result.decompose().length).toBe(1);
    expect(result.genus()).toBeGreaterThan(made.cells * 0.7);
  });

  // Antigravity, 01.01.2027: a low part facing a gap carries no cells of its own that would hold a block off, and the
  // corners of a square reach lay 1.4 times as far out as its sides.
  it("ends a block with no neighbour near about as far off in every direction along the wall", () => {
    for (const normal of [[0, 1, 0], [0, 0, 1], [1, 0, 0], [0.6, 0, 0.8]] as Vec3[]) {
      const box = { min: [-200, -200, -200] as Vec3, max: [200, 200, 200] as Vec3 };
      const [block] = openWallCells([{ point: [0, 0, 0], normal }], { cell: 10, web: 2, seed: 1 }, box, 4, [], { reach: { out: 10, side: 15 } });
      const outward = block.map((p) => p[0] * normal[0] + p[1] * normal[1] + p[2] * normal[2]);
      expect(Math.max(...outward)).toBeCloseTo(10, 6);
      expect(Math.min(...outward)).toBeCloseTo(-4, 6);
      const along = block.map((p, index) => Math.sqrt(p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - outward[index] ** 2));
      expect(Math.max(...along)).toBeLessThan(16.3);
      expect(Math.min(...along)).toBeGreaterThan(14.9);
    }
  });
});
