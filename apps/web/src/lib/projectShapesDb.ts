import type { RaisePolicy } from "@/lib/projectShapesRaisePolicy";
import { PROJECT_SHAPES_DB_NAME } from "@/lib/storageMigration";

export const PROJECT_SHAPES_STORE_NAME = "projectShapes";
export const PROJECT_SHAPE_RESOURCES_STORE_NAME = "projectShapeResources";

/** The version this build raises the database to once the other tabs have been asked. */
export const PROJECT_SHAPES_DB_VERSION = 4;
/** The version before the revision index: what tabs of older layerling versions ask for. */
export const PROJECT_SHAPES_LEGACY_DB_VERSION = 3;
/** Version 4 adds this index on [id, revision] to the designs, so a save can check the stored revision without reading the design. */
export const PROJECT_REVISION_INDEX = "byIdAndRevision";

/** How long opening the design storage waits for another tab that holds an older version of it. */
const PROJECT_SHAPES_BLOCKED_WAIT_MS = 15_000;

/** What the raise to version 4 asks of its caller; see RaisePolicy. */
type RaiseGate = Pick<RaisePolicy, "raiseAllowed" | "proceed" | "failed"> & Partial<Pick<RaisePolicy, "start">>;

function bothStoresIn(database: IDBDatabase) {
  return [PROJECT_SHAPES_STORE_NAME, PROJECT_SHAPE_RESOURCES_STORE_NAME].every((name) => database.objectStoreNames.contains(name));
}

/**
 * Opens the database as it stands, whatever its version. null when there is none (then nothing is created: the open
 * is undone).
 */
function openAsItStands(factory: IDBFactory) {
  return new Promise<IDBDatabase | null>((resolve, reject) => {
    let missing = false;
    let gaveUp = false;
    // Started at once, not only on "blocked": an open that queues behind a raise another tab keeps blocked never gets that event.
    const blockedTimer = setTimeout(() => {
      gaveUp = true;
      reject(new Error("Project shape storage is busy in another tab"));
    }, PROJECT_SHAPES_BLOCKED_WAIT_MS);
    const request = factory.open(PROJECT_SHAPES_DB_NAME);
    request.onupgradeneeded = () => {
      // Without a version this would create an empty database. Undone.
      clearTimeout(blockedTimer);
      missing = true;
      request.transaction?.abort();
    };
    request.onerror = () => {
      clearTimeout(blockedTimer);
      if (missing) {
        resolve(null);
        return;
      }
      reject(request.error ?? new Error("Could not open project shape storage"));
    };
    request.onsuccess = () => {
      clearTimeout(blockedTimer);
      if (gaveUp) request.result.close();
      else resolve(yieldToNewerVersion(request.result));
    };
  });
}

/** A connection that closes when another tab wants to raise the version, so it never keeps that tab waiting. */
function yieldToNewerVersion(database: IDBDatabase) {
  database.onversionchange = () => database.close();
  return database;
}

/** Opens at exactly `version`. `gate` is asked when an existing database is about to be raised. */
function openVersion(factory: IDBFactory, version: number, gate?: RaiseGate) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    let gaveUp = false;
    let blockedTimer: ReturnType<typeof setTimeout> | undefined;
    const request = factory.open(PROJECT_SHAPES_DB_NAME, version);
    request.onupgradeneeded = () => {
      // Rejecting the promise cannot cancel a queued IndexedDB request. If
      // the blocker leaves later, abort before the version change commits.
      clearTimeout(blockedTimer);
      if (gaveUp) {
        request.transaction?.abort();
        return;
      }
      // An old tab may have shown up while the raise was waiting: then it is undone before it commits.
      if (gate && !gate.proceed()) {
        request.transaction?.abort();
        return;
      }
      const database = request.result;
      const transaction = request.transaction;
      const designs = database.objectStoreNames.contains(PROJECT_SHAPES_STORE_NAME)
        ? transaction?.objectStore(PROJECT_SHAPES_STORE_NAME)
        : database.createObjectStore(PROJECT_SHAPES_STORE_NAME, { keyPath: "id" });
      if (!database.objectStoreNames.contains(PROJECT_SHAPE_RESOURCES_STORE_NAME)) {
        database.createObjectStore(PROJECT_SHAPE_RESOURCES_STORE_NAME, { keyPath: "id" });
      }
      if (version >= PROJECT_SHAPES_DB_VERSION && designs && !designs.indexNames.contains(PROJECT_REVISION_INDEX)) {
        designs.createIndex(PROJECT_REVISION_INDEX, ["id", "revision"]);
      }
    };
    // Another tab still uses an older version of the database: mostly for a moment, so this waits for it, but not for ever.
    request.onerror = () => {
      clearTimeout(blockedTimer);
      reject(request.error ?? new Error("Could not open project shape storage"));
    };
    request.onblocked = () => {
      blockedTimer = setTimeout(() => {
        gaveUp = true;
        reject(new Error("Project shape storage is busy in another tab"));
      }, PROJECT_SHAPES_BLOCKED_WAIT_MS);
    };
    request.onsuccess = () => {
      clearTimeout(blockedTimer);
      // Opened after all, once nobody waits for it: left open it would block the next upgrade.
      if (gaveUp) request.result.close();
      else resolve(yieldToNewerVersion(request.result));
    };
  });
}

