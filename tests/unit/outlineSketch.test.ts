import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type Manifold, type ManifoldToplevel } from "manifold-3d";
import type { MeshData } from "@/lib/editorMeshCore";
import { workplaneOutlineLoops } from "@/lib/outlineSketch";
import { horizontalPlacementWorkplane, placementWorkplaneFromSurface } from "@/lib/placementWorkplane";
import { meshOnWorkplane, outlineSketchProfile } from "@/lib/sectionSketch";

/*
 * "Sketch from outline" (Discussion #2127): the outline of whole objects seen straight onto the workplane becomes a
 * sketch lying on it - from above with the workplane on the plate, from the side with it on a side face.
 */

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

/** A kernel body as the mesh the export hands over: welded points, y up as in the editor. */
function meshOf(solid: Manifold, name = "body"): MeshData {
  const mesh = solid.getMesh();
  const vertices: MeshData["vertices"] = [];
  for (let index = 0; index < mesh.vertProperties.length; index += mesh.numProp) {
    vertices.push([mesh.vertProperties[index], mesh.vertProperties[index + 1], mesh.vertProperties[index + 2]]);
  }
  const faces: MeshData["faces"] = [];
  for (let index = 0; index < mesh.triVerts.length; index += 3) faces.push([mesh.triVerts[index], mesh.triVerts[index + 1], mesh.triVerts[index + 2]]);
  return { name, vertices, faces };
}

function extent(loops: ReadonlyArray<ReadonlyArray<readonly [number, number]>>) {
  const points = loops.flat();
  const xs = points.map(([x]) => x);
  const zs = points.map(([, z]) => z);
  return { width: Math.max(...xs) - Math.min(...xs), depth: Math.max(...zs) - Math.min(...zs) };
}

/** A block 20 wide (x), 10 high (y) and 6 deep (z), standing on the plate, with a bore of 4 mm straight down through it. */
function blockWithBore() {
  const block = runtime.Manifold.cube([20, 10, 6], true).translate([0, 5, 0]);
  const bore = runtime.Manifold.cylinder(20, 2, 2, 48, true).rotate([90, 0, 0]).translate([0, 5, 0]);
  return meshOf(block.subtract(bore));
}

describe("sketch from outline", () => {
  it("takes the outline of a body with a small opening, capped as an imported mesh is (#791)", () => {
    const closed = meshOf(runtime.Manifold.cube([20, 10, 6], true).translate([0, 5, 0]).refine(8));
    const open: MeshData = { ...closed, faces: closed.faces.slice(1) };
    const loops = workplaneOutlineLoops(runtime, [open], horizontalPlacementWorkplane(0));
    expect(loops).toHaveLength(1);
    const size = extent(loops);
    expect(size.width).toBeCloseTo(20, 3);
    expect(size.depth).toBeCloseTo(6, 3);
  });

  it("takes the outline from above on the plate, with the bore through it", () => {
    const loops = workplaneOutlineLoops(runtime, [blockWithBore()], horizontalPlacementWorkplane(0));
    expect(loops).toHaveLength(2);
    const size = extent(loops);
    expect(size.width).toBeCloseTo(20, 3);
    expect(size.depth).toBeCloseTo(6, 3);
    const made = outlineSketchProfile(loops);
    expect(made.outlines).toBe(2);
    // The bore comes back as a true circle, in curves, not as its 48 flat sides.
    expect(made.profile?.segments.filter((segment) => segment.kind === "bezier").length).toBeGreaterThanOrEqual(4);
    expect(made.profile?.segments.length).toBeLessThan(20);
  });

  it("takes the view from the side on a front face, where the bore does not show", () => {
    const front = placementWorkplaneFromSurface({ x: 0, y: 5, z: 3 }, { x: 0, y: 0, z: 1 }, { x: 1, y: 0, z: 0 });
    const loops = workplaneOutlineLoops(runtime, [blockWithBore()], front);
    expect(loops).toHaveLength(1);
    const size = extent(loops);
    expect(size.width).toBeCloseTo(20, 3);
    expect(size.depth).toBeCloseTo(10, 3);
  });

  it("joins several objects into one outline", () => {
    const left = meshOf(runtime.Manifold.cube([10, 4, 10], true).translate([-4, 2, 0]), "left");
    const right = meshOf(runtime.Manifold.cube([10, 4, 10], true).translate([4, 2, 0]), "right");
    const loops = workplaneOutlineLoops(runtime, [left, right], horizontalPlacementWorkplane(0));
    expect(loops).toHaveLength(1);
    expect(extent(loops).width).toBeCloseTo(18, 3);
  });

  it("turns the points without mirroring them for a workplane like the plate", () => {
    const turned = meshOnWorkplane([[1, 2, 3]], horizontalPlacementWorkplane(0));
    expect(turned.flip).toBe(false);
    expect(turned.vertices[0][0]).toBeCloseTo(1);
    expect(turned.vertices[0][1]).toBeCloseTo(3);
    expect(turned.vertices[0][2]).toBeCloseTo(-2);
  });

  it("gives nothing for nothing", () => {
    expect(workplaneOutlineLoops(runtime, [], horizontalPlacementWorkplane(0))).toEqual([]);
    expect(outlineSketchProfile([]).profile).toBeNull();
  });
});
