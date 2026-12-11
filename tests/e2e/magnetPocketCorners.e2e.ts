import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { readHolePatternFace } from "@/lib/holePatternShapes";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import { magnetPocketMeasures, normalizeMagnetPocketSpec } from "@/lib/magnetPocket";
import { magnetInsertSpec, makeMagnetPocketHole } from "@/lib/magnetPocketGeometry";
import { faceSpotsInCorners, faceWithSpotFromCorner, measureThreadInsert } from "@/lib/threadInsertGeometry";

/*
 * "One in each of the four corners" (Discussion #2520): the pocket goes into all four corners of a block's top, 6 mm in
 * from the two sides each meets, and the kernel takes exactly four pockets with their wells out of it.
 */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

let runtime: ManifoldToplevel;

beforeAll(async () => {
  kernel.runtime = manifoldModule().then((loaded) => {
    loaded.setup();
    rememberManifoldRuntime(loaded);
    return loaded;
  });
  runtime = (await kernel.runtime) as ManifoldToplevel;
});

const base = { color: "#fff", x: 0, z: 0, size: 30, rotation: 0, locked: false, hidden: false } as const;
const block = (id: string, elevation: number): WorkplaneShape => ({ ...base, id, name: id, kind: "box", elevation, width: 30, depth: 30, height: 10 } as WorkplaneShape);

/** A block's triangles in the scene, as the tool reads them: 30 × 10 × 30 standing at `elevation`, `dx` along x. */
function triangles(elevation: number, dx = 0) {
  const geometry = new THREE.BoxGeometry(30, 10, 30).toNonIndexed();
  geometry.translate(dx, elevation + 5, 0);
  return Array.from(geometry.getAttribute("position").array as Float32Array);
}

function solidOf(shape: WorkplaneShape, created: ManifoldSolid[]) {
  const mesh = meshForShape(shape);
  const made = new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(mesh.vertices.flat()), triVerts: new Uint32Array(mesh.faces.flat()), tolerance: 1e-4 });
  made.merge();
  const solid = runtime.Manifold.ofMesh(made);
  created.push(solid);
  return solid;
}


const dispose = (values: { delete?: () => void }[]) => Array.from(new Set(values)).forEach((value) => value.delete?.());

describe("the magnet pocket in all four corners of a face", () => {
  const spec = normalizeMagnetPocketSpec({ diameter: 5, height: 2, gap: 0.1, well: true });
  const measures = magnetPocketMeasures(spec);

  it("cuts four pockets with their wells, one in each corner, 6 mm in from the sides", async () => {
    const lower = block("lower", 0);
    const read = readHolePatternFace(triangles(0), { x: 0, y: 10, z: 0 }, { x: 0, y: 1, z: 0 });
    if (!read.ok) throw new Error("no face");
    const picked = faceWithSpotFromCorner(read.face, "topRight", 6, 6);
    const spots = faceSpotsInCorners(picked, "topRight");
    expect(spots).toHaveLength(4);
    const insert = magnetInsertSpec(spec);
    for (const spot of spots) expect(measureThreadInsert(spot, insert).allowed).toBe(true);
    const places = spots.map((spot) => `${Math.round(spot.workplane.origin.x)},${Math.round(spot.workplane.origin.z)}`).sort();
    expect(places).toEqual(["-9,-9", "-9,9", "9,-9", "9,9"].sort());
    const created: ManifoldSolid[] = [];
    const result = await buildGroupedShapeFromSelection([lower, ...spots.map((spot) => makeMagnetPocketHole(spot, spec))], 500_000);
    if (!result.group) throw new Error("no group");
    const solid = solidOf(result.group, created);
    const oneAndWell = Math.PI * ((measures.pocketDiameter / 2) ** 2 * measures.pocketDepth + (measures.wellDiameter / 2) ** 2 * measures.wellDepth);
    expect(solid.status()).toBe("NoError");
    expect(30 * 30 * 10 - solid.volume()).toBeGreaterThan(4 * oneAndWell * 0.97);
    expect(30 * 30 * 10 - solid.volume()).toBeLessThan(4 * oneAndWell * 1.03);
    dispose(created);
  });
});
