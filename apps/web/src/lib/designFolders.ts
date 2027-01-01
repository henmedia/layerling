import { compareNames } from "@/lib/nameOrder";
import { sliceStartSafe } from "@/lib/exportNames";
import { storeFolderNameProblem, suggestStoreFolderName, STORE_FOLDER_NAME_LIMIT, type StoreFolderProblem } from "@/lib/storeFolderName";

/**
 * Folders for the designs of this browser (#496). A folder is a name and the folder it sits in; a
 * design names the folder it is in (`folderId`), or none for the top level. Folders nest. The list
 * is kept in this browser next to the list of designs, and a backup writes the folders as folders
 * of the ZIP, so a restore brings them back.
 *
 * Deleting a folder never deletes a design: what was in it moves one level up. This file is the
 * part without a screen - reading the stored list, the names, moving, deleting, the way to a folder.
 */

export type DesignFolder = {
  id: string;
  name: string;
  /** The folder it sits in; null at the top level. */
  parentId: string | null;
  createdAt: number;
  /** When its name or its place was last changed; none since it was made. */
  changedAt?: number;
};

export const DESIGN_FOLDERS_STORAGE_KEY = "layerling.designFolders";

/** Anything with a place in a folder: a design of this browser. */
export type InFolder = { id: string; folderId?: string | null };

/**
 * The folders as they were stored, made safe: anything that is not a folder goes, an id comes once,
 * a folder whose parent is gone moves to the top level, and a loop (which no action of the program
 * makes, but a hand-edited or half-written list could hold) is cut at the folder that closes it.
 */
export function normalizeDesignFolders(raw: unknown): DesignFolder[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const folders: DesignFolder[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const candidate = entry as Partial<DesignFolder>;
    if (typeof candidate.id !== "string" || !candidate.id || seen.has(candidate.id)) continue;
    const name = typeof candidate.name === "string" ? sliceStartSafe(candidate.name.trim(), STORE_FOLDER_NAME_LIMIT).trimEnd() : "";
    if (!name) continue;
    seen.add(candidate.id);
    folders.push({
      id: candidate.id,
      name,
      parentId: typeof candidate.parentId === "string" && candidate.parentId ? candidate.parentId : null,
      createdAt: typeof candidate.createdAt === "number" && Number.isFinite(candidate.createdAt) ? candidate.createdAt : 0,
      ...(typeof candidate.changedAt === "number" && Number.isFinite(candidate.changedAt) ? { changedAt: candidate.changedAt } : {}),
    });
  }
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  for (const folder of folders) {
    if (folder.parentId && !byId.has(folder.parentId)) folder.parentId = null;
  }
  for (const folder of folders) {
    const visited = new Set<string>([folder.id]);
    for (let parent = folder.parentId; parent; parent = byId.get(parent)?.parentId ?? null) {
      if (visited.has(parent)) {
        folder.parentId = null;
        break;
      }
      visited.add(parent);
    }
  }
  return folders;
}

/**
 * The folders of two tabs together (#3049): each tab writes the whole list, and one that was busy does not know what
 * another made or renamed meanwhile. `folders` with those of `other` it lacks, each with the name and the place set
 * last, and without what was deleted; a folder left inside a deleted one moves to the top level.
 */
export function joinDesignFolders(folders: readonly DesignFolder[], other: readonly DesignFolder[], isDeleted: (id: string) => boolean): DesignFolder[] {
  const otherById = new Map(other.map((folder) => [folder.id, folder]));
  const ids = new Set(folders.map((folder) => folder.id));
  const joined = [
    ...other.filter((folder) => !ids.has(folder.id)),
    ...folders.map((folder) => {
      const twin = otherById.get(folder.id);
      return twin && (twin.changedAt ?? 0) > (folder.changedAt ?? 0) ? twin : folder;
    }),
  ];
  return normalizeDesignFolders(joined.filter((folder) => !isDeleted(folder.id)));
}

