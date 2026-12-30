import { sliceStartSafe } from "@/lib/exportNames";
import { createLocalId } from "@/lib/localIds";
import { crc32 } from "@/lib/crc32";
import { CUSTOM_SHAPE_FOLDER_DEPTH, FOLDER_PATH_SEPARATOR, folderAncestry, folderDescendantIds } from "@/lib/customShapeFolders";
import { storeFolderNameProblem } from "@/lib/storeFolderName";
import { loadRepairing } from "@/lib/programFileRepair";
import { backupEntryNames, backupFileName, CUSTOM_SHAPES_BACKUP_FOLDER, CUSTOM_SHAPES_MANIFEST, type BackupEntry } from "@/lib/projectBackupNames";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Custom shapes: bodies someone saved to use again, shown on top of the shape
 * library (#109). Each one is a small .lyl package - the same format as a
 * design, so reading it back goes through the checks every design gets - and
 * lives in IndexedDB, not in local storage: an imported STL alone can be
 * larger than the few megabytes local storage holds for all designs together.
 *
 * Three stores: the light "meta" records (name, preview, folder) are read
 * whenever the library opens, the packages only when a shape is inserted, and
 * the folders - up to three levels, each naming its parent - hold nothing but
 * a name, so
 * renaming one touches no shape.
 */

export type MyShapeMeta = {
  id: string;
  name: string;
  createdAt: number;
  /** PNG data URL, drawn from the bodies when they were saved. */
  thumbnail: string;
  bodyCount: number;
  byteLength: number;
  /** What the bodies are, so loading the same backup twice keeps them once. */
  fingerprint?: string;
  /** The folder it sits in; none for the top of the list. */
  folderId?: string;
};

/** `parentId` is null for a folder at the top; records from before nesting have none. */
export type MyShapeFolder = { id: string; name: string; createdAt: number; parentId: string | null };

export type MyShapeBox = { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number };

const DB_NAME = "layerling-my-shapes";
const DB_VERSION = 2;
const META_STORE = "meta";
const PACKAGE_STORE = "packages";
const FOLDER_STORE = "folders";
const CHANGE_CHANNEL = "layerling-my-shapes";
export const MY_SHAPE_NAME_MAX = 80;
/** Maximum Date timestamp ECMAScript accepts without throwing RangeError in toISOString(). */
const MAX_VALID_TIMESTAMP = 8.64e15;
/** Up to this size a package of a backup is unpacked to check it, in a few milliseconds. */
const READ_WHOLE_PACKAGE_BYTES = 100 * 1024;
const PNG_THUMBNAIL_PREFIX = "data:image/png;base64,";
/** Covers up to the app's 5 MB raw PNG thumbnail cap (6,990,530 base64 data-URL chars). */
const MAX_MY_SHAPE_THUMBNAIL_LENGTH = 7_000_000;

/*
 * A shape is worth more than what is noted beside it: a date, a number of bodies or a picture that cannot be used is put
 * right, and the shape stays in the list and comes back from a backup, as it always did.
 */
function usableTimestamp(value: number, otherwise: number) {
  return Number.isFinite(value) && Math.abs(value) <= MAX_VALID_TIMESTAMP ? value : otherwise;
}

function usableCount(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

/** The picture itself, or none: only a PNG in plain base64, and none larger than the server takes. */
function usableThumbnail(value: string) {
  if (!value.startsWith(PNG_THUMBNAIL_PREFIX) || value.length > MAX_MY_SHAPE_THUMBNAIL_LENGTH) return "";
  return /^[A-Za-z0-9+/]+={0,2}$/.test(value.slice(PNG_THUMBNAIL_PREFIX.length)) ? value : "";
}

function usableMeta(meta: MyShapeMeta): MyShapeMeta {
  const createdAt = usableTimestamp(meta.createdAt, 0);
  const bodyCount = usableCount(meta.bodyCount);
  const byteLength = usableCount(meta.byteLength);
  const fingerprint = typeof meta.fingerprint === "string" ? meta.fingerprint : undefined;
  if (createdAt === meta.createdAt && bodyCount === meta.bodyCount && byteLength === meta.byteLength && fingerprint === meta.fingerprint) return meta;
  return { ...meta, createdAt, bodyCount, byteLength, fingerprint };
}

/** A name to keep: trimmed, single-spaced, not empty, not endless. */
export function cleanMyShapeName(name: string, fallback: string) {
  const cleaned = sliceStartSafe(name.replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim(), MY_SHAPE_NAME_MAX);
  return cleaned || fallback;
}

/** The name a file brings along: "Halter v2.lyl" becomes "Halter v2". */
export function myShapeNameFromFile(fileName: string, fallback: string) {
  return cleanMyShapeName(fileName.replace(/\.(lyl|skf)$/i, ""), fallback);
}

export function myShapesBackupFileName(date: Date) {
  return backupFileName(date, "layerling custom shapes");
}

/** Newest last, so a fresh save shows up at the end of the row, where the eye expects it. */
export function sortMyShapes(shapes: MyShapeMeta[]) {
  return [...shapes].sort((a, b) => a.createdAt - b.createdAt || a.name.localeCompare(b.name));
}

/** Moves bodies as a whole; the parts of a group move with it, they sit relative to it. */
export function translateShapes(shapes: WorkplaneShape[], dx: number, dy: number, dz: number): WorkplaneShape[] {
  const clean = (value: number) => (Math.abs(value) < 1e-9 ? 0 : Math.round(value * 1e6) / 1e6);
  return shapes.map((shape) => ({
    ...shape,
    x: clean(shape.x + dx),
    z: clean(shape.z + dz),
    elevation: clean((shape.elevation ?? 0) + dy),
  }));
}

/**
 * Bodies as they are kept: the middle of their footprint on the origin and the
 * lowest point on the plate, wherever they stood in the design. Inserting then
 * only has to add the spot where they should go.
 */
export function shapesForLibrary(shapes: WorkplaneShape[], box: MyShapeBox) {
  const { dx, dy, dz } = libraryOffset(box);
  return translateShapes(shapes, dx, dy, dz);
}

/** How far `shapesForLibrary` moves the bodies - their notes move just as far. */
export function libraryOffset(box: MyShapeBox) {
  return { dx: -(box.minX + box.maxX) / 2, dy: -box.minY, dz: -(box.minZ + box.maxZ) / 2 };
}

/** Kept bodies put down with the middle of their footprint on `point` and their bottom at its height. */
export function shapesFromLibrary(shapes: WorkplaneShape[], point: { x: number; y: number; z: number }) {
  return translateShapes(shapes, point.x, point.y, point.z);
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
      reject(new Error("The shape library is busy in another tab"));
    }, DB_OPEN_TIMEOUT_MS);
    const finish = (done: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      done();
    };
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE, { keyPath: "id" });
      if (!db.objectStoreNames.contains(PACKAGE_STORE)) db.createObjectStore(PACKAGE_STORE, { keyPath: "id" });
      if (!db.objectStoreNames.contains(FOLDER_STORE)) db.createObjectStore(FOLDER_STORE, { keyPath: "id" });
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
    request.onerror = () => finish(() => reject(request.error ?? new Error("Could not open the shape library")));
    request.onblocked = () => finish(() => reject(new Error("The shape library is busy in another tab")));
  });
}

