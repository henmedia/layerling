/**
 * Frees the browser's offline copy of layerling in stages when IndexedDB refuses a save with a quota error (#2565).
 *
 * Chromium's "Delete data sites have saved to your device when you close all windows" setting caps an origin at roughly
 * 300 MB (kMaxSessionOnlyStorageKeyQuota) while navigator.storage.estimate() still reports gigabytes free. Most of that
 * space is held by our offline copy: the guide (~96 MB in layerling-guide) and up to three kept program versions
 * (~71 MB each). Deleting individual entries via cache.delete(request) frees the quota immediately even while the
 * service worker holds an open cache handle (caches.delete(name) does not).
 *
 * Never throws, never hangs a save (bounded by a timeout), and never touches layerling-meta's version list or IndexedDB.
 */

export const META_CACHE = "layerling-meta";
export const GUIDE_CACHE = "layerling-guide";
export const FONT_CACHE = "layerling-fonts";
export const VERSIONS_KEY = "/__layerling-versions";
export const GUIDE_RELEASED_KEY = "/__layerling-guide-released";
export const GUIDE_RELEASE_PAUSE_MS = 30 * 24 * 60 * 60 * 1000;
const RECENT_GUIDE_RELEASE_MS = 60 * 1000;

const DEFAULT_TIMEOUT_MS = 3000;
const ESTIMATE_TIMEOUT_MS = 500;
const NEXT_STATIC_PREFIX = "/_next/static/";

export type OfflineCopyReleaseStage = 1 | 2;

export type OfflineCopyReleaseResult = {
  stage: OfflineCopyReleaseStage;
  /** True only when at least one cache entry was actually deleted. */
  released: boolean;
  /** True when another tab freed this stage moments ago so a retry can use the newly freed space. */
  releasedElsewhere?: boolean;
  /** Number of cache entries deleted. */
  entries: number;
  /** Number of caches that had entries removed. */
  cachesCleared: number;
  /** Bytes freed according to navigator.storage.estimate(), when available and positive. */
  freedBytes?: number;
};

/**
 * When each stage last ran. Not again for ten minutes: storage that refuses every save would have the caches read at
 * each one. But again after that, as a window left open for days gets new program versions while it is open.
 */
type InFlightStage = {
  promise: Promise<OfflineCopyReleaseResult>;
  waiters: number;
  timeouts: number;
};

type PeerTabRecord = {
  scripts?: readonly string[];
  differentVersion: boolean;
};

const RELEASE_AGAIN_MS = 10 * 60 * 1000;
const attemptedStages = new Map<OfflineCopyReleaseStage, number>();
const inFlightStages = new Map<OfflineCopyReleaseStage, InFlightStage>();
const lateStageReleases = new Map<OfflineCopyReleaseStage, { at: number; result: OfflineCopyReleaseResult }>();
const peerTabs = new Map<string, PeerTabRecord>();

/** Records scripts or version of another open layerling tab so stage 2 never wipes its offline cache (Discussion #88). */
export function observeOfflineCopyPeer(tabId: string, peerVersion: string, ownVersion: string, scripts?: readonly string[]) {
  if (!tabId) return;
  const differentVersion = peerVersion !== ownVersion;
  if (scripts && scripts.length > 0) {
    const clean = new Set<string>();
    const origin = safeOrigin();
    for (const entry of scripts) addStaticScriptPath(entry, origin, clean);
    if (clean.size > 0) {
      peerTabs.set(tabId, { scripts: [...clean], differentVersion });
      return;
    }
  }
  peerTabs.set(tabId, { differentVersion });
}

/** Removes a peer tab once it leaves (pagehide / unmount). */
export function forgetOfflineCopyPeer(tabId: string) {
  peerTabs.delete(tabId);
}

/** Clears all known peer tabs (bfcache restore / unmount). */
export function clearOfflineCopyPeers() {
  peerTabs.clear();
}

/** Forgets when the stages ran (for unit tests). */
export function resetOfflineCopyReleaseForTests() {
  attemptedStages.clear();
  inFlightStages.clear();
  lateStageReleases.clear();
  peerTabs.clear();
}

function isProgramVersionCache(name: string): boolean {
  return name.startsWith("layerling-") && name !== META_CACHE && name !== GUIDE_CACHE && name !== FONT_CACHE;
}

function safeOrigin(): string {
  try {
    if (typeof location !== "undefined" && location.origin && location.origin !== "null") return location.origin;
  } catch {
    // Fall back to a synthetic origin for relative URL parsing in minimal environments.
  }
  return "https://layerling.local";
}

