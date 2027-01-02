/*
 * The automatic backups of designs: the file as it was before Save wrote over it, and a state of the design every few
 * minutes while it is worked on. They are kept in a database of this browser, and when a backup folder is chosen
 * (Chrome and Edge), as .lyl files in that folder too. The rules - how many stay, the names in the folder, when the
 * notices grow louder - are in fileBackupRules.ts.
 *
 * A backup that cannot be made never stops a save: it says so and the save goes on.
 */

import {
  BACKUP_STORE_LIMIT_BYTES,
  backupsKeptFor,
  backupsToDrop,
  FILE_BACKUP_SETTINGS_STORAGE_KEY,
  folderBackupName,
  folderBackupsToRemove,
  fullBackupFolderName,
  fullBackupsToRemove,
  isFolderBackupOf,
  isFullBackupFolderName,
  newestInGroup,
  normalizeFileBackupSettings,
  type FileBackupKind,
  type FileBackupMeta,
  type FileBackupSettings,
} from "@/lib/fileBackupRules";
import { LYL_MEDIA_TYPE, LYL_THUMBNAIL_FILE } from "@/lib/lylConstants";
import { FILE_STUCK_MS, fileStuckMs, isPickerCancelled, withinTime, type LylFileHandle } from "@/lib/lylFileAccess";
import { rememberFolderBackup } from "@/lib/backupState";
import { designContentOffThread } from "@/lib/designContentOffThread";
import { createLocalId } from "@/lib/localIds";
import { loadRepairing } from "@/lib/programFileRepair";
import { sha256Hex } from "@/lib/projectAssets";

const DB_NAME = "layerling-file-backups";
const DB_VERSION = 1;
const META = "meta";
const BYTES = "bytes";
const HANDLES = "handles";
const FOLDER_KEY = "folder";

const SETTINGS_KEY = FILE_BACKUP_SETTINGS_STORAGE_KEY;
/** Fired on the window when the settings changed, so an open editor and the start page follow. */
export const FILE_BACKUP_SETTINGS_EVENT = "layerling:file-backup-settings";
/** Fired on the window when a backup was added or deleted, so an open list shows it. */
export const FILE_BACKUPS_CHANGED_EVENT = "layerling:file-backups-changed";
/** Fired on the window to open "Earlier versions" in the editor. */
export const OPEN_FILE_BACKUPS_EVENT = "layerling:open-file-backups";

// ---------------------------------------------------------------------------------------------------------------
// Settings, for the whole browser: the design's own settings travel inside its file, these do not.

export function readFileBackupSettings(): FileBackupSettings {
  try {
    return normalizeFileBackupSettings(JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? "null"));
  } catch {
    return normalizeFileBackupSettings(null);
  }
}

export function writeFileBackupSettings(settings: FileBackupSettings) {
  const normalized = normalizeFileBackupSettings(settings);
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(normalized));
  } catch {
    // Without storage the defaults stay; nothing else depends on it.
  }
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new CustomEvent(FILE_BACKUP_SETTINGS_EVENT, { detail: normalized }));
  }
  return normalized;
}

// ---------------------------------------------------------------------------------------------------------------
// The database.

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
      reject(new Error("The backups are busy in another tab"));
    }, DB_OPEN_TIMEOUT_MS);
    const finish = (done: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      done();
    };
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: "id" });
      if (!db.objectStoreNames.contains(BYTES)) db.createObjectStore(BYTES);
      if (!db.objectStoreNames.contains(HANDLES)) db.createObjectStore(HANDLES);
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
    request.onerror = () => finish(() => reject(request.error ?? new Error("Could not open the backups")));
    request.onblocked = () => finish(() => reject(new Error("The backups are busy in another tab")));
  });
}

async function transact<T>(stores: string[], mode: IDBTransactionMode, work: (transaction: IDBTransaction) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openDatabase();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const transaction = db.transaction(stores, mode);
      let result: T | undefined;
      const request = work(transaction);
      if (request) request.onsuccess = () => { result = request.result; };
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error ?? new Error("The backups could not be written"));
      transaction.onabort = () => reject(transaction.error ?? new Error("The backups could not be written"));
    });
  } finally {
    db.close();
  }
}

