import { webcrypto } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GUIDE_RELEASE_PAUSE_MS, GUIDE_RELEASED_KEY } from "@/lib/offlineCopyRelease";
import { contentHash, serviceWorkerSource } from "../../scripts/generate-service-worker.mjs";

const ORIGIN = "https://layerling.test";
type Handler = (event: Record<string, unknown>) => void;

function createQuotaSwHarness(server: Map<string, string>) {
  const stores = new Map<string, Map<string, string>>();
  let maxTotalEntries = Number.POSITIVE_INFINITY;

  const totalEntries = () => {
    let count = 0;
    for (const store of stores.values()) count += store.size;
    return count;
  };

  const cacheFor = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      async match(key: string) {
        return store.has(key) ? new Response(store.get(key)) : undefined;
      },
      async put(key: string, response: Response) {
        const text = await response.text();
        if (!store.has(key) && totalEntries() >= maxTotalEntries) {
          const error = new Error("Storage quota exceeded");
          error.name = "QuotaExceededError";
          throw error;
        }
        store.set(key, text);
      },
      async keys() {
        return [...store.keys()].map((key) => ({ url: ORIGIN + key }));
      },
      async delete(request: string | { url: string }) {
        const key = typeof request === "string" ? request : request.url.slice(ORIGIN.length);
        return store.delete(key);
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

  const fetched: string[] = [];
  const fetchFromServer = (request: string | { url: string }) => {
    const url = typeof request === "string" ? request : request.url;
    const path = url.startsWith(ORIGIN) ? url.slice(ORIGIN.length) : url;
    fetched.push(path);
    return Promise.resolve(server.has(path) ? new Response(server.get(path)) : new Response("missing", { status: 404 }));
  };

  class FakeRequest {
    url: string;
    constructor(url: string) {
      this.url = url;
    }
  }

  const handlers = new Map<string, Handler>();
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
    skipWaiting: async () => undefined,
    clients: { claim: async () => undefined },
  };

  return {
    stores,
    fetched,
    setMaxTotalEntries(limit: number) {
      maxTotalEntries = limit;
    },
    async runInstall(version: string, activate = true) {
      const paths = [...server.keys()].sort();
      const hashes = Object.fromEntries(paths.map((p) => [p, contentHash(server.get(p)!)]));
      new Function("self", "caches", "fetch", "Request", "Response", "crypto", serviceWorkerSource(version, paths, hashes))(
        self,
        caches,
        fetchFromServer,
        FakeRequest,
        Response,
        webcrypto,
      );
      const steps = activate ? ["install", "activate"] : ["install"];
      for (const step of steps) {
        const waits: Promise<unknown>[] = [];
        handlers.get(step)?.({ waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
        await Promise.all(waits);
      }
    },
  };
}

describe("service worker update under full quota (audit gp10-03)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rolls back partial new version cache on PRECACHE QuotaExceededError without touching the active version", async () => {
    const v1Files = new Map<string, string>([
      ["/", "<html>v1</html>"],
      ["/_next/static/chunks/app-v1.js", "v1-app"],
      ["/guide/index.html", "<h1>guide v1</h1>"],
    ]);
    const harness = createQuotaSwHarness(v1Files);
    await harness.runInstall("v1", true);

    const guideV1Keys = [...(harness.stores.get("layerling-guide")?.keys() ?? [])];
    expect(guideV1Keys).toHaveLength(1);

    // Update to v2: 2 new program files; cap at 5 so only 1 of the 2 PRECACHE files fits.
    const v2Files = new Map<string, string>([
      ["/", "<html>v2</html>"],
      ["/_next/static/chunks/app-v2.js", "v2-app"],
      ["/guide/index.html", "<h1>guide v2</h1>"],
    ]);
    const v2Harness = createQuotaSwHarness(v2Files);
    for (const [name, store] of harness.stores) v2Harness.stores.set(name, new Map(store));
    v2Harness.setMaxTotalEntries(5);

    await expect(v2Harness.runInstall("v2", false)).rejects.toThrow(/quota/i);

    // Partial layerling-v2 cache must be deleted so origin storage is not left full for IndexedDB autosaves.
    expect(v2Harness.stores.has("layerling-v2")).toBe(false);
    // Active v1 cache and its pre-existing guide page must remain intact.
    expect(v2Harness.stores.get("layerling-v1")?.get("/")).toBe("<html>v1</html>");
    expect([...(v2Harness.stores.get("layerling-guide")?.keys() ?? [])]).toEqual(guideV1Keys);
  });

  it("keeps PRECACHE, cleans up newly added guide entries, pauses guide caching for 30 days, and resumes after the pause on guide QuotaExceededError", async () => {
    const now = 1_800_000_000_000;
    vi.spyOn(Date, "now").mockReturnValue(now);

    const v1Files = new Map<string, string>([
      ["/", "<html>v1</html>"],
      ["/_next/static/chunks/app-v1.js", "v1-app"],
      ["/guide/index.html", "<h1>guide v1</h1>"],
    ]);
    const harness = createQuotaSwHarness(v1Files);
    await harness.runInstall("v1", true);

    expect(harness.stores.has("layerling-v1")).toBe(true);
    const guideV1Keys = [...(harness.stores.get("layerling-guide")?.keys() ?? [])];
    expect(guideV1Keys).toHaveLength(1);

    // Update to v2: new program files + one changed guide page + one new guide page.
    // Allow storing the new program files and 1 new guide page, then fail with QuotaExceededError on the last guide page.
    const v2Files = new Map<string, string>([
      ["/", "<html>v2</html>"],
      ["/_next/static/chunks/app-v2.js", "v2-app"],
      ["/guide/index.html", "<h1>guide v2</h1>"],
      ["/guide/shapes.html", "<h1>shapes v2</h1>"],
    ]);
    // Pre-existing entries: layerling-v1 (2) + layerling-guide (1) + layerling-meta (1) = 4.
    // Cap at 7 so layerling-v2 (2) + 1 guide page fit, and the 2nd guide page hits QuotaExceededError.
    const v2Harness = createQuotaSwHarness(v2Files);
    for (const [name, store] of harness.stores) v2Harness.stores.set(name, new Map(store));
    v2Harness.setMaxTotalEntries(7);

    // Program install succeeds even though guide hit quota.
    await v2Harness.runInstall("v2", false);

    expect(v2Harness.stores.get("layerling-v2")?.get("/")).toBe("<html>v2</html>");
    expect(v2Harness.stores.get("layerling-v2")?.get("/_next/static/chunks/app-v2.js")).toBe("v2-app");
    // Active v1 cache and its pre-existing guide page remain intact; newly added v2 guide entries are removed.
    expect(v2Harness.stores.get("layerling-v1")?.get("/")).toBe("<html>v1</html>");
    expect([...(v2Harness.stores.get("layerling-guide")?.keys() ?? [])]).toEqual(guideV1Keys);
    // Pause marker written in layerling-meta so subsequent versions skip guide caching for 30 days.
    const marker = JSON.parse(v2Harness.stores.get("layerling-meta")!.get(GUIDE_RELEASED_KEY)!);
    expect(marker).toEqual({ at: now });

    // Next version (v3) 10 days later: guidePaused keeps install from fetching or storing guide files.
    vi.spyOn(Date, "now").mockReturnValue(now + 10 * 24 * 60 * 60 * 1000);
    const v3Files = new Map<string, string>([
      ["/", "<html>v3</html>"],
      ["/_next/static/chunks/app-v3.js", "v3-app"],
      ["/guide/index.html", "<h1>guide v3</h1>"],
      ["/guide/shapes.html", "<h1>shapes v3</h1>"],
    ]);
    const v3Harness = createQuotaSwHarness(v3Files);
    for (const [name, store] of v2Harness.stores) v3Harness.stores.set(name, new Map(store));
    await v3Harness.runInstall("v3", true);
    expect(v3Harness.stores.get("layerling-v3")?.get("/")).toBe("<html>v3</html>");
    expect(v3Harness.fetched.filter((p) => p.startsWith("/guide/"))).toEqual([]);

    // Version after the 30-day pause expires (v4): guide comes back normally when quota allows.
    vi.spyOn(Date, "now").mockReturnValue(now + GUIDE_RELEASE_PAUSE_MS + 1000);
    const v4Files = new Map<string, string>([
      ["/", "<html>v4</html>"],
      ["/_next/static/chunks/app-v4.js", "v4-app"],
      ["/guide/index.html", "<h1>guide v4</h1>"],
      ["/guide/shapes.html", "<h1>shapes v4</h1>"],
    ]);
    const v4Harness = createQuotaSwHarness(v4Files);
    for (const [name, store] of v3Harness.stores) v4Harness.stores.set(name, new Map(store));
    await v4Harness.runInstall("v4", true);
    expect(v4Harness.stores.get("layerling-v4")?.get("/")).toBe("<html>v4</html>");
    expect(v4Harness.stores.get("layerling-guide")?.size).toBe(2);
    expect(v4Harness.fetched.filter((p) => p.startsWith("/guide/")).sort()).toEqual(["/guide/index.html", "/guide/shapes.html"]);
  });

  it("writes nothing more after the clean-up, however many files were still to come", async () => {
    // Guide quota with 60 pages: program stays installed, guide entries are cleaned up and nothing more lands later.
    const guideFiles = new Map<string, string>([["/", "<html>v2</html>"]]);
    for (let page = 0; page < 60; page += 1) guideFiles.set(`/guide/page-${page}.html`, `<h1>${page}</h1>`);
    const guideHarness = createQuotaSwHarness(guideFiles);
    guideHarness.setMaxTotalEntries(20);
    await guideHarness.runInstall("v2", false);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(guideHarness.stores.get("layerling-v2")?.get("/")).toBe("<html>v2</html>");
    expect([...(guideHarness.stores.get("layerling-guide")?.keys() ?? [])]).toEqual([]);
    expect(guideHarness.stores.get("layerling-meta")?.has(GUIDE_RELEASED_KEY)).toBe(true);

    // PRECACHE quota with 60 chunks: install rejects, partial cache is deleted, and nothing more lands later.
    const appFiles = new Map<string, string>([["/", "<html>v2</html>"]]);
    for (let chunk = 0; chunk < 60; chunk += 1) appFiles.set(`/_next/static/chunks/c-${chunk}.js`, `chunk-${chunk}`);
    const appHarness = createQuotaSwHarness(appFiles);
    appHarness.setMaxTotalEntries(20);
    await expect(appHarness.runInstall("v2", false)).rejects.toThrow(/quota/i);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(appHarness.stores.has("layerling-v2")).toBe(false);
  });

  it("still completes a normal update when quota is sufficient", async () => {
    const files = new Map<string, string>([
      ["/", "<html>v1</html>"],
      ["/_next/static/chunks/app-v1.js", "v1-app"],
      ["/guide/index.html", "<h1>guide v1</h1>"],
    ]);
    const harness = createQuotaSwHarness(files);
    await harness.runInstall("v1", true);
    expect(harness.stores.get("layerling-v1")?.get("/")).toBe("<html>v1</html>");
    expect(harness.stores.get("layerling-guide")?.size).toBe(1);
  });
});
