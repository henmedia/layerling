import { loadedAlongside } from "@/lib/loadAlongside";
import { PROGRAM_FILE_MISSING_EVENT } from "@/lib/newVersionWatch";
import { isProgramLoadError } from "@/lib/programLoadError";

/**
 * A file of the program that is damaged on this computer (Issue #3036). webpack says "(missing: <address>)" when a
 * file arrived and did not contain its part of the program; a file that did not arrive at all is "(error: ...)". Files
 * under /_next/static/ come from the service worker's store and are never asked for again, so a damaged one stopped
 * every design from opening, at every start. Here its copy goes and the server is asked for the file anew.
 */

const REPAIR_TIMEOUT_MS = 15000;
const PROGRAM_FILES = "/_next/static/";

/** The path of the damaged file an error names, null for every other error. */
export function damagedProgramFile(message: string, origin: string): string | null {
  const address = /\(missing: ([^\s)]+)\)/.exec(message)?.[1];
  if (!address) return null;
  try {
    const url = new URL(address, origin);
    return url.origin === origin && url.pathname.startsWith(PROGRAM_FILES) ? url.pathname : null;
  } catch {
    return null;
  }
}

/**
 * The address this page or worker came from, null outside a browser. Asked of `location`, which a worker has as well: the
 * production build takes `typeof window` for "object" in a worker too, and reading the window there threw "window is not
 * defined" in place of asking for the file once more.
 */
function ownOrigin(): string | null {
  return typeof location === "undefined" ? null : location.origin;
}

/** The path of the damaged file an error names, when it is one of this address. */
function damagedFileHere(error: unknown): string | null {
  const origin = ownOrigin();
  return origin === null ? null : damagedProgramFile(String(error), origin);
}

/** Repairs under way, by path: two at once would each take the file out of the store the other one is filling. */
const underWay = new Map<string, Promise<boolean>>();

/**
 * Replaces the damaged file an error names by the server's; true when the server had one. Never throws. One repair of a
 * file at a time over all tabs as well: another one could put the damaged copy back over the good one of the first.
 */
export function repairProgramFile(error: unknown): Promise<boolean> {
  const path = damagedFileHere(error);
  if (!path) return Promise.resolve(false);
  const running = underWay.get(path);
  if (running) return running;
  const repair = replaceFileAlone(path).finally(() => underWay.delete(path));
  underWay.set(path, repair);
  return repair;
}

async function replaceFileAlone(path: string): Promise<boolean> {
  if (!navigator.locks) return replaceFile(path);
  let done = false;
  try {
    // The answer is taken here: the browser's types give the lock's own one now as a boolean, now as a promise of one.
    await navigator.locks.request(`layerling-repair:${path}`, async () => { done = await replaceFile(path); });
  } catch {
    return false;
  }
  return done;
}

/**
 * The damaged copy goes first, as the service worker would answer with it, and comes back when the server could not be
 * asked: without it the next start fetches the file from the server and nothing stores it, so layerling no longer
 * started offline.
 */
async function replaceFile(path: string): Promise<boolean> {
  const taken: Array<{ store: Cache; copy: Response }> = [];
  try {
    if (typeof caches !== "undefined") {
      for (const name of await caches.keys()) {
        if (!name.startsWith("layerling-")) continue;
        const store = await caches.open(name);
        const copy = await store.match(path);
        if (copy && await store.delete(path)) taken.push({ store, copy });
      }
    }
  } catch {
    // No store to read: the file came from the browser's own cache, which the request below goes past.
  }
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), REPAIR_TIMEOUT_MS);
  let replaced = false;
  try {
    const response = await fetch(path, { cache: "reload", signal: stop.signal });
    // A login page of a public network answers with 200 too, but not with a script.
    if (!response.ok || !/javascript|css/.test(response.headers.get("content-type") ?? "")) return false;
    // Read to its end before it is stored: a transfer that breaks off throws here.
    const body = await response.arrayBuffer();
    const headers = { "content-type": response.headers.get("content-type")! };
    replaced = true;
    for (const { store } of taken) await store.put(path, new Response(body, { headers })).catch(() => {});
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    if (!replaced) for (const { store, copy } of taken) await store.put(path, copy).catch(() => {});
  }
}

/**
 * Loads a part of the program, and asks once more when that fails. A damaged file is replaced first; an error names only
 * one, and the editor alone consists of some fifty, so it goes on for as long as each try names another one.
 */
export async function loadFileRepairing<T>(load: () => Promise<T>): Promise<T> {
  const replaced = new Set<string>();
  let askedAgain = false;
  for (;;) {
    try {
      return await load();
    } catch (error) {
      const path = damagedFileHere(error);
      if (path && !replaced.has(path)) {
        replaced.add(path);
        if (await repairProgramFile(error)) continue;
      }
      if (askedAgain) throw error;
      askedAgain = true;
    }
  }
}

/**
 * Loads a part of the program as loadFileRepairing does, together with what all of them need, asked for at the same
 * time. `dataOnly` for a file that shows no text of the interface, as the start page loads one or two by itself.
 */
export async function loadRepairing<T>(load: () => Promise<T>, { dataOnly = false }: { dataOnly?: boolean } = {}): Promise<T> {
  const also = dataOnly ? undefined : loadedAlongside();
  if (!also) return loadFileRepairing(load);
  return (await Promise.all([loadFileRepairing(load), also]))[0];
}

/** Tells the open page that a program file could not be loaded, so it can check for a newer version at once. */
export function reportProgramFileMissing(detail: unknown): void {
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function" && typeof CustomEvent === "function") {
    window.dispatchEvent(new CustomEvent(PROGRAM_FILE_MISSING_EVENT, { detail: String(detail ?? "") }));
  }
}

/** Notifies the open page when a caught failure is a missing/broken program chunk or WebAssembly engine. */
export function reportIfProgramLoadError(error: unknown): void {
  if (isProgramLoadError(error)) reportProgramFileMissing(error);
}
