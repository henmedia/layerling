import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  GUIDE_CACHE,
  GUIDE_RELEASED_KEY,
  META_CACHE,
  VERSIONS_KEY,
  releaseOfflineCopy,
  resetOfflineCopyReleaseForTests,
} from "@/lib/offlineCopyRelease";
import { retryQuotaWrite } from "@/lib/saveFailureDiagnosis";
import { contentHash, serviceWorkerSource } from "../../scripts/generate-service-worker.mjs";

const ORIGIN = "https://layerling.test";

type FakeCacheStore = Map<string, string>;

function createFakeCacheStorage(initial: Record<string, Record<string, string>> = {}) {
  const stores = new Map<string, FakeCacheStore>();
  for (const [name, entries] of Object.entries(initial)) {
    stores.set(name, new Map(Object.entries(entries)));
  }

  const cacheFor = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      async match(key: string | { url: string }) {
        const path = typeof key === "string" ? key : new URL(key.url).pathname + new URL(key.url).search;
        return store.has(path) ? new Response(store.get(path)) : undefined;
      },
      async put(key: string, response: Response) {
        store.set(key, await response.text());
      },
      async keys() {
        return [...store.keys()].map((path) => ({ url: ORIGIN + path }));
      },
      async delete(request: string | { url: string }) {
        const path = typeof request === "string" ? request : request.url.slice(ORIGIN.length);
        return store.delete(path);
      },
    };
  };

  const caches = {
    open: async (name: string) => cacheFor(name),
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    async match(key: string, options?: { cacheName?: string }) {
      const names = options?.cacheName ? [options.cacheName] : [...stores.keys()];
      for (const name of names) {
        const store = stores.get(name);
        if (store?.has(key)) return new Response(store.get(key));
      }
      return undefined;
    },
  };

  return { stores, caches };
}

function makeDoc(scriptPaths: string[] = [], visibilityState = "visible") {
  const scripts = scriptPaths.map((src) => ({
    src: ORIGIN + src,
    getAttribute: (name: string) => (name === "src" ? src : null),
  }));
  return Object.assign(new EventTarget(), {
    visibilityState,
    scripts,
    querySelectorAll: () => scripts,
  });
}

