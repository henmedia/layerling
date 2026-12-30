import { canonicalShapeList, historyEntryResources, type EditorHistoryEntry } from "@/lib/editorHistory";
import { paintFileParts } from "@/lib/paintFiles";
import { objectResourceSignature, stringResourceSignature } from "@/lib/resourceSignature";
import type { EdgeTreatmentHistoryEntry, WorkplaneShape } from "@/types/layerling";

/**
 * How much room the steps of the history take, and deleting single steps of it (memory 14.11.2026, after #1728: a
 * design too large to store, where the only way out was to delete the whole history).
 *
 * Every state of the history is a whole snapshot of the design, but the stored design keeps a mesh, an exact body or
 * a picture only once, however many states share it. So a state costs room only for the scene it writes and for the
 * large parts no other state holds: a turned body, baked into a new mesh at each turn, brings a whole mesh with every
 * change of its angle, while moving a body brings next to nothing. What a step "frees" is that: the room the stored
 * design would lose if the step went. The sizes are estimates (the text of the data, two bytes a character), close
 * to what the browser stores before packing.
 */

type EntryResources = { sceneBytes: number; resources: Map<string, number> };

const entryResourceCache = new WeakMap<EditorHistoryEntry, EntryResources>();

/** A shorter text of a picture stays in the scene, in the stored design too (lylProject.ts). */
const PICTURE_MIN_CHARS = 2048;

function checkPictureSetting(
  settings: { imageOwn?: unknown; patternImage?: unknown } | undefined,
  found: (key: string, bytes: number) => void,
) {
  if (!settings) return;
  const data = ((settings.imageOwn ?? settings.patternImage) as { data?: unknown } | null | undefined)?.data;
  if (typeof data === "string" && data.length >= PICTURE_MIN_CHARS) {
    found(`picture:${stringResourceSignature(data).fingerprint}`, data.length * 2);
  }
}

/**
 * Texts that stand in the scene of a state while the stored design keeps them once: one's own height picture of a
 * texture or a vase, a lithophane's photo, and the paint of a finely painted body. Without this every step of a design with such a picture
 * seemed to take a megabyte of its own, and "Delete the largest steps" took the whole history. What an edge step keeps
 * is no part of the scene (rememberedResources).
 */
function textsKeptOnce(shapes: readonly WorkplaneShape[], found: (key: string, bytes: number) => void) {
  for (let i = 0; i < shapes.length; i += 1) {
    const shape = shapes[i];
    if (shape.surfaceTexture) checkPictureSetting(shape.surfaceTexture as { imageOwn?: unknown; patternImage?: unknown }, found);
    const layers = shape.surfaceTextureLayers;
    if (layers) {
      for (let j = 0; j < layers.length; j += 1) {
        checkPictureSetting(layers[j] as { imageOwn?: unknown; patternImage?: unknown }, found);
      }
    }
    if (shape.vase) {
      checkPictureSetting(shape.vase as { imageOwn?: unknown; patternImage?: unknown }, found);
      // The photos in a lampshade's wall.
      const photos = (shape.vase as { photoWall?: { photos?: readonly { photo?: unknown }[] } | null }).photoWall?.photos;
      if (Array.isArray(photos)) for (const { photo } of photos) if (photo) checkPictureSetting({ imageOwn: photo }, found);
    }
    if (shape.lithophane?.photo) checkPictureSetting({ imageOwn: shape.lithophane.photo }, found);
    if (shape.paint?.length) {
      for (const { strokes, chars } of paintFileParts(shape.paint).files) found(`paint:${objectResourceSignature(strokes).fingerprint}`, chars * 2);
    }
    if (shape.groupedShapes) textsKeptOnce(shape.groupedShapes, found);
  }
}

/** The edge histories of these bodies and of the parts of groups, not those a remembered body has itself. */
function edgeHistories(shapes: readonly WorkplaneShape[], found: (history: EdgeTreatmentHistoryEntry[]) => void) {
  for (let i = 0; i < shapes.length; i += 1) {
    const shape = shapes[i];
    if (shape.edgeTreatmentHistory?.length) found(shape.edgeTreatmentHistory);
    if (shape.groupedShapes) edgeHistories(shape.groupedShapes, found);
  }
}

function hasEdgeHistoryResource(resources: Map<string, number>) {
  if (resources.size === 0) return false;
  for (const key of resources.keys()) {
    if (key.startsWith("edgeTreatmentHistory:")) return true;
  }
  return false;
}

type RememberedEdgeEntry = EntryResources & { key: string; pairs: Array<[string, number]> };

/** By the list itself, which every state of a body that is only moved shares. */
const rememberedResourceCache = new WeakMap<readonly EdgeTreatmentHistoryEntry[], RememberedEdgeEntry>();