/** Notes the time on every folder whose name or place is another one than `before`. */
export function stampChangedFolders(before: readonly DesignFolder[], after: readonly DesignFolder[], now = Date.now()): DesignFolder[] {
  const known = new Map(before.map((folder) => [folder.id, folder]));
  return after.map((folder) => {
    const old = known.get(folder.id);
    if (!old || (old.name === folder.name && old.parentId === folder.parentId)) return folder;
    return { ...folder, changedAt: Math.max(now, (old.changedAt ?? 0) + 1) };
  });
}

/** The folder a design is in, or null when that folder does not exist (any more). */
export function folderOfDesign(folders: readonly DesignFolder[], folderId: string | null | undefined): string | null {
  return folderId && folders.some((folder) => folder.id === folderId) ? folderId : null;
}

/** The folders directly inside a folder (null: the top level), by name. */
export function childFolders(folders: readonly DesignFolder[], parentId: string | null): DesignFolder[] {
  return folders.filter((folder) => folder.parentId === parentId).sort((a, b) => compareNames(a.name, b.name));
}

function compareOptionalTimeDesc(aTime: number | undefined, bTime: number | undefined): number {
  const aValid = typeof aTime === "number" && Number.isFinite(aTime);
  const bValid = typeof bTime === "number" && Number.isFinite(bTime);
  if (aValid && bValid) return bTime - aTime;
  if (aValid !== bValid) return bValid ? 1 : -1;
  return 0;
}

/**
 * The order of browser folders on the start page (#3323):
 * - "name": A to Z, numbers by their size (compareNames),
 * - "created": newest folder `createdAt` first,
 * - "recent" (default): newest `updatedAt` of any design inside the folder (recursively), falling back to
 *   `changedAt ?? createdAt` for empty folders.
 * Missing timestamps or ties fall back to the folder name.
 */
export function sortDesignFolders<T extends DesignFolder>(
  folders: readonly T[],
  allFolders: readonly DesignFolder[],
  designs: readonly { folderId?: string | null; updatedAt: number }[],
  mode: string,
): T[] {
  if (mode === "name") return [...folders].sort((a, b) => compareNames(a.name, b.name));
  if (mode === "created") {
    return [...folders].sort((a, b) => compareOptionalTimeDesc(a.createdAt, b.createdAt) || compareNames(a.name, b.name));
  }
  const byId = new Map(allFolders.map((folder) => [folder.id, folder]));
  const latestDesign = new Map<string, number>();
  for (const design of designs) {
    if (!design.folderId || typeof design.updatedAt !== "number" || !Number.isFinite(design.updatedAt)) continue;
    let current = byId.get(design.folderId);
    let steps = 0;
    while (current && steps <= allFolders.length) {
      const prev = latestDesign.get(current.id);
      if (prev === undefined || design.updatedAt > prev) latestDesign.set(current.id, design.updatedAt);
      current = current.parentId ? byId.get(current.parentId) : undefined;
      steps += 1;
    }
  }
  const folderTime = (folder: DesignFolder) => latestDesign.get(folder.id) ?? folder.changedAt ?? folder.createdAt;
  return [...folders].sort((a, b) => compareOptionalTimeDesc(folderTime(a), folderTime(b)) || compareNames(a.name, b.name));
}

/**
 * The order of server folders on the start page (#3323): pinned special folders stay first,
 * "name" sorts A to Z, and "recent" / "created" both sort by `updatedAt` descending (server folders
 * carry no separate creation date). Missing `updatedAt` or ties fall back to the folder name.
 */
export function sortSharedFolders<T extends { name: string; updatedAt?: number }>(
  folders: readonly T[],
  mode: string,
  pinRank?: (folder: T) => number,
): T[] {
  return [...folders].sort((a, b) => {
    if (pinRank) {
      const rankDiff = pinRank(a) - pinRank(b);
      if (rankDiff !== 0) return rankDiff;
    }
    if (mode === "name") return compareNames(a.name, b.name);
    return compareOptionalTimeDesc(a.updatedAt, b.updatedAt) || compareNames(a.name, b.name);
  });
}

