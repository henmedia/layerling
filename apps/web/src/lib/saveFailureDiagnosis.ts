import { isOutOfMemoryError, isProjectPartTooLargeError, isProjectTooLargeError, isStorageFullError } from "@/lib/historyTrim";
import { describeOfflineCopyRelease, releaseOfflineCopy } from "@/lib/offlineCopyRelease";

/**
 * Why a design could not be stored in the browser, told so that a screenshot of the editor answers it (#1639). One
 * person's Chrome on a Mac refused every save, even of a design of a few plates, with an error that carried no text,
 * so the red note said "Could not save design shapes:" and nothing more. The note now carries a line with the error's
 * own name and text, the browser's storage figures and whether a tiny test write goes through.
 */

/** What kind of failure it is; it decides the reason in the note and the advice under it. */
/** "partTooLarge": one mesh, one body's edges or one file is too big by itself; a lighter history does not help. */
export type SaveFailureKind = "storageFull" | "outOfMemory" | "tooLarge" | "partTooLarge" | "other";

export function saveFailureKind(error: unknown): SaveFailureKind {
  if (isStorageFullError(error)) return "storageFull";
  if (isProjectTooLargeError(error)) return "tooLarge";
  if (isProjectPartTooLargeError(error)) return "partTooLarge";
  if (isOutOfMemoryError(error)) return "outOfMemory";
  return "other";
}

function errorText(error: unknown): string {
  if (error && typeof error === "object") {
    const { name, message } = error as { name?: unknown; message?: unknown };
    const type = (error as object).constructor?.name;
    const label = typeof name === "string" && name ? name : type || "Error";
    const kind = type && type !== label ? ` (${type})` : "";
    const text = typeof message === "string" && message.trim() ? message.trim() : "(no message)";
    return `${label}${kind}: ${text}`;
  }
  if (error === undefined || error === null || error === "") return "(no error given)";
  return String(error);
}

/** The error as one line: its name and type, its text, and what it was caused by, if it says. */
export function describeSaveError(error: unknown): string {
  const parts = [errorText(error)];
  let cause = error && typeof error === "object" ? (error as { cause?: unknown }).cause : undefined;
  for (let depth = 0; cause !== undefined && cause !== null && depth < 3; depth += 1) {
    parts.push(`cause ${errorText(cause)}`);
    cause = typeof cause === "object" ? (cause as { cause?: unknown }).cause : undefined;
  }
  return parts.join(" · ").slice(0, 400);
}

/** What the browser says about its storage for this site, and whether a tiny write gets through. */
export type StorageProbe = {
  usage?: number;
  quota?: number;
  indexedDb?: number;
  persisted?: boolean;
  indexedDbWrite: string;
  localStorageWrite: string;
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "?";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

export function storageProbeText(probe: StorageProbe): string {
  const parts: string[] = [];
  if (probe.usage !== undefined && probe.quota !== undefined) {
    const share = probe.quota > 0 ? ` (${Math.round((probe.usage / probe.quota) * 100)} %)` : "";
    parts.push(`storage ${formatBytes(probe.usage)} of ${formatBytes(probe.quota)} used${share}`);
  } else {
    parts.push("storage size unknown");
  }
  if (probe.indexedDb !== undefined) parts.push(`IndexedDB ${formatBytes(probe.indexedDb)}`);
  if (probe.persisted !== undefined) parts.push(`persistent ${probe.persisted ? "yes" : "no"}`);
  parts.push(`test write IndexedDB ${probe.indexedDbWrite}`);
  parts.push(`localStorage ${probe.localStorageWrite}`);
  return parts.join(" · ");
}

/** A small independent write failed despite apparent headroom. The estimate cannot establish the cause (#2565). */
export function storageWriteRefused(probe: StorageProbe): boolean {
  if (!probe.indexedDbWrite.startsWith("failed")) return false;
  if (probe.usage === undefined || !probe.quota) return false;
  return probe.usage / probe.quota < 0.5 && probe.quota - probe.usage > 100 * 1024 * 1024;
}

// A hidden tab can be frozen before a timer fires. Finish the wait as soon as it leaves the foreground or unloads.
function waitForRetry() {
  return new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", finish);
      if (typeof window !== "undefined") window.removeEventListener("pagehide", finish);
      resolve();
    };
    const timer = setTimeout(finish, 350);
    document.addEventListener("visibilitychange", finish);
    if (typeof window !== "undefined") window.addEventListener("pagehide", finish);
  });
}

/**
 * Recovers from a refused IndexedDB write before sacrificing any undo steps (#2565): first frees the offline guide copy
 * (stage 1) and retries, then older offline program versions (stage 2) and retries, and only then runs the existing
 * 350 ms wait-and-retry. A hidden tab may still run stages 1 and 2 because deleting non-authoritative cache entries
 * needs no timer and is safe even if the tab unloads mid-way, rescuing flush-on-hide saves; only the 350 ms wait is
 * skipped when hidden.
 */
