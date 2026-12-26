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
 * person is sent to Simplify mesh: 414 triangles took 0.7 s with a ball of 18 corners, 1,724 took 3.5 s (now 32 corners, 1.6 times that).
 */

/** Above this many triangles the Minkowski offset takes too long for a tool you click. */
export const MESH_OFFSET_MAX_TRIANGLES = 3000;
/** Up to this many triangles the ball is rounder; above it coarser, which is about twice as fast. */
const MESH_OFFSET_FINE_BALL_TRIANGLES = 1000;

const unitBalls = new Map<boolean, [number, number, number][]>();

/**
 * The corners of the ball that is rolled over a mesh when growing, for a distance of 1: flat faces laid round the ball,
 * not corners set on it. With its corners on the ball its faces cut in, and a clearance of 0.2 mm was 0.16 at the edges
 * and slants of a part (0.19 with the finer ball). Its faces look along the axes and half way between two of them, for
 * the finer ball between all three as well: there the offset is the distance exactly, elsewhere at most 13 % (coarse 23 %)
 * more. Shrinking uses Manifold's inscribed sphere so it never takes away more than `distance` from thin walls or shells.
 */
function unitBall(fine: boolean): [number, number, number][] {
  const known = unitBalls.get(fine);
  if (known) return known;
  const faces: [number, number, number][] = [];
  for (let x = -1; x <= 1; x += 1) for (let y = -1; y <= 1; y += 1) for (let z = -1; z <= 1; z += 1) {
    const axes = Math.abs(x) + Math.abs(y) + Math.abs(z);
    if (axes === 0 || (axes === 3 && !fine)) continue;
    const length = Math.sqrt(axes);
    faces.push([x / length, y / length, z / length]);
  }
  // A corner is where three faces meet and no other one cuts it off.
  const corners: [number, number, number][] = [];
  for (let i = 0; i < faces.length; i += 1) for (let j = i + 1; j < faces.length; j += 1) for (let k = j + 1; k < faces.length; k += 1) {
    const [a, b, c] = [faces[i], faces[j], faces[k]];
    const cross = (u: readonly number[], v: readonly number[]) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const [bc, ca, ab] = [cross(b, c), cross(c, a), cross(a, b)];
    const determinant = a[0] * bc[0] + a[1] * bc[1] + a[2] * bc[2];
    if (Math.abs(determinant) < 1e-9) continue;
    const corner = [0, 1, 2].map((axis) => (bc[axis] + ca[axis] + ab[axis]) / determinant) as [number, number, number];
    if (faces.some((face) => face[0] * corner[0] + face[1] * corner[1] + face[2] * corner[2] > 1 + 1e-9)) continue;
    if (!corners.some((other) => Math.hypot(other[0] - corner[0], other[1] - corner[1], other[2] - corner[2]) < 1e-6)) corners.push(corner);
  }
  unitBalls.set(fine, corners);
  return corners;
}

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
    const fine = mesh.faces.length <= MESH_OFFSET_FINE_BALL_TRIANGLES;
    const ball = shrink
      ? kernel.Manifold.sphere(distance, fine ? 16 : 8)
      : kernel.Manifold.hull(unitBall(fine).map(([x, y, z]): [number, number, number] => [x * distance, y * distance, z * distance]));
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