/** The way from the top level down to a folder, the folder itself last. Empty for the top level. */
export function folderTrail(folders: readonly DesignFolder[], folderId: string | null): DesignFolder[] {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const trail: DesignFolder[] = [];
  for (let current = folderId ? byId.get(folderId) : undefined; current; current = current.parentId ? byId.get(current.parentId) : undefined) {
    trail.unshift(current);
    if (trail.length > folders.length) break;
  }
  return trail;
}

/** A folder and every folder somewhere inside it. */
export function folderAndDescendants(folders: readonly DesignFolder[], folderId: string): Set<string> {
  const found = new Set<string>([folderId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const folder of folders) {
      if (folder.parentId && found.has(folder.parentId) && !found.has(folder.id)) {
        found.add(folder.id);
        grew = true;
      }
    }
  }
  return found;
}

/** How many designs and folders lie directly in a folder. */
export function folderContents(folders: readonly DesignFolder[], designs: readonly InFolder[], folderId: string) {
  return {
    designs: designs.filter((design) => design.folderId === folderId).length,
    folders: folders.filter((folder) => folder.parentId === folderId).length,
  };
}

/** The names already taken next to a folder - one being renamed keeps its own name free. */
export function siblingFolderNames(folders: readonly DesignFolder[], parentId: string | null, exceptId?: string) {
  return folders.filter((folder) => folder.parentId === parentId && folder.id !== exceptId).map((folder) => folder.name);
}

/**
 * Why a name will not do, or null. The same rules as the folders on the server, so a folder of this
 * browser can become a folder there, and a folder of a backup ZIP, without a change.
 */
export function designFolderNameProblem(folders: readonly DesignFolder[], name: string, parentId: string | null, exceptId?: string): StoreFolderProblem | null {
  return storeFolderNameProblem(name, siblingFolderNames(folders, parentId, exceptId));
}

export function suggestDesignFolderName(folders: readonly DesignFolder[], base: string, parentId: string | null) {
  return suggestStoreFolderName(base, siblingFolderNames(folders, parentId));
}

export function createDesignFolder(folders: readonly DesignFolder[], name: string, parentId: string | null, id: string, now: number): DesignFolder[] {
  return [...folders, { id, name: sliceStartSafe(name.trim(), STORE_FOLDER_NAME_LIMIT).trimEnd(), parentId: folderOfDesign(folders, parentId), createdAt: now }];
}

export function renameDesignFolder(folders: readonly DesignFolder[], folderId: string, name: string): DesignFolder[] {
  const trimmed = sliceStartSafe(name.trim(), STORE_FOLDER_NAME_LIMIT).trimEnd();
  if (!trimmed) return [...folders];
  return folders.map((folder) => (folder.id === folderId ? { ...folder, name: trimmed } : folder));
}

/**
 * Moves a folder into another one (null: to the top level). A folder cannot go into itself or into
 * a folder inside it; a name that is taken where it lands gets a number, as a new folder would.
 * Returns the list unchanged when the move is not possible.
 */
export function moveDesignFolder(folders: readonly DesignFolder[], folderId: string, targetId: string | null): DesignFolder[] {
  const folder = folders.find((entry) => entry.id === folderId);
  if (!folder) return [...folders];
  const target = folderOfDesign(folders, targetId);
  if (target === folder.parentId) return [...folders];
  if (target && folderAndDescendants(folders, folderId).has(target)) return [...folders];
  const name = suggestStoreFolderName(folder.name, siblingFolderNames(folders, target, folderId));
  return folders.map((entry) => (entry.id === folderId ? { ...entry, parentId: target, name } : entry));
}

/** Puts designs into a folder (null: the top level). */
export function moveDesignsToFolder<T extends InFolder>(designs: readonly T[], ids: readonly string[], folderId: string | null): T[] {
  const moving = new Set(ids);
  return designs.map((design) => (moving.has(design.id) ? { ...design, folderId } : design));
}

