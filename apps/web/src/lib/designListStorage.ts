/**
 * The list of designs on the start page lives in localStorage, which holds only a few megabytes. A card picture
 * kept as a data URL in that list is tens of kilobytes, so a browser with many designs filled it up, and the old
 * way round a full storage - take the list out, then write it again - lost the whole list when the second write
 * failed too (#656). The pictures now live in IndexedDB (designThumbnailStore), and the list is never taken out
 * before the new one is in.
 */

type ListedProject = { id: string; thumbnailUrl?: string | null };

/** A picture written into the page itself rather than fetched from an address. */
export function isInlineThumbnail(url: string | null | undefined): url is string {
  return typeof url === "string" && url.startsWith("data:");
}

/** The list as it goes into localStorage: the same cards, without the pictures that live in IndexedDB. */
export function projectListForLocalStorage<T extends ListedProject>(projects: T[]): T[] {
  return projects.map((project) => (isInlineThumbnail(project.thumbnailUrl) ? { ...project, thumbnailUrl: null } : project));
}

/**
 * Whether two project lists differ in any field, without serializing inline data-URL thumbnails
 * into JSON on every list save. Matches `JSON.stringify(a) !== JSON.stringify(b)`.
 */
export function projectListsDiffer<T extends ListedProject>(a: readonly T[], b: readonly T[]): boolean {
  if (a.length !== b.length) return true;
  for (let index = 0; index < a.length; index += 1) {
    const left = a[index];
    const right = b[index];
    if (left === right) continue;
    if (left.thumbnailUrl !== right.thumbnailUrl) return true;
    const leftLite = isInlineThumbnail(left.thumbnailUrl) ? { ...left, thumbnailUrl: null } : left;
    const rightLite = isInlineThumbnail(right.thumbnailUrl) ? { ...right, thumbnailUrl: null } : right;
    if (JSON.stringify(leftLite) !== JSON.stringify(rightLite)) return true;
  }
  return false;
}

/** Gives each card without a picture the one kept for it, if there is one. Unchanged cards stay the same object. */
export function withStoredThumbnails<T extends ListedProject>(projects: T[], thumbnails: ReadonlyMap<string, string>): T[] {
  let changed = false;
  const next = projects.map((project) => {
    if (project.thumbnailUrl) return project;
    const stored = thumbnails.get(project.id);
    if (!stored) return project;
    changed = true;
    return { ...project, thumbnailUrl: stored };
  });
  return changed ? next : projects;
}

/** Backup of a damaged `layerling.projects` text kept once so it is never silently lost. */
export const DAMAGED_PROJECTS_STORAGE_KEY = "layerling.projects.damaged";

/** Whether a stored `layerling.projects` string is damaged rather than an empty or readable list. */
export function isDamagedProjectListJson(raw: string): boolean {
  if (!raw.trim()) return false;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return true;
    return parsed.length > 0 && validStoredProjectEntries(parsed).length === 0;
  } catch {
    return true;
  }
}

/**
 * Checks whether `key` currently holds a damaged or unreadable design list.
 * When damaged, keeps the raw text once under `backupKey` (one key, never growing or overwritten).
 */
export function inspectProjectListStorage(
  storage: (Pick<Storage, "setItem"> & Partial<Pick<Storage, "getItem">>) | null | undefined,
  key: string,
  backupKey = DAMAGED_PROJECTS_STORAGE_KEY,
): "ok" | "damaged" | "unreadable" {
  if (!storage) return "unreadable";
  if (typeof storage.getItem !== "function") return "ok";
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return "unreadable";
  }
  if (raw === null || !isDamagedProjectListJson(raw)) return "ok";
  try {
    if (storage.getItem(backupKey) === null) {
      storage.setItem(backupKey, raw);
    }
  } catch {
    // Full or restricted storage must not throw while preserving the raw text.
  }
  return "damaged";
}

/**
 * Writes the list, or reports that it could not. The old list stays where it is when the new one does not fit:
 * removing it first frees nothing a replacing write would not free anyway, and left nothing at all when the
 * write failed after it. A damaged or unreadable stored list is never overwritten with `"[]"`.
 */
export function writeProjectList(
  storage: (Pick<Storage, "setItem"> & Partial<Pick<Storage, "getItem">>) | null | undefined,
  key: string,
  serialized: string,
): boolean {
  if (!storage) return false;
  const state = inspectProjectListStorage(storage, key);
  if (state === "unreadable") return false;
  if (state === "damaged" && serialized === "[]") return false;
  try {
    storage.setItem(key, serialized);
    return true;
  } catch {
    return false;
  }
}

