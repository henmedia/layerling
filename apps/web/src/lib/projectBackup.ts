import { Zip, ZipPassThrough, unzipSync, zipSync } from "fflate";
import { unzipBoundedEntries } from "@/lib/boundedUnzip";
import { t } from "@/lib/i18n";
import {
  backupThumbnailPath,
  CUSTOM_SHAPES_BACKUP_FOLDER,
  CUSTOM_SHAPES_MANIFEST,
  DESIGN_FOLDERS_BACKUP_ROOT,
  designPlace,
  inCustomShapesFolder,
  SETTINGS_BACKUP_FILE,
  type BackupDesign,
  type BackupDesignEntry,
  type BackupEntry,
} from "@/lib/projectBackupNames";

/*
 * A backup's ZIP: packing it and reading it back. Its names, paths and rules stand in projectBackupNames.ts, which
 * needs no ZIP code, and are handed on from here: the start page takes those at once and this file when a backup
 * is made or opened.
 */
export * from "@/lib/projectBackupNames";

/** The empty folders a backup holds, as paths of names below `Folders/`. */
export function unpackBackupFolders(bytes: Uint8Array): string[][] {
  const found: string[][] = [];
  try {
    unzipSync(bytes, {
      filter: (file) => {
        if (file.name.endsWith("/") && file.name.startsWith(`${DESIGN_FOLDERS_BACKUP_ROOT}/`)) {
          const parts = file.name.split("/").filter(Boolean).slice(1);
          if (parts.length) found.push(parts);
        }
        return false;
      },
    });
  } catch {
    return [];
  }
  return found;
}

export function packBackup(entries: BackupEntry[], modified = new Date()): Uint8Array {
  const files: Record<string, [Uint8Array, { level: 0; mtime: Date }]> = {};
  for (const entry of entries) files[entry.name] = [entry.bytes, { level: 0, mtime: modified }];
  return zipSync(files);
}

/**
 * A backup written entry by entry (#887). packBackup holds every design and then the whole ZIP once
 * more in one block, so a browser with 23 large designs ran out of memory and Safari reloaded the
 * page without a word. Here each entry goes into the file as it comes, and what is written so far
 * is handed to a Blob after each one, which the browser may keep outside the page's memory; the
 * design's own bytes can go as soon as add() returns. The ZIP is the same as packBackup's: stored,
 * not compressed (a .lyl is compressed already), read back by unpackBackup.
 */
export function createBackupWriter(modified = new Date()) {
  let written: Blob = new Blob([]);
  let pending: Uint8Array[] = [];
  let failure: Error | null = null;
  const zip = new Zip((error, chunk) => {
    if (error) failure = error;
    else pending.push(chunk);
  });
  const settle = () => {
    if (failure) throw failure;
    if (!pending.length) return;
    written = new Blob([written, ...(pending as BlobPart[])]);
    pending = [];
  };
  return {
    add(name: string, bytes: Uint8Array) {
      const file = new ZipPassThrough(name);
      file.mtime = modified;
      zip.add(file);
      file.push(bytes, true);
      settle();
    },
    finish(type = "application/zip") {
      zip.end();
      settle();
      return new Blob([written], { type });
    },
  };
}

/** Maximum total expanded bytes unpacked from a backup ZIP (2 GB), well above any real backup. */
export const BACKUP_MAX_EXPANDED_BYTES = 2 * 1024 * 1024 * 1024;

export class BackupTooLargeError extends Error {
  constructor() {
    super(t("notice.backupTooLarge"));
    this.name = "BackupTooLargeError";
  }
}

/**
 * The designs inside a backup, in the order they were packed, each with the folders it was in.
 * Other files, and the custom shapes, are left out. A design elsewhere in the ZIP than under
 * `Folders/` - every backup made before there were folders - comes back at the top level.
 */
export function unpackBackup(bytes: Uint8Array, maxBytes = BACKUP_MAX_EXPANDED_BYTES): BackupDesign[] {
  const files = unzipBoundedEntries(bytes, {
    filter: (file) => /\.(lyl|skf|png)$/i.test(file.name) && !inCustomShapesFolder(file.name),
    maxTotalBytes: maxBytes,
    onTooLarge: () => new BackupTooLargeError(),
  });
  return Object.entries(files).filter(([path]) => /\.(lyl|skf)$/i.test(path)).map(([path, data]) => {
    const thumbnail = files[backupThumbnailPath(path)];
    return thumbnail?.length ? { ...designPlace(path), bytes: data, thumbnail } : { ...designPlace(path), bytes: data };
  });
}