type StoreTxControl<T> = {
  setResult: (value: T) => void;
  fail: (error: Error) => void;
};

async function withStores<T>(
  mode: IDBTransactionMode,
  work: (meta: IDBObjectStore, packages: IDBObjectStore, folders: IDBObjectStore, control: StoreTxControl<T>) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const db = await openDatabase();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const transaction = db.transaction([META_STORE, PACKAGE_STORE, FOLDER_STORE], mode);
      let result: T | undefined;
      let workError: Error | null = null;
      const control: StoreTxControl<T> = {
        setResult: (value) => { result = value; },
        fail: (error) => {
          workError = error;
          try {
            transaction.abort?.();
          } catch {
            // Transaction may already be finishing; oncomplete checks workError.
          }
        },
      };
      const request = work(transaction.objectStore(META_STORE), transaction.objectStore(PACKAGE_STORE), transaction.objectStore(FOLDER_STORE), control);
      if (request) request.onsuccess = () => { result = request.result; };
      transaction.oncomplete = () => (workError ? reject(workError) : resolve(result));
      transaction.onerror = () => reject(workError ?? transaction.error ?? new Error("The shape library could not be written"));
      transaction.onabort = () => reject(workError ?? transaction.error ?? new Error("The shape library could not be written"));
    });
  } finally {
    db.close();
  }
}

