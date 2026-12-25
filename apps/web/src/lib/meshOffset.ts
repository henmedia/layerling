import type { ManifoldToplevel } from "manifold-3d";
import { disposeManifold, manifoldFromMeshData, manifoldMeshToPositions } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, type ManifoldSolid } from "@/lib/editorMeshCore";
import { noteManifoldFault } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * Offset of a mesh body by a Minkowski sum or difference with a ball (Issue #1562). The CAD kernel's offset cannot grow
 * or shrink a body made of flat triangles at all: at each corner many slanted faces meet, and it gives up on a ball of
 * 226 triangles as on a texture of 20,000. Rolling a ball over the mesh does it, always with round edges, which is what
 * an offset of a rough pattern is for. It is slow on dense meshes (40 s for 20,608 triangles), so above a limit the
 * person is sent to Simplify mesh: 414 triangles took 0.7 s with a ball of 8 segments, 1,724 took 3.5 s.
 */

/** Above this many triangles the Minkowski offset takes too long for a tool you click. */
export const MESH_OFFSET_MAX_TRIANGLES = 3000;
/** Up to this many triangles the ball is rounder (16 segments); above it 8, which is four times faster. */
const MESH_OFFSET_FINE_BALL_TRIANGLES = 1000;

/**
 * Whether a body can go the mesh way when the kernel's offset fails: a plain mesh, or a group joined to one mesh, its
 * holes cut (Discussion #2761). Not a bundle, whose parts are no one body, and not a text.
 */
export function offersMeshOffset(shape: WorkplaneShape) {
  return shape.kind === "mesh" && Boolean(shape.importedMesh) && shape.groupOperation !== "bundle";
}

/**
 * Whether a body the kernel could not grow may go the mesh way although it is no mesh (Discussion #2799): a cove at its
 * smallest radius runs out in an edge without thickness, which the kernel's offset cannot follow. Not a bundle and not
 * a text, not a group drawn from its parts (their meshes overlap and are no one body), and not a body with more triangles than the mesh way takes: there the kernel's own message stands, as a
 * parametric body cannot be simplified.
 */
export function offersMeshFallback(shape: WorkplaneShape) {
  return shape.kind !== "text" && shape.groupOperation !== "bundle" && !shape.groupedShapes?.length && meshForShape(shape).faces.length <= MESH_OFFSET_MAX_TRIANGLES;
}

export type MeshOffsetResult =
  | { positions: number[] }
  | { tooDense: number }
  | { failed: true };

/** The triangles of the body grown (or shrunk) by `distance`, in world coordinates. */
export async function meshOffsetPositions(shape: WorkplaneShape, distance: number, shrink: boolean, runtime?: ManifoldToplevel): Promise<MeshOffsetResult> {
  const mesh = meshForShape(shape);
  if (mesh.faces.length > MESH_OFFSET_MAX_TRIANGLES) return { tooDense: mesh.faces.length };
  if (!Number.isFinite(distance) || distance <= 0 || mesh.faces.length < 4) return { failed: true };
  const kernel = runtime ?? await getManifoldRuntime();
  const created: ManifoldSolid[] = [];
  try {
    const body = manifoldFromMeshData(kernel, mesh);
    created.push(body);
    if (body.status() !== "NoError" || body.isEmpty()) return { failed: true };
    const ball = kernel.Manifold.sphere(distance, mesh.faces.length <= MESH_OFFSET_FINE_BALL_TRIANGLES ? 16 : 8);
    created.push(ball);
    const result = shrink ? body.minkowskiDifference(ball) : body.minkowskiSum(ball);
    created.push(result);
    const before = body.volume();
    const after = result.volume();
    // Shrunk to nothing, or not grown at all: no offset.
    if (result.status() !== "NoError" || result.isEmpty() || !(shrink ? after < before && after > 0 : after > before)) return { failed: true };
    return { positions: manifoldMeshToPositions(result.getMesh()) };
  } catch (error) {
    if (noteManifoldFault(error)) throw error;
    return { failed: true };
  } finally {
    created.forEach(disposeManifold);
  }
}