/**
 * Deletes a folder and nothing else: its designs and its folders move to the folder it was in. A
 * folder that meets one of the same name there gets a number.
 */
export function deleteDesignFolder<T extends InFolder>(folders: readonly DesignFolder[], designs: readonly T[], folderId: string): { folders: DesignFolder[]; designs: T[] } {
  const folder = folders.find((entry) => entry.id === folderId);
  if (!folder) return { folders: [...folders], designs: [...designs] };
  const parent = folder.parentId;
  let remaining = folders.filter((entry) => entry.id !== folderId);
  for (const child of folders.filter((entry) => entry.parentId === folderId)) {
    const name = suggestStoreFolderName(child.name, siblingFolderNames(remaining, parent, child.id));
    remaining = remaining.map((entry) => (entry.id === child.id ? { ...entry, parentId: parent, name } : entry));
  }
  return {
    folders: remaining,
    designs: designs.map((design) => (design.folderId === folderId ? { ...design, folderId: parent } : design)),
  };
}

/**
 * The folder at the end of a path of names, made where it is missing - for a backup that comes
 * back. An empty path is the top level (null).
 */
export function ensureFolderPath(
  folders: readonly DesignFolder[],
  names: readonly string[],
  makeId: () => string,
  now: number,
): { folders: DesignFolder[]; folderId: string | null } {
  let list = [...folders];
  let parent: string | null = null;
  for (const raw of names) {
    const name = sliceStartSafe(raw.trim(), STORE_FOLDER_NAME_LIMIT).trimEnd();
    if (!name) continue;
    const existing = list.find((folder) => folder.parentId === parent && folder.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      parent = existing.id;
      continue;
    }
    const id = makeId();
    list = [...list, { id, name, parentId: parent, createdAt: now }];
    parent = id;
  }
  return { folders: list, folderId: parent };
}

/** The names of the folders on the way to a folder, for a backup ZIP. */
export function folderPathNames(folders: readonly DesignFolder[], folderId: string | null | undefined): string[] {
  return folderTrail(folders, folderId ?? null).map((folder) => folder.name);
}

/**
 * The names of the folders on the way to a folder, starting at `rootId` (null: at the top level), for designs that go
 * onto the server with their folders (Discussion #1572): "Put all on the server" takes the whole way, a folder put on
 * the server starts at itself, so it becomes a folder there. Empty for a folder that is not inside `rootId`.
 */
export function folderPathFrom(folders: readonly DesignFolder[], folderId: string | null | undefined, rootId: string | null): string[] {
  const trail = folderTrail(folders, folderId ?? null);
  if (!rootId) return trail.map((folder) => folder.name);
  const start = trail.findIndex((folder) => folder.id === rootId);
  return start < 0 ? [] : trail.slice(start).map((folder) => folder.name);
}

/**
 * The folders of `scope` that are left empty once their designs went onto the server (Discussion #1572): those with no
 * design of `staying` anywhere inside them. A folder with a design that could not go stays, and the folders on the way
 * to it; one outside `scope` is never counted. So does a folder with one inside it that is not of `scope`: that one was
 * made or moved there meanwhile (#3049).
 */
export function foldersEmptiedByMove(folders: readonly DesignFolder[], staying: readonly InFolder[], scope: ReadonlySet<string>): Set<string> {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const holding = new Set<string>();
  const places = [...staying.map((design) => design.folderId), ...folders.filter((folder) => !scope.has(folder.id)).map((folder) => folder.parentId)];
  for (const place of places) {
    let current = place ? byId.get(place) : undefined;
    let steps = 0;
    while (current && !holding.has(current.id) && steps <= folders.length) {
      holding.add(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
      steps += 1;
    }
  }
  return new Set(folders.filter((folder) => scope.has(folder.id) && !holding.has(folder.id)).map((folder) => folder.id));
}
