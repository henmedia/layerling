import { sliceStartSafe } from "@/lib/exportNames";

/**
 * The rules for a folder name inside the server store.
 *
 * They exist twice on purpose: `store.php` (and the Node route beside it)
 * enforces them, because a browser can send anything, and the dialog checks
 * the same names while they are typed, so nobody learns from a failed request
 * that a slash is not allowed. Keep the two in step - `folder_name_ok` in
 * `apps/web/public/store.php` is the original.
 */

/** What a name may not contain, on any of the systems this can run on. */
export const STORE_FOLDER_UNSAFE = "<>:\"|?*/\\";

/**
 * Bare Windows device names (also with trailing dots or spaces): refused on every
 * system when making or renaming a folder so a store can move between them.
 */
const WINDOWS_DEVICE_FOLDER_NAME = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])[. ]*$/i;

export const STORE_FOLDER_NAME_LIMIT = 80;

export type StoreFolderProblem = "empty" | "start" | "chars" | "reserved" | "taken";

export function storeFolderNameProblem(name: string, existing: readonly string[]): StoreFolderProblem | null {
  const trimmed = name.trim();
  if (!trimmed || trimmed === "." || trimmed === "..") return "empty";
  if (trimmed.startsWith(".")) return "start";
  if (trimmed.length > STORE_FOLDER_NAME_LIMIT) return "chars";
  if ([...trimmed].some((character) => STORE_FOLDER_UNSAFE.includes(character) || character.charCodeAt(0) < 32)) return "chars";
  if (WINDOWS_DEVICE_FOLDER_NAME.test(trimmed)) return "reserved";
  if (existing.some((folder) => folder.toLowerCase() === trimmed.toLowerCase())) return "taken";
  return null;
}

/**
 * The name a new folder gets on the server. Windows knows no name with dots or blanks at the end: one that Node makes
 * all the same can neither be opened nor deleted in the Explorer. The names themselves stay allowed: a backup or a
 * folder of this browser called "Parts." goes to the server as before. `folder_name_on_disk` in store.php is the same.
 */
export function storeFolderNameOnDisk(name: string, windows: boolean) {
  return windows ? name.replace(/[. ]+$/, "") : name;
}

/**
 * A free name, so the dialog opens on something that can simply be confirmed. A name near the length limit is
 * shortened before its number: a number past the limit would be cut off again when the folders are read back.
 */
export function suggestStoreFolderName(base: string, existing: readonly string[]) {
  const taken = new Set(existing.map((folder) => folder.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  // One of these numbers is free: there are more of them than there are names taken.
  for (let index = 2; index <= taken.size + 2; index += 1) {
    const suffix = ` ${index}`;
    const candidate = `${sliceStartSafe(base, STORE_FOLDER_NAME_LIMIT - suffix.length).trimEnd()}${suffix}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return base;
}

export const STORE_CUSTOM_SHAPES_FOLDER = "Custom shapes";

export type StoreFolderMoveProblem = "root" | "shapes" | "self" | "same";

export type StoreFolderMoveTarget = {
  path: string;
  name: string;
  depth: number;
  current: boolean;
};

function normalizeStorePath(raw: string) {
  return raw.replace(/\\/g, "/").trim().replace(/^\/+|\/+$/g, "");
}

function parentOfStorePath(normalized: string) {
  const slash = normalized.lastIndexOf("/");
  return slash === -1 ? "" : normalized.slice(0, slash);
}

/**
 * Whether moving a server folder into `targetPath` is allowed.
 *
 * The store root and the top-level custom shapes folder stay where they are;
 * a folder cannot move into itself, into one of its own subfolders, or into
 * the folder that already holds it.
 */
export function storeFolderMoveProblem(sourcePath: string, targetPath: string): StoreFolderMoveProblem | null {
  const source = normalizeStorePath(sourcePath);
  const target = normalizeStorePath(targetPath);
  if (!source) return "root";
  if (source === STORE_CUSTOM_SHAPES_FOLDER) return "shapes";
  if (target === source || target.startsWith(`${source}/`)) return "self";
  if (target === parentOfStorePath(source)) return "same";
  return null;
}

/**
 * Every folder a server folder can be moved into (plus its current parent,
 * marked `current`, so the list shows where it sits): the store root first,
 * then every folder in `allFolders` except the folder itself and its own
 * subfolders.
 */
export function storeFolderMoveTargets(sourcePath: string, allFolders: readonly string[]): StoreFolderMoveTarget[] {
  const source = normalizeStorePath(sourcePath);
  const sourceParent = parentOfStorePath(source);
  const targets: StoreFolderMoveTarget[] = [
    { path: "", name: "", depth: 0, current: sourceParent === "" },
  ];
  for (const raw of allFolders) {
    const candidate = normalizeStorePath(raw);
    if (!candidate) continue;
    if (candidate === source || candidate.startsWith(`${source}/`)) continue;
    const parts = candidate.split("/");
    targets.push({
      path: candidate,
      name: parts[parts.length - 1],
      depth: parts.length,
      current: candidate === sourceParent,
    });
  }
  return targets;
}
