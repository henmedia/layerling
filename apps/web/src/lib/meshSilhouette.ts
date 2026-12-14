import type { ManifoldToplevel } from "manifold-3d";
import type { Vec3 } from "@/lib/editorMeshCore";
import { closeSmallMeshHoles } from "@/lib/meshHoleFill";

/** One closed loop of an outline seen from above, in the plate's x and z. */
export type SilhouetteLoop = Array<{ x: number; z: number }>;

/** Points of the outline closer together than this (mm) are one point. */
const SILHOUETTE_SIMPLIFY = 0.005;

/**
 * The outline of a closed body of loose triangles (x, y up, z) seen from above, as the kernel works it out: the union of all
 * its triangles laid flat, holes and all (Discussion #1366). An imported Benchy showed under a sketch as the strip of keel it
 * stands on, a small piece of the boat, where the boat seen from above is what one draws round. Null when the kernel does not
 * take the triangles as a closed body, or nothing is left.
 */
export function meshTopSilhouette(runtime: ManifoldToplevel, positions: ArrayLike<number>): SilhouetteLoop[] | null {
  const count = positions.length - (positions.length % 9);
  if (count < 9) return null;
  const vertProperties = new Float32Array(count);
  for (let index = 0; index < count; index += 1) vertProperties[index] = positions[index];
  const triVerts = new Uint32Array(count / 3);
  for (let index = 0; index < triVerts.length; index += 1) triVerts[index] = index;
  const owned: Array<{ delete(): void }> = [];
  const solidFromMesh = (mesh: InstanceType<ManifoldToplevel["Mesh"]>) => {
    try {
      const candidate = runtime.Manifold.ofMesh(mesh);
      owned.push(candidate);
      return candidate.status() === "NoError" && candidate.numTri() >= 1 ? candidate : null;
    } catch {
      return null;
    }
  };
  try {
    const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts, tolerance: 0.0001 });
    owned.push(mesh as unknown as { delete(): void });
    mesh.merge();
    let solid = solidFromMesh(mesh);
    if (!solid) {
      // A closed body with a small opening (#791) is capped once before giving up on its outline.
      const vertices: Vec3[] = [];
      const faces: [number, number, number][] = [];
      for (let index = 0; index < count; index += 3) vertices.push([positions[index], positions[index + 1], positions[index + 2]]);
      for (let index = 0; index < count / 3; index += 3) faces.push([index, index + 1, index + 2]);
      const input = { name: "silhouette", vertices, faces };
      const repair = closeSmallMeshHoles(input);
      if (repair.closed > 0 || repair.mesh !== input) {
        const cappedVerts = new Float32Array(repair.mesh.vertices.length * 3);
        repair.mesh.vertices.forEach((vertex, at) => cappedVerts.set(vertex, at * 3));
        const cappedTris = new Uint32Array(repair.mesh.faces.length * 3);
        repair.mesh.faces.forEach((face, at) => cappedTris.set(face, at * 3));
        const cappedMesh = new runtime.Mesh({ numProp: 3, vertProperties: cappedVerts, triVerts: cappedTris, tolerance: 0.0001 });
        owned.push(cappedMesh as unknown as { delete(): void });
        cappedMesh.merge();
        solid = solidFromMesh(cappedMesh);
      }
    }
    if (!solid) return null;
    // Turned so that up is the direction it is projected along; the plate's z becomes the outline's y (as the SVG export).
    const topView = solid.rotate([-90, 0, 0]);
    owned.push(topView);
    const projection = topView.project();
    owned.push(projection);
    const simplified = projection.simplify(SILHOUETTE_SIMPLIFY);
    owned.push(simplified);
    const loops = simplified
      .toPolygons()
      .filter((polygon) => polygon.length >= 3)
      .map((polygon) => polygon.map(([x, z]) => ({ x, z })));
    return loops.length ? loops : null;
  } catch {
    return null;
  } finally {
    [...new Set(owned)].reverse().forEach((object) => {
      try {
        object.delete();
      } catch {
        // Already gone.
      }
    });
  }
}

/** The loops as one SVG path, each closed. */
export function silhouettePath(loops: readonly SilhouetteLoop[]): string {
  return loops
    .filter((loop) => loop.length > 0)
    .map((loop) => `M ${loop[0].x} ${loop[0].z} ${loop.slice(1).map((point) => `L ${point.x} ${point.z}`).join(" ")} Z`)
    .join(" ");
}
