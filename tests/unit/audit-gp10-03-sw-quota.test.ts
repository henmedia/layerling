import { webcrypto } from "node:crypto";
import { describe, expect, it } from "vitest";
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

  const fetchFromServer = (request: string | { url: string }) => {
    const url = typeof request === "string" ? request : request.url;
    const path = url.startsWith(ORIGIN) ? url.slice(ORIGIN.length) : url;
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
  it("cleans up partial new version cache and newly added guide entries on QuotaExceededError without touching the active version", async () => {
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

    await expect(v2Harness.runInstall("v2", false)).rejects.toThrow(/quota/i);

    // Partial layerling-v2 cache must be deleted so origin storage is not left full for IndexedDB autosaves.
    expect(v2Harness.stores.has("layerling-v2")).toBe(false);
    // Active v1 cache and its pre-existing guide page must remain intact.
    expect(v2Harness.stores.get("layerling-v1")?.get("/")).toBe("<html>v1</html>");
    expect([...(v2Harness.stores.get("layerling-guide")?.keys() ?? [])]).toEqual(guideV1Keys);
  });

  it("writes nothing more after the clean-up, however many files were still to come", async () => {
    const files = new Map<string, string>([["/", "<html>v2</html>"]]);
    for (let page = 0; page < 60; page += 1) files.set(`/guide/page-${page}.html`, `<h1>${page}</h1>`);
    const harness = createQuotaSwHarness(files);
    harness.setMaxTotalEntries(20);
    await expect(harness.runInstall("v2", false)).rejects.toThrow(/quota/i);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(harness.stores.has("layerling-v2")).toBe(false);
    expect([...(harness.stores.get("layerling-guide")?.keys() ?? [])]).toEqual([]);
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
