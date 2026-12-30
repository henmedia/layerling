import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { expect } from "vitest";
import { manifoldFromMeshData } from "@/lib/editorBooleans";
import { meshForShape, type MeshData, type Vec3 } from "@/lib/editorMeshCore";
import { meshHollowPositions } from "@/lib/meshHollow";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { applySurfaceTexture, normalizeSurfaceTexture, surfaceTexturePositions } from "@/lib/surfaceTexture";
import { surfaceTexturedShape } from "@/lib/surfaceTextureShape";
import type { ShellSide, WorkplaneShape } from "@/types/layerling";

export async function initMeshHollowRuntime(): Promise<ManifoldToplevel> {
  const runtime = await manifoldModule();
  runtime.setup();
  return runtime;
}

export const catalog = (kind: string, over: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === kind)!),
  hole: false,
  ...over,
});

/** A cylinder of 20 mm tapered unevenly and cut at a slope: the kernel gives up on it after some 15 s. */
export const leg = (over: Partial<WorkplaneShape> = {}) =>
  catalog("cylinder", { taperTopWidth: 16, taperTopDepth: 20, slopeEnd: 12, slopeSide: "back", ...over });

export const meshBody = (positions: number[]) => splitShapeFromWorldPositions(catalog("box"), positions, "mesh", "Mesh")!;

export const asMesh = (shape: WorkplaneShape) => {
  const mesh = meshForShape(shape);
  return meshBody(mesh.faces.flatMap((face) => face.flatMap((v) => mesh.vertices[v])));
};

/** A ball of bumps, 40 mm across: free form all over, no flat side. */
export const pebble = () => {
  const across = 24, rings = 16;
  const at = (ring: number, step: number): Vec3 => {
    const a = (ring / rings) * Math.PI, b = ((step % across) / across) * 2 * Math.PI;
    const r = 20 * (1 + 0.12 * Math.sin(3 * b) * Math.sin(a) ** 2 + 0.06 * Math.cos(2 * a));
    return [r * Math.sin(a) * Math.cos(b), r * Math.cos(a), r * Math.sin(a) * Math.sin(b)];
  };
  const positions: number[] = [];
  for (let ring = 0; ring < rings; ring++) for (let step = 0; step < across; step++) {
    const [a, b, c, d] = [at(ring, step), at(ring + 1, step), at(ring + 1, step + 1), at(ring, step + 1)];
    if (ring > 0) positions.push(...a, ...d, ...b);
    if (ring < rings - 1) positions.push(...b, ...d, ...c);
  }
  return meshBody(positions);
};

/** The volume of a closed body; a body with an open edge has none here. */
export function volumeOf(runtime: ManifoldToplevel, mesh: MeshData) {
  const solid = manifoldFromMeshData(runtime, mesh);
  expect(solid.status()).toBe("NoError");
  return solid.volume();
}

export const meshOf = (positions: number[]): MeshData => {
  const vertices: Vec3[] = [];
  for (let i = 0; i < positions.length; i += 3) vertices.push([positions[i], positions[i + 1], positions[i + 2]]);
  return { vertices, faces: Array.from({ length: vertices.length / 3 }, (_, t) => [3 * t, 3 * t + 1, 3 * t + 2]) } as MeshData;
};

/** How far the corners of the cavity lie from the outside: the wall as a print gets it. `skip`: corners in an open side. */
export function wallRange(outside: MeshData, positions: number[], skip: (p: THREE.Vector3) => boolean = () => false) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(outside.vertices.flat()), 3));
  geometry.setIndex(outside.faces.flat());
  const bvh = new MeshBVH(geometry);
  const p = new THREE.Vector3();
  let min = Infinity, max = 0;
  for (let i = 0; i < positions.length; i += 3) {
    p.set(positions[i], positions[i + 1], positions[i + 2]);
    const { distance } = bvh.closestPointToPoint(p)!;
    if (distance < 1e-3 || skip(p)) continue;
    min = Math.min(min, distance);
    max = Math.max(max, distance);
  }
  return { min, max };
}

export async function hollowed(runtime: ManifoldToplevel, shape: WorkplaneShape, wall: number, sides: ShellSide[]) {
  const result = await meshHollowPositions(shape, wall, sides, {}, runtime);
  if (!("positions" in result)) throw new Error(JSON.stringify(result));
  return result.positions;
}

/** A cylinder with slanted grooves on its side, its ends flat. */
let defaultGrooved: WorkplaneShape | null = null;
export const grooved = (over?: Partial<WorkplaneShape>) => {
  if (!over && defaultGrooved) return defaultGrooved;
  const plain = asMesh(catalog("cylinder", over ?? {}));
  const plainMesh = meshForShape(plain);
  const settings = normalizeSurfaceTexture({ pattern: "grooves", spacing: 4, depth: 0.6, detail: "coarse" });
  const built = surfaceTexturedShape(plain, surfaceTexturePositions(applySurfaceTexture(plainMesh.faces.flatMap((face) => face.flatMap((v) => plainMesh.vertices[v])), settings)), settings);
  if (!over) defaultGrooved = built;
  return built;
};