/**
 * The designs inside a backup as unpackBackup gives them, in the same order, but only their names: nothing is
 * unpacked. A restore reads them one at a time with readBackupDesign, so beside the ZIP itself only the design at
 * hand is in memory, not every design of the backup once more.
 */
export function listBackupDesigns(bytes: Uint8Array): BackupDesignEntry[] {
  const paths: string[] = [];
  unzipSync(bytes, {
    filter: (file) => {
      if (/\.(lyl|skf)$/i.test(file.name) && !inCustomShapesFolder(file.name)) paths.push(file.name);
      return false;
    },
  });
  // A path that is in the ZIP twice is one design, as for unpackBackup.
  return [...new Set(paths)].map((path) => ({ path, ...designPlace(path) }));
}

/** One design of a backup, with the picture of its card when the backup holds one. */
export function readBackupDesign(bytes: Uint8Array, entry: BackupDesignEntry, maxBytes = BACKUP_MAX_EXPANDED_BYTES): BackupDesign {
  const thumbnailPath = backupThumbnailPath(entry.path);
  const files = unzipBoundedEntries(bytes, {
    filter: (file) => file.name === entry.path || file.name === thumbnailPath,
    maxTotalBytes: maxBytes,
    onTooLarge: () => new BackupTooLargeError(),
  });
  const data = files[entry.path];
  if (!data) throw new Error("The backup no longer holds that design");
  const thumbnail = files[thumbnailPath];
  return thumbnail?.length ? { name: entry.name, bytes: data, folder: entry.folder, thumbnail } : { name: entry.name, bytes: data, folder: entry.folder };
}

/**
 * The custom shapes inside a backup: their packages by file name, each with the checksum the backup keeps of it, and the
 * list that names them.
 */
export function unpackCustomShapes(bytes: Uint8Array, maxBytes = BACKUP_MAX_EXPANDED_BYTES): { entries: Array<BackupEntry & { checksum: number }>; manifest: unknown } {
  const checksums = new Map<string, number>();
  const files = unzipBoundedEntries(bytes, {
    filter: (file) => {
      if (!inCustomShapesFolder(file.name)) return false;
      checksums.set(file.name, file.crc32);
      return true;
    },
    maxTotalBytes: maxBytes,
    onTooLarge: () => new BackupTooLargeError(),
  });
  let manifest: unknown = null;
  const entries: Array<BackupEntry & { checksum: number }> = [];
  for (const [path, data] of Object.entries(files)) {
    const name = path.slice(CUSTOM_SHAPES_BACKUP_FOLDER.length + 1);
    if (name === CUSTOM_SHAPES_MANIFEST) {
      try {
        manifest = JSON.parse(new TextDecoder().decode(data));
      } catch {
        manifest = null;
      }
    } else if (/\.(lyl|skf)$/i.test(name) && !name.includes("/")) {
      entries.push({ name, bytes: data, checksum: checksums.get(path) ?? 0 });
    }
  }
  return { entries, manifest };
}

/** The text of the settings file a backup holds, or null for a backup without one (every backup made before it went along). */
export function unpackBackupSettingsText(bytes: Uint8Array, maxBytes = BACKUP_MAX_EXPANDED_BYTES): string | null {
  try {
    const files = unzipBoundedEntries(bytes, {
      filter: (file) => file.name === SETTINGS_BACKUP_FILE,
      maxTotalBytes: maxBytes,
      onTooLarge: () => new BackupTooLargeError(),
    });
    const data = files[SETTINGS_BACKUP_FILE];
    return data ? new TextDecoder().decode(data) : null;
  } catch (error) {
    if (error instanceof BackupTooLargeError) throw error;
    return null;
  }
}

/**
 * Ein ZIP ist nur dann eine Sicherung, wenn Entwuerfe darin liegen. similar tools
 * gibt seine OBJ ebenfalls als ZIP heraus (mit der .mtl), und die ist ein
 * Import. Gelesen werden dafuer nur die Namen, nichts wird entpackt.
 */
export function zipHoldsDesigns(bytes: Uint8Array) {
  let found = false;
  try {
    unzipSync(bytes, {
      filter: (file) => {
        if (/\.(lyl|skf)$/i.test(file.name)) found = true;
        return false;
      },
    });
  } catch {
    return false;
  }
  return found;
}
