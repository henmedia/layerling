/*
 * The sketch that is still open in a design, kept in this browser in a database of its own (#1146). A reload took it:
 * the design saves its bodies, but a sketch that is not finished is no body yet, so the image traced over and the
 * line drawn were gone after an update. The picture of a sketch can be large, which is why it is not kept in
 * localStorage. A draft the browser does not take (its storage is full) stays in this page: it comes back when its design
 * is opened again here, and the browser asks before the page is closed.
 */
import type { SketchOperation, SketchProfile } from "@/types/layerling";
import type { PlacementWorkplane } from "@/lib/placementWorkplane";
import type { SketchEditTurn } from "@/lib/sketchEditTurn";
import type { SketchAnchor } from "@/lib/sketchPlacement";

const DB_NAME = "layerling-sketch-drafts";
const DB_VERSION = 1;
const STORE = "drafts";

export type SketchDraft = {
  /** The design the sketch belongs to. */
  id: string;
  operation: SketchOperation;
  profile: SketchProfile;
  workplane: PlacementWorkplane;
  /** The body whose sketch is edited, or null for a new sketch. */
  editingId: string | null;
  revolve?: unknown;
  /** Extrusion height (in mm) entered in the sketch badge (#3200). */
  extrudeHeight?: number;
  turn: SketchEditTurn | null;
  anchor: SketchAnchor | null;
  /**
   * The edited body's own kind and plane when the sketch was switched to another kind (#655): finishing then makes a
   * new body of that kind, and a flat body switched into a revolve is not turned back (Antigravity, 04.12.2026).
   */
  switchedFrom?: { operation: SketchOperation; workplane: PlacementWorkplane } | null;
  savedAt: number;
};

/** Whether a sketch holds anything worth bringing back: a line, a point, a picture or a note. */
export function sketchHasWork(profile: SketchProfile): boolean {
  return profile.segments.length > 0 || profile.points.length > 0 || (profile.images?.length ?? 0) > 0 || (profile.notes?.length ?? 0) > 0;
}

const DB_OPEN_TIMEOUT_MS = 15_000;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("This browser keeps no local database"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error("The sketch drafts are busy in another tab"));
    }, DB_OPEN_TIMEOUT_MS);
    const finish = (done: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      done();
    };
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => {
      if (settled) {
        request.result.close();
        return;
      }
      const db = request.result;
      db.onversionchange = () => db.close();
      finish(() => resolve(db));
    };
    request.onerror = () => finish(() => reject(request.error ?? new Error("Could not open the sketch drafts")));
    request.onblocked = () => finish(() => reject(new Error("The sketch drafts are busy in another tab")));
  });
}

async function withStore<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openDatabase();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      let result: T | undefined;
      const request = work(transaction.objectStore(STORE));
      if (request) request.onsuccess = () => { result = request.result; };
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error ?? new Error("The sketch draft could not be written"));
      transaction.onabort = () => reject(transaction.error ?? new Error("The sketch draft could not be written"));
    });
  } finally {
    db.close();
  }
}

/*
 * Each write opens the database anew, and the connections need not open in the order they were asked for: the draft of a
 * sketch cancelled a moment later could be written after it had been deleted, and came back with the next reload (GP34).
 * A write is left out once a newer one of its design has been carried out, and a save also once a newer deletion was
 * asked for. A newer save only asked for drops nothing: when the page is left several come right after each other, and
 * the last may never get to it. None waits for another, for the same reason.
 */
const MAX_TRACKED_DRAFT_DESIGNS = 256;
const carriedOut = new Map<string, number>();
const newestSave = new Map<string, number>();
const newestStored = new Map<string, number>();
const newestDeletion = new Map<string, number>();
/** Deferred deletions from Finish: hidden from loadSketchDraft in this session while the committed body is in memory. */
const deferredDeleteUpTo = new Map<string, number>();
let writes = 0;
let activeDraftWrites = 0;
/** The newest drafts the browser did not take, by design, with their write sequence. */
const unstored = new Map<string, { draft: SketchDraft; seq: number }>();

/** The write sequence of the newest sketch draft save requested for this design in this session (0 when none yet). */
export function currentSketchDraftWrite(id: string): number {
  return newestSave.get(id) ?? 0;
}

/**
 * Marks a finished sketch's draft as waiting for its committed body to land in IndexedDB: kept on disk for reload
 * recovery, but hidden from `loadSketchDraft` in this session so switching designs never resurrects it over the body.
 */
export function deferSketchDraftDeletion(id: string, upTo: number): void {
  const prev = deferredDeleteUpTo.get(id);
  trackDesignWrite(deferredDeleteUpTo, id, prev === undefined ? upTo : Math.max(prev, upTo));
}