function addStaticScriptPath(raw: string | null | undefined, origin: string, out: Set<string>) {
  if (!raw) return;
  try {
    const url = new URL(raw, origin);
    if (url.origin === origin && url.pathname.startsWith(NEXT_STATIC_PREFIX)) {
      out.add(url.pathname);
    }
  } catch {
    // Ignore malformed URLs.
  }
}

/** Collects the /_next/static/ script paths currently loaded by this page so its version stays intact (Discussion #88). */
export function collectCurrentPageScripts(): Set<string> {
  const paths = new Set<string>();
  const origin = safeOrigin();
  try {
    if (typeof document !== "undefined") {
      const scripts = document.scripts ?? document.querySelectorAll?.("script[src]");
      if (scripts) {
        for (let i = 0; i < scripts.length; i += 1) {
          const script = scripts[i] as { src?: string; getAttribute?: (name: string) => string | null } | undefined;
          if (!script) continue;
          addStaticScriptPath(script.getAttribute?.("src") ?? script.src, origin, paths);
        }
      }
    }
  } catch {
    // Ignore DOM access errors.
  }
  try {
    if (typeof performance !== "undefined" && typeof performance.getEntriesByType === "function") {
      for (const entry of performance.getEntriesByType("resource")) {
        const resource = entry as { name?: unknown; initiatorType?: unknown };
        if (typeof resource?.name !== "string" || !resource.name.includes(NEXT_STATIC_PREFIX)) continue;
        if (resource.initiatorType === "script" || resource.name.endsWith(".js")) {
          addStaticScriptPath(resource.name, origin, paths);
        }
      }
    }
  } catch {
    // Ignore Performance API errors.
  }
  return paths;
}

async function estimateUsage(deadline: number): Promise<number | undefined> {
  let storage: StorageManager | undefined;
  try {
    storage = typeof navigator !== "undefined" ? navigator.storage : undefined;
  } catch {
    return undefined;
  }
  if (!storage || typeof storage.estimate !== "function") return undefined;
  const remaining = Math.min(ESTIMATE_TIMEOUT_MS, deadline - Date.now());
  if (remaining <= 0) return undefined;
  return new Promise<number | undefined>((resolve) => {
    let settled = false;
    const finish = (value: number | undefined) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => finish(undefined), remaining);
    try {
      storage.estimate().then(
        (estimate) => finish(typeof estimate?.usage === "number" && Number.isFinite(estimate.usage) ? estimate.usage : undefined),
        () => finish(undefined),
      );
    } catch {
      finish(undefined);
    }
  });
}

function urlPathname(raw: string): string | null {
  try {
    return new URL(raw, safeOrigin()).pathname;
  } catch {
    return null;
  }
}

async function guideRecentlyReleased(storage: CacheStorage, names: readonly string[]): Promise<boolean> {
  if (!names.includes(META_CACHE)) return false;
  try {
    const meta = await storage.open(META_CACHE);
    const stored = await meta.match(GUIDE_RELEASED_KEY);
    if (!stored) return false;
    const data = (await stored.json()) as { at?: unknown } | null;
    const at = typeof data?.at === "number" ? data.at : NaN;
    const age = Date.now() - at;
    return Number.isFinite(age) && age >= 0 && age < RECENT_GUIDE_RELEASE_MS;
  } catch {
    return false;
  }
}

function writeGuideReleasedMarker(storage: CacheStorage): Promise<void> {
  return new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, ESTIMATE_TIMEOUT_MS);
    Promise.resolve()
      .then(() => storage.open(META_CACHE))
      .then((meta) =>
        meta.put(
          GUIDE_RELEASED_KEY,
          new Response(JSON.stringify({ at: Date.now() }), { headers: { "content-type": "application/json" } }),
        ),
      )
      .then(finish, finish);
  });
}