export function retryQuotaWrite(
  write: (bytes: Uint8Array) => Promise<void>,
  superseded: () => boolean,
  report: (text: string) => void,
  options?: { onRetryFailed?: () => void },
) {
  const requireCurrent = () => {
    if (superseded()) throw new Error("Save superseded during retry");
  };
  let tried = false;
  return async (bytes: Uint8Array) => {
    requireCurrent();
    try {
      await write(bytes);
    } catch (error) {
      requireCurrent();
      if (tried || !isStorageFullError(error)) throw error;

      let lastError: unknown = error;
      let releasedAny = false;
      for (const stage of [1, 2] as const) {
        const released = await releaseOfflineCopy(stage);
        requireCurrent();
        if (!released.released && !released.releasedElsewhere) continue;
        releasedAny = true;
        const detail = `IndexedDB retry (${bytes.byteLength} bytes) after ${describeSaveError(lastError)} (${describeOfflineCopyRelease(released, formatBytes)})`;
        try {
          await write(bytes);
        } catch (retryError) {
          report(`${detail} failed: ${describeSaveError(retryError)}`);
          requireCurrent();
          lastError = retryError;
          if (!isStorageFullError(retryError)) {
            tried = true;
            throw retryError;
          }
          continue;
        }
        report(`${detail} succeeded`);
        return;
      }

      if (typeof document === "undefined" || document.visibilityState === "hidden") {
        if (releasedAny) {
          tried = true;
          options?.onRetryFailed?.();
        }
        throw lastError;
      }

      tried = true;
      await waitForRetry();
      requireCurrent();
      const detail = `IndexedDB retry (${bytes.byteLength} bytes) after ${describeSaveError(lastError)}`;
      try {
        await write(bytes);
      } catch (retryError) {
        report(`${detail} failed: ${describeSaveError(retryError)}`);
        // A newer state came in while the second try ran: stop here, before the history is trimmed and packed again for nothing.
        requireCurrent();
        options?.onRetryFailed?.();
        throw retryError;
      }
      report(`${detail} succeeded`);
    }
  };
}

const PROBE_DB = "layerling-storage-probe";
const PROBE_TIMEOUT_MS = 5000;

function withTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), PROBE_TIMEOUT_MS);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

/** Writes one small record into a database of its own: "ok", or what the browser said instead. */
function probeIndexedDbWrite(): Promise<string> {
  let idb: IDBFactory | undefined;
  try {
    idb = typeof indexedDB !== "undefined" ? indexedDB : undefined;
  } catch (error) {
    return Promise.resolve(`failed, ${errorText(error)}`);
  }
  if (!idb) return Promise.resolve("not available");
  return new Promise<string>((resolve) => {
    let settled = false;
    let database: IDBDatabase | null = null;
    const finish = (result: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      database?.close();
      finish(`no answer within ${PROBE_TIMEOUT_MS / 1000} s`);
    }, PROBE_TIMEOUT_MS);
    let request: IDBOpenDBRequest;
    try {
      request = idb.open(PROBE_DB, 1);
    } catch (error) {
      finish(`failed, ${errorText(error)}`);
      return;
    }
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("probe")) request.result.createObjectStore("probe");
    };
    request.onblocked = () => finish("blocked");
    request.onerror = () => finish(`failed to open, ${errorText(request.error)}`);
    request.onsuccess = () => {
      const opened = request.result;
      if (settled) {
        opened.close();
        return;
      }
      database = opened;
      try {
        const transaction = opened.transaction("probe", "readwrite");
        const putRequest = transaction.objectStore("probe").put({ at: Date.now(), bytes: new Uint8Array(1024) }, "probe");
        if (putRequest) {
          putRequest.onerror = () => {
            opened.close();
            finish(`failed, ${errorText(putRequest.error ?? transaction.error)}`);
          };
        }
        transaction.oncomplete = () => {
          opened.close();
          finish("ok");
        };
        transaction.onerror = (event) => {
          opened.close();
          const targetError = (event?.target as { error?: unknown } | null)?.error;
          finish(`failed, ${errorText(transaction.error ?? putRequest?.error ?? targetError)}`);
        };
        transaction.onabort = () => {
          opened.close();
          finish(`failed, ${errorText(transaction.error ?? putRequest?.error)}`);
        };
      } catch (error) {
        opened.close();
        finish(`failed, ${errorText(error)}`);
      }
    };
  });
}

function probeLocalStorageWrite(): string {
  try {
    const key = "layerling.storageProbe";
    window.localStorage.setItem(key, String(Date.now()));
    window.localStorage.removeItem(key);
    return "ok";
  } catch (error) {
    return `failed, ${errorText(error)}`;
  }
}

function safeWithTimeout<T>(run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return withTimeout(run(), fallback);
  } catch {
    return Promise.resolve(fallback);
  }
}

export async function probeBrowserStorage(): Promise<StorageProbe> {
  const probe: StorageProbe = { indexedDbWrite: "not tried", localStorageWrite: "not tried" };
  let storage: StorageManager | undefined;
  try {
    storage = typeof navigator !== "undefined" ? navigator.storage : undefined;
  } catch {
    storage = undefined;
  }
  const [estimate, persisted, indexedDbWrite] = await Promise.all([
    storage?.estimate ? safeWithTimeout(() => storage.estimate(), null) : Promise.resolve(null),
    storage?.persisted ? safeWithTimeout(() => storage.persisted(), null) : Promise.resolve(null),
    probeIndexedDbWrite(),
  ]);
  if (estimate) {
    probe.usage = estimate.usage;
    probe.quota = estimate.quota;
    const details = (estimate as StorageEstimate & { usageDetails?: { indexedDB?: number } }).usageDetails;
    if (details?.indexedDB !== undefined) probe.indexedDb = details.indexedDB;
  }
  if (persisted !== null) probe.persisted = persisted;
  probe.indexedDbWrite = indexedDbWrite;
  probe.localStorageWrite = typeof window !== "undefined" ? probeLocalStorageWrite() : "not available";
  return probe;
}
