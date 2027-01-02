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
    if (next.linearCarriage?.rail && !present.has(next.linearCarriage.rail.of)) {
      const { rail: _rail, ...carriage } = next.linearCarriage;
      next.linearCarriage = carriage;
    }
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

/** Whether a click on the plus button carries Shift, Ctrl or Cmd to start from the selection (#3191). */
export function isPlusSelectionModifier(
  event: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean } | null | undefined,
): boolean {
  return Boolean(event && (event.shiftKey || event.ctrlKey || event.metaKey));
}

export type SelectionRemovalPlan = {
  remaining: WorkplaneShape[];
  removedIds: string[];
  keptChangedIds: string[];
  alreadyGoneIds: string[];
};

/**
 * Decides what to remove from the current design after a new design has been saved from a
 * selection (#3191). Reads the live scene as it stands now rather than writing back an old
 * snapshot: removes only the copied top-level shapes (including any unlocked U-channel lids
 * taken along by `withTheirLids`), keeps every copied body that was changed or locked while
 * saving, keeps a U-channel's lid alongside its channel whenever that channel is kept, and
 * leaves newly added bodies untouched.
 */
export function planSelectionRemovalAfterCopy(
  currentShapes: readonly WorkplaneShape[],
  copiedFingerprints: ReadonlyMap<string, string>,
  fingerprintOf: (shape: WorkplaneShape) => string,
  isLocked: (shape: WorkplaneShape) => boolean,
): SelectionRemovalPlan {
  const keptIds = new Set<string>();
  const seenCopied = new Set<string>();

  for (const shape of currentShapes) {
    const expected = copiedFingerprints.get(shape.id);
    if (expected === undefined) continue;
    seenCopied.add(shape.id);
    if (isLocked(shape) || fingerprintOf(shape) !== expected) {
      keptIds.add(shape.id);
    }
  }

  // If a U channel changed or was locked while saving and is therefore kept, its lid stays with it.
  for (const shape of currentShapes) {
    if (seenCopied.has(shape.id) && shape.bentTubeLid?.of && !shape.bentTubeLid.own && keptIds.has(shape.bentTubeLid.of)) {
      keptIds.add(shape.id);
    }
  }

  const remaining: WorkplaneShape[] = [];
  const removedIds: string[] = [];
  const keptChangedIds: string[] = [];

  for (const shape of currentShapes) {
    if (!copiedFingerprints.has(shape.id)) {
      remaining.push(shape);
      continue;
    }
    if (keptIds.has(shape.id)) {
      remaining.push(shape);
      keptChangedIds.push(shape.id);
      continue;
    }
    removedIds.push(shape.id);
  }

  const alreadyGoneIds: string[] = [];
  for (const id of copiedFingerprints.keys()) {
    if (!seenCopied.has(id)) alreadyGoneIds.push(id);
  }

  return { remaining, removedIds, keptChangedIds, alreadyGoneIds };
}

export type NewDesignFromSelectionBodyKeys =
  | { kind: "default"; one: "newFromSelection.bodyOne"; many: "newFromSelection.body" }
  | {
    kind: "withEffect";
    one: "newFromSelection.countOne";
    many: "newFromSelection.count";
    effect: "newFromSelection.effectOpen" | "newFromSelection.effectRemove" | "newFromSelection.effectOpenRemove";
  };

/** Selects the dialog's description keys so its statement stays true for every combination of ticks (#3191). */
export function newDesignFromSelectionBodyKeys(open: boolean, remove: boolean): NewDesignFromSelectionBodyKeys {
  if (!open && !remove) {
    return { kind: "default", one: "newFromSelection.bodyOne", many: "newFromSelection.body" };
  }
  return {
    kind: "withEffect",
    one: "newFromSelection.countOne",
    many: "newFromSelection.count",
    effect: open && remove
      ? "newFromSelection.effectOpenRemove"
      : open
        ? "newFromSelection.effectOpen"
        : "newFromSelection.effectRemove",
  };
}
