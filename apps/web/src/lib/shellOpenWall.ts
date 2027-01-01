import type { ManifoldToplevel } from "manifold-3d";
import { disposeManifold, manifoldFromMeshData, manifoldMeshToPositions } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, type ManifoldSolid, type MeshData, type Vec3 } from "@/lib/editorMeshCore";
import { noteManifoldFault } from "@/lib/manifoldHandle";
import { meshBox, openWallCells, openWallKeptSides, openWallSeeds, SHELL_OPEN_WALL_MAX_CELLS, type ShellOpenWall } from "@/lib/openWallCells";
import type { ShellSide, WorkplaneShape } from "@/types/layerling";

export * from "@/lib/openWallCells";

export type OpenWallResult =
  | { positions: number[]; cells: number }
  | { tooMany: number }
  | { failed: true };

/** Flat vertex and face lists for transferring an outer mesh to the geometry worker bit-identically via Float64Arrays. */
export type PackedOpenWallMesh = { vertices: number[]; faces: number[] };

export function packOpenWallMesh(mesh: MeshData): PackedOpenWallMesh {
  const vertices = new Array<number>(mesh.vertices.length * 3);
  for (let index = 0; index < mesh.vertices.length; index += 1) {
    const [x, y, z] = mesh.vertices[index];
    vertices[index * 3] = x;
    vertices[index * 3 + 1] = y;
    vertices[index * 3 + 2] = z;
  }
  const faces = new Array<number>(mesh.faces.length * 3);
  for (let index = 0; index < mesh.faces.length; index += 1) {
    const [a, b, c] = mesh.faces[index];
    faces[index * 3] = a;
    faces[index * 3 + 1] = b;
    faces[index * 3 + 2] = c;
  }
  return { vertices, faces };
}

export function unpackOpenWallMesh(packed: PackedOpenWallMesh): MeshData {
  const vertices: Vec3[] = new Array(packed.vertices.length / 3);
  for (let index = 0; index < vertices.length; index += 1) {
    vertices[index] = [packed.vertices[index * 3], packed.vertices[index * 3 + 1], packed.vertices[index * 3 + 2]];
  }
  const faces: [number, number, number][] = new Array(packed.faces.length / 3);
  for (let index = 0; index < faces.length; index += 1) {
    faces[index] = [packed.faces[index * 3], packed.faces[index * 3 + 1], packed.faces[index * 3 + 2]];
  }
  return { name: "", vertices, faces };
}

/**
 * The hollowed body with Voronoi cells cut through its wall, in world coordinates. `outer` is the body before it was
 * hollowed: its outside is where the cells are laid out, as it is the outside of the wall. `wall` is the wall's thickness.
 */
export async function openWallPositions(
  outer: WorkplaneShape | null,
  hollowed: WorkplaneShape,
  settings: ShellOpenWall,
  wall: number,
  openSides: readonly ShellSide[] = [],
  runtime?: ManifoldToplevel,
  outerMeshInput?: MeshData | PackedOpenWallMesh,
): Promise<OpenWallResult> {
  const outerMesh = outerMeshInput
    ? ("name" in outerMeshInput ? outerMeshInput : unpackOpenWallMesh(outerMeshInput))
    : meshForShape(outer!);
  const kept = openWallKeptSides(openSides);
  const seeds = openWallSeeds(outerMesh, settings, kept);
  if (seeds.length > SHELL_OPEN_WALL_MAX_CELLS) return { tooMany: seeds.length };
  if (seeds.length === 0) return { failed: true };
  // Through the wall and as far again, but never more than half a cell past it.
  const depth = wall + Math.min(Math.max(wall, 1), settings.cell / 2);
  // Not past the cell's own stretch of wall: a block is bounded by its nearest seeds alone, so across a gap it ran on into
  // the part facing it (two boxes 30 mm apart in one group fell into 57 pieces). A seed is never further than about 1.3
  // cells from the edge of its cell; a cell outward clears a wall curving up round it (1 mm left skins standing).
  const reach = { out: settings.cell, side: settings.cell * 1.5 };
  const cells = openWallCells(seeds, settings, meshBox(outerMesh), depth, kept, { reach });
  if (cells.length === 0) return { failed: true };
  const kernel = runtime ?? await getManifoldRuntime();
  const created: ManifoldSolid[] = [];
  try {
    const body = manifoldFromMeshData(kernel, meshForShape(hollowed));
    created.push(body);
    if (body.status() !== "NoError" || body.isEmpty()) return { failed: true };
    const blocks = cells.map((corners) => {
      const block = kernel.Manifold.hull(corners);
      created.push(block);
      return block;
    }).filter((block) => !block.isEmpty());
    const cutter = kernel.Manifold.union(blocks);
    created.push(cutter);
    const result = body.subtract(cutter);
    created.push(result);
    // Nothing was cut (the cells missed the wall), or nothing is left of it.
    if (result.status() !== "NoError" || result.isEmpty() || !(result.volume() < body.volume() - 1e-6)) return { failed: true };
    return { positions: manifoldMeshToPositions(result.getMesh()), cells: cells.length };
  } catch (error) {
    if (noteManifoldFault(error)) throw error;
    return { failed: true };
  } finally {
    created.forEach(disposeManifold);
  }
}
