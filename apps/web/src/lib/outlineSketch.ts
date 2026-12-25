import type { CrossSection, ManifoldToplevel } from "manifold-3d";
import { disposeManifold, manifoldFromMeshData } from "@/lib/editorBooleans";
import type { MeshData } from "@/lib/editorMeshCore";
import type { PlacementWorkplane } from "@/lib/placementWorkplane";
import { meshOnWorkplane } from "@/lib/sectionSketch";
import { noteManifoldFault } from "@/lib/manifoldHandle";

/**
 * "Sketch from outline" (Discussion #2127): the outline of whole bodies seen straight onto a workplane, as closed
 * loops in the workplane's x and z, outer outlines and holes alike, all bodies joined into one area. Each mesh is
 * turned into the workplane's terms (meshOnWorkplane) and the kernel projects it along the workplane's normal, so
 * what lies in front of the workplane and what lies behind it count alike. A mesh the kernel cannot read is left out.
 */
export function workplaneOutlineLoops(runtime: ManifoldToplevel, meshes: readonly MeshData[], workplane: PlacementWorkplane): Array<Array<[number, number]>> {
  const created: unknown[] = [];
  try {
    const sections: CrossSection[] = [];
    for (const mesh of meshes) {
      const turned = meshOnWorkplane(mesh.vertices, workplane);
      const faces = turned.flip ? mesh.faces.map(([a, b, c]): [number, number, number] => [a, c, b]) : mesh.faces;
      let solid;
      try {
        // With the small openings of an imported mesh capped (#791), as everywhere a mesh becomes a body.
        solid = manifoldFromMeshData(runtime, { name: mesh.name, vertices: turned.vertices, faces });
        created.push(solid);
      } catch (error) {
        if (noteManifoldFault(error)) throw error;
        continue;
      }
      if (solid.status() !== "NoError" || solid.numTri() < 1) continue;
      const projection = solid.project();
      created.push(projection);
      sections.push(projection);
    }
    if (sections.length === 0) return [];
    const joined = runtime.CrossSection.union(sections);
    created.push(joined);
    const simplified = joined.simplify(0.00001);
    if (simplified !== joined) created.push(simplified);
    return simplified.toPolygons().map((polygon) => polygon.map(([x, z]): [number, number] => [x, z]));
  } finally {
    [...new Set(created)].reverse().forEach(disposeManifold);
  }
}