type RecoveryCandidate = { id: string; name: string; createdAt: number; revision: number };

/**
 * Which lost designs get a card again. A backup brought back after the list was lost gives the same designs new
 * ids, so the same design can be there twice: one with a card and one without, or two without. A design counts as
 * the same when name and creation time match (as a restore decides it, #407); it comes back once, the newest.
 */
export function designsToRecover<T extends RecoveryCandidate>(listed: ReadonlyArray<{ name: string; createdAt: number }>, candidates: readonly T[]): T[] {
  const sameDesign = (design: { name: string; createdAt: number }) => `${design.createdAt}\u0000${design.name}`;
  const taken = new Set(listed.map(sameDesign));
  const newest = new Map<string, T>();
  for (const candidate of candidates) {
    const key = sameDesign(candidate);
    if (taken.has(key)) continue;
    const kept = newest.get(key);
    if (!kept || candidate.revision > kept.revision) newest.set(key, candidate);
  }
  return [...newest.values()];
}

/**
 * Set once the lost designs have been looked for in this browser. One look is enough; looking at every start brought
 * back the old copy a restore had left behind each time the restored one was deleted (#656). Not the key of the first
 * look ("layerling.lostDesignsRecovered"): until now one tab could still take another tab's design out of the list
 * (#3049), so every browser looks once more.
 */
export const LOST_DESIGNS_RECOVERED_KEY = "layerling.lostDesignsLookedFor";

/**
 * Set at start when localStorage holds no design list yet and lost-design recovery is still due, so an interruption
 * (a new design created before the scan finishes, a reload, or a second tab) still restores sidecars until recovery
 * has written them and persisted the recovered cards.
 */
export const LOST_DESIGNS_SIDECARS_DUE_KEY = "layerling.lostDesignsSidecarsDue";

/** The hidden copies of a design that is being deleted: same name and creation time, as designsToRecover counts them. */
export function hiddenCopiesOf(design: { name: string; createdAt: number }, candidates: ReadonlyArray<RecoveryCandidate>): string[] {
  return candidates.filter((candidate) => candidate.name === design.name && candidate.createdAt === design.createdAt).map((candidate) => candidate.id);
}

/** The designs whose shapes are still in IndexedDB although no card points to them any more. */
export function orphanedProjectIds(listedIds: Iterable<string>, storedIds: Iterable<string>): string[] {
  const listed = new Set(listedIds);
  return [...new Set(storedIds)].filter((id) => !listed.has(id));
}

/**
 * Filters a parsed `layerling.projects` JSON value to valid object entries with string `id` and `name`.
 * Guards against non-array values or individual `null`/primitive elements throwing and hiding every design.
 */
export function validStoredProjectEntries<T extends { id?: unknown; name?: unknown }>(parsed: unknown): T[] {
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (entry): entry is T =>
      Boolean(entry) && typeof entry === "object" && !Array.isArray(entry) && typeof (entry as { id?: unknown }).id === "string" && typeof (entry as { name?: unknown }).name === "string",
  );
}

/**
 * With several tabs open, each writes the whole list, and a tab that was busy still knows the list from before: what
 * it reads from localStorage is old as well until it has caught up. So a card that is missing from a list was not
 * deleted; a design that was deleted has a mark of its own (#3049). One key per design: a shared list of marks would
 * be overwritten in the same way. Folders are marked with the same keys, their ids are of another kind.
 */
export const DELETED_DESIGN_PREFIX = "layerling.deletedDesign.";
/** A tab that has not heard of a deletion for this long is not open any more. */
const DELETED_DESIGN_KEPT_MS = 180 * 24 * 60 * 60 * 1000;

/** Marks designs as deleted for every tab. Returns those the browser had no room for. */
export function markDesignsDeleted(ids: Iterable<string>, storage?: Pick<Storage, "setItem">, now = Date.now()): string[] {
  return [...ids].filter((id) => {
    try {
      // Reached in here: a browser that blocks the storage throws at the mere mention of it.
      (storage ?? window.localStorage).setItem(DELETED_DESIGN_PREFIX + id, String(now));
      return false;
    } catch {
      return true;
    }
  });
}

