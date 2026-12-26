/**
 * What the browser keeps beside a design under its id: its view, its saved views, its named selections, its
 * measurements, its drawing's title block. Deleting a design left all of that behind for good, and the named
 * selections alone can be large, so over time the browser's small store for settings filled up with the
 * leftovers of designs that no longer exist.
 */
export const PER_DESIGN_STORAGE_PREFIXES = [
  "layerling.designView.",
  "layerling.savedViews.",
  "layerling.selectionSets.",
  "layerling.cornerRulers.",
  "layerling.tapeMeasurements.",
  "layerling.drawingInfo.",
  "layerling.designDescription.",
  "layerling.serverBase.",
  // "Make default" of the first versions, kept under the design it was pressed in; ".global" since, which is no design's.
  "layerling.workspaceDefault.",
] as const;

/** What stands beside a design, by its key; not what is known of its server file. */
export function designStorageValues(projectId: string, storage: Pick<Storage, "getItem"> = window.localStorage) {
  return new Map(PER_DESIGN_STORAGE_PREFIXES.filter((prefix) => prefix !== "layerling.serverBase.").map((prefix): [string, string | null] => [prefix + projectId, storage.getItem(prefix + projectId)]));
}

/**
 * Puts back what stood there `before`, where it is still what was `written` over it. `as`: beside this design instead.
 * First what gets shorter, so that all of it fits where it did; one the browser refuses does not hold up the others.
 */
export function writeDesignStorageValues(before: Map<string, string | null>, { written, from, as }: { written?: Map<string, string | null>; from?: string; as?: string }, storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> = window.localStorage) {
  const grows = ([name, value]: [string, string | null]) => (value?.length ?? 0) - (written?.get(name)?.length ?? 0);
  for (const [name, value] of [...before].sort((first, second) => grows(first) - grows(second))) {
    const key = from && as ? name.slice(0, name.length - from.length) + as : name;
    if (written && (written.get(name) === value || storage.getItem(key) !== written.get(name))) continue;
    try {
      if (value === null) storage.removeItem(key);
      else storage.setItem(key, value);
    } catch {
      // As with every other write of these: the design itself is not held up by it.
    }
  }
}

/** Designs deleted in this tab: their unmounting viewport must not re-write localStorage after cleanup. */
const MAX_SUPPRESSED_DESIGN_VIEWS = 512;
const suppressedDesignViews = new Set<string>();

export function isDesignViewSuppressed(projectId: string | null | undefined): boolean {
  return Boolean(projectId && suppressedDesignViews.has(projectId));
}

/** Removes what the browser kept beside these designs. Storage that cannot be reached is left as it is. */
export function removeDesignStorage(projectIds: readonly string[], storage?: Pick<Storage, "removeItem"> | null) {
  for (const projectId of projectIds) {
    if (!projectId) continue;
    suppressedDesignViews.delete(projectId);
    suppressedDesignViews.add(projectId);
    while (suppressedDesignViews.size > MAX_SUPPRESSED_DESIGN_VIEWS) {
      suppressedDesignViews.delete(suppressedDesignViews.values().next().value!);
    }
  }
  let target = storage;
  if (target === undefined) {
    try {
      target = window.localStorage;
    } catch {
      target = null;
    }
  }
  if (!target) return;
  for (const projectId of projectIds) {
    if (!projectId) continue;
    for (const prefix of PER_DESIGN_STORAGE_PREFIXES) {
      try {
        target.removeItem(prefix + projectId);
      } catch {
        // A browser that refuses keeps the leftover; the design is gone all the same.
      }
    }
  }
}
