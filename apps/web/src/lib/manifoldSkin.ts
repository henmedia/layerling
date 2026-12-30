import type { ManifoldToplevel } from "manifold-3d";
import type { ManifoldSolid } from "@/lib/manifoldSplit";

/**
 * Thinner than this (in mm, roughly volume over half the surface) a piece of a decomposed solid is a skin, not a body or
 * a cavity (#2510): the skins in an imported roof were up to a third of a micrometre thick. Splitting keeps its own,
 * smaller SLIVER_THICKNESS for the slivers a cut leaves (manifoldSplit.ts).
 */
export const UNION_SKIN_THICKNESS = 1e-3;

/**
 * Whether a piece of a decomposed solid is a body or a cavity at all, not a skin thinner than a micrometre left in an
 * imported mesh (#2510). Such skins are no part of their own anywhere: joined, intersected or counted as a part they
 * held the kernel for minutes or split one body into several.
 */
export function hasThickness(component: ManifoldSolid) {
  return Math.abs(component.volume()) * 2 > component.surfaceArea() * UNION_SKIN_THICKNESS;
}

/**
 * Rebuilds a manifold from decomposed shell components while keeping internal cavities (negative-volume shells) and
 * any solids nested inside them. `Manifold.compose` discards standalone negative-volume shells, which silently fills
 * hollow bodies solid whenever any splinter or crumb is filtered out; merging their meshes through `Manifold.ofMesh`
 * preserves shell nesting intact. Without cavities, delegates directly to `Manifold.compose` (bit-identical).
 */
export function composePreservingCavities(runtime: ManifoldToplevel, parts: readonly ManifoldSolid[]): ManifoldSolid {
  if (!parts.some((part) => part.volume() < 0)) return runtime.Manifold.compose([...parts]);
  const meshes: Array<ReturnType<ManifoldSolid["getMesh"]>> = [];
  let combined: InstanceType<ManifoldToplevel["Mesh"]> | null = null;
  try {
    let totalVerts = 0;
    let totalTris = 0;
    for (const part of parts) {
      const mesh = part.getMesh();
      meshes.push(mesh);
      totalVerts += mesh.vertProperties.length / mesh.numProp;
      totalTris += mesh.triVerts.length;
    }
    const vertProperties = new Float32Array(totalVerts * 3);
    const triVerts = new Uint32Array(totalTris);
    let vertOffset = 0;
    let triOffset = 0;
    for (const mesh of meshes) {
      const count = mesh.vertProperties.length / mesh.numProp;
      const { numProp } = mesh;
      for (let i = 0; i < count; i += 1) {
        const src = i * numProp;
        const dst = (vertOffset + i) * 3;
        vertProperties[dst] = mesh.vertProperties[src];
        vertProperties[dst + 1] = mesh.vertProperties[src + 1];
        vertProperties[dst + 2] = mesh.vertProperties[src + 2];
      }
      for (let i = 0; i < mesh.triVerts.length; i += 1) triVerts[triOffset + i] = mesh.triVerts[i] + vertOffset;
      vertOffset += count;
      triOffset += mesh.triVerts.length;
    }
    combined = new runtime.Mesh({ numProp: 3, vertProperties, triVerts });
    return runtime.Manifold.ofMesh(combined);
  } finally {
    meshes.forEach((mesh) => (mesh as { delete?: () => void }).delete?.());
    (combined as { delete?: () => void } | null)?.delete?.();
  }
}
