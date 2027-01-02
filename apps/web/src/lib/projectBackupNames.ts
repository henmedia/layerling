/*
 * "Back up all designs": every design of this browser as its own .lyl file,
 * together in one ZIP. The ZIP is opened again through the start page's
 * "open" tile and brings every design back - into this browser or another.
 * The .lyl files are already compressed, so the ZIP only stores them.
 */

import { duplicateBaseName, type DuplicateNamePatterns } from "@/lib/duplicateName";
import { sliceStartSafe } from "@/lib/exportNames";
import { backupStamp } from "@/lib/fileBackupRules";

export type BackupEntry = { name: string; bytes: Uint8Array };
/**
 * A design of a backup, with the folders it was in (#496); empty at the top level. The picture of its
 * card comes along when the backup holds one; a backup made before 1.95.0 has none.
 */
export type BackupDesign = BackupEntry & { folder: string[]; thumbnail?: Uint8Array };

/**
 * The picture of a design's card lies next to its .lyl, under the same name as a .png, so a restore
 * puts it back on the card at once instead of waiting until the design is opened.
 */
export function backupThumbnailPath(designPath: string) {
  return designPath.replace(/\.(lyl|skf)$/i, "") + ".png";
}

/**
 * The designs that sit in a folder go into the ZIP under this folder, in their folders. A folder of
 * one's own may be called anything, even "Custom shapes", and still not be taken for the shapes.
 */
export const DESIGN_FOLDERS_BACKUP_ROOT = "Folders";

/**
 * The custom shapes of this browser travel in the same ZIP, in a folder of
 * their own - the same name as their folder on the server - so a restore
 * tells them apart from the designs.
 */
export const CUSTOM_SHAPES_BACKUP_FOLDER = "Custom shapes";
export const CUSTOM_SHAPES_MANIFEST = "custom-shapes.json";
export const inCustomShapesFolder = (path: string) => path.startsWith(`${CUSTOM_SHAPES_BACKUP_FOLDER}/`);

/**
 * The name of a backup made by hand: what it is, then the day and the time as in the names of the backup folder, so all
 * of them sort by time beside each other (Discussion #2992; "layerling-backup-2026-12-23-1133.zip" stood apart from
 * the hourly "layerling backup 2026-12-23 11-13-38.zip"). Each backup gets a name of its own: the save dialog of Chrome,
 * Edge and the desktop app replaces a file of the same name instead of adding (2) as a download does (Discussion #1621).
 * The time is when the backup began: a design changed while it is packed may not be in it.
 */
export function backupFileName(date: Date, prefix: string) {
  return `${prefix} ${backupStamp(date)}.zip`;
}

/**
 * All designs, by hand. "manual" keeps it apart from the hourly backup of the backup folder: only the last few of those
 * stay (fullBackupsToRemove), and a backup somebody made themselves is never one of them.
 */
export function manualBackupFileName(date: Date) {
  return `layerling backup ${backupStamp(date)} manual.zip`;
}

/**
 * The start of a backup's file name after what it holds - a folder, or the one design chosen (Discussion #1317) -
 * so several backups stay apart in the downloads: `layerling-` and the name, made safe for every system.
 */
