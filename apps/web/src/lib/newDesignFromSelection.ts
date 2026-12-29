import { sliceStartSafe } from "@/lib/exportNames";
import { normalizePlateNames } from "@/lib/buildPlateNames";
import { plateCount, plateOfShape, platesRemoved } from "@/lib/buildPlates";
import { cloneJsonShape } from "@/lib/edgeTreatmentHistory";
import { isRenamedOwner, localIdBase } from "@/lib/localIds";
import { horizontalPlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { withoutBar } from "@/lib/profileBarFill";
import type { GridSize, ProjectAsset, WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

/**
 * Pure extraction for "New design from selection" (Discussion #2500).
 *
 * Keeps the selected bodies as they stand on their build plates (position on
 * the plate, rotation, groups and bundles whole, holes, colours, edge
 * treatments, texts with their font outlines, imported meshes/CAD,
 * hidden/locked flags, and object-list folders), keeps only the build plates
 * holding a selected body compacted in order from plate 1, prunes project
 * assets to only those referenced by the selection, starts a fresh history
 * with no attachments/notes/reference points, and carries over workspace
 * settings and snap grid.
 */

export const NEW_DESIGN_NAME_LIMIT = 80;

export type SelectionDesignPayload = {
  shapes: WorkplaneShape[];
  assets: ProjectAsset[];
  workspace: WorkplaneWorkspaceSettings;
  snapGrid: GridSize;
  placementElevation: number;
  placementWorkplane: PlacementWorkplane;
};

/** Collects every runtime ProjectAsset id referenced by `shapes` (including nested groups and edge-treatment history). */
export function collectReferencedAssetIds(shapes: readonly WorkplaneShape[]): Set<string> {
  const ids = new Set<string>();
  const visit = (shape: WorkplaneShape) => {
    if (shape.importedMesh?.assetId) ids.add(shape.importedMesh.assetId);
    shape.groupedShapes?.forEach(visit);
    shape.edgeTreatmentHistory?.forEach((entry) => visit(entry.before));
  };
  shapes.forEach(visit);
  return ids;
}

/** Filters `assets` down to only those actually referenced by `shapes`, preserving order. */
export function selectProjectAssetsForShapes(
  assets: readonly ProjectAsset[],
  shapes: readonly WorkplaneShape[],
): ProjectAsset[] {
  if (assets.length === 0 || shapes.length === 0) return [];
  const needed = collectReferencedAssetIds(shapes);
  if (needed.size === 0) return [];
  return assets.filter((asset) => needed.has(asset.id));
}

/** Prefilled name for a new design made from the current selection, bounded to `limit`. */
export function defaultSelectionDesignName(
  projectName: string,
  formatName: (designName: string) => string,
  fallbackName: string,
  limit = NEW_DESIGN_NAME_LIMIT,
): string {
  const base = projectName.trim();
  const candidate = base ? formatName(base) : fallbackName;
  return sliceStartSafe(candidate.trim(), limit);
}

/**
 * Builds the clean payload for a new design from `selectedIds` in `shapes`.
 * Returns `null` when nothing in `shapes` matches `selectedIds`, so an empty
 * design is never created.
 */
/**
 * The bodies with their links to bodies not taken along dropped: a mold half alone in the new design pointed at a
 * master that is not there and kept the mold tool refusing for good (Antigravity round 33). The states kept for
 * undoing an edge treatment are cleaned the same way, and pinned sizes keep only the bodies taken along, a pin of
 * fewer than two dropped, as copying does (round 34). Used for a selection exported as .lyl and a custom shape too.
 */
export function withoutLinksOutside(shapes: WorkplaneShape[]): WorkplaneShape[] {
  const present = new Set<string>();
  // A rib names its part by the part's id base (localIdBase), as it was before any grouping.
  const bases = new Set<string>();
  // A lid's box is found by its base too once it was grouped and ungrouped (closedLid.ts).
  const boxBases = new Set<string>();
  const collect = (shape: WorkplaneShape) => {
    present.add(shape.id);
    if (!shape.id.includes("-bore-")) bases.add(localIdBase(shape.id));
    if (!shape.lidFor && isRenamedOwner(shape.id, shape.id)) boxBases.add(localIdBase(shape.id));
    shape.groupedShapes?.forEach(collect);
    shape.edgeTreatmentHistory?.forEach((entry) => collect(entry.before));
  };
  shapes.forEach(collect);
  const cleaned = (shape: WorkplaneShape): WorkplaneShape => {
    const next: WorkplaneShape = {
      ...shape,
      ...(shape.groupedShapes ? { groupedShapes: shape.groupedShapes.map(cleaned) } : {}),
      ...(shape.edgeTreatmentHistory ? { edgeTreatmentHistory: shape.edgeTreatmentHistory.map((entry) => ({ ...entry, before: cleaned(entry.before) })) } : {}),
    };
    if (next.moldOf && !present.has(next.moldOf.master)) delete next.moldOf;
    if (next.lidFor && !present.has(next.lidFor.body) && !boxBases.has(localIdBase(next.lidFor.body))) delete next.lidFor;
    else if (next.lidFor?.parts) {
      const parts = next.lidFor.parts.filter((id) => present.has(id));
      next.lidFor = { ...next.lidFor };
      if (parts.length) next.lidFor.parts = parts;
      else delete next.lidFor.parts;
    }
    if (next.bentTubeLid?.of && !present.has(next.bentTubeLid.of)) next.bentTubeLid = { play: next.bentTubeLid.play };
    if (next.profileBarFill?.of && !present.has(next.profileBarFill.of)) next.profileBarFill = withoutBar(next.profileBarFill);
    if (next.insertFor && !present.has(next.insertFor.body)) delete next.insertFor;
    if (next.supportRibFor !== undefined && !bases.has(next.supportRibFor)) delete next.supportRibFor;
    for (const key of ["vasePartOf", "surfaceFillOf", "gridfinityKeyOf", "gridfinityClipOf", "gridfinityLabelOf"] as const) {
      if (next[key] !== undefined && !present.has(next[key]!)) delete next[key];
    }
    if (next.gridfinityLabelOf === undefined) {
      delete next.gridfinityLabelShelf;
      delete next.gridfinityLabelOwnText;
    }
    if (next.pinnedSelections) {
      // A pin finds its bodies by id, or by id base when they were grouped and ungrouped since (as copying does).
      const taken = (id: string) => present.has(id) || (!id.includes("-bore-") && bases.has(localIdBase(id)));
      const pins = next.pinnedSelections.flatMap((entry) => {
        if (!entry || !Array.isArray(entry.ids)) return [];
        const members = entry.ids.filter(taken);
        if (members.length === entry.ids.length) return [entry];
        const sorted = [...new Set(members)].sort();
        return sorted.length > 1 ? [{ ...entry, key: sorted.join("|"), ids: sorted }] : [];
      });
      if (pins.length) next.pinnedSelections = pins;
      else delete next.pinnedSelections;
    }
    return next;
  };
  return shapes.map(cleaned);
}

export function buildDesignFromSelection(input: {
  shapes: readonly WorkplaneShape[];
  selectedIds: readonly string[];
  assets: readonly ProjectAsset[];
  workspace: WorkplaneWorkspaceSettings;
  snapGrid: GridSize;
}): SelectionDesignPayload | null {
  if (input.selectedIds.length === 0 || input.shapes.length === 0) return null;
  const wanted = new Set(input.selectedIds);
  const picked = input.shapes.filter((shape) => wanted.has(shape.id));
  if (picked.length === 0) return null;

  let shapes = withoutLinksOutside(picked.map((shape) => cloneJsonShape(shape)));
  const usedAssets = selectProjectAssetsForShapes(input.assets, shapes);
  const workspace: WorkplaneWorkspaceSettings = {
    ...input.workspace,
    ...(input.workspace.plates ? { plates: [...input.workspace.plates] } : {}),
  };

  // Keep only build plates holding at least one selected body, in order, with their
  // names and each body at its own spot on its plate. Removing empty plates from last
  // to first shifts occupied plates down (including across rows when platesPerRow is set).
  const initialPlateCount = plateCount(workspace);
  if (initialPlateCount > 1) {
    const occupied = new Set(shapes.map((shape) => plateOfShape(workspace, shape)));
    for (let index = initialPlateCount - 1; index >= 0; index -= 1) {
      if (occupied.has(index)) continue;
      const removed = platesRemoved(workspace, shapes, index, "delete");
      shapes = removed.shapes;
      if (removed.plates) {
        workspace.plates = removed.plates;
      } else {
        delete workspace.plates;
      }
    }
  } else if (workspace.plates) {
    const normalized = normalizePlateNames(workspace.plates);
    if (normalized) {
      workspace.plates = normalized;
    } else {
      delete workspace.plates;
    }
  }
  if (plateCount(workspace) <= 1) {
    delete workspace.platesPerRow;
  }

  return {
    shapes,
    assets: usedAssets,
    workspace,
    snapGrid: input.snapGrid,
    placementElevation: 0,
    placementWorkplane: horizontalPlacementWorkplane(0),
  };
}
