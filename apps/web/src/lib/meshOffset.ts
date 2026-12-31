import type { ManifoldToplevel } from "manifold-3d";
import { disposeManifold, manifoldFromMeshData, manifoldMeshToPositions } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, type ManifoldSolid } from "@/lib/editorMeshCore";
import { noteManifoldFault } from "@/lib/manifoldHandle";
import { composePreservingCavities } from "@/lib/manifoldSkin";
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
/** A grown body must leave the requested clearance within this tolerance, or we fall back to the exact union. */
const GROW_CLEARANCE_TOLERANCE = 0.01;
/** Inscribed-radius factors of Manifold.sphere(1, 16) and sphere(1, 8), so a fallback sphere never cuts inside `distance`. */
const SPHERE_INRADIUS_FINE = 0.954295;
const SPHERE_INRADIUS_COARSE = Math.SQRT2 / Math.sqrt(3);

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

/** Minimum distance from `body` to everything outside `grown` (exterior and any interior void), capped at `distance`. */
function growClearance(kernel: ManifoldToplevel, body: ManifoldSolid, grown: ManifoldSolid, distance: number): number {
  const { min, max } = grown.boundingBox();
  const pad = Math.max(distance * 2, 2);
  const rawBox = kernel.Manifold.cube(
    [max[0] - min[0] + pad * 2, max[1] - min[1] + pad * 2, max[2] - min[2] + pad * 2],
    false,
  );
  let box: ManifoldSolid;
  try {
    box = rawBox.translate([min[0] - pad, min[1] - pad, min[2] - pad]);
  } finally {
    disposeManifold(rawBox);
  }
  try {
    const outside = box.subtract(grown);
    try {
      return body.minGap(outside, distance);
    } finally {
      disposeManifold(outside);
    }
  } finally {
    disposeManifold(box);
  }
}

/** Drop microscopic numerical crumb shells/voids left inside a grown solid by coplanar Minkowski facets. */
function withoutTinyCrumbs(kernel: ManifoldToplevel, solid: ManifoldSolid, beforeVolume: number, distance: number): ManifoldSolid | null {
  const pieces = solid.decompose();
  try {
    if (pieces.length <= 1) return null;
    const crumb = Math.min(beforeVolume * 1e-3, distance ** 3);
    const kept = pieces.filter((piece) => Math.abs(piece.volume()) > crumb);
    if (kept.length === pieces.length || kept.length === 0) return null;
    const cleaned = composePreservingCavities(kernel, kept);
    if (cleaned.status() === "NoError" && !cleaned.isEmpty()) return cleaned;
    disposeManifold(cleaned);
    return null;
  } finally {
    pieces.forEach(disposeManifold);
  }
}

/** Exact Minkowski sum by unioning `body` with the convex hull of each triangle swept by `ball`. */
function exactTriangleHullGrow(kernel: ManifoldToplevel, body: ManifoldSolid, ball: ManifoldSolid): ManifoldSolid {
  const bm = body.getMesh();
  const parts: ManifoldSolid[] = [body];
  try {
    for (let i = 0; i < bm.triVerts.length; i += 3) {
      const i0 = bm.triVerts[i] * 3;
      const i1 = bm.triVerts[i + 1] * 3;
      const i2 = bm.triVerts[i + 2] * 3;
      let p0: ManifoldSolid | null = null;
      let p1: ManifoldSolid | null = null;
      let p2: ManifoldSolid | null = null;
      try {
        p0 = ball.translate([bm.vertProperties[i0], bm.vertProperties[i0 + 1], bm.vertProperties[i0 + 2]]);
        p1 = ball.translate([bm.vertProperties[i1], bm.vertProperties[i1 + 1], bm.vertProperties[i1 + 2]]);
        p2 = ball.translate([bm.vertProperties[i2], bm.vertProperties[i2 + 1], bm.vertProperties[i2 + 2]]);
        parts.push(kernel.Manifold.hull([p0, p1, p2]));
      } finally {
        disposeManifold(p0);
        disposeManifold(p1);
        disposeManifold(p2);
      }
    }
    return kernel.Manifold.union(parts);
  } finally {
    for (let i = 1; i < parts.length; i += 1) disposeManifold(parts[i]);
  }
}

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
    let result = shrink ? body.minkowskiDifference(ball) : body.minkowskiSum(ball);
    created.push(result);
    const before = body.volume();
    if (shrink) {
      const after = result.volume();
      // Shrunk to nothing, or not shrunk at all: no offset.
      if (result.status() !== "NoError" || result.isEmpty() || !(after < before && after > 0)) return { failed: true };
      return { positions: manifoldMeshToPositions(result.getMesh()) };
    }
    // Growing: verify the requested clearance was reached within 0.01 mm; manifold-3d's minkowskiSum can leave
    // microscopic interior crumbs or surface dents on rare refined/hollow meshes.
    const required = distance - Math.min(GROW_CLEARANCE_TOLERANCE, distance * 0.5);
    const validGrow = (candidate: ManifoldSolid | null): candidate is ManifoldSolid =>
      Boolean(candidate && candidate.status() === "NoError" && !candidate.isEmpty() && candidate.volume() > before);
    const meetsClearance = (candidate: ManifoldSolid | null): candidate is ManifoldSolid =>
      validGrow(candidate) && growClearance(kernel, body, candidate, distance) >= required;

    if (!meetsClearance(result)) {
      let recovered: ManifoldSolid | null = null;
      if (validGrow(result)) {
        const cleaned = withoutTinyCrumbs(kernel, result, before, distance);
        if (cleaned) created.push(cleaned);
        if (meetsClearance(cleaned)) recovered = cleaned;
      }
      if (!recovered) {
        const exact = exactTriangleHullGrow(kernel, body, ball);
        created.push(exact);
        if (meetsClearance(exact)) {
          recovered = exact;
        } else if (validGrow(exact)) {
          const cleaned = withoutTinyCrumbs(kernel, exact, before, distance);
          if (cleaned) created.push(cleaned);
          if (meetsClearance(cleaned)) recovered = cleaned;
        }
      }
      if (!recovered) {
        const fallbackBall = kernel.Manifold.sphere(distance / (fine ? SPHERE_INRADIUS_FINE : SPHERE_INRADIUS_COARSE), fine ? 16 : 8);
        created.push(fallbackBall);
        const exactSphere = exactTriangleHullGrow(kernel, body, fallbackBall);
        created.push(exactSphere);
        if (meetsClearance(exactSphere)) {
          recovered = exactSphere;
        } else if (validGrow(exactSphere)) {
          const cleaned = withoutTinyCrumbs(kernel, exactSphere, before, distance);
          if (cleaned) created.push(cleaned);
          if (meetsClearance(cleaned)) recovered = cleaned;
        }
      }
      if (!recovered) return { failed: true };
      result = recovered;
    }
    return { positions: manifoldMeshToPositions(result.getMesh()) };
  } catch (error) {
    if (noteManifoldFault(error)) throw error;
    return { failed: true };
  } finally {
    created.forEach(disposeManifold);
  }
}