/** `folderChanged`: another backup folder chosen, or none; `freed`: backups deleted from browser storage. */
function changed(detail?: { folderChanged?: boolean; freed?: boolean }) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(FILE_BACKUPS_CHANGED_EVENT, detail ? { detail } : undefined));
}

/** Every backup of this browser, newest first. Never fails: without a database there are none. */
export async function listFileBackups(): Promise<FileBackupMeta[]> {
  try {
    const all = (await transact<FileBackupMeta[]>([META], "readonly", (transaction) => transaction.objectStore(META).getAll() as IDBRequest<FileBackupMeta[]>)) ?? [];
    return all.filter((entry) => typeof entry?.id === "string").sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function readFileBackupBytes(id: string): Promise<Uint8Array | null> {
  const value = await transact<Blob | Uint8Array>([BYTES], "readonly", (transaction) => transaction.objectStore(BYTES).get(id) as IDBRequest<Blob | Uint8Array>);
  if (!value) return null;
  return value instanceof Uint8Array ? value : new Uint8Array(await value.arrayBuffer());
}

/** Deletes `file:*` handles no longer referenced by any backup record, keeping `FOLDER_KEY` intact. */
function pruneOrphanedFileHandles(transaction: IDBTransaction) {
  const metaRequest = transaction.objectStore(META).getAll() as IDBRequest<FileBackupMeta[]>;
  metaRequest.onsuccess = () => {
    const referenced = new Set(
      (metaRequest.result ?? [])
        .map((entry) => entry?.groupKey)
        .filter((key): key is string => typeof key === "string" && key.startsWith("file:")),
    );
    const cursorRequest = transaction.objectStore(HANDLES).openCursor();
    cursorRequest.onsuccess = () => {
      const cursor = cursorRequest.result;
      if (!cursor) return;
      if (typeof cursor.key === "string" && cursor.key.startsWith("file:") && !referenced.has(cursor.key)) {
        cursor.delete();
      }
      cursor.continue();
    };
  };
}

export async function deleteFileBackups(ids: readonly string[]) {
  if (ids.length === 0) return;
  await transact([META, BYTES, HANDLES], "readwrite", (transaction) => {
    ids.forEach((id) => {
      transaction.objectStore(META).delete(id);
      transaction.objectStore(BYTES).delete(id);
    });
    pruneOrphanedFileHandles(transaction);
  });
  changed({ freed: true });
}

/**
 * Deletes every backup of this browser, and the files it remembered them by; the backup folder stays chosen, and the
 * copies in it stay where they are.
 */
export async function deleteAllFileBackups() {
  await transact([META, BYTES, HANDLES], "readwrite", (transaction) => {
    transaction.objectStore(META).clear();
    transaction.objectStore(BYTES).clear();
    const cursorRequest = transaction.objectStore(HANDLES).openCursor();
    cursorRequest.onsuccess = () => {
      const cursor = cursorRequest.result;
      if (!cursor) return;
      if (cursor.key !== FOLDER_KEY) cursor.delete();
      cursor.continue();
    };
  });
  changed({ freed: true });
}

/** The room all backups of this browser take, and how many there are. */
export async function fileBackupsUsage() {
  const all = await listFileBackups();
  return { count: all.length, bytes: all.reduce((sum, entry) => sum + entry.size, 0) };
}

// ---------------------------------------------------------------------------------------------------------------
// Which file a backup belongs to. A file opened again becomes a new design with a new id, so the backups of a file
// are grouped by its handle, which the browser can compare with the one the design holds now.

type ComparableHandle = LylFileHandle & { isSameEntry?: (other: unknown) => Promise<boolean> };

async function sameEntry(a: ComparableHandle, b: ComparableHandle) {
  try {
    return typeof a.isSameEntry === "function" ? await a.isSameEntry(b) : false;
  } catch {
    return false;
  }
}

async function storedHandles(): Promise<Array<{ key: string; handle: ComparableHandle }>> {
  try {
    const db = await openDatabase();
    try {
      return await new Promise((resolve, reject) => {
        const entries: Array<{ key: string; handle: ComparableHandle }> = [];
        const request = db.transaction(HANDLES, "readonly").objectStore(HANDLES).openCursor();
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) {
            resolve(entries);
            return;
          }
          if (typeof cursor.key === "string" && cursor.key.startsWith("file:")) entries.push({ key: cursor.key, handle: cursor.value as ComparableHandle });
          cursor.continue();
        };
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  } catch {
    return [];
  }
}

/**
 * The group a file's backups belong to, found by its handle. `compared` are the handles looked at: the comparing cannot
 * be done inside a transaction (it waits for the browser), so keepInBrowser asks again when another tab or another save
 * has added one since. A new group's handle is kept together with its first backup, never before it: until then nothing
 * stands for it, and clearing away the files no backup stands for would take it (pruneOrphanedFileHandles).
 */
type FileGroup = { key: string; handle: ComparableHandle | null; compared: ReadonlySet<string> };

async function groupForFile(handle: ComparableHandle | null, fileName: string | null): Promise<FileGroup> {
  const compared = new Set<string>();
  if (!handle) return { key: `name:${fileName ?? ""}`, handle: null, compared };
  for (const entry of await storedHandles()) {
    compared.add(entry.key);
    if (await sameEntry(entry.handle, handle)) return { key: entry.key, handle, compared };
  }
  // crypto.randomUUID and crypto.subtle are missing on a plain-http address in the LAN (Antigravity round 25).
  return { key: `file:${createLocalId("group")}`, handle, compared };
}

/** The group key of a file, without making one: null when this file has no backups yet. */
async function existingGroupKeyForFile(handle: ComparableHandle): Promise<string | null> {
  for (const entry of await storedHandles()) {
    if (await sameEntry(entry.handle, handle)) return entry.key;
  }
  return null;
}

export const snapshotGroupKey = (projectId: string) => `project:${projectId}`;

/**
 * The backups that belong to a design: its snapshots and the earlier versions of the file it is tied to, and of
 * any file it was saved into before, newest first.
 */
export async function fileBackupsOfDesign(projectId: string | null, fileHandle: LylFileHandle | null): Promise<FileBackupMeta[]> {
  const all = await listFileBackups();
  const groups = new Set<string>();
  if (fileHandle) {
    const key = await existingGroupKeyForFile(fileHandle as ComparableHandle);
    if (key) groups.add(key);
  }
  return all.filter((entry) => (projectId !== null && entry.projectId === projectId) || groups.has(entry.groupKey));
}

// ---------------------------------------------------------------------------------------------------------------
// Making a backup.

function base64(bytes: Uint8Array) {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(binary);
}

/** The picture in a .lyl package, as a data URL, or null for a package without one (or an old JSON design). */
export async function thumbnailOfPackage(bytes: Uint8Array): Promise<string | null> {
  try {
    const { unzipBoundedEntries } = await loadRepairing(() => import("@/lib/boundedUnzip"));
    const files = unzipBoundedEntries(bytes, {
      filter: (file) => file.name === LYL_THUMBNAIL_FILE,
      maxTotalBytes: 16 * 1024 * 1024,
    });
    const png = files[LYL_THUMBNAIL_FILE];
    return png && png.byteLength > 0 ? `data:image/png;base64,${base64(png)}` : null;
  } catch {
    return null;
  }
}

let persistAsked = false;

/**
 * Asks the browser once to keep this site's storage when space runs low; it may say no, and nothing changes then.
 * Firefox asks the user about it, so this is called only from a click about backups - never from a timer or a save.
 */
export function askToKeepBackups() {
  if (persistAsked || typeof navigator === "undefined") return;
  persistAsked = true;
  void navigator.storage?.persist?.().catch(() => undefined);
}

/** Above this a package is compared by its bytes: unpacking it on every save would hold the page up. */
const CONTENT_COMPARE_LIMIT = 16 * 1024 * 1024;

export type FolderOutcome = "none" | "written" | "noPermission" | "failed";

export type FileBackupResult = {
  /** The backup kept in the browser, or null when it was the same as the newest one or the kind is switched off. */
  backup: FileBackupMeta | null;
  folder: FolderOutcome;
};

export type FileBackupInput = {
  kind: FileBackupKind;
  bytes: Uint8Array;
  projectId: string | null;
  projectName: string;
  /** For an overwrite: the file written over. */
  fileName?: string | null;
  fileHandle?: LylFileHandle | null;
  at?: Date;
};

/**
 * Keeps a backup: in the browser, and as a copy in the backup folder when there is one the browser may still write
 * to. Nothing is kept when the bytes are empty, or they are the same as the newest backup of the same file or design.
 */
export async function addFileBackup(input: FileBackupInput): Promise<FileBackupResult> {
  const keep = backupsKeptFor(input.kind);
  if (input.bytes.byteLength === 0) return { backup: null, folder: "none" };
  const at = input.at ?? new Date();
  const fileName = input.fileName ?? null;
  const group: FileGroup = input.kind === "overwrite"
    ? await groupForFile((input.fileHandle as ComparableHandle | null | undefined) ?? null, fileName)
    : { key: snapshotGroupKey(input.projectId ?? ""), handle: null, compared: new Set() };
  const groupKey = group.key;
  // The design, not the bytes: a save writes a new picture and time even when nothing else changed.
  const hash = await sha256Hex(input.bytes.byteLength <= CONTENT_COMPARE_LIMIT ? await designContentOffThread(input.bytes) : input.bytes);
  const all = await listFileBackups();
  const newest = newestInGroup(all, groupKey, input.kind);
  if (newest && newest.hash === hash) return { backup: null, folder: "none" };
  const meta: FileBackupMeta = {
    id: createLocalId("backup"),
    kind: input.kind,
    createdAt: at.getTime(),
    projectId: input.projectId,
    projectName: input.projectName,
    fileName,
    groupKey,
    size: input.bytes.byteLength,
    hash,
    thumbnail: await thumbnailOfPackage(input.bytes),
  };
  const folderName = input.kind === "overwrite" ? (fileName ?? input.projectName) : input.projectName;
  // A package larger than half of all the room the backups have would push out nearly every other one: it goes into
  // the backup folder only, when there is one.
  if (input.bytes.byteLength > BACKUP_STORE_LIMIT_BYTES / 2) {
    return { backup: null, folder: await copyIntoBackupFolder(folderName, input.kind, input.bytes, at, keep) };
  }
  let kept: FileBackupMeta | null;
  try {
    kept = await keepInBrowser(meta, input.bytes, group);
  } catch (error) {
    // The browser would not keep it - its storage full, most often: the backup folder still gets its copy, so a full
    // disk does not take that one too. Older backups are not cleared to make room: with the disk full, the browser may
    // have lost designs whose only good state is such a backup (Issue #2411). Without the folder copy it stays failed.
    const folder = await copyIntoBackupFolder(folderName, input.kind, input.bytes, at, keep);
    if (folder === "written") return { backup: null, folder };
    throw error;
  }
  // Another tab or save kept the very same state meanwhile.
  if (!kept) return { backup: null, folder: "none" };
  changed();
  const folder = await copyIntoBackupFolder(folderName, input.kind, input.bytes, at, keep);
  return { backup: kept, folder };
}

/** How often the file of a backup is compared again because another save added a file meanwhile. */
const GROUP_TRIES = 5;

/**
 * Puts a backup into the database, or gives null when the newest one of its group is the same. What the group holds, what
 * goes and which files are known is read in the very transaction that writes: read before it, two saves at once - in two
 * tabs, or while a large design was still being read - each saw the database without the other, and left two backups where
 * one is kept, two groups for one file, or a group whose file was forgotten, so its backup was never replaced again.
 */
async function keepInBrowser(meta: FileBackupMeta, bytes: Uint8Array, firstGroup: FileGroup): Promise<FileBackupMeta | null> {
  let group = firstGroup;
  for (let attempt = 1; ; attempt += 1) {
    const record: FileBackupMeta = { ...meta, groupKey: group.key };
    let outcome: "kept" | "same" | "compareAgain" = "kept";
    await transact([META, BYTES, HANDLES], "readwrite", (transaction) => {
      const write = (all: FileBackupMeta[]) => {
        const newest = newestInGroup(all, record.groupKey, record.kind);
        if (newest && newest.hash === record.hash) {
          outcome = "same";
          return;
        }
        const drop = backupsToDrop([...all, record], record);
        transaction.objectStore(META).put(record);
        transaction.objectStore(BYTES).put(new Blob([bytes as unknown as ArrayBuffer]), record.id);
        drop.forEach((id) => {
          transaction.objectStore(META).delete(id);
          transaction.objectStore(BYTES).delete(id);
        });
        if (drop.length > 0) pruneOrphanedFileHandles(transaction);
      };
      const readAndWrite = () => {
        const metaRequest = transaction.objectStore(META).getAll() as IDBRequest<FileBackupMeta[]>;
        metaRequest.onsuccess = () => write((metaRequest.result ?? []).filter((entry) => typeof entry?.id === "string"));
      };
      if (!group.handle) {
        readAndWrite();
        return;
      }
      let known = false;
      let unseen = false;
      const cursorRequest = transaction.objectStore(HANDLES).openCursor();
      cursorRequest.onsuccess = () => {
        const cursor = cursorRequest.result;
        if (cursor) {
          if (cursor.key === group.key) known = true;
          else if (typeof cursor.key === "string" && cursor.key.startsWith("file:") && !group.compared.has(cursor.key)) unseen = true;
          cursor.continue();
          return;
        }
        if (!known && unseen && attempt < GROUP_TRIES) {
          outcome = "compareAgain";
          return;
        }
        if (!known) keepHandle(transaction, group);
        readAndWrite();
      };
    });
    if (outcome !== ("compareAgain" as typeof outcome)) return outcome === "kept" ? record : null;
    group = await groupForFile(group.handle, record.fileName);
  }
}

/** A handle that cannot be kept only means the next opening of the file starts a group of its own: the backup stays. */
function keepHandle(transaction: IDBTransaction, group: FileGroup) {
  try {
    const request = transaction.objectStore(HANDLES).put(group.handle, group.key);
    request.onerror = (event) => {
      event.preventDefault();
      event.stopPropagation();
    };
  } catch {
    // A handle the browser cannot copy.
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The backup folder (Chrome and Edge): a folder the user chose once, kept in the database. After a reload the browser
// usually asks again before a page may write there, and it asks only in answer to a click or a key - so Save asks at
// its start, and the timed snapshots write there only while the permission holds.

export type DirectoryHandle = {
  readonly name: string;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<LylFileHandle>;
  removeEntry(name: string): Promise<void>;
  keys?(): AsyncIterable<string>;
  queryPermission?(descriptor: { mode: "readwrite" }): Promise<PermissionState>;
  requestPermission?(descriptor: { mode: "readwrite" }): Promise<PermissionState>;
};

type DirectoryPickerWindow = { showDirectoryPicker?: (options: Record<string, unknown>) => Promise<DirectoryHandle> };

export function backupFolderSupported() {
  return typeof window !== "undefined" && typeof (window as DirectoryPickerWindow).showDirectoryPicker === "function";
}

async function storedFolder(): Promise<DirectoryHandle | null> {
  try {
    return (await transact<DirectoryHandle>([HANDLES], "readonly", (transaction) => transaction.objectStore(HANDLES).get(FOLDER_KEY) as IDBRequest<DirectoryHandle>)) ?? null;
  } catch {
    return null;
  }
}

export type BackupFolderState = { name: string; permission: PermissionState } | null;

/** The chosen folder and whether the page may write there now, or null without one. */
export async function backupFolderState(): Promise<BackupFolderState> {
  const folder = await storedFolder();
  if (!folder) return null;
  const permission = folder.queryPermission ? await folder.queryPermission({ mode: "readwrite" }).catch(() => "prompt" as PermissionState) : "granted";
  return { name: folder.name, permission };
}

/**
 * Asks for the right to write into the backup folder again, when the browser wants to be asked: to be called at the
 * start of a click or a key press, before anything slow. True when there is a folder and the page may write there.
 */
export async function allowBackupFolder(): Promise<boolean> {
  const folder = await storedFolder();
  if (!folder) return false;
  if (!folder.queryPermission) return true;
  try {
    if ((await folder.queryPermission({ mode: "readwrite" })) === "granted") return true;
    const granted = folder.requestPermission ? (await folder.requestPermission({ mode: "readwrite" })) === "granted" : false;
    // Allowed again here, in the settings or on a save: the start page's shield and notice follow (#2518).
    if (granted) changed();
    return granted;
  } catch {
    return false;
  }
}

/**
 * The same for a save, which must not wait for the folder: a browser question nobody sees or answers counts as no
 * answer after a while, and the save goes on without the folder (Discussion #1987). "none" without a folder.
 */
export async function allowBackupFolderForSave(): Promise<"none" | "allowed" | "noPermission"> {
  try {
    if (await withinTime(allowBackupFolder(), FILE_STUCK_MS)) return "allowed";
  } catch {
    // Never answered, or the browser would not ask.
  }
  return (await withinTime(storedFolder(), FILE_STUCK_MS).catch(() => null)) ? "noPermission" : "none";
}

/** Lets the user choose the backup folder; null when the dialog was closed. */
export async function chooseBackupFolder(): Promise<string | null> {
  const picker = (window as DirectoryPickerWindow).showDirectoryPicker;
  if (!picker) return null;
  let folder: DirectoryHandle;
  try {
    folder = await picker({ id: "layerling-backup-folder", mode: "readwrite" });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return null;
    throw error;
  }
  await transact([HANDLES], "readwrite", (transaction) => {
    transaction.objectStore(HANDLES).put(folder, FOLDER_KEY);
  });
  // A new folder holds nothing yet: the time of the last backup into the old one would say all is backed up.
  rememberFolderBackup(null);
  changed({ folderChanged: true });
  return folder.name;
}

type OpenPickerWindow = { showOpenFilePicker?: (options: Record<string, unknown>) => Promise<LylFileHandle[]> };

/**
 * "Restore backup" opens its file dialog in the backup folder, where the hourly ZIPs and the copies of the designs are
 * (Discussion #2462). Starting the dialog there needs no right of its own, so nothing is asked. "unavailable" without a
 * folder, in a browser without this dialog (Firefox, Safari) or when the dialog cannot open: the caller then shows its
 * usual file choice, as before. null when the dialog was closed without a choice.
 */
export async function pickBackupFromFolder(): Promise<File | null | "unavailable"> {
  const picker = typeof window === "undefined" ? undefined : (window as OpenPickerWindow).showOpenFilePicker;
  if (typeof picker !== "function") return "unavailable";
  const folder = await storedFolder();
  if (!folder) return "unavailable";
  try {
    const [handle] = await picker.call(window, {
      startIn: folder,
      multiple: false,
      types: [{ description: "layerling backup", accept: { "application/zip": [".zip"], [LYL_MEDIA_TYPE]: [".lyl"] } }],
    });
    return handle ? await handle.getFile() : null;
  } catch (error) {
    if (isPickerCancelled(error)) return null;
    return "unavailable";
  }
}

/** Stops copying into the folder; what is in it stays. */
export async function forgetBackupFolder() {
  await transact([HANDLES], "readwrite", (transaction) => {
    transaction.objectStore(HANDLES).delete(FOLDER_KEY);
  });
  rememberFolderBackup(null);
  changed({ folderChanged: true });
}

/** A folder that never answers (a drive or cloud that is away) counts as failed: it must not hold a save up. */
async function copyIntoBackupFolder(name: string, kind: FileBackupKind, bytes: Uint8Array, at: Date, keep: number): Promise<FolderOutcome> {
  const guard = { gaveUp: false };
  return withinTime(writeIntoBackupFolder(name, kind, bytes, at, keep, guard), fileStuckMs(bytes.byteLength)).catch((): FolderOutcome => {
    guard.gaveUp = true;
    return "failed";
  });
}

/** Set by the caller when it has given up waiting: a write that comes back late then ends without writing or pruning. */
export type GiveUp = { gaveUp: boolean };

/**
 * Writes one file into the backup folder. Creating the file makes it at once, empty: when the write then fails, the
 * empty file this call made is taken out again, so it cannot sit among the copies kept (review of #2396); a file that
 * was there before, or one that cannot be read, is never removed. Nothing empty is written, and what the file holds
 * afterwards is counted: a drive or virus scanner can drop the bytes without an error (Discussion #1987, as in
 * writeLylFile). A write the caller gave up on throws instead of writing when it comes back late.
 */
export async function writeBackupFile(folder: DirectoryHandle, fileName: string, data: Blob | Uint8Array, guard: GiveUp = { gaveUp: false }) {
  const size = data instanceof Blob ? data.size : data.byteLength;
  if (size === 0) throw new Error("An empty backup is not written");
  const existed = await folder.getFileHandle(fileName).then(() => true, (error) => !(error instanceof DOMException && error.name === "NotFoundError"));
  if (guard.gaveUp) throw new Error("The folder answered too late");
  const file = await folder.getFileHandle(fileName, { create: true });
  let badSize: number | null = null;
  try {
    if (guard.gaveUp) throw new Error("The folder answered too late");
    const writable = await file.createWritable();
    try {
      if (guard.gaveUp) throw new Error("The folder answered too late");
      await writable.write(data);
      if (guard.gaveUp) throw new Error("The folder answered too late");
      await writable.close();
    } catch (error) {
      await writable.abort().catch(() => undefined);
      throw error;
    }
    const written = await file.getFile().then((found) => found.size, () => size);
    if (written !== size) {
      badSize = written;
      throw new Error(`Wrote ${size} bytes, the file has ${written}`);
    }
  } catch (error) {
    if (!existed) {
      const left = await file.getFile().then((found) => found, () => null);
      // Empty, or cut short by the drive: a copy that is no copy must not take one of the places kept. Another tab can
      // have made its copy under the same name in the same second: that one is whole, and stays.
      if (left && (left.size === 0 || (badSize !== null && left.size === badSize && await isStartOf(left, data) && await isStill(file, left)))) {
        await folder.removeEntry(fileName).catch(() => undefined);
      }
    }
    throw error;
  }
}

/**
 * Whether a file is certainly the start of `data`, as a write of it cut short would be. One that cannot be read is not:
 * the browser refuses to read a file that was replaced after it was opened, and then it is another tab's whole copy.
 */
async function isStartOf(found: File, data: Blob | Uint8Array) {
  const ours = data instanceof Blob ? data : new Blob([data as unknown as ArrayBuffer]);
  if (found.size > ours.size) return false;
  try {
    const step = 4 * 1024 * 1024;
    for (let at = 0; at < found.size; at += step) {
      const end = Math.min(found.size, at + step);
      const [there, here] = (await Promise.all([found.slice(at, end).arrayBuffer(), ours.slice(at, end).arrayBuffer()])).map((part) => new Uint8Array(part));
      if (there.byteLength !== here.byteLength || there.some((byte, index) => byte !== here[index])) return false;
    }
  } catch {
    return false;
  }
  return true;
}

/** Whether a file is the one looked at before: comparing a large one takes a while, and another tab can write meanwhile. */
async function isStill(file: LylFileHandle, seen: File) {
  const now = await file.getFile().catch(() => null);
  return now !== null && now.size === seen.size && now.lastModified === seen.lastModified;
}

/** The names in the backup folder, which of `ours` are empty files, and each non-empty file's UTC `lastModified`. */
export async function folderNames(folder: DirectoryHandle, ours: (fileName: string) => boolean) {
  const names: string[] = [];
  const empty = new Set<string>();
  const modifiedAt = new Map<string, number>();
  if (!folder.keys) return { names, empty, modifiedAt };
  for await (const entry of folder.keys()) names.push(entry);
  for (const fileName of names.filter(ours)) {
    const file = await folder.getFileHandle(fileName).then((handle) => handle.getFile()).catch(() => null);
    // An entry that cannot be read (locked by another tab/scanner or removed mid-scan) is not a verified copy:
    // treat it like an empty file so it neither claims a kept slot nor gets deleted nor drops mtime ordering.
    if (!file) {
      empty.add(fileName);
      continue;
    }
    if (file.size === 0) empty.add(fileName);
    else if (typeof file.lastModified === "number" && Number.isFinite(file.lastModified) && file.lastModified > 0) {
      modifiedAt.set(fileName, file.lastModified);
    }
  }
  return { names, empty, modifiedAt };
}

function isPermissionError(error: unknown): boolean {
  const name = (error as { name?: unknown } | null)?.name;
  return name === "NotAllowedError" || name === "SecurityError";
}

async function writeIntoBackupFolder(name: string, kind: FileBackupKind, bytes: Uint8Array, at: Date, keep: number, guard: GiveUp = { gaveUp: false }): Promise<FolderOutcome> {
  const folder = await storedFolder();
  if (!folder) return "none";
  try {
    if (folder.queryPermission && (await folder.queryPermission({ mode: "readwrite" })) !== "granted") return "noPermission";
    const written = folderBackupName(name, at, kind);
    await writeBackupFile(folder, written, bytes, guard);
    if (guard.gaveUp) return "failed";
    // Only names this pattern made are counted and removed; anything else in the folder stays, and an empty file
    // keeps no place.
    if (folder.keys) {
      try {
        const { names, empty, modifiedAt } = await folderNames(folder, (fileName) => isFolderBackupOf(fileName, name, kind));
        for (const old of folderBackupsToRemove(names, name, kind, keep, empty, written, modifiedAt)) {
          if (guard.gaveUp) return "failed";
          await folder.removeEntry(old).catch(() => undefined);
        }
      } catch {
        // Pruning failed, but the backup itself was already written and verified.
        if (guard.gaveUp) return "failed";
      }
    }
    return "written";
  } catch (error) {
    return !guard.gaveUp && isPermissionError(error) ? "noPermission" : "failed";
  }
}

// ---------------------------------------------------------------------------------------------------------------
// All designs together, once an hour, into the same folder: one ZIP, as "Back up all" makes it, of which the last
// few stay. Only while the browser lets the page write there: a permission question is never raised from a timer.

/** True when the page may write into the backup folder right now, without asking anything. */
export async function backupFolderWritable(): Promise<boolean> {
  const state = await backupFolderState().catch(() => null);
  return Boolean(state && state.permission === "granted");
}

/** Puts a full backup into the backup folder and removes the oldest beyond the ones kept; `complete`: no custom shape is missing in it. */
export async function writeFullBackupIntoFolder(zip: Blob, at: Date = new Date(), complete = true): Promise<FolderOutcome> {
  const guard = { gaveUp: false };
  const write = async (): Promise<FolderOutcome> => {
    const folder = await storedFolder();
    if (!folder) return "none";
    try {
      if (folder.queryPermission && (await folder.queryPermission({ mode: "readwrite" })) !== "granted") return "noPermission";
      const written = fullBackupFolderName(at, complete);
      await writeBackupFile(folder, written, zip, guard);
      if (guard.gaveUp) return "failed";
      // Only names this pattern made are counted and removed; anything else in the folder stays, and an empty file
      // keeps no place.
      if (folder.keys) {
        try {
          const { names, empty, modifiedAt } = await folderNames(folder, isFullBackupFolderName);
          for (const old of fullBackupsToRemove(names, undefined, empty, written, modifiedAt)) {
            if (guard.gaveUp) return "failed";
            await folder.removeEntry(old).catch(() => undefined);
          }
        } catch {
          // Pruning failed, but the backup itself was already written and verified.
          if (guard.gaveUp) return "failed";
        }
      }
      return "written";
    } catch (error) {
      return !guard.gaveUp && isPermissionError(error) ? "noPermission" : "failed";
    }
  };
  // Many designs make a large file: the time it may take grows with it, as for a copy of one design.
  return withinTime(write(), fileStuckMs(zip.size)).catch((): FolderOutcome => {
    guard.gaveUp = true;
    return "failed";
  });
}
