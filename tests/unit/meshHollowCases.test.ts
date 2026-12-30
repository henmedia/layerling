import type { ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { meshForShape } from "@/lib/editorMeshCore";
import { flatFaces, meshHollowPositions } from "@/lib/meshHollow";
import type { ShellSide } from "@/types/layerling";
import { asMesh, catalog, grooved, hollowed, initMeshHollowRuntime, meshBody, meshOf, volumeOf, wallRange } from "./helpers/meshHollowFixtures";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await initMeshHollowRuntime();
});

describe("hollowing nested bodies and openings", { timeout: 60_000 }, () => {
  it("hollows bodies that lie in each other as one, and keeps what lies loose in a cavity", async () => {
    const at = (kind: string, x: number, size: number, elevation = 0) => {
      const mesh = meshForShape(catalog(kind, { x, width: size, depth: size, height: size, size, elevation }));
      return mesh.faces.flatMap((face) => face.flatMap((v) => mesh.vertices[v]));
    };
    // Two boxes of 30 mm, 20 mm apart: 50 x 30 x 30 together, so the cavity is 46 x 26 x 26 without a web between them.
    const pair = meshBody([...at("box", -10, 30), ...at("box", 10, 30)]);
    const positions = await hollowed(runtime, pair, 2, []);
    expect(Math.abs((50 * 30 * 30 - volumeOf(runtime, meshOf(positions))) / (46 * 26 * 26) - 1)).toBeLessThan(0.01);
    // A hollow box with a smaller box standing free inside: both get walls, the space between them stays empty.
    const inner = at("box", 0, 34, 3);
    for (let i = 0; i < inner.length; i += 9) for (let k = 0; k < 3; k++) [inner[i + 3 + k], inner[i + 6 + k]] = [inner[i + 6 + k], inner[i + 3 + k]];
    const nested = meshBody([...at("box", 0, 40), ...inner, ...at("box", 0, 20, 10)]);
    const before = 40 ** 3 - 34 ** 3 + 20 ** 3;
    expect(volumeOf(runtime, meshForShape(nested)) / before).toBeCloseTo(1, 3);
    const cavities = before - volumeOf(runtime, meshOf(await hollowed(runtime, nested, 1, [])));
    expect(Math.abs(cavities / (18 ** 3 + 38 ** 3 - 36 ** 3) - 1)).toBeLessThan(0.05);
  });

  it("opens a small mouth with a sharp border, and no facet of a ball", async () => {
    const box = (width: number, depth: number, height: number) => {
      const mesh = meshForShape(catalog("box", { width, depth, height, size: width }));
      return mesh.faces.flatMap((face) => face.flatMap((v) => mesh.vertices[v]));
    };
    // The mouth is 1 % of the footprint.
    const chimney = meshBody([...box(100, 100, 20), ...box(10, 10, 40)]);
    const open = volumeOf(runtime, meshOf(await hollowed(runtime, chimney, 2, ["top"])));
    expect(open).toBeLessThan(volumeOf(runtime, meshOf(await hollowed(runtime, chimney, 2, []))) - 50);
    // One corner of the mouth a hair higher: two faces in the mesh, one mouth all the same.
    const uneven = box(10, 10, 40).map((value, i, all) => (i % 3 === 1 && value > 39 && all[i - 1] > 0 && all[i + 1] > 0 ? value + 0.005 : value));
    const body = meshBody([...box(100, 100, 20), ...uneven]);
    const mouth = flatFaces(meshForShape(body)).filter(({ normal, offset }) => normal.y > 0.999 && offset > 30);
    expect(mouth).toHaveLength(2);
    expect(Math.abs(volumeOf(runtime, meshOf(await hollowed(runtime, body, 2, ["top"]))) - open)).toBeLessThan(50);
    expect(await meshHollowPositions(asMesh(catalog("sphere", { width: 40, depth: 40, height: 40, size: 40 })), 1, ["top"], {}, runtime)).toEqual({ noFlatSide: "top" });
    // So fine that the facets at the pole have only each other for neighbours.
    const fine = new THREE.SphereGeometry(20, 256, 400).toNonIndexed().getAttribute("position").array;
    expect(await meshHollowPositions(meshBody(Array.from(fine)), 1, ["top"], {}, runtime)).toEqual({ noFlatSide: "top" });
  });
});

describe("a textured body with a side open", { timeout: 60_000 }, () => {
  it("keeps the wall up to the very rim", async () => {
    const outside = meshForShape(grooved());
    const lid = flatFaces(outside).filter(({ normal }) => normal.y > 0.999).sort((x, y) => y.area - x.area)[0];
    const { min } = wallRange({ ...outside, faces: outside.faces.filter((_, t) => !lid.triangles.has(t)) }, await hollowed(runtime, grooved(), 1.2, ["top"]));
    expect(min).toBeGreaterThan(1.2 * 0.985);
  });

  it.each([[2, ["top"]], [0.8, ["top"]], [2, []]] as [number, ShellSide[]][])("keeps its walls of %s mm under the grooves, open %s", async (wall, sides) => {
    const body = grooved();
    const outside = meshForShape(body);
    const positions = await hollowed(runtime, body, wall, sides);
    const { min, max } = wallRange(outside, positions, (p) => sides.includes("top") && p.y > 20 - wall * 1.1);
    expect(min).toBeGreaterThan(wall * 0.995);
    expect(max).toBeLessThan(wall * 1.25);
    expect(volumeOf(runtime, meshOf(positions))).toBeLessThan(volumeOf(runtime, outside) * 0.9);
  });
});