function resourcesOfShapes(shapes: WorkplaneShape[]): EntryResources {
  const { sceneBytes: counted, resources } = historyEntryResources(shapes);
  let sceneBytes = counted;
  textsKeptOnce(shapes, (key, bytes) => {
    sceneBytes -= bytes;
    resources.set(key, bytes);
  });
  if (hasEdgeHistoryResource(resources)) {
    let lastHistory: EdgeTreatmentHistoryEntry[] | null = null;
    let seenHistories: Set<EdgeTreatmentHistoryEntry[]> | null = null;
    edgeHistories(canonicalShapeList(shapes), (history) => {
      if (history === lastHistory) return;
      if (lastHistory !== null) {
        if (!seenHistories) seenHistories = new Set([lastHistory]);
        if (seenHistories.has(history)) return;
        seenHistories.add(history);
      }
      lastHistory = history;
      const cached = rememberedResourceCache.get(history);
      const key = cached ? cached.key : `edgeTreatmentHistory:${objectResourceSignature(history).fingerprint}`;
      if (!resources.has(key)) return;
      const remembered = cached ?? rememberedResources(history, key);
      resources.set(key, remembered.sceneBytes);
      const pairs = remembered.pairs;
      for (let i = 0; i < pairs.length; i += 1) {
        const pair = pairs[i];
        resources.set(pair[0], pair[1]);
      }
    });
  }
  return { sceneBytes: Math.max(0, sceneBytes), resources };
}

/**
 * What the bodies hold that a rounded or hollowed one remembers from before each edge step. The stored design keeps
 * their meshes and exact bodies under the same names as those of the scene: counted as one block with the edge history,
 * the mesh of an import counted twice once the body was rounded, and "Delete the largest steps" took the step of the
 * import and freed nothing, as the rounded body still held its mesh.
 */
function rememberedResources(history: EdgeTreatmentHistoryEntry[], key: string): RememberedEdgeEntry {
  const cached = rememberedResourceCache.get(history);
  if (cached) return cached;
  const result = resourcesOfShapes(canonicalShapeList(history.map((entry) => entry.before)));
  result.sceneBytes += JSON.stringify(history.map(({ before: _before, ...step }) => step)).length * 2;
  // A texture's step has its settings beside the body, and one's own picture in them.
  for (let i = 0; i < history.length; i += 1) {
    const surfaceTexture = history[i].feature?.surfaceTexture;
    if (surfaceTexture) {
      checkPictureSetting(surfaceTexture as { imageOwn?: unknown; patternImage?: unknown }, (part, bytes) => {
        result.sceneBytes -= bytes;
        result.resources.set(part, bytes);
      });
    }
  }
  const entry: RememberedEdgeEntry = {
    key,
    sceneBytes: result.sceneBytes,
    resources: result.resources,
    pairs: [...result.resources.entries()],
  };
  rememberedResourceCache.set(history, entry);
  return entry;
}

function resourcesOf(entry: EditorHistoryEntry): EntryResources {
  const cached = entryResourceCache.get(entry);
  if (cached) return cached;
  const result = resourcesOfShapes(entry.shapes);
  if (entry.notes?.length) result.sceneBytes += JSON.stringify(entry.notes).length * 2;
  entryResourceCache.set(entry, result);
  return result;
}

export type HistoryStepSizes = {
  /** What deleting each state alone would free, in bytes: its scene and the large parts only it holds. */
  own: number[];
  /** The whole history, in bytes, each large part counted once. */
  total: number;
};

/** The whole history in bytes, each large part counted once: for the memory bar and large-history notes without building per-step figures. */
export function historyTotalBytes(entries: readonly EditorHistoryEntry[]): number {
  let total = 0;
  let counted: Set<string> | null = null;
  for (let i = 0; i < entries.length; i += 1) {
    const { sceneBytes, resources } = resourcesOf(entries[i]);
    total += sceneBytes;
    if (resources.size === 0) continue;
    counted ??= new Set<string>();
    resources.forEach((size, key) => {
      if (!counted!.has(key)) {
        counted!.add(key);
        total += size;
      }
    });
  }
  return total;
}

export function historyStepSizes(entries: readonly EditorHistoryEntry[]): HistoryStepSizes {
  const table = entries.map(resourcesOf);
  const counts = new Map<string, number>();
  let total = 0;
  for (let i = 0; i < table.length; i += 1) {
    const { sceneBytes, resources } = table[i];
    total += sceneBytes;
    if (resources.size > 0) {
      resources.forEach((size, key) => {
        const prev = counts.get(key);
        if (prev === undefined) {
          counts.set(key, 1);
          total += size;
        } else {
          counts.set(key, prev + 1);
        }
      });
    }
  }
  const own = counts.size === 0
    ? table.map((entry) => entry.sceneBytes)
    : table.map(({ sceneBytes, resources }) => {
      let bytes = sceneBytes;
      resources.forEach((size, key) => {
        if (counts.get(key) === 1) bytes += size;
      });
      return bytes;
    });
  return { own, total };
}

/**
 * What deleting several states together would free: a large part goes once every state that holds it is among
 * them, which adding up what each would free alone misses (two steps sharing one mesh free it only together).
 */