async function releaseStage1(storage: CacheStorage, deadline: number): Promise<OfflineCopyReleaseResult> {
  const empty: OfflineCopyReleaseResult = { stage: 1, released: false, entries: 0, cachesCleared: 0 };
  const names = await storage.keys();
  if (!names.includes(GUIDE_CACHE)) {
    return (await guideRecentlyReleased(storage, names)) ? { ...empty, releasedElsewhere: true } : empty;
  }
  const guide = await storage.open(GUIDE_CACHE);
  const keys = await guide.keys();
  if (keys.length === 0) {
    return (await guideRecentlyReleased(storage, names)) ? { ...empty, releasedElsewhere: true } : empty;
  }

  // Signal an actively installing service worker before deletion starts so it stops adding guide pages while we clear.
  const hadRecentRelease = await guideRecentlyReleased(storage, names);
  await writeGuideReleasedMarker(storage);

  const before = await estimateUsage(deadline);
  const results = await Promise.all(keys.map((request) => guide.delete(request).catch(() => false)));
  let entries = results.filter(Boolean).length;
  if (entries === 0) {
    const stillThere = await guide.keys().catch(() => keys);
    if (stillThere.length === 0) {
      return { ...empty, releasedElsewhere: true };
    }
    if (!hadRecentRelease) {
      await storage.open(META_CACHE).then((meta) => meta.delete(GUIDE_RELEASED_KEY)).catch(() => undefined);
    }
    return empty;
  }

  // Record the release time again now that space has been freed (the pre-delete write may have hit full quota).
  // Always record it even if deleting many entries ran past the caller's deadline, so the SW never re-fills the guide.
  await writeGuideReleasedMarker(storage);

  // Sweep any guide entries written by a mid-install SW between opening `keys` and the marker landing.
  const remaining = await guide.keys().catch(() => []);
  if (remaining.length > 0) {
    const extra = await Promise.all(remaining.map((request) => guide.delete(request).catch(() => false)));
    entries += extra.filter(Boolean).length;
  }

  const after = await estimateUsage(deadline);
  const freedBytes = before !== undefined && after !== undefined && before > after ? before - after : undefined;
  return {
    stage: 1,
    released: true,
    entries,
    cachesCleared: 1,
    ...(freedBytes !== undefined ? { freedBytes } : {}),
  };
}

async function releaseStage2(storage: CacheStorage, deadline: number): Promise<OfflineCopyReleaseResult> {
  const empty: OfflineCopyReleaseResult = { stage: 2, released: false, entries: 0, cachesCleared: 0 };
  const names = await storage.keys();
  if (!names.includes(META_CACHE)) return empty;

  const meta = await storage.open(META_CACHE);
  const stored = await meta.match(VERSIONS_KEY);
  if (!stored) return empty;

  let parsed: unknown;
  try {
    parsed = await stored.json();
  } catch {
    return empty;
  }
  if (!Array.isArray(parsed)) return empty;
  const versions = parsed.filter((name): name is string => typeof name === "string" && isProgramVersionCache(name));
  if (versions.length === 0) return empty;
  const newest = versions[versions.length - 1];

  // Clear only known older activated versions from VERSIONS_KEY, never an untracked cache an installing SW is writing.
  const olderVersions = new Set(versions.filter((name) => name !== newest));
  const candidates = names.filter((name) => olderVersions.has(name));
  if (candidates.length === 0) return empty;

  // Keep every older version that holds a /_next/static/ script this tab OR another open tab runs and the newest
  // version does not hold. Checking against newest avoids keeping older versions only for shared vendor chunks.
  const pageScripts = collectCurrentPageScripts();
  for (const peer of peerTabs.values()) {
    if (peer.scripts && peer.scripts.length > 0) {
      for (const path of peer.scripts) pageScripts.add(path);
    } else if (peer.differentVersion) {
      // An older tab from a release before script announcements is open on another version: keep older caches intact.
      return empty;
    }
  }
  let neededScripts = pageScripts;
  if (pageScripts.size > 0 && names.includes(newest)) {
    const newestCache = await storage.open(newest);
    const newestPaths = new Set<string>();
    for (const request of await newestCache.keys()) {
      const pathname = urlPathname(request.url);
      if (pathname) newestPaths.add(pathname);
    }
    neededScripts = new Set([...pageScripts].filter((path) => !newestPaths.has(path)));
  }

  const toClear: Array<{ cache: Cache; keys: readonly Request[] }> = [];
  for (const name of candidates) {
    const cache = await storage.open(name);
    const keys = await cache.keys();
    if (keys.length === 0) continue;
    if (neededScripts.size > 0) {
      let holdsPageScript = false;
      for (const request of keys) {
        const pathname = urlPathname(request.url);
        if (pathname && neededScripts.has(pathname)) {
          holdsPageScript = true;
          break;
        }
      }
      if (holdsPageScript) continue;
    }
    toClear.push({ cache, keys });
  }
  if (toClear.length === 0) return empty;

  const before = await estimateUsage(deadline);
  let entries = 0;
  let cachesCleared = 0;
  await Promise.all(
    toClear.map(async ({ cache, keys }) => {
      const results = await Promise.all(keys.map((request) => cache.delete(request).catch(() => false)));
      const deleted = results.filter(Boolean).length;
      if (deleted > 0) {
        entries += deleted;
        cachesCleared += 1;
      }
    }),
  );
  if (entries === 0) return empty;

  const after = await estimateUsage(deadline);
  const freedBytes = before !== undefined && after !== undefined && before > after ? before - after : undefined;
  return {
    stage: 2,
    released: true,
    entries,
    cachesCleared,
    ...(freedBytes !== undefined ? { freedBytes } : {}),
  };
}