function announceChange() {
  if (typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel(CHANGE_CHANNEL);
    channel.postMessage("changed");
    channel.close();
  } catch {
    // Other tabs then see the change the next time they open the library.
  }
}

/** Calls back when another tab saved, renamed, moved or deleted one of the custom shapes or folders. */
export function onMyShapesChanged(listener: () => void) {
  if (typeof BroadcastChannel === "undefined") return () => undefined;
  try {
    const channel = new BroadcastChannel(CHANGE_CHANNEL);
    channel.onmessage = () => listener();
    return () => channel.close();
  } catch {
    return () => undefined;
  }
}

function isMeta(value: unknown): value is MyShapeMeta {
  const meta = value as Partial<MyShapeMeta> | null;
  return Boolean(meta)
    && typeof meta?.id === "string"
    && typeof meta.name === "string"
    && typeof meta.createdAt === "number"
    && typeof meta.thumbnail === "string"
    && typeof meta.bodyCount === "number"
    && typeof meta.byteLength === "number"
    && (meta.folderId === undefined || typeof meta.folderId === "string");
}

function isFolder(value: unknown): value is MyShapeFolder {
  const folder = value as Partial<MyShapeFolder> | null;
  return Boolean(folder) && typeof folder?.id === "string" && typeof folder.name === "string" && typeof folder.createdAt === "number"
    && (folder.parentId === undefined || folder.parentId === null || typeof folder.parentId === "string");
}

/** Folders in the order of their names, as a file browser shows them. */
export function sortMyShapeFolders(folders: MyShapeFolder[]) {
  return [...folders].sort((a, b) => a.name.localeCompare(b.name) || a.createdAt - b.createdAt);
}

export async function listMyShapes(): Promise<MyShapeMeta[]> {
  const records = await withStores<unknown[]>("readonly", (meta) => meta.getAll());
  return sortMyShapes((records ?? []).filter(isMeta).map(usableMeta));
}

export async function listMyShapeFolders(): Promise<MyShapeFolder[]> {
  const records = await withStores<unknown[]>("readonly", (_meta, _packages, folders) => folders.getAll());
  const folders = (records ?? []).filter(isFolder);
  // A parent another tab deleted half-way leaves its child at the top rather than lost.
  const ids = new Set(folders.map((folder) => folder.id));
  return sortMyShapeFolders(folders.map((folder) => ({ ...folder, parentId: folder.parentId && ids.has(folder.parentId) ? folder.parentId : null })));
}

async function putMyShapeFolder(name: string, parentId: string | null = null): Promise<MyShapeFolder> {
  const folder: MyShapeFolder = { id: createLocalId("my-shape-folder"), name: name.trim(), createdAt: Date.now(), parentId };
  await withStores("readwrite", (_meta, _packages, folders) => {
    folders.put(folder);
  });
  return folder;
}

/**
 * A new folder, at the top or inside `parentId`; the caller has checked the
 * name (`storeFolderNameProblem`, the same rules as on the server) and that
 * the parent may hold another level.
 */
export async function createMyShapeFolder(name: string, parentId: string | null = null): Promise<MyShapeFolder> {
  const folder = await putMyShapeFolder(name, parentId);
  announceChange();
  return folder;
}

export async function renameMyShapeFolder(id: string, name: string) {
  await withStores("readwrite", (_meta, _packages, folders, { fail }) => {
    const req = folders.get(id);
    req.onsuccess = () => {
      const current = req.result;
      if (!isFolder(current)) {
        fail(new Error("This folder is no longer in the library"));
        return;
      }
      folders.put({ ...current, name: name.trim() });
    };
  });
  announceChange();
}