export function historyFreedBytes(entries: readonly EditorHistoryEntry[], indices: Iterable<number>): number {
  const chosen = new Set<number>();
  for (const index of indices) {
    if (Number.isInteger(index) && index >= 0 && index < entries.length) chosen.add(index);
  }
  if (chosen.size === 0) return 0;
  const sizes = new Map<string, number>();
  let bytes = 0;
  chosen.forEach((index) => {
    const { sceneBytes, resources } = resourcesOf(entries[index]);
    bytes += sceneBytes;
    resources.forEach((size, key) => {
      if (!sizes.has(key)) sizes.set(key, size);
    });
  });
  if (sizes.size === 0) return bytes;
  for (let index = 0; index < entries.length; index += 1) {
    if (chosen.has(index)) continue;
    const { resources } = resourcesOf(entries[index]);
    if (resources.size === 0) continue;
    if (sizes.size <= resources.size) {
      sizes.forEach((_size, key) => {
        if (resources.has(key)) sizes.delete(key);
      });
    } else {
      resources.forEach((_size, key) => {
        sizes.delete(key);
      });
    }
    if (sizes.size === 0) return bytes;
  }
  sizes.forEach((size) => { bytes += size; });
  return bytes;
}

/**
 * From this size of the whole history on, the editor says once that the design carries a large history, with a button
 * to its steps (Discussion #2253: 52 steps of a textured vase held about 700 MB, the saved file 207 MB, and Safari
 * reloaded the page). The number of steps says little about it: a few steps that bake a mesh outweigh hundreds of moves.
 */
export const LARGE_HISTORY_BYTES = 200 * 1024 * 1024;

/**
 * What the large-history note does now: "show" when the history reached LARGE_HISTORY_BYTES and the note was not
 * shown for this design yet, "rearm" when it fell below again after it was shown (steps deleted), so it may come
 * once more if the history grows back, else "none".
 */
export function largeHistoryNotice(totalBytes: number, shown: boolean): "show" | "rearm" | "none" {
  if (totalBytes >= LARGE_HISTORY_BYTES) return shown ? "none" : "show";
  return shown ? "rearm" : "none";
}

/**
 * The second, more urgent note: from this size of the whole history on a tab is close to what the browser lets it hold,
 * and saving stops working (Facebook, RD Evans, 15.12.2026: deleting objects at that point only added steps, and the
 * design could no longer be saved). It comes once per design like the first one, and the same rules apply.
 */
export const VERY_LARGE_HISTORY_BYTES = 400 * 1024 * 1024;

/** The same decision as largeHistoryNotice, for the second note at VERY_LARGE_HISTORY_BYTES. */
export function veryLargeHistoryNotice(totalBytes: number, shown: boolean): "show" | "rearm" | "none" {
  if (totalBytes >= VERY_LARGE_HISTORY_BYTES) return shown ? "none" : "show";
  return shown ? "rearm" : "none";
}

/** A step frees at least this much to count among the largest: one mesh of some thousand triangles. */
export const LARGE_HISTORY_STEP_BYTES = 1024 * 1024;

/**
 * The states "Delete the largest steps" picks: each frees at least LARGE_HISTORY_STEP_BYTES alone. The state the
 * design stands at is never among them.
 */
export function largestHistorySteps(sizes: HistoryStepSizes, liveIndex: number, threshold = LARGE_HISTORY_STEP_BYTES): number[] {
  return sizes.own.flatMap((bytes, index) => (index !== liveIndex && bytes >= threshold ? [index] : []));
}

/**
 * The history without the states in `remove`. The state the design stands at stays (deleting it would change the
 * design), and so does one state at least; the index moves with the states taken out before it. Undo from the state
 * after a deleted one then goes straight to the one before it. Null when nothing would go.
 */
export function deleteHistoryEntries<T>(entries: readonly T[], liveIndex: number, remove: Iterable<number>): { entries: T[]; index: number; removed: number[] } | null {
  const live = Math.min(Math.max(0, Math.round(liveIndex)), Math.max(0, entries.length - 1));
  const removed = [...new Set(remove)]
    .filter((index) => Number.isInteger(index) && index >= 0 && index < entries.length && index !== live)
    .sort((a, b) => a - b);
  if (removed.length === 0) return null;
  const gone = new Set(removed);
  return {
    entries: entries.filter((_entry, index) => !gone.has(index)),
    index: live - removed.filter((index) => index < live).length,
    removed,
  };
}

/** Where a state stands after `removed` went: shifted down, or for a deleted one the nearest earlier state left. */
export function historyIndexAfterDelete(index: number, removed: readonly number[]): number {
  const gone = new Set(removed);
  let at = index;
  while (at > 0 && gone.has(at)) at -= 1;
  if (gone.has(at)) {
    // Everything from the oldest up to it went: the oldest state left.
    return 0;
  }
  return at - removed.filter((removedIndex) => removedIndex < at).length;
}

/** A size as people read it: "820 KB", "3.2 MB", with the decimal mark of the language. */
export function formatHistoryBytes(bytes: number, language = "en"): string {
  const units = ["B", "KB", "MB", "GB"];
  let value = Math.max(0, bytes);
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = unit >= 2 && value < 10 ? 1 : 0;
  let text: string;
  try {
    text = new Intl.NumberFormat(language, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value);
  } catch {
    text = value.toFixed(digits);
  }
  return `${text} ${units[unit]}`;
}
