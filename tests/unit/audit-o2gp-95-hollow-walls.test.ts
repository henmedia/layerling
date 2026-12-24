import manifoldModule, { type Manifold, type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { manifoldFromMeshData, manifoldMeshToPositions } from "@/lib/editorBooleans";
import { meshHollowPositions } from "@/lib/meshHollow";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

const cube = (x: number, y: number, z: number, at: [number, number, number]) => runtime.Manifold.cube([x, y, z], true).translate(at[0], at[1] + y / 2, at[2]);
const body = (solid: Manifold) => splitShapeFromWorldPositions(makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!), manifoldMeshToPositions(solid.getMesh()), "mesh", "Mesh")!;
/** So few points that the cells are larger than the wall, as with a body of 250 mm and walls of 0.8 mm. */
const coarse = { gridPoints: 90_000 };

/** The thinnest wall of the hollowed body as a share of the wall, measured at points of the body that are in the cavity. */
async function thinnest(solid: Manifold, wall: number, bottom: boolean) {
  const result = await meshHollowPositions(body(solid), wall, bottom ? ["bottom"] : [], coarse, runtime);
  if (!("positions" in result)) throw new Error(JSON.stringify(result));
  const vertices = Array.from({ length: result.positions.length / 3 }, (_, i) => result.positions.slice(3 * i, 3 * i + 3) as [number, number, number]);
  const hollow = manifoldFromMeshData(runtime, { name: "", vertices, faces: Array.from({ length: vertices.length / 3 }, (_, i) => [3 * i, 3 * i + 1, 3 * i + 2]) }) as Manifold;
  expect(hollow.status()).toBe("NoError");
  const bvh = (positions: number[]) => new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(positions), 3)));
  const outside = manifoldMeshToPositions(solid.getMesh());
  // The open bottom is no wall.
  const walls = bvh(Array.from({ length: outside.length / 9 }, (_, t) => outside.slice(9 * t, 9 * t + 9)).filter((tri) => !bottom || [1, 4, 7].some((k) => tri[k] > 1e-6)).flat());
  // Films of rounding on the outside are no cavity.
  const cavity = solid.subtract(hollow).decompose().filter((piece) => Math.abs(piece.volume()) > 1).flatMap((piece) => manifoldMeshToPositions(piece.getMesh()));
  let least = Infinity;
  const p = new THREE.Vector3();
  for (let t = 0; t < cavity.length; t += 9) for (const [u, v] of [[0, 0], [1, 0], [0, 1], [0.5, 0.5], [0.5, 0], [0, 0.5], [1 / 3, 1 / 3]]) {
    p.fromArray(cavity, t).multiplyScalar(1 - u - v).addScaledVector(new THREE.Vector3().fromArray(cavity, t + 3), u).addScaledVector(new THREE.Vector3().fromArray(cavity, t + 6), v);
    least = Math.min(least, walls.closestPointToPoint(p)!.distance);
  }
  return { least: least / wall, taken: 1 - hollow.volume() / solid.volume() };
}

describe("a large body with thin walls on the grid (o2gp-95)", { timeout: 60_000 }, () => {
  it.each([[0.05, true], [0.4, true], [0.8, false], [1.2, true]] as const)("keeps its walls beside a slot that falls between the points of the grid (%s mm beside the middle, open %s)", async (x, bottom) => {
    const { least, taken } = await thinnest(cube(40, 40, 40, [0, 0, 0]).subtract(cube(0.1, 40, 24, [x, 20, 0])), 0.4, bottom);
    expect(least).toBeGreaterThan(0.9);
    expect(taken).toBeGreaterThan(0.85);
  });

  it.each([[7, 0.3], [30, 0.3], [30, 0.9], [45, 0.1]])("keeps its walls beside a slot that stands turned by %s degrees", async (turn, x) => {
    const slot = cube(0.1, 40, 24, [x, 20, 0]).rotate([0, turn, 0]);
    const { least, taken } = await thinnest(cube(40, 40, 40, [0, 0, 0]).subtract(slot), 0.4, true);
    expect(least).toBeGreaterThan(0.9);
    expect(taken).toBeGreaterThan(0.85);
  });

  it("keeps its walls along an inward edge", async () => {
    const { least, taken } = await thinnest(cube(40, 40, 40, [0, 0, 0]).add(cube(12, 60, 20, [14, 0, 0])), 0.4, false);
    expect(least).toBeGreaterThan(0.9);
    expect(taken).toBeGreaterThan(0.85);
  });
});