export function isDesignMarkedDeleted(id: string, storage?: Pick<Storage, "getItem">): boolean {
  try {
    return (storage ?? window.localStorage).getItem(DELETED_DESIGN_PREFIX + id) !== null;
  } catch {
    return false;
  }
}

/**
 * All design (and folder) ids currently marked deleted in `storage`, read in a single pass over its keys.
 * Matches `isDesignMarkedDeleted(id, storage)` for every id without querying storage per design.
 */
export function readDeletedDesignMarks(storage?: Pick<Storage, "length" | "key">): Set<string> {
  const marked = new Set<string>();
  try {
    const store = storage ?? window.localStorage;
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index);
      if (key?.startsWith(DELETED_DESIGN_PREFIX)) marked.add(key.slice(DELETED_DESIGN_PREFIX.length));
    }
  } catch {
    // Without storage, no design is marked deleted (same as isDesignMarkedDeleted).
  }
  return marked;
}

/** Takes away the marks no open tab can still need. */
export function pruneDeletedDesignMarks(now = Date.now()) {
  try {
    const storage = window.localStorage;
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));
    for (const key of keys) {
      if (key?.startsWith(DELETED_DESIGN_PREFIX) && !(now - Number(storage.getItem(key)) < DELETED_DESIGN_KEPT_MS)) storage.removeItem(key);
    }
  } catch {
    // They stay until the next start.
  }
}

/** `cardAt`: when the name or the folder was last changed. `updatedAt` does not say so, opening a design sets it too. */
type DesignCard = {
  id: string; name: string; folderId?: string | null; cardAt?: number; revision?: number; updatedAt?: number;
  thumbnailUrl?: string | null; thumbnailVersion?: number;
  sharedProject?: { fileName: string; revision: string; path?: string };
  /**
   * When the design was last tied to a server file, to another state of it, or to none; its revision does not say so.
   * A list always names it (0: never), so one without it comes from a tab that still runs an older layerling.
   */
  sharedAt?: number;
};

/** What of a card belongs to the state of its bodies, and goes with the revision of that state. */
const CONTENT_FIELDS = ["revision", "shapes", "workspace", "snapGrid", "placementElevation", "placementWorkplane", "sketchPlacementWorkplane"] as const;

/** The design with the state of its bodies as the `other` tab has it, where that is a newer one. */
function withNewerContent<T extends DesignCard>(design: T, other: T): T {
  if ((other.revision ?? 0) <= (design.revision ?? 0)) return design;
  const content = Object.fromEntries(CONTENT_FIELDS.flatMap((field) => {
    const value = (other as Record<string, unknown>)[field];
    return value === undefined || value === null ? [] : [[field, value]];
  }));
  const pictured = Boolean(other.thumbnailUrl) && (!design.thumbnailUrl || (other.thumbnailVersion ?? 0) > (design.thumbnailVersion ?? 0));
  return {
    ...design,
    ...content,
    ...(pictured ? { thumbnailUrl: other.thumbnailUrl, thumbnailVersion: other.thumbnailVersion } : {}),
    updatedAt: Math.max(design.updatedAt ?? 0, other.updatedAt ?? 0),
  };
}

const fileOf = ({ sharedProject: tied }: Pick<DesignCard, "sharedProject">) => (tied ? JSON.stringify([tied.path ?? "", tied.fileName, tied.revision]) : "");

/**
 * When the name and the folder were set last. They go with the server file, so tying a design to one or taking it off the
 * server sets them as well: a name from before that is an older one.
 */
const cardTime = (design: Pick<DesignCard, "cardAt" | "sharedAt">) => Math.max(design.cardAt ?? 0, design.sharedAt ?? 0);

/** The design with the server file as the `other` tab has it, where it was tied later there. The name and the folder go with the file. */
function withNewerFile<T extends DesignCard>(design: T, other: T, now = Date.now()): T {
  if (!other.sharedAt) return design;
  // From a tab with an older layerling: taken as it is, and as changed now where it is another file or state.
  // Its name is compared here, by its own time: with the time it gets, an old name would count as set just as late.
  if (design.sharedAt === undefined) return { ...withNewerCard(design, other), sharedAt: fileOf(design) === fileOf(other) ? other.sharedAt : Math.max(now, other.sharedAt + 1) };
  if (other.sharedAt <= design.sharedAt) return design;
  // Taken off the server there, and named or moved here since: only the file goes.
  if (!other.sharedProject && !design.sharedProject && cardTime(design) > cardTime(other)) return { ...design, sharedAt: other.sharedAt };
  return { ...design, sharedProject: other.sharedProject, sharedAt: other.sharedAt, name: other.name, folderId: other.folderId, cardAt: other.cardAt };
}