async function openForUse(factory: IDBFactory): Promise<IDBDatabase> {
  const database = await openAsItStands(factory);
  if (!database) throw new Error("Project shape storage was deleted while it was opened");
  if (!bothStoresIn(database)) {
    database.close();
    throw new Error("Project shape storage was changed by a newer version");
  }
  return database;
}

/**
 * Opens the designs kept in this browser.
 *
 * The database is opened as it stands, so a newer layerling that raised the version (in another tab, or before going
 * back to an older build) never locks this tab out. A newer version therefore may only add to it (an index, a store); to
 * change what a record means it has to take a new database name.
 *
 * Even a new database starts at version 3: an older tab may already be open without having used the storage yet.
 * The index is added only when `gate` allows it (see RaisePolicy). If the raise fails
 * (full storage, aborted, blocked), this still returns the database as it stands, and the gate is told so that the
 * session does not try again.
 */
export async function openProjectShapesDatabase(factory: IDBFactory, gate?: RaiseGate): Promise<IDBDatabase> {
  let existing = await openAsItStands(factory);
  if (!existing || existing.version < PROJECT_SHAPES_LEGACY_DB_VERSION) {
    existing?.close();
    try {
      existing = await openVersion(factory, PROJECT_SHAPES_LEGACY_DB_VERSION);
    } catch (error) {
      // Another tab may have raised it between the two opens.
      if ((error as { name?: unknown } | null)?.name !== "VersionError") throw error;
      return openForUse(factory);
    }
  }
  if (!bothStoresIn(existing)) {
    existing.close();
    throw new Error("Project shape storage was changed by a newer version");
  }
  if (existing.version >= PROJECT_SHAPES_DB_VERSION) return existing;
  // Only a database that can still be raised needs the other tabs asked.
  gate?.start?.();
  if (!gate?.raiseAllowed()) return existing;
  existing.close();
  try {
    return await openVersion(factory, PROJECT_SHAPES_DB_VERSION, gate);
  } catch {
    gate.failed();
    return openForUse(factory);
  }
}

/**
 * Finds out whether a design is stored with a revision newer than `revision`, inside the transaction that is about to
 * write. With the revision index only the key is looked up, so the stored design is not read; without it (version 3)
 * the record is read as before. A record without a revision never counts as newer.
 */
export function findNewerRevision(
  store: IDBObjectStore,
  projectId: string,
  revision: number,
  onResult: (newer: boolean) => void,
  onError: () => void,
) {
  let request: IDBRequest;
  let isNewer: (result: unknown) => boolean;
  if (store.indexNames.contains(PROJECT_REVISION_INDEX)) {
    // Numbers only: Infinity closes the range above every number, so a revision of another type never counts as newer.
    const range = IDBKeyRange.bound([projectId, revision], [projectId, Infinity], true, false);
    request = store.index(PROJECT_REVISION_INDEX).getKey(range);
    isNewer = (result) => result !== undefined;
  } else {
    request = store.get(projectId);
    isNewer = (result) => {
      const existing = result as { revision?: number } | undefined;
      return !!existing && typeof existing.revision === "number" && existing.revision > revision;
    };
  }
  request.onerror = onError;
  request.onsuccess = () => onResult(isNewer(request.result));
}