/** Whether this page alone has an unstored open sketch (of `id`, or of any design when omitted). */
export function hasUnstoredSketchDrafts(id?: string): boolean {
  return id === undefined ? unstored.size > 0 : unstored.has(id);
}

/** Whether an open sketch draft is currently being written to IndexedDB (so update reloads wait for it). */
export function hasPendingSketchDraftWrites(): boolean {
  return activeDraftWrites > 0;
}

function trackDesignWrite(map: Map<string, number>, id: string, seq: number) {
  map.delete(id);
  map.set(id, seq);
  while (map.size > MAX_TRACKED_DRAFT_DESIGNS) map.delete(map.keys().next().value!);
}

async function writeForDesign(
  id: string,
  kind: "save" | "delete",
  work: (store: IDBObjectStore) => void,
  ifNotNewerThan?: number,
): Promise<{ seq: number; wrote: boolean }> {
  if (kind === "delete" && ifNotNewerThan !== undefined && (newestSave.get(id) ?? 0) > ifNotNewerThan) {
    return { seq: writes, wrote: false };
  }
  const own = ++writes;
  if (kind === "save") {
    trackDesignWrite(newestSave, id, own);
    if (own > (deferredDeleteUpTo.get(id) ?? -1)) deferredDeleteUpTo.delete(id);
  } else {
    trackDesignWrite(newestDeletion, id, own);
    deferredDeleteUpTo.delete(id);
    unstored.delete(id);
  }
  activeDraftWrites += 1;
  let wrote = false;
  try {
    await withStore("readwrite", (store) => {
      if (
        own < (carriedOut.get(id) ?? 0)
        || (kind === "save" && own < (newestDeletion.get(id) ?? 0))
        || (kind === "delete" && ifNotNewerThan !== undefined && (newestSave.get(id) ?? 0) > ifNotNewerThan)
      ) return;
      trackDesignWrite(carriedOut, id, own);
      wrote = true;
      work(store);
    });
    return { seq: own, wrote };
  } finally {
    activeDraftWrites = Math.max(0, activeDraftWrites - 1);
  }
}

/** Keeps the open sketch of a design, in place of the one kept before. Never fails: a draft that cannot be written stays in this page. */
export async function saveSketchDraft(draft: SketchDraft): Promise<void> {
  const { id } = draft;
  const asked = writes + 1;
  try {
    const { seq, wrote } = await writeForDesign(id, "save", (store) => {
      store.put(draft);
    });
    if (wrote) {
      trackDesignWrite(newestStored, id, seq);
      if ((unstored.get(id)?.seq ?? Infinity) <= seq) unstored.delete(id);
    }
  } catch {
    if (
      asked > (newestDeletion.get(id) ?? 0)
      && asked > (newestStored.get(id) ?? 0)
      && asked >= (unstored.get(id)?.seq ?? 0)
    ) {
      unstored.set(id, { draft, seq: asked });
    }
  }
}

/** Reads a stored sketch draft from IndexedDB, or null when missing, invalid or unreadable. */
async function readStoredSketchDraft(id: string): Promise<SketchDraft | null> {
  try {
    const draft = await withStore<SketchDraft>("readonly", (store) => store.get(id) as IDBRequest<SketchDraft>);
    if (!draft || typeof draft !== "object" || draft.id !== id || !draft.profile || !Array.isArray(draft.profile.segments) || !Array.isArray(draft.profile.points)) return null;
    if (draft.operation !== "extrude" && draft.operation !== "revolve" && draft.operation !== "sweep") return null;
    return draft;
  } catch {
    return null;
  }
}

/** The open sketch kept for a design, or null. Never fails. */
export async function loadSketchDraft(id: string): Promise<SketchDraft | null> {
  const deferred = deferredDeleteUpTo.get(id);
  if (deferred !== undefined && (newestSave.get(id) ?? 0) <= deferred) return null;
  const delBefore = newestDeletion.get(id) ?? 0;
  const stored = await readStoredSketchDraft(id);
  if ((newestDeletion.get(id) ?? 0) > delBefore) return null;
  const deferredAfter = deferredDeleteUpTo.get(id);
  if (deferredAfter !== undefined && (newestSave.get(id) ?? 0) <= deferredAfter) return null;
  const here = unstored.get(id);
  if (here) {
    if (stored && stored.savedAt > here.draft.savedAt) {
      if (unstored.get(id) === here) unstored.delete(id);
      return stored;
    }
    return here.draft;
  }
  return stored;
}

export async function deleteSketchDraft(id: string, options?: { ifNotNewerThan?: number }): Promise<void> {
  try {
    await writeForDesign(id, "delete", (store) => {
      store.delete(id);
    }, options?.ifNotNewerThan);
  } catch {
    // A draft left behind comes back as a sketch the next time the design opens; it can be cancelled.
  }
}
