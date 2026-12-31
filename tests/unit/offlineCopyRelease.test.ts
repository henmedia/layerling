import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveWithLessHistoryIfNeeded } from "@/lib/historyTrim";
import {
  FONT_CACHE,
  GUIDE_CACHE,
  GUIDE_RELEASE_PAUSE_MS,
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
  const cacheDeletes: string[] = [];
  const entryDeletes: Array<{ cache: string; path: string }> = [];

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
        entryDeletes.push({ cache: name, path });
        return store.delete(path);
      },
    };
  };

  const caches = {
    open: async (name: string) => cacheFor(name),
    keys: async () => [...stores.keys()],
    delete: async (name: string) => {
      cacheDeletes.push(name);
      return stores.delete(name);
    },
    async match(key: string, options?: { cacheName?: string }) {
      const names = options?.cacheName ? [options.cacheName] : [...stores.keys()];
      for (const name of names) {
        const store = stores.get(name);
        if (store?.has(key)) return new Response(store.get(key));
      }
      return undefined;
    },
  };

  return { stores, caches, cacheDeletes, entryDeletes };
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

describe("offline copy release on quota refusal (#2565)", () => {
  const quota = new DOMException("", "QuotaExceededError");
  const bytes = new Uint8Array(256);

  beforeEach(() => {
    resetOfflineCopyReleaseForTests();
    vi.useFakeTimers();
    vi.stubGlobal("location", { origin: ORIGIN });
    vi.stubGlobal("document", makeDoc(["/_next/static/chunks/shared.js", "/_next/static/chunks/app-v3.js"]));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("stage 1 alone frees the guide entries one by one, remembers the pause in layerling-meta, keeps undo steps, and reports MB + entries", async () => {
    const fake = createFakeCacheStorage({
      [GUIDE_CACHE]: {
        "/guide/index.html?h=1": "<h1>guide</h1>",
        "/guide/shapes.html?h=2": "<h1>shapes</h1>",
      },
      [META_CACHE]: {
        [VERSIONS_KEY]: JSON.stringify(["layerling-v1", "layerling-v2", "layerling-v3"]),
      },
      "layerling-v1": { "/_next/static/chunks/app-v1.js": "v1" },
      "layerling-v3": { "/_next/static/chunks/app-v3.js": "v3" },
    });
    vi.stubGlobal("caches", fake.caches);
    let usage = 310 * 1024 * 1024;
    vi.stubGlobal("navigator", {
      storage: {
        estimate: vi.fn(async () => ({
          usage: fake.stores.get(GUIDE_CACHE)?.size ? usage : usage - 96 * 1024 * 1024,
          quota: 10 * 1024 * 1024 * 1024,
        })),
      },
    });

    const write = vi.fn(async () => {
      if ((fake.stores.get(GUIDE_CACHE)?.size ?? 0) > 0) throw quota;
    });
    const pack = vi.fn(async () => bytes);
    const report = vi.fn();

    const result = await saveWithLessHistoryIfNeeded([1, 2, 3], 2, pack, retryQuotaWrite(write, () => false, report));
    expect(result).toEqual({});
    expect(pack).toHaveBeenCalledOnce();
    expect(write).toHaveBeenCalledTimes(2);
    expect(fake.stores.get(GUIDE_CACHE)?.size).toBe(0);
    expect(fake.cacheDeletes).toEqual([]);
    // Stage 2 was not needed: older version stays untouched.
    expect(fake.stores.get("layerling-v1")?.size).toBe(1);
    expect(fake.stores.get("layerling-v3")?.size).toBe(1);
    // Pause timestamp recorded in layerling-meta.
    const marker = JSON.parse(fake.stores.get(META_CACHE)!.get(GUIDE_RELEASED_KEY)!);
    expect(typeof marker.at).toBe("number");
    // Bug report names what was freed (entries + MB) and that the write succeeded.
    expect(report).toHaveBeenCalledOnce();
    expect(report).toHaveBeenCalledWith(expect.stringMatching(/freed offline guide copy \(2 entries, 96 MB\).*succeeded/));
  });

  it("stage 2 runs when stage 1 is not enough, clears older versions, keeps newest + fonts + meta, and drops no undo steps", async () => {
    const fake = createFakeCacheStorage({
      [GUIDE_CACHE]: { "/guide/index.html?h=1": "<h1>guide</h1>" },
      [META_CACHE]: { [VERSIONS_KEY]: JSON.stringify(["layerling-v1", "layerling-v2", "layerling-v3"]) },
      [FONT_CACHE]: { "/fonts/japanese/abc/base.typeface.json": "font" },
      "layerling-v1": { "/_next/static/chunks/shared.js": "s", "/_next/static/chunks/app-v1.js": "v1" },
      "layerling-v2": { "/_next/static/chunks/shared.js": "s", "/_next/static/chunks/app-v2.js": "v2" },
      "layerling-v3": { "/_next/static/chunks/shared.js": "s", "/_next/static/chunks/app-v3.js": "v3" },
    });
    vi.stubGlobal("caches", fake.caches);

    const write = vi.fn(async () => {
      const olderCount = (fake.stores.get("layerling-v1")?.size ?? 0) + (fake.stores.get("layerling-v2")?.size ?? 0);
      if (olderCount > 0) throw quota;
    });
    const pack = vi.fn(async () => bytes);
    const report = vi.fn();

    const result = await saveWithLessHistoryIfNeeded([1, 2, 3], 2, pack, retryQuotaWrite(write, () => false, report));
    expect(result).toEqual({});
    expect(pack).toHaveBeenCalledOnce();
    expect(write).toHaveBeenCalledTimes(3);
    expect(fake.cacheDeletes).toEqual([]);
    expect(fake.stores.get(GUIDE_CACHE)?.size).toBe(0);
    expect(fake.stores.get("layerling-v1")?.size).toBe(0);
    expect(fake.stores.get("layerling-v2")?.size).toBe(0);
    // Newest version, fonts, and meta stay intact.
    expect(fake.stores.get("layerling-v3")?.size).toBe(2);
    expect(fake.stores.get(FONT_CACHE)?.size).toBe(1);
    expect(fake.stores.get(META_CACHE)?.has(VERSIONS_KEY)).toBe(true);
    expect(report).toHaveBeenCalledTimes(2);
    expect(report.mock.calls[0][0]).toMatch(/freed offline guide copy \(1 entry\).*failed/);
    expect(report.mock.calls[1][0]).toMatch(/freed older offline versions \(2\) \(4 entries\).*succeeded/);
  });

  it("keeps the older version that holds a script this page runs while still clearing other older versions", async () => {
    vi.stubGlobal("document", makeDoc(["/_next/static/chunks/shared.js", "/_next/static/chunks/app-v2.js"]));
    const fake = createFakeCacheStorage({
      [META_CACHE]: { [VERSIONS_KEY]: JSON.stringify(["layerling-v1", "layerling-v2", "layerling-v3"]) },
      "layerling-v1": { "/_next/static/chunks/shared.js": "s", "/_next/static/chunks/app-v1.js": "v1" },
      "layerling-v2": { "/_next/static/chunks/shared.js": "s", "/_next/static/chunks/app-v2.js": "v2", "/_next/static/chunks/cad-worker-v2.js": "w2" },
      "layerling-v3": { "/_next/static/chunks/shared.js": "s", "/_next/static/chunks/app-v3.js": "v3" },
    });
    vi.stubGlobal("caches", fake.caches);

    const res = await releaseOfflineCopy(2);
    expect(res).toMatchObject({ stage: 2, released: true, entries: 2, cachesCleared: 1 });
    expect(fake.stores.get("layerling-v1")?.size).toBe(0);
    expect(fake.stores.get("layerling-v2")?.size).toBe(3);
    expect(fake.stores.get("layerling-v3")?.size).toBe(2);
  });

  it("skips stage 2 when /__layerling-versions cannot be read", async () => {
    const fake = createFakeCacheStorage({
      [META_CACHE]: { [VERSIONS_KEY]: "{not-json" },
      "layerling-v1": { "/_next/static/chunks/app-v1.js": "v1" },
      "layerling-v2": { "/_next/static/chunks/app-v2.js": "v2" },
    });
    vi.stubGlobal("caches", fake.caches);

    const res = await releaseOfflineCopy(2);
    expect(res).toEqual({ stage: 2, released: false, entries: 0, cachesCleared: 0 });
    expect(fake.stores.get("layerling-v1")?.size).toBe(1);
    expect(fake.stores.get("layerling-v2")?.size).toBe(1);
  });

  it("does nothing when there is nothing to release and runs each stage at most once in ten minutes", async () => {
    const fake = createFakeCacheStorage({
      [GUIDE_CACHE]: {},
      [META_CACHE]: { [VERSIONS_KEY]: JSON.stringify(["layerling-v3"]) },
      "layerling-v3": { "/_next/static/chunks/app-v3.js": "v3" },
    });
    vi.stubGlobal("caches", fake.caches);
    const keysSpy = vi.spyOn(fake.caches, "keys");

    const write = vi.fn(async () => { throw quota; });
    const report = vi.fn();
    const save = retryQuotaWrite(write, () => false, report)(bytes);
    const rejection = expect(save).rejects.toBe(quota);
    await vi.runAllTimersAsync();
    await rejection;

    // Nothing to release -> straight to the 350 ms retry (1 initial + 1 retry = 2 writes).
    expect(write).toHaveBeenCalledTimes(2);
    expect(fake.stores.get(META_CACHE)?.has(GUIDE_RELEASED_KEY)).toBe(false);
    expect(keysSpy).toHaveBeenCalledTimes(2);

    // A second save soon after does not scan caches again even if entries appear.
    fake.stores.get(GUIDE_CACHE)!.set("/guide/new.html?h=1", "new");
    const write2 = vi.fn(async () => { throw quota; });
    const save2 = retryQuotaWrite(write2, () => false, vi.fn())(bytes);
    const rejection2 = expect(save2).rejects.toBe(quota);
    await vi.runAllTimersAsync();
    await rejection2;
    expect(keysSpy).toHaveBeenCalledTimes(2);
    expect(fake.stores.get(GUIDE_CACHE)?.size).toBe(1);

    // A window left open for long gets new versions meanwhile: ten minutes later it looks again.
    await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
    const write3 = vi.fn(async () => {
      if ((fake.stores.get(GUIDE_CACHE)?.size ?? 0) > 0) throw quota;
    });
    await retryQuotaWrite(write3, () => false, vi.fn())(bytes);
    expect(write3).toHaveBeenCalledTimes(2);
  });

  it("handles missing, throwing, and hanging caches without throwing or hanging the save", async () => {
    // Missing caches.
    vi.stubGlobal("caches", undefined);
    expect(await releaseOfflineCopy(1)).toEqual({ stage: 1, released: false, entries: 0, cachesCleared: 0 });

    // Throwing caches.
    resetOfflineCopyReleaseForTests();
    vi.stubGlobal("caches", {
      keys: async () => { throw new Error("SecurityError"); },
      open: async () => { throw new Error("SecurityError"); },
    });
    expect(await releaseOfflineCopy(1)).toEqual({ stage: 1, released: false, entries: 0, cachesCleared: 0 });
    expect(await releaseOfflineCopy(2)).toEqual({ stage: 2, released: false, entries: 0, cachesCleared: 0 });

    // Hanging caches: bounded by timeout and falls through to normal retry.
    resetOfflineCopyReleaseForTests();
    vi.stubGlobal("caches", {
      keys: () => new Promise(() => {}),
      open: () => new Promise(() => {}),
    });
    const write = vi.fn(async () => {}).mockRejectedValueOnce(quota);
    const save = retryQuotaWrite(write, () => false, vi.fn())(bytes);
    await vi.advanceTimersByTimeAsync(6400);
    await save;
    expect(write).toHaveBeenCalledTimes(2);
  });

  it("stops cleanly when superseded while releasing", async () => {
    let stale = false;
    const fake = createFakeCacheStorage({
      [GUIDE_CACHE]: { "/guide/index.html?h=1": "<h1>guide</h1>" },
    });
    const openOrig = fake.caches.open;
    fake.caches.open = async (name: string) => {
      stale = true;
      return openOrig(name);
    };
    vi.stubGlobal("caches", fake.caches);

    const write = vi.fn(async () => { throw quota; });
    const pack = vi.fn(async () => bytes);
    const save = saveWithLessHistoryIfNeeded([1, 2], 1, pack, retryQuotaWrite(write, () => stale, vi.fn()));
    await expect(save).rejects.toThrow("superseded");
    expect(write).toHaveBeenCalledOnce();
    expect(pack).toHaveBeenCalledOnce();
  });

  it("allows a hidden tab to free the offline copy and rescue the save without waiting 350 ms", async () => {
    vi.stubGlobal("document", makeDoc(["/_next/static/chunks/app-v3.js"], "hidden"));
    const fake = createFakeCacheStorage({
      [GUIDE_CACHE]: { "/guide/index.html?h=1": "<h1>guide</h1>" },
    });
    vi.stubGlobal("caches", fake.caches);

    const write = vi.fn(async () => {
      if ((fake.stores.get(GUIDE_CACHE)?.size ?? 0) > 0) throw quota;
    });
    await retryQuotaWrite(write, () => false, vi.fn())(bytes);
    expect(write).toHaveBeenCalledTimes(2);
    expect(fake.stores.get(GUIDE_CACHE)?.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("service worker 30-day guide pause after offline copy release (#2565)", () => {
  type Handler = (event: Record<string, unknown>) => void;

  function createSwBrowser(server: Map<string, string>) {
    const fake = createFakeCacheStorage();
    const network: string[] = [];
    let online = true;
    const fetchFromServer = async (request: string | { url: string }) => {
      const url = typeof request === "string" ? request : request.url;
      const path = url.startsWith(ORIGIN) ? url.slice(ORIGIN.length) : url;
      if (!online) throw new TypeError("Failed to fetch");
      network.push(path);
      return server.has(path) ? new Response(server.get(path)) : new Response("missing", { status: 404 });
    };
    class FakeRequest {
      url: string;
      constructor(url: string) {
        this.url = url;
      }
    }
    let handlers = new Map<string, Handler>();
    const self = {
      location: { origin: ORIGIN },
      addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
      skipWaiting: async () => undefined,
      clients: { claim: async () => undefined },
    };
    const lifecycle = async (type: string) => {
      const waits: Promise<unknown>[] = [];
      handlers.get(type)?.({ waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
      await Promise.all(waits);
    };
    return {
      stores: fake.stores,
      network,
      setOnline(value: boolean) {
        online = value;
      },
      async install(version: string) {
        handlers = new Map();
        const paths = [...server.keys()].sort();
        const hashes = Object.fromEntries(paths.map((p) => [p, contentHash(server.get(p)!)]));
        new Function("self", "caches", "fetch", "Request", "Response", "crypto", serviceWorkerSource(version, paths, hashes))(
          self,
          fake.caches,
          fetchFromServer,
          FakeRequest,
          Response,
          webcrypto,
        );
        await lifecycle("install");
        await lifecycle("activate");
      },
      async request(path: string, mode = "no-cors") {
        let answer: Promise<Response> | undefined;
        handlers.get("fetch")?.({
          request: { method: "GET", url: ORIGIN + path, mode },
          respondWith: (promise: Promise<Response>) => {
            answer = promise;
          },
        });
        const response = await (answer ?? fetchFromServer(path));
        return { status: response.status, body: await response.text() };
      },
    };
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("skips storing the guide within 30 days of release, serves it from network online, never shows '/' offline, and stores it again after 30 days", async () => {
    const server = new Map([
      ["/", "<app>"],
      ["/guide/index.html", "<h1>Guide</h1>"],
      ["/guide/shapes.html", "<h1>Shapes</h1>"],
      ["/guide/search-index.json", "[1,2]"],
    ]);
    const now = 1_800_000_000_000;
    vi.spyOn(Date, "now").mockReturnValue(now);

    const client = createSwBrowser(server);
    await client.install("v1");
    expect(client.stores.get(GUIDE_CACHE)?.size).toBe(3);

    // Simulate Stage 1 release: empty guide cache + timestamp in layerling-meta.
    client.stores.get(GUIDE_CACHE)!.clear();
    client.stores.get(META_CACHE)!.set(GUIDE_RELEASED_KEY, JSON.stringify({ at: now }));

    // Next deploy 10 days later: program installs, guide is skipped.
    vi.spyOn(Date, "now").mockReturnValue(now + 10 * 24 * 60 * 60 * 1000);
    client.network.length = 0;
    await client.install("v2");
    expect(client.stores.get("layerling-v2")?.has("/")).toBe(true);
    expect(client.stores.get(GUIDE_CACHE)?.size).toBe(0);
    expect(client.network.filter((p) => p.startsWith("/guide/"))).toEqual([]);

    // Online with empty guide cache: guide page and search index come from the network.
    expect((await client.request("/guide/shapes.html", "navigate")).body).toBe("<h1>Shapes</h1>");
    expect((await client.request("/guide/search-index.json")).body).toBe("[1,2]");

    // Offline with empty guide cache: guide navigations fail instead of returning the start page "/".
    client.setOnline(false);
    await expect(client.request("/guide/shapes", "navigate")).rejects.toThrow("Failed to fetch");
    await expect(client.request("/guide/", "navigate")).rejects.toThrow("Failed to fetch");
    await expect(client.request("/guide/print-all.html", "navigate")).rejects.toThrow("Failed to fetch");
    // The app itself still starts offline.
    expect((await client.request("/", "navigate")).body).toBe("<app>");

    // Deploy after 30 days: guide is stored again.
    client.setOnline(true);
    vi.spyOn(Date, "now").mockReturnValue(now + GUIDE_RELEASE_PAUSE_MS + 1000);
    await client.install("v3");
    expect(client.stores.get(GUIDE_CACHE)?.size).toBe(3);
  });
});