/**
 * A design as two tabs know it: `design`, with what the `other` has newer. The bodies' state, the server file, and the
 * name with the folder each have their own time, as each is changed without the others.
 */
export function withNewerState<T extends DesignCard>(design: T, other: T | undefined): T {
  return other ? withNewerCard(withNewerFile(withNewerContent(design, other), other), other) : design;
}

/** Notes the time on every design tied to another server file, to another state of it or to none than `before`. */
export function stampChangedFiles<T extends DesignCard>(before: readonly T[], after: readonly T[], now = Date.now()): T[] {
  const known = new Map(before.map((design) => [design.id, design]));
  return after.map((design) => {
    const old = known.get(design.id);
    if (!old || old === design || fileOf(old) === fileOf(design)) return design;
    return { ...design, sharedAt: Math.max(now, (old.sharedAt ?? 0) + 1) };
  });
}

/** A design of this tab as it goes into the list, with what the `stored` one has newer. */
export function mergedForStorage<T extends DesignCard>(design: T, stored: T | undefined): T {
  if (!stored) return design;
  const merged = withNewerState({ ...design, sharedAt: design.sharedAt ?? 0 }, stored);
  // Which of the two was tied last is not known: one that is tied stays so.
  const untold = stored.sharedAt === undefined || stored.sharedAt === (design.sharedAt ?? 0);
  return untold && !merged.sharedProject && stored.sharedProject && (stored.revision ?? 0) > (design.revision ?? 0)
    ? { ...merged, sharedProject: stored.sharedProject }
    : merged;
}

/**
 * The design with the name and the folder that were set last, here or in the `other` tab. Not for one with a file on
 * the server: its name goes with the file's name and revision, and never alone.
 */
export function withNewerCard<T extends DesignCard>(design: T, other: T | undefined): T {
  if (!other || design.sharedProject || other.sharedProject || cardTime(other) <= cardTime(design)) return design;
  return { ...design, name: other.name, folderId: other.folderId, cardAt: other.cardAt };
}

/** Notes the time on every card whose name or folder is another one than `before`. */
export function stampChangedCards<T extends DesignCard>(before: readonly T[], after: readonly T[], now = Date.now()): T[] {
  const known = new Map(before.map((design) => [design.id, design]));
  return after.map((design) => {
    const old = known.get(design.id);
    if (!old || (old.name === design.name && (old.folderId ?? null) === (design.folderId ?? null))) return design;
    return { ...design, cardAt: Math.max(now, cardTime(old) + 1) };
  });
}

/**
 * Whether a list says the same as the stored one, the times of the last changes aside. A tab still running an older
 * layerling writes the list back without them, and putting them in again would have the two write forever.
 */
export function sameListBesidesTimes(stored: string | null, serialized: string): boolean {
  if (stored === null || stored === serialized) return stored === serialized;
  // Inside a name every quotation mark is escaped, so only the fields themselves match.
  const plain = (list: string) => list.replace(/,"(?:cardAt|changedAt|sharedAt)":[\d.e+]+/g, "");
  return plain(stored) === plain(serialized);
}

/**
 * The list another tab wrote, together with what this tab knows: `listed` as it is, without what was deleted, and
 * before it the designs of `known` it does not have. Those were left out by a tab that had not heard of them.
 */
export function joinDesignLists<T extends DesignCard>(listed: readonly T[], known: readonly T[], isDeleted: (id: string) => boolean): T[] {
  const knownById = new Map(known.map((design) => [design.id, design]));
  const listedIds = new Set(listed.map((design) => design.id));
  return [
    ...known.filter((design) => !listedIds.has(design.id) && !isDeleted(design.id)),
    ...listed.filter((design) => !isDeleted(design.id)).map((design) => withNewerState(design, knownById.get(design.id))),
  ];
}

/** `designs` with those of `stored` it does not have before them; the same list when there are none. */
export function withDesignsOfOtherTabs<T extends { id: string }>(designs: T[], stored: readonly T[]): T[] {
  const ids = new Set(designs.map((design) => design.id));
  const others = stored.filter((design) => !ids.has(design.id));
  return others.length ? [...others, ...designs] : designs;
}
