import type { EditorHistoryEntry } from "@/lib/editorHistory";
import { immutableResourceFingerprint } from "@/lib/resourceSignature";
import type { WorkplaneShape } from "@/types/layerling";

export type ImportedMeshResource = NonNullable<WorkplaneShape["importedMesh"]>;

/**
 * The revision for an edit (Discussion #1652): newer than the clock, than the last one this page gave out and than
 * every revision the design already has. Revisions are times, and the cache and the browser's storage keep only a
 * newer one; a stored revision ahead of the clock (a clock set back, a design from another computer) made every
 * edit after a reload "older", so none was kept and the next reload of the editor put the old state back.
 */
export function nextProjectRevision(now: number, lastIssued: number, ...known: Array<number | undefined>): number {
  const newestKnown = Math.max(0, ...known.filter((revision): revision is number => typeof revision === "number" && Number.isFinite(revision)));
  return Math.max(now, lastIssued + 1, newestKnown + 1);
}

export function reconcileLoadedProjectShapeCacheEntry<T extends { revision: number }>(
  existing: T | undefined,
  loaded: T,
  persistedRevision: number,
): T {
  if (!existing || existing.revision <= persistedRevision) {
    return loaded;
  }
  if (existing.revision >= loaded.revision) {
    return existing;
  }
  return { ...existing, revision: loaded.revision };
}

/**
 * The designs whose shapes may leave memory: every one that is not open, has nothing waiting to be saved, no
 * failed save, and is in the browser's storage exactly as memory holds it. See releaseIdleProjectShapes (page.tsx).
 */
export function idleStoredProjectIds(
  ids: readonly string[],
  is: { active: string | null; saving: (id: string) => boolean; unsaved: (id: string) => boolean; stored: (id: string) => boolean },
): string[] {
  return ids.filter((id) => id !== is.active && !is.saving(id) && !is.unsaved(id) && is.stored(id));
}

/**
 * Settles once no save of this design is writing any more: the one on its way, and any that was queued behind it in
 * the meantime. Removing a design from the browser waits for this, or a save still writing would bring it back
 * (page.tsx keeps the queue's newest save per design and takes the entry away when that one is through).
 */
export async function settledProjectSaves(queues: Readonly<Record<string, Promise<unknown> | undefined>>, projectId: string): Promise<void> {
  for (;;) {
    const pending = queues[projectId];
    if (!pending) return;
    await pending.catch(() => undefined);
    const now = queues[projectId];
    if (!now || now === pending) return;
  }
}

type CompactProjectShapeState = {
  shapes: WorkplaneShape[];
  history: EditorHistoryEntry[];
  resources: Map<string, ImportedMeshResource>;
};

function compactImportedMesh(resource: ImportedMeshResource, resources: Map<string, ImportedMeshResource>): ImportedMeshResource {
  const resourceId = immutableResourceFingerprint(resource);
  if (!resources.has(resourceId)) {
    resources.set(resourceId, {
      ...resource,
      storageResourceId: undefined,
    });
  }
  return {
    positions: [],
    baseWidth: resource.baseWidth,
    baseDepth: resource.baseDepth,
    baseHeight: resource.baseHeight,
    triangleCount: resource.triangleCount,
    sourceFormat: resource.sourceFormat,
    assetId: resource.assetId,
    storageResourceId: resourceId,
  };
}

function compactShape(shape: WorkplaneShape, resources: Map<string, ImportedMeshResource>): WorkplaneShape {
  const next: WorkplaneShape = {
    ...shape,
    importedMesh: shape.importedMesh ? compactImportedMesh(shape.importedMesh, resources) : undefined,
  };
  if (shape.groupedShapes) {
    next.groupedShapes = shape.groupedShapes.map((child) => compactShape(child, resources));
  }
  if (shape.edgeTreatmentHistory) {
    next.edgeTreatmentHistory = shape.edgeTreatmentHistory.map((entry) => ({
      ...entry,
      before: compactShape(entry.before, resources),
    }));
  }
  return next;
}

function hydrateShape(shape: WorkplaneShape, resources: ReadonlyMap<string, ImportedMeshResource>): WorkplaneShape {
  const resourceId = shape.importedMesh?.storageResourceId;
  const resource = resourceId ? resources.get(resourceId) : undefined;
  const next: WorkplaneShape = {
    ...shape,
    importedMesh: resource ?? shape.importedMesh,
  };
  if (shape.groupedShapes) {
    next.groupedShapes = shape.groupedShapes.map((child) => hydrateShape(child, resources));
  }
  if (shape.edgeTreatmentHistory) {
    next.edgeTreatmentHistory = shape.edgeTreatmentHistory.map((entry) => ({
      ...entry,
      before: hydrateShape(entry.before, resources),
    }));
  }
  return next;
}

export function compactProjectShapeState(shapes: WorkplaneShape[], history: EditorHistoryEntry[]): CompactProjectShapeState {
  const resources = new Map<string, ImportedMeshResource>();
  return {
    shapes: shapes.map((shape) => compactShape(shape, resources)),
    history: history.map((entry) => ({
      ...entry,
      shapes: entry.shapes.map((shape) => compactShape(shape, resources)),
    })),
    resources,
  };
}

export function hydrateProjectShapeState(
  shapes: WorkplaneShape[],
  history: EditorHistoryEntry[] | undefined,
  resources: ReadonlyMap<string, ImportedMeshResource>,
) {
  return {
    shapes: shapes.map((shape) => hydrateShape(shape, resources)),
    history: history?.map((entry) => ({
      ...entry,
      shapes: entry.shapes.map((shape) => hydrateShape(shape, resources)),
    })),
  };
}
