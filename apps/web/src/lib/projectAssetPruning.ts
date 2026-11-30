import type { ProjectAsset, WorkplaneShape } from "@/types/layerling";

/**
 * The files a design was imported from stay in memory for as long as the editor is open: an STL of 80 MB
 * that was simplified to a few thousand triangles, with the steps before it gone from the history, was still
 * held whole, although a save has long left it out (lylProject.ts referencedSourceAssetIds) and a reload
 * would not bring it back. This drops such a file from memory as well.
 *
 * `seen` remembers which files a state of the design has ever named. A file that was only just read, whose
 * body is not on the plate yet, has never been named and is kept.
 */
export function keepReferencedProjectAssets(
  assets: ProjectAsset[],
  states: ReadonlyArray<readonly WorkplaneShape[]>,
  seen: Set<string>,
): ProjectAsset[] {
  if (assets.length === 0) return assets;
  const named = new Set<string>();
  const visit = (shape: WorkplaneShape) => {
    if (shape.importedMesh?.assetId) named.add(shape.importedMesh.assetId);
    shape.groupedShapes?.forEach(visit);
    shape.edgeTreatmentHistory?.forEach((entry) => visit(entry.before));
  };
  for (const state of states) state.forEach(visit);
  for (const id of named) seen.add(id);
  const kept = assets.filter((asset) => named.has(asset.id) || !seen.has(asset.id));
  return kept.length === assets.length ? assets : kept;
}