describe("audit gp43-03: offline copy release races with SW install, timeout, and concurrent saves", () => {
  const quota = new DOMException("", "QuotaExceededError");
  const bytes = new Uint8Array(128);

  beforeEach(() => {
    resetOfflineCopyReleaseForTests();
    vi.stubGlobal("location", { origin: ORIGIN });
    vi.stubGlobal("document", makeDoc(["/_next/static/chunks/app-v3.js"]));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("stage 2 never clears a newer service worker cache that is installing and not yet in VERSIONS_KEY", async () => {
    const fake = createFakeCacheStorage({
      [META_CACHE]: { [VERSIONS_KEY]: JSON.stringify(["layerling-v1", "layerling-v2", "layerling-v3"]) },
      "layerling-v1": { "/_next/static/chunks/app-v1.js": "v1" },
      "layerling-v2": { "/_next/static/chunks/app-v2.js": "v2" },
      "layerling-v3": { "/": "<v3>", "/_next/static/chunks/app-v3.js": "v3" },
      // SW v4 opened its cache during install, before activate updates VERSIONS_KEY.
      "layerling-v4": { "/": "<v4>", "/_next/static/chunks/app-v4.js": "v4" },
    });
    vi.stubGlobal("caches", fake.caches);

    const res = await releaseOfflineCopy(2);
    expect(res).toMatchObject({ stage: 2, released: true, entries: 2, cachesCleared: 2 });
    expect(fake.stores.get("layerling-v1")?.size).toBe(0);
    expect(fake.stores.get("layerling-v2")?.size).toBe(0);
    expect(fake.stores.get("layerling-v3")?.size).toBe(2);
    // Installing SW v4 cache must stay intact so offline reload works once v4 activates.
    expect(fake.stores.get("layerling-v4")?.get("/")).toBe("<v4>");
    expect(fake.stores.get("layerling-v4")?.get("/_next/static/chunks/app-v4.js")).toBe("v4");
  });

  it("SW install skips and cleans up guide caching if stage 1 frees the guide while install is already running", async () => {
    const server = new Map<string, string>([
      ["/", "<v2>"],
      ["/_next/static/chunks/app-v2.js", "v2"],
    ]);
    for (let i = 0; i < 30; i += 1) {
      server.set(`/guide/page-${i}.html`, `<h1>Page ${i}</h1>`);
    }

    const fake = createFakeCacheStorage({
      [META_CACHE]: { [VERSIONS_KEY]: JSON.stringify(["layerling-v1"]) },
      "layerling-v1": { "/": "<v1>" },
      [GUIDE_CACHE]: { "/guide/old.html?h=old": "old" },
    });
    vi.stubGlobal("caches", fake.caches);

    let pausePrecache!: () => void;
    let precachePaused!: () => void;
    const hitPrecache = new Promise<void>((resolve) => { precachePaused = resolve; });
    const precacheGate = new Promise<void>((resolve) => { pausePrecache = resolve; });

    const fetchFromServer = async (request: string | { url: string }) => {
      const url = typeof request === "string" ? request : request.url;
      const path = url.startsWith(ORIGIN) ? url.slice(ORIGIN.length) : url;
      if (path === "/_next/static/chunks/app-v2.js") {
        precachePaused();
        await precacheGate;
      }
      return server.has(path) ? new Response(server.get(path)) : new Response("missing", { status: 404 });
    };
    class FakeRequest {
      url: string;
      constructor(url: string) { this.url = url; }
    }
    type Handler = (event: Record<string, unknown>) => void;
    const handlers = new Map<string, Handler>();
    const self = {
      location: { origin: ORIGIN },
      addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
      skipWaiting: async () => undefined,
      clients: { claim: async () => undefined },
    };

    const paths = [...server.keys()].sort();
    const hashes = Object.fromEntries(paths.map((p) => [p, contentHash(server.get(p)!)]));
    new Function("self", "caches", "fetch", "Request", "Response", "crypto", serviceWorkerSource("v2", paths, hashes))(
      self,
      fake.caches,
      fetchFromServer,
      FakeRequest,
      Response,
      webcrypto,
    );

    const installWaits: Promise<unknown>[] = [];
    handlers.get("install")?.({ waitUntil: (promise: Promise<unknown>) => installWaits.push(promise) });
    await hitPrecache;

    // While SW v2 is mid-PRECACHE, Stage 1 frees the guide and writes GUIDE_RELEASED_KEY.
    const stage1 = await releaseOfflineCopy(1);
    expect(stage1.released).toBe(true);
    expect(fake.stores.get(GUIDE_CACHE)?.size).toBe(0);
    expect(fake.stores.get(META_CACHE)?.has(GUIDE_RELEASED_KEY)).toBe(true);

    // Let SW v2 finish install + activate.
    pausePrecache();
    await Promise.all(installWaits);
    const activateWaits: Promise<unknown>[] = [];
    handlers.get("activate")?.({ waitUntil: (promise: Promise<unknown>) => activateWaits.push(promise) });
    await Promise.all(activateWaits);

    // Program v2 is stored intact, and the guide was NOT re-filled.
    expect(fake.stores.get("layerling-v2")?.get("/")).toBe("<v2>");
    expect(fake.stores.get(GUIDE_CACHE)?.size).toBe(0);
  });

  it("stage 1 still writes GUIDE_RELEASED_KEY even when deleting entries finishes after timeoutMs", async () => {
    vi.useFakeTimers();
    const fake = createFakeCacheStorage({
      [GUIDE_CACHE]: { "/guide/index.html?h=1": "<h1>guide</h1>" },
      [META_CACHE]: {},
    });
    const origOpen = fake.caches.open;
    let releaseDelete!: () => void;
    fake.caches.open = async (name: string) => {
      const cache = await origOpen(name);
      if (name !== GUIDE_CACHE) return cache;
      const origDelete = cache.delete.bind(cache);
      return {
        ...cache,
        async delete(request: string | { url: string }) {
          await new Promise<void>((resolve) => { releaseDelete = resolve; });
          return origDelete(request);
        },
      };
    };
    vi.stubGlobal("caches", fake.caches);

    const pending = releaseOfflineCopy(1, { timeoutMs: 200 });
    await vi.advanceTimersByTimeAsync(250);
    // Caller timed out cleanly without hanging.
    expect(await pending).toEqual({ stage: 1, released: false, entries: 0, cachesCleared: 0 });
    // Now the in-flight delete finishes after deadline.
    releaseDelete();
    await vi.advanceTimersByTimeAsync(50);

    expect(fake.stores.get(GUIDE_CACHE)?.size).toBe(0);
    expect(fake.stores.get(META_CACHE)?.has(GUIDE_RELEASED_KEY)).toBe(true);
  });

  it("concurrent same-tab saves share in-flight stage 1 instead of escalating to stage 2", async () => {
    const fake = createFakeCacheStorage({
      [GUIDE_CACHE]: { "/guide/index.html?h=1": "<h1>guide</h1>" },
      [META_CACHE]: { [VERSIONS_KEY]: JSON.stringify(["layerling-v1", "layerling-v3"]) },
      "layerling-v1": { "/_next/static/chunks/app-v1.js": "v1" },
      "layerling-v3": { "/_next/static/chunks/app-v3.js": "v3" },
    });
    let releaseDelete!: () => void;
    let deleteStarted!: () => void;
    const hitDelete = new Promise<void>((resolve) => { deleteStarted = resolve; });
    const origOpen = fake.caches.open;
    fake.caches.open = async (name: string) => {
      const cache = await origOpen(name);
      if (name !== GUIDE_CACHE) return cache;
      const origDelete = cache.delete.bind(cache);
      return {
        ...cache,
        async delete(request: string | { url: string }) {
          deleteStarted();
          await new Promise<void>((resolve) => { releaseDelete = resolve; });
          return origDelete(request);
        },
      };
    };
    vi.stubGlobal("caches", fake.caches);

    const write = vi.fn(async () => {
      if ((fake.stores.get(GUIDE_CACHE)?.size ?? 0) > 0) throw quota;
    });

    const save1 = retryQuotaWrite(write, () => false, vi.fn())(bytes);
    await hitDelete;
    // Second save hits quota in the same tab while save1 is deleting the guide.
    const save2 = retryQuotaWrite(write, () => false, vi.fn())(bytes);
    await Promise.resolve();
    await Promise.resolve();

    releaseDelete();
    await Promise.all([save1, save2]);

    // Stage 1 freed enough room for both saves; stage 2 must NOT have wiped layerling-v1.
    expect(fake.stores.get(GUIDE_CACHE)?.size).toBe(0);
    expect(fake.stores.get("layerling-v1")?.size).toBe(1);
  });

  it("second tab retries write without wiping stage 2 when another tab just freed the guide (even when hidden)", async () => {
    vi.stubGlobal("document", makeDoc(["/_next/static/chunks/app-v3.js"], "hidden"));
    // Tab A already emptied layerling-guide and wrote GUIDE_RELEASED_KEY moments ago.
    const fake = createFakeCacheStorage({
      [GUIDE_CACHE]: {},
      [META_CACHE]: {
        [VERSIONS_KEY]: JSON.stringify(["layerling-v1", "layerling-v3"]),
        [GUIDE_RELEASED_KEY]: JSON.stringify({ at: Date.now() - 50 }),
      },
      "layerling-v1": { "/_next/static/chunks/app-v1.js": "v1" },
      "layerling-v3": { "/_next/static/chunks/app-v3.js": "v3" },
    });
    vi.stubGlobal("caches", fake.caches);

    // First write hit quota right before Tab A finished freeing; second write now succeeds.
    const write = vi.fn(async () => {}).mockRejectedValueOnce(quota);
    await retryQuotaWrite(write, () => false, vi.fn())(bytes);

    expect(write).toHaveBeenCalledTimes(2);
    // Older program version stays untouched because retrying after Tab A's stage 1 succeeded.
    expect(fake.stores.get("layerling-v1")?.size).toBe(1);
  });

  it("SW install cleans up guide entries added mid-GUIDE if stage 1 frees the guide halfway through", async () => {
    const server = new Map<string, string>([["/", "<v2>"]]);
    for (let i = 0; i < 25; i += 1) {
      server.set(`/guide/page-${i}.html`, `<h1>Page ${i}</h1>`);
    }
    const fake = createFakeCacheStorage({
      [META_CACHE]: { [VERSIONS_KEY]: JSON.stringify(["layerling-v1"]) },
      "layerling-v1": { "/": "<v1>" },
    });
    vi.stubGlobal("caches", fake.caches);

    let pauseGuide!: () => void;
    let guidePausedHere!: () => void;
    const hitGuide = new Promise<void>((resolve) => { guidePausedHere = resolve; });
    const guideGate = new Promise<void>((resolve) => { pauseGuide = resolve; });

    const fetchFromServer = async (request: string | { url: string }) => {
      const url = typeof request === "string" ? request : request.url;
      const path = url.startsWith(ORIGIN) ? url.slice(ORIGIN.length) : url;
      if (path === "/guide/page-9.html") {
        guidePausedHere();
        await guideGate;
      }
      return server.has(path) ? new Response(server.get(path)) : new Response("missing", { status: 404 });
    };
    class FakeRequest {
      url: string;
      constructor(url: string) { this.url = url; }
    }
    type Handler = (event: Record<string, unknown>) => void;
    const handlers = new Map<string, Handler>();
    const self = {
      location: { origin: ORIGIN },
      addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
      skipWaiting: async () => undefined,
      clients: { claim: async () => undefined },
    };

    const paths = [...server.keys()].sort();
    const hashes = Object.fromEntries(paths.map((p) => [p, contentHash(server.get(p)!)]));
    new Function("self", "caches", "fetch", "Request", "Response", "crypto", serviceWorkerSource("v2", paths, hashes))(
      self,
      fake.caches,
      fetchFromServer,
      FakeRequest,
      Response,
      webcrypto,
    );

    const installWaits: Promise<unknown>[] = [];
    handlers.get("install")?.({ waitUntil: (promise: Promise<unknown>) => installWaits.push(promise) });
    await hitGuide;

    // Some guide entries are already stored; Stage 1 clears them and records GUIDE_RELEASED_KEY.
    expect((fake.stores.get(GUIDE_CACHE)?.size ?? 0)).toBeGreaterThan(0);
    const stage1 = await releaseOfflineCopy(1);
    expect(stage1.released).toBe(true);

    pauseGuide();
    await Promise.all(installWaits);

    // Program v2 finished, and any guide entries written after Stage 1 were cleaned up.
    expect(fake.stores.get("layerling-v2")?.get("/")).toBe("<v2>");
    expect(fake.stores.get(GUIDE_CACHE)?.size).toBe(0);
  });

  it("timeout on a slow PC or pagehide does not lock out stage retry for 10 minutes", async () => {
    vi.useFakeTimers();
    const fake = createFakeCacheStorage({
      [GUIDE_CACHE]: { "/guide/index.html?h=1": "<h1>guide</h1>" },
      [META_CACHE]: {},
    });
    let failFirstDelete = true;
    let releaseFirstDelete!: () => void;
    const origOpen = fake.caches.open;
    fake.caches.open = async (name: string) => {
      const cache = await origOpen(name);
      if (name !== GUIDE_CACHE) return cache;
      const origDelete = cache.delete.bind(cache);
      return {
        ...cache,
        async delete(request: string | { url: string }) {
          if (failFirstDelete) {
            failFirstDelete = false;
            await new Promise<void>((resolve) => { releaseFirstDelete = resolve; });
            return false;
          }
          return origDelete(request);
        },
      };
    };
    vi.stubGlobal("caches", fake.caches);

    // First attempt times out after 3 s on a slow PC while delete is still pending and eventually returns false.
    const first = releaseOfflineCopy(1, { timeoutMs: 3000 });
    await vi.advanceTimersByTimeAsync(3100);
    expect(await first).toEqual({ stage: 1, released: false, entries: 0, cachesCleared: 0 });
    releaseFirstDelete();
    await vi.advanceTimersByTimeAsync(50);

    // Next save 5 seconds later must NOT be locked out for 10 minutes; it must succeed in freeing the guide.
    await vi.advanceTimersByTimeAsync(5000);
    const second = await releaseOfflineCopy(1, { timeoutMs: 3000 });
    expect(second).toMatchObject({ stage: 1, released: true, entries: 1, cachesCleared: 1 });
    expect(fake.stores.get(GUIDE_CACHE)?.size).toBe(0);

    // Same for pagehide interrupting a failed/aborted attempt before completion.
    resetOfflineCopyReleaseForTests();
    fake.stores.get(GUIDE_CACHE)!.set("/guide/p2.html?h=2", "<h1>p2</h1>");
    const win = new EventTarget();
    vi.stubGlobal("window", win);
    failFirstDelete = true;
    const third = releaseOfflineCopy(1, { timeoutMs: 3000 });
    await vi.advanceTimersByTimeAsync(20);
    win.dispatchEvent(new Event("pagehide"));
    expect(await third).toEqual({ stage: 1, released: false, entries: 0, cachesCleared: 0 });
    releaseFirstDelete();
    await vi.advanceTimersByTimeAsync(50);
    const fourth = await releaseOfflineCopy(1, { timeoutMs: 3000 });
    expect(fourth).toMatchObject({ stage: 1, released: true, entries: 1, cachesCleared: 1 });
  });

  it("slow-PC stage 1 that finishes deleting right after the 3 s timeout lets the next save retry without escalating to stage 2", async () => {
    vi.useFakeTimers();
    const fake = createFakeCacheStorage({
      [GUIDE_CACHE]: { "/guide/index.html?h=1": "<h1>guide</h1>" },
      [META_CACHE]: { [VERSIONS_KEY]: JSON.stringify(["layerling-v1", "layerling-v2"]) },
      "layerling-v1": { "/_next/static/chunks/app-v1.js": "v1" },
      "layerling-v2": { "/_next/static/chunks/app-v2.js": "v2" },
    });
    let releaseDelete!: () => void;
    const origOpen = fake.caches.open;
    fake.caches.open = async (name: string) => {
      const cache = await origOpen(name);
      if (name !== GUIDE_CACHE) return cache;
      const origDelete = cache.delete.bind(cache);
      return {
        ...cache,
        async delete(request: string | { url: string }) {
          await new Promise<void>((resolve) => { releaseDelete = resolve; });
          return origDelete(request);
        },
      };
    };
    vi.stubGlobal("caches", fake.caches);

    // Call 1 times out at 3 s; deletion actually completes at 3.5 s.
    const first = releaseOfflineCopy(1, { timeoutMs: 3000 });
    await vi.advanceTimersByTimeAsync(3050);
    expect(await first).toEqual({ stage: 1, released: false, entries: 0, cachesCleared: 0 });
    releaseDelete();
    await vi.advanceTimersByTimeAsync(500);
    expect(fake.stores.get(GUIDE_CACHE)?.size).toBe(0);

    // A save hitting quota 1 s later should still observe that stage 1 freed space instead of skipping stage 1 for 10 min.
    const second = await releaseOfflineCopy(1, { timeoutMs: 3000 });
    expect(second.released || second.releasedElsewhere).toBe(true);
  });

  it("SW finishing GUIDE while stage 1 delete is still in flight does not leave newly written guide entries behind", async () => {
    const server = new Map<string, string>([["/", "<v2>"]]);
    for (let i = 0; i < 6; i += 1) {
      server.set(`/guide/page-${i}.html`, `<h1>Page ${i}</h1>`);
    }
    const fake = createFakeCacheStorage({
      [META_CACHE]: { [VERSIONS_KEY]: JSON.stringify(["layerling-v1"]) },
      "layerling-v1": { "/": "<v1>" },
      [GUIDE_CACHE]: { "/guide/old.html?h=old": "old" },
    });

    // Pause Stage 1's delete of /guide/old.html so the SW finishes writing all 6 guide pages before delete resolves.
    let deleteStarted!: () => void;
    let releaseDelete!: () => void;
    const hitDelete = new Promise<void>((resolve) => { deleteStarted = resolve; });
    const deleteGate = new Promise<void>((resolve) => { releaseDelete = resolve; });
    const origOpen = fake.caches.open;
    let pauseOldDelete = true;
    fake.caches.open = async (name: string) => {
      const cache = await origOpen(name);
      if (name !== GUIDE_CACHE) return cache;
      const origDelete = cache.delete.bind(cache);
      return {
        ...cache,
        async delete(request: string | { url: string }) {
          const path = typeof request === "string" ? request : request.url.slice(ORIGIN.length);
          if (pauseOldDelete && path === "/guide/old.html?h=old") {
            pauseOldDelete = false;
            deleteStarted();
            await deleteGate;
          }
          return origDelete(request);
        },
      };
    };
    vi.stubGlobal("caches", fake.caches);

    // Start Stage 1; it grabs ["/guide/old.html?h=old"] and pauses mid-delete.
    const stage1Promise = releaseOfflineCopy(1);
    await hitDelete;

    // Now an installing SW runs its GUIDE loop and completes install while Stage 1's delete is still in flight.
    class FakeRequest {
      url: string;
      constructor(url: string) { this.url = url; }
    }
    type Handler = (event: Record<string, unknown>) => void;
    const handlers = new Map<string, Handler>();
    const self = {
      location: { origin: ORIGIN },
      addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
      skipWaiting: async () => undefined,
      clients: { claim: async () => undefined },
    };
    const fetchFromServer = async (request: string | { url: string }) => {
      const url = typeof request === "string" ? request : request.url;
      const path = url.startsWith(ORIGIN) ? url.slice(ORIGIN.length) : url;
      return server.has(path) ? new Response(server.get(path)) : new Response("missing", { status: 404 });
    };
    const paths = [...server.keys()].sort();
    const hashes = Object.fromEntries(paths.map((p) => [p, contentHash(server.get(p)!)]));
    new Function("self", "caches", "fetch", "Request", "Response", "crypto", serviceWorkerSource("v2", paths, hashes))(
      self,
      fake.caches,
      fetchFromServer,
      FakeRequest,
      Response,
      webcrypto,
    );
    const installWaits: Promise<unknown>[] = [];
    handlers.get("install")?.({ waitUntil: (promise: Promise<unknown>) => installWaits.push(promise) });
    await Promise.all(installWaits);

    // Now Stage 1's delete finishes.
    releaseDelete();
    const stage1 = await stage1Promise;
    expect(stage1.released).toBe(true);
    expect(fake.stores.get(GUIDE_CACHE)?.size).toBe(0);
    expect(fake.stores.get(META_CACHE)?.has(GUIDE_RELEASED_KEY)).toBe(true);
  });
});
