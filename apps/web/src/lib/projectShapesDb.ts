import { PROJECT_SHAPES_DB_NAME } from "@/lib/storageMigration";

export const PROJECT_SHAPES_STORE_NAME = "projectShapes";
export const PROJECT_SHAPE_RESOURCES_STORE_NAME = "projectShapeResources";

/** The version this build creates the database with. */
export const PROJECT_SHAPES_DB_VERSION = 3;

/** How long opening the design storage waits for another tab that holds an older version of it. */
const PROJECT_SHAPES_BLOCKED_WAIT_MS = 15_000;

function openVersion(factory: IDBFactory, version: number | undefined) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    let gaveUp = false;
    let blockedTimer: ReturnType<typeof setTimeout> | undefined;
    const request = version === undefined ? factory.open(PROJECT_SHAPES_DB_NAME) : factory.open(PROJECT_SHAPES_DB_NAME, version);
    request.onupgradeneeded = () => {
      // Rejecting the promise cannot cancel a queued IndexedDB request. If
      // the blocker leaves later, abort before the version change commits.
      clearTimeout(blockedTimer);
      if (gaveUp) {
        request.transaction?.abort();
        return;
      }
      if (version === undefined) {
        // Deleted between the two attempts: without a version this would create an empty database. Undone, and reported.
        request.transaction?.abort();
        return;
      }
      const database = request.result;
      if (!database.objectStoreNames.contains(PROJECT_SHAPES_STORE_NAME)) {
        database.createObjectStore(PROJECT_SHAPES_STORE_NAME, { keyPath: "id" });
      }
      if (!database.objectStoreNames.contains(PROJECT_SHAPE_RESOURCES_STORE_NAME)) {
        database.createObjectStore(PROJECT_SHAPE_RESOURCES_STORE_NAME, { keyPath: "id" });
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
      else resolve(request.result);
    };
  });
}

/**
 * Opens the designs kept in this browser.
 *
 * A newer layerling may have raised the version of the database: in another tab while this one stayed open, or before
 * going back to an older build. Asking for the own version is then refused (VersionError), and this tab could neither
 * read nor save any design until it was reloaded. So the database is opened as it stands, as long as both stores are in
 * it. A newer version therefore may only add to it (an index, a store); to change what a record means it has to take a
 * new database name.
 */
export async function openProjectShapesDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  try {
    return await openVersion(factory, PROJECT_SHAPES_DB_VERSION);
  } catch (error) {
    if ((error as { name?: unknown } | null)?.name !== "VersionError") throw error;
  }
  const database = await openVersion(factory, undefined);
  if (![PROJECT_SHAPES_STORE_NAME, PROJECT_SHAPE_RESOURCES_STORE_NAME].every((name) => database.objectStoreNames.contains(name))) {
    database.close();
    throw new Error("Project shape storage was changed by a newer version");
  }
  return database;
}