/** The folder with the folders and shapes in it, in one go: half a deletion never stays behind. */
export async function deleteMyShapeFolder(id: string) {
  const deleted = await withStores<number>("readwrite", (meta, packages, folders, { setResult }) => {
    const foldersReq = folders.getAll();
    const metaReq = meta.getAll();
    let folderList: MyShapeFolder[] | null = null;
    let shapeList: MyShapeMeta[] | null = null;
    const finish = () => {
      if (!folderList || !shapeList) return;
      const doomed = folderDescendantIds(folderList, id);
      const shapes = shapeList.filter((shape) => shape.folderId !== undefined && doomed.includes(shape.folderId));
      for (const shape of shapes) {
        meta.delete(shape.id);
        packages.delete(shape.id);
      }
      for (const folderId of doomed) folders.delete(folderId);
      setResult(shapes.length);
    };
    foldersReq.onsuccess = () => {
      const raw = ((foldersReq.result as unknown[] | undefined) ?? []).filter(isFolder);
      const ids = new Set(raw.map((folder) => folder.id));
      folderList = raw.map((folder) => ({ ...folder, parentId: folder.parentId && ids.has(folder.parentId) ? folder.parentId : null }));
      finish();
    };
    metaReq.onsuccess = () => {
      shapeList = ((metaReq.result as unknown[] | undefined) ?? []).filter(isMeta);
      finish();
    };
  });
  announceChange();
  return deleted ?? 0;
}

/** Into a folder, or with `null` back to the top of the list. */
export async function moveMyShape(id: string, folderId: string | null) {
  await withStores("readwrite", (meta, _packages, _folders, { fail }) => {
    const req = meta.get(id);
    req.onsuccess = () => {
      const current = req.result;
      if (!isMeta(current)) {
        fail(new Error("This shape is no longer in the library"));
        return;
      }
      const { folderId: _previous, ...rest } = current;
      meta.put(folderId ? { ...rest, folderId } : rest);
    };
  });
  announceChange();
}

async function putMyShape(meta: MyShapeMeta, bytes: Uint8Array) {
  await withStores("readwrite", (metaStore, packages) => {
    metaStore.put(meta);
    packages.put({ id: meta.id, bytes });
  });
}

export async function saveMyShape(meta: MyShapeMeta, bytes: Uint8Array) {
  await putMyShape(meta, bytes);
  announceChange();
}

export async function readMyShapePackage(id: string): Promise<Uint8Array> {
  const record = await withStores<{ id: string; bytes: Uint8Array } | undefined>("readonly", (_meta, packages) => packages.get(id));
  if (!record || !(record.bytes instanceof Uint8Array)) throw new Error("This shape is no longer in the library");
  return record.bytes;
}

export async function renameMyShape(id: string, name: string) {
  await withStores("readwrite", (meta, _packages, _folders, { fail }) => {
    const req = meta.get(id);
    req.onsuccess = () => {
      const current = req.result;
      if (!isMeta(current)) {
        fail(new Error("This shape is no longer in the library"));
        return;
      }
      meta.put({ ...current, name });
    };
  });
  announceChange();
}

export async function deleteMyShape(id: string) {
  await withStores("readwrite", (meta, packages) => {
    meta.delete(id);
    packages.delete(id);
  });
  announceChange();
}

type ManifestEntry = { file: string; name: string; createdAt: number; thumbnail: string; bodyCount: number; fingerprint?: string; folder?: string };

/** A custom shape on its way into a backup: its package, and what the list says about it. */
export type CustomShapeBackupItem = Omit<ManifestEntry, "file"> & { bytes: Uint8Array };

/**
 * Custom shapes as entries for a backup ZIP: one .lyl each in the custom shapes folder, and a list
 * with their names and pictures, so a restore needs no editor to draw them again. Folders go in as
 * paths ("Brackets/M3"), the empty ones too. The same for the shapes of the browser and the server.
 */
