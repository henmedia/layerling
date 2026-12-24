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

/** Repairs under way, by path: two at once would each take the file out of the store the other one is filling. */
const underWay = new Map<string, Promise<boolean>>();

/** Replaces the damaged file an error names by the server's; true when the server had one. Never throws. */
export function repairProgramFile(error: unknown): Promise<boolean> {
  const path = typeof window === "undefined" ? null : damagedProgramFile(String(error), window.location.origin);
  if (!path) return Promise.resolve(false);
  let repair = underWay.get(path);
  if (!repair) {
    repair = replaceFile(path).finally(() => underWay.delete(path));
    underWay.set(path, repair);
  }
  return repair;
}

async function replaceFile(path: string): Promise<boolean> {
  const stores: Cache[] = [];
  try {
    if ("caches" in window) {
      for (const name of await caches.keys()) {
        if (!name.startsWith("layerling-")) continue;
        const store = await caches.open(name);
        if (await store.delete(path)) stores.push(store);
      }
    }
  } catch {
    // No store to read: the file came from the browser's own cache, which the request below goes past.
  }
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), REPAIR_TIMEOUT_MS);
  try {
    const response = await fetch(path, { cache: "reload", signal: stop.signal });
    // A login page of a public network answers with 200 too, but not with a script.
    if (!response.ok || !/javascript|css/.test(response.headers.get("content-type") ?? "")) return false;
    // Read to its end before it is stored: a transfer that breaks off throws here.
    const body = await response.arrayBuffer();
    const headers = { "content-type": response.headers.get("content-type")! };
    for (const store of stores) await store.put(path, new Response(body, { headers })).catch(() => {});
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Loads a part of the program, and asks once more when that fails. A damaged file is replaced first; an error names only
 * one, and the editor alone consists of some fifty, so it goes on for as long as each try names another one.
 */
export async function loadRepairing<T>(load: () => Promise<T>): Promise<T> {
  const replaced = new Set<string>();
  let askedAgain = false;
  for (;;) {
    try {
      return await load();
    } catch (error) {
      const path = typeof window === "undefined" ? null : damagedProgramFile(String(error), window.location.origin);
      if (path && !replaced.has(path)) {
        replaced.add(path);
        if (await repairProgramFile(error)) continue;
      }
      if (askedAgain) throw error;
      askedAgain = true;
    }
  }
}