export function backupNamePrefix(name: string) {
  const safe = name.replace(/[\\/:*?"<>|\s\u0000-\u001f]+/g, "-").replace(/^[-.]+|-+$/g, "");
  return safe ? `layerling-${sliceStartSafe(safe, 100)}` : "layerling-backup";
}

/** File names for the designs: readable, safe on every system, never twice the same. */
export function backupEntryNames(projectNames: string[], fallback = "design") {
  const used = new Set<string>();
  const nextNumber = new Map<string, number>();
  return projectNames.map((projectName) => {
    const base = safeSegment(projectName, fallback);
    let name = `${base}.lyl`;
    let key = name.toLowerCase();
    if (used.has(key)) {
      const baseKey = base.toLowerCase();
      let number = nextNumber.get(baseKey) ?? 2;
      for (;;) {
        name = `${base} (${number}).lyl`;
        key = name.toLowerCase();
        if (!used.has(key)) break;
        number += 1;
      }
      nextNumber.set(baseKey, number + 1);
    }
    used.add(key);
    return name;
  });
}

/** One part of a path in the ZIP: a name made safe, as a design's name is. */
export function safeSegment(name: string, fallback: string, kind: "design" | "folder" = "design") {
  const safe = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-");
  // Sibling folders can differ only in spacing. Collapsing it merges them on restore.
  const cleaned = (kind === "folder" ? safe : safe.replace(/\s+/g, " "))
    // Dots and spaces in front go together, and a space the cut leaves at the end too: Windows cannot unpack such a folder.
    .replace(/^[\s.]+/, "");
  return sliceStartSafe(cleaned, 120).trimEnd() || fallback;
}

function backupFolderPath(folder: readonly string[], fallback: string) {
  const parts = folder.map((part) => safeSegment(part, fallback, "folder"));
  return [DESIGN_FOLDERS_BACKUP_ROOT, ...parts].join("/") + "/";
}

/**
 * Paths in the ZIP for designs that may sit in folders: a design at the top level is a file at the
 * top as before, one in a folder lies under `Folders/` in the same folders. Never twice the same
 * path, whatever the names.
 */
export function backupEntryPaths(designs: ReadonlyArray<{ name: string; folder: readonly string[] }>, fallback = "design", folderFallback = "folder") {
  const used = new Set<string>();
  const nextNumber = new Map<string, number>();
  return designs.map((design) => {
    const directory = design.folder.length ? backupFolderPath(design.folder, folderFallback) : "";
    const base = safeSegment(design.name, fallback);
    let path = `${directory}${base}.lyl`;
    let key = path.toLowerCase();
    if (used.has(key)) {
      const baseKey = `${directory}${base}`.toLowerCase();
      let number = nextNumber.get(baseKey) ?? 2;
      for (;;) {
        path = `${directory}${base} (${number}).lyl`;
        key = path.toLowerCase();
        if (!used.has(key)) break;
        number += 1;
      }
      nextNumber.set(baseKey, number + 1);
    }
    used.add(key);
    return path;
  });
}

/**
 * A folder of one's own with no design anywhere inside it still goes into the ZIP, as an empty
 * folder under `Folders/`, so a restore brings it back too.
 */
export function backupFolderPaths(folders: ReadonlyArray<readonly string[]>, folderFallback = "folder") {
  return folders.map((folder) => backupFolderPath(folder, folderFallback));
}

/** A design's file name and the folders it was in, from its path in the ZIP. */
export function designPlace(path: string) {
  const parts = path.split("/").filter(Boolean);
  const name = parts.pop() ?? path;
  return { name, folder: parts[0] === DESIGN_FOLDERS_BACKUP_ROOT ? parts.slice(1) : [] };
}

/** A design a backup holds, by its path in the ZIP: named and placed, not unpacked yet. */
export type BackupDesignEntry = { path: string; name: string; folder: string[] };

/**
 * The settings of the browser a full backup came from (Discussion #1678): the default for new designs and the settings
 * that are the browser's, not a design's (theme, ribbon, keys, printers), as the file "Export settings" writes. It lies at
 * the top of the ZIP; a design's own settings travel in its .lyl anyway. A restore takes them over only when asked to.
 */
export const SETTINGS_BACKUP_FILE = "layerling-settings.json";

export function isBackupFileName(fileName: string) {
  return /\.zip$/i.test(fileName);
}

/**
 * Ein Entwurf aus der Sicherung ist schon da, wenn ein vorhandener Name und
 * Erstellzeit teilt: Das Wiederherstellen behaelt die Erstellzeit bei, ein
 * Duplikat aus dem Menue bekommt eine neue (#407).
 */
export function backupDesignAlreadyThere(existing: ReadonlyArray<{ name: string; createdAt: number }>, restored: { name: string; createdAt: number }) {
  return existing.some((project) => project.createdAt === restored.createdAt && project.name === restored.name);
}

/**
 * Cards bound to a server file that a restored design may have become when its name was already taken there and it
 * got a copy's. Only candidates: a copy made on the server keeps the creation time of its original as well, so the
 * caller compares what they hold before it takes one for the design.
 */
export function backupRenamedOnServer<T extends { name: string; createdAt: number; sharedProject?: unknown }>(
  existing: readonly T[],
  restored: { name: string; createdAt: number },
  patterns: DuplicateNamePatterns,
  limit = 80,
): T[] {
  const base = duplicateBaseName(restored.name, patterns);
  return existing.filter((project) => {
    if (!project.sharedProject || project.createdAt !== restored.createdAt) return false;
    if (project.name === restored.name) return false;
    const candidateBase = duplicateBaseName(project.name, patterns);
    if (candidateBase === project.name) return false;
    if (candidateBase === base) return true;
    const suffixLength = project.name.length - candidateBase.length;
    return base.length + suffixLength > limit && candidateBase.length > 0 && candidateBase === sliceStartSafe(base, Math.max(1, limit - suffixLength)).trim();
  });
}

/**
 * The copies an earlier restore of the backup added beside a design ("Keep both"). `name` is the name such a copy gets;
 * one that went to the server may carry a number or "copy" as well, where the name was taken in the folder.
 */
export function backupCopiesHere<T extends { name: string; createdAt: number; sharedProject?: unknown }>(
  existing: readonly T[],
  copy: { name: string; createdAt: number },
  patterns?: DuplicateNamePatterns,
  limit = 80,
): T[] {
  const renamed = patterns ? new Set(backupRenamedOnServer(existing, copy, patterns, limit)) : null;
  return existing.filter((project) => project.createdAt === copy.createdAt
    && (project.name === copy.name || (Boolean(project.sharedProject) && (project.name.includes(copy.name) || Boolean(renamed?.has(project))))));
}

/**
 * A design that is already here only blocks its copy from the backup while its own content is still there (forum,
 * RalphD05): after a crash the list of designs can outlive their content, the cards keep their names and shape counts
 * but open empty, and those are exactly the designs the backup has to bring back. `stored` is what the browser holds
 * for the card: null when nothing is stored, "unreadable" when it cannot be read, else its shapes. A card that is
 * empty on purpose takes the backup's shapes only when the backup has some.
 */
export function backupRefillsDesign(
  stored: { shapes: ReadonlyArray<unknown>; notes?: ReadonlyArray<unknown>; attachments?: ReadonlyArray<unknown> } | null | "unreadable",
  backupShapeCount: number,
) {
  if (backupShapeCount <= 0) return false;
  if (stored === null || stored === "unreadable") return true;
  return stored.shapes.length === 0 && (stored.notes?.length ?? 0) === 0 && (stored.attachments?.length ?? 0) === 0;
}

/** The answer for the designs of a backup that are already here with a newer version in it. */
export type BackupDiffersChoice = "replace" | "copy" | "skip";

/**
 * A design that is already here, held against its copy in the backup. What they hold decides whether they differ:
 * saving, opening and restoring move the times. Only for two that differ do the times say which was changed later -
 * `revision` of the one here, `modifiedAt` of the backup's.
 */
export function backupDifference(here: { content: string; revision: number }, backup: { content: string; modifiedAt: number }): "same" | "newerInBackup" | "newerHere" {
  if (here.content === backup.content) return "same";
  return backup.modifiedAt > here.revision ? "newerInBackup" : "newerHere";
}

/**
 * The designs whose card counts shapes while this browser holds nothing for them (#2411): a backup would keep them
 * empty. A design without shapes on its card is not one of them, as a new design may not be stored yet.
 */
export function designsWithoutStoredContent<T extends { id: string; shapes: number }>(designs: readonly T[], storedIds: Iterable<string>): T[] {
  const stored = new Set(storedIds);
  return designs.filter((design) => design.shapes > 0 && !stored.has(design.id));
}