/**
 * Releases stage 1 (guide cache) or stage 2 (older program version caches) at most once per stage in ten minutes.
 * Never throws and resolves within `timeoutMs` (default 3 s) so it cannot hang a save.
 */
export function releaseOfflineCopy(
  stage: OfflineCopyReleaseStage,
  options?: { timeoutMs?: number },
): Promise<OfflineCopyReleaseResult> {
  const empty: OfflineCopyReleaseResult = { stage, released: false, entries: 0, cachesCleared: 0 };
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  const late = lateStageReleases.get(stage);
  if (late) {
    lateStageReleases.delete(stage);
    const age = Date.now() - late.at;
    if (Number.isFinite(age) && age >= 0 && age < RECENT_GUIDE_RELEASE_MS) {
      attemptedStages.set(stage, Date.now());
      return Promise.resolve(late.result);
    }
  }

  const bounded = (entry: InFlightStage) =>
    new Promise<OfflineCopyReleaseResult>((resolve) => {
      let settled = false;
      entry.waiters += 1;
      const finish = (result: OfflineCopyReleaseResult, reason: "done" | "timeout" | "pagehide") => {
        if (settled) return;
        settled = true;
        entry.waiters = Math.max(0, entry.waiters - 1);
        clearTimeout(timer);
        if (typeof window !== "undefined") window.removeEventListener("pagehide", onPageHide);
        if (reason === "timeout") {
          entry.timeouts += 1;
          if (entry.timeouts >= 2) attemptedStages.set(stage, Date.now());
        }
        resolve(result);
      };
      const onPageHide = () => finish(empty, "pagehide");
      const timer = setTimeout(() => finish(empty, "timeout"), timeoutMs);
      if (typeof window !== "undefined") window.addEventListener("pagehide", onPageHide);
      entry.promise.then(
        (result) => finish(result, "done"),
        () => finish(empty, "done"),
      );
    });

  const running = inFlightStages.get(stage);
  if (running) return bounded(running);

  const last = attemptedStages.get(stage);
  if (last !== undefined && Math.abs(Date.now() - last) < RELEASE_AGAIN_MS) return Promise.resolve(empty);

  let storage: CacheStorage | undefined;
  try {
    storage = typeof caches !== "undefined" ? caches : undefined;
  } catch {
    return Promise.resolve(empty);
  }
  if (!storage || typeof storage.keys !== "function" || typeof storage.open !== "function") {
    return Promise.resolve(empty);
  }

  const deadline = Date.now() + timeoutMs;
  const entry: InFlightStage = {
    promise: (stage === 1 ? releaseStage1(storage, deadline) : releaseStage2(storage, deadline)).catch(() => empty),
    waiters: 0,
    timeouts: 0,
  };
  inFlightStages.set(stage, entry);
  void entry.promise.then((result) => {
    if (inFlightStages.get(stage) === entry) inFlightStages.delete(stage);
    if (entry.waiters > 0) {
      attemptedStages.set(stage, Date.now());
    } else if (result.released) {
      lateStageReleases.set(stage, { at: Date.now(), result });
    }
  });

  return bounded(entry);
}

/** Human-readable summary for the bug report's Errors list. */
export function describeOfflineCopyRelease(
  result: OfflineCopyReleaseResult,
  formatSize: (bytes: number) => string,
): string {
  if (result.releasedElsewhere) return "offline guide copy already freed by another tab";
  const target =
    result.stage === 1
      ? "offline guide copy"
      : `older offline ${result.cachesCleared === 1 ? "version" : "versions"} (${result.cachesCleared})`;
  const count = `${result.entries} ${result.entries === 1 ? "entry" : "entries"}`;
  const size = result.freedBytes !== undefined ? `, ${formatSize(result.freedBytes)}` : "";
  return `freed ${target} (${count}${size})`;
}