export function packCustomShapesBackup(shapes: CustomShapeBackupItem[], folders: string[]): BackupEntry[] {
  if (shapes.length === 0) return [];
  const files = backupEntryNames(shapes.map((shape) => shape.name), "shape");
  const entries: BackupEntry[] = shapes.map((shape, index) => ({ name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/${files[index]}`, bytes: shape.bytes }));
  const manifest: ManifestEntry[] = shapes.map(({ bytes: _bytes, ...shape }, index) => ({ file: files[index], ...shape }));
  entries.push({ name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/${CUSTOM_SHAPES_MANIFEST}`, bytes: new TextEncoder().encode(JSON.stringify({ format: "com.layerling.custom-shapes", version: 1, folders, shapes: manifest })) });
  return entries;
}

/** The custom shapes of this browser as entries for a backup ZIP; `leftOut` gets those that could not be read, one by one. */
export async function customShapesBackupEntries(unreadable: string[] = [], leftOut?: Array<{ id: string; name: string }>): Promise<BackupEntry[]> {
  const list = await listMyShapes();
  if (list.length === 0) return [];
  const folders = await listMyShapeFolders();
  const folderPath = (id?: string) => (id ? folderAncestry(folders, id).map((folder) => folder.name).join(FOLDER_PATH_SEPARATOR) || undefined : undefined);
  const shapes: CustomShapeBackupItem[] = [];
  const failed: MyShapeMeta[] = [];
  for (const shape of list) {
    let bytes: Uint8Array;
    try {
      bytes = await readMyShapePackage(shape.id);
    } catch {
      // One missing or unreadable package must not drop every other custom shape from a full or hourly backup; its name
      // goes to the caller, who says what is missing.
      failed.push(shape);
      continue;
    }
    shapes.push({ bytes, name: shape.name, createdAt: shape.createdAt, thumbnail: usableThumbnail(shape.thumbnail), bodyCount: shape.bodyCount, fingerprint: shape.fingerprint, folder: folderPath(shape.folderId) });
  }
  if (failed.length > 0) {
    // One deleted since the list was read is not missing. When the list cannot be read again, each counts as missing.
    const still = await listMyShapes().then((now) => new Set(now.map((shape) => shape.id)), () => null);
    for (const { id, name } of failed) {
      if (still && !still.has(id)) continue;
      unreadable.push(name);
      leftOut?.push({ id, name });
    }
  }
  return packCustomShapesBackup(shapes, folders.map((folder) => folderPath(folder.id)).filter((path): path is string => Boolean(path)));
}

function manifestEntries(manifest: unknown): ManifestEntry[] {
  const shapes = (manifest as { shapes?: unknown } | null)?.shapes;
  if (!Array.isArray(shapes)) return [];
  return shapes.filter((entry): entry is ManifestEntry => Boolean(entry)
    && typeof entry.file === "string"
    && typeof entry.name === "string"
    && typeof entry.createdAt === "number" && Number.isFinite(entry.createdAt)
    && typeof entry.thumbnail === "string"
    && typeof entry.bodyCount === "number"
    && (entry.folder === undefined || typeof entry.folder === "string"));
}

/** As `importLylProject` tells the two kinds of .lyl apart. */
function startsAsJson(bytes: Uint8Array) {
  return new TextDecoder().decode(bytes.subarray(0, 64)).trimStart().startsWith("{");
}

/** Whether a package was refused only because a newer layerling saved it (both sentences are those of lylProject.ts). */
function needsNewerLayerling(error: unknown) {
  return error instanceof Error && /requires a newer layerling|newer than this layerling/.test(error.message);
}

function manifestFolders(manifest: unknown) {
  const folders = (manifest as { folders?: unknown } | null)?.folders;
  return Array.isArray(folders) ? folders.filter((name): name is string => typeof name === "string" && name.trim() !== "") : [];
}

/**
 * Puts the custom shapes of a backup into this browser. A shape listed with
 * its picture goes straight in; one with the same name and bodies is already
 * there and is skipped. A folder goes into the one at the same path here,
 * made when there is none; below the third level the shapes stay in the third. Packages without a list entry come back to the
 * caller, which can draw a picture for them.
 */
export async function restoreCustomShapesFromBackup(bytes: Uint8Array): Promise<{ added: number; skipped: number; unlisted: BackupEntry[]; unreadable: string[]; unreadableErrors?: unknown[] }> {
  const { unpackCustomShapes } = await loadRepairing(() => import("@/lib/projectBackup"));
  const { entries, manifest } = unpackCustomShapes(bytes);
  if (entries.length === 0) return { added: 0, skipped: 0, unlisted: [], unreadable: [] };
  const listed = new Map(manifestEntries(manifest).map((entry) => [entry.file, entry]));
  // Without the program part that reads designs (offline, a newer release on the server) the shapes go in unread, as they always did.
  const lyl = listed.size > 0 ? await loadRepairing(() => import("@/lib/lylProject")).catch(() => null) : null;
  const existing = await listMyShapes();
  const folders = await listMyShapeFolders();
  let createdFolders = 0;
  /** The folder at this path, made when there is none; with `make` off null for one that is not there yet. */
  const folderFor = async (path: string | undefined, make = true): Promise<string | undefined | null> => {
    let parentId: string | null = null;
    const names = (path ?? "").split(FOLDER_PATH_SEPARATOR).map((name) => name.trim()).slice(0, CUSTOM_SHAPE_FOLDER_DEPTH);
    for (const name of names) {
      const problem = name ? storeFolderNameProblem(name, []) : "empty";
      if (problem !== null && problem !== "reserved") break;
      const found = folders.find((folder) => folder.parentId === parentId && folder.name.toLowerCase() === name.toLowerCase());
      if (!found && !make) return null;
      if (!found && problem === "reserved") break;
      const folder: MyShapeFolder = found ?? await putMyShapeFolder(name, parentId);
      if (!found) {
        folders.push(folder);
        createdFolders += 1;
      }
      parentId = folder.id;
    }
    return parentId ?? undefined;
  };
  let added = 0;
  let skipped = 0;
  const unlisted: BackupEntry[] = [];
  const unreadable: string[] = [];
  /** Why, for each of them in turn. */
  const unreadableErrors: unknown[] = [];
  try {
    // The folders of the library first, the empty ones too, whether or not a shape can be read.
    for (const name of manifestFolders(manifest)) await folderFor(name);
    for (const entry of entries) {
      const record = listed.get(entry.name);
      if (!record) {
        unlisted.push(entry);
        continue;
      }
      const name = cleanMyShapeName(record.name, myShapeNameFromFile(entry.name, "Shape"));
      const fingerprint = typeof record.fingerprint === "string" ? record.fingerprint : undefined;
      // The same shape in another folder is another entry (a washer kept under M3 and under M4), not one already here.
      // Asked before the package is read, so the same backup once more takes no longer than it did.
      const folderId = await folderFor(record.folder, false);
      if (folderId !== null && existing.some((shape) => shape.name === name && (shape.folderId ?? undefined) === folderId && (fingerprint ? shape.fingerprint === fingerprint : shape.byteLength === entry.bytes.byteLength))) {
        skipped += 1;
        continue;
      }
      // Checked before a folder is made for it or anything is stored: what is no design never gets into the library. One saved
      // by a newer layerling does, as before: it says so when it is inserted, and opens after the update.
      try {
        // A design written as plain JSON (a .lyl made by hand or by a program) opens and inserts as well; the look at the package
        // is the server's, which takes packages only. A large package that arrives as the backup took it in (its checksum) and
        // whose files are all there is not unpacked: 200 shapes with an imported mesh each took half a minute. Any other is.
        if (startsAsJson(entry.bytes)) await lyl?.importLylProject(entry.bytes);
        else if (lyl && !(entry.bytes.byteLength > READ_WHOLE_PACKAGE_BYTES && crc32(entry.bytes) === entry.checksum && await lyl.lylPackageFitsItsDirectory(entry.bytes))) {
          await lyl.inspectLylProjectPackage(entry.bytes, { bounded: true });
        }
      } catch (error) {
        if (!needsNewerLayerling(error)) {
          unreadable.push(name);
          unreadableErrors.push(error);
          continue;
        }
      }
      const meta: MyShapeMeta = {
        id: createLocalId("my-shape"),
        name,
        createdAt: usableTimestamp(record.createdAt, Date.now()),
        thumbnail: usableThumbnail(record.thumbnail),
        bodyCount: usableCount(record.bodyCount),
        byteLength: entry.bytes.byteLength,
        fingerprint,
        folderId: await folderFor(record.folder) ?? undefined,
      };
      await putMyShape(meta, entry.bytes);
      existing.push(meta);
      added += 1;
    }
  } finally {
    // Also when the storage is full half-way: what is in by then shows in every tab.
    if (added > 0 || createdFolders > 0) announceChange();
  }
  return { added, skipped, unlisted, unreadable, ...(unreadableErrors.length > 0 ? { unreadableErrors } : {}) };
}
