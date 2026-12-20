import { webcrypto } from "node:crypto";
import { describe, expect, it } from "vitest";
import { contentHash, serviceWorkerSource } from "../../scripts/generate-service-worker.mjs";

const ORIGIN = "https://layerling.test";
type Handler = (event: Record<string, unknown>) => void;

function createFontSwHarness(server: Map<string, string>) {
  const stores = new Map<string, Map<string, string>>();
  let failPutForCache: string | null = null;
  let failOpenForCache: string | null = null;
  let networkFetches = 0;

  const cacheFor = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      async match(key: string) {
        return store.has(key) ? new Response(store.get(key)) : undefined;
      },
      async put(key: string, response: Response) {
        if (failPutForCache === name) {
          const error = new Error("Storage quota exceeded");
          error.name = "QuotaExceededError";
          throw error;
        }
        store.set(key, await response.text());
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
    open: async (name: string) => {
      if (failOpenForCache === name) throw new Error("Cache storage unavailable");
      return cacheFor(name);
    },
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
    networkFetches += 1;
    const url = typeof request === "string" ? request : request.url;
    const path = url.startsWith(ORIGIN) ? url.slice(ORIGIN.length) : url;
    return Promise.resolve(server.has(path) ? new Response(server.get(path), { status: 200 }) : new Response("missing", { status: 404 }));
  };

  class FakeRequest {
    url: string;
    method: string;
    mode: string;
    constructor(url: string, init?: { method?: string; mode?: string }) {
      this.url = url;
      this.method = init?.method ?? "GET";
      this.mode = init?.mode ?? "cors";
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
    get networkFetches() { return networkFetches; },
    setFailPutForCache(name: string | null) { failPutForCache = name; },
    setFailOpenForCache(name: string | null) { failOpenForCache = name; },
    async install(version: string) {
      const paths = [...server.keys()].filter((p) => !p.startsWith("/fonts/japanese/")).sort();
      const hashes = Object.fromEntries(paths.map((p) => [p, contentHash(server.get(p)!)]));
      new Function("self", "caches", "fetch", "Request", "Response", "crypto", serviceWorkerSource(version, paths, hashes))(
        self, caches, fetchFromServer, FakeRequest, Response, webcrypto,
      );
      for (const step of ["install", "activate"]) {
        const waits: Promise<unknown>[] = [];
        handlers.get(step)?.({ waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
        await Promise.all(waits);
      }
      networkFetches = 0;
    },
    async fetchUrl(path: string): Promise<Response | undefined> {
      let responsePromise: Promise<Response> | undefined;
      handlers.get("fetch")?.({
        request: new FakeRequest(ORIGIN + path),
        respondWith: (p: Promise<Response>) => { responsePromise = p; },
      });
      return responsePromise ? await responsePromise : undefined;
    },
  };
}

describe("service worker fontFirst under full quota or cache errors (audit gp19-49)", () => {
  it("still delivers the fetched Japanese font when cache.put throws QuotaExceededError", async () => {
    const server = new Map<string, string>([
      ["/", "<html>app</html>"],
      ["/fonts/japanese/cut2/font.woff2", "WOFF2-CUT2"],
    ]);
    const sw = createFontSwHarness(server);
    await sw.install("v1");
    sw.setFailPutForCache("layerling-fonts");

    const response = await sw.fetchUrl("/fonts/japanese/cut2/font.woff2");
    expect(response?.ok).toBe(true);
    expect(await response?.text()).toBe("WOFF2-CUT2");
  });

  it("still delivers the fetched Japanese font when CacheStorage cannot open layerling-fonts", async () => {
    const server = new Map<string, string>([
      ["/", "<html>app</html>"],
      ["/fonts/japanese/cut2/font.woff2", "WOFF2-CUT2"],
    ]);
    const sw = createFontSwHarness(server);
    await sw.install("v1");
    sw.setFailOpenForCache("layerling-fonts");

    const response = await sw.fetchUrl("/fonts/japanese/cut2/font.woff2");
    expect(response?.ok).toBe(true);
    expect(await response?.text()).toBe("WOFF2-CUT2");
  });

  it("still caches the font and removes older cuts when storage is available", async () => {
    const server = new Map<string, string>([
      ["/", "<html>app</html>"],
      ["/fonts/japanese/cut1/font.woff2", "WOFF2-CUT1"],
      ["/fonts/japanese/cut2/font.woff2", "WOFF2-CUT2"],
    ]);
    const sw = createFontSwHarness(server);
    await sw.install("v1");

    const first = await sw.fetchUrl("/fonts/japanese/cut1/font.woff2");
    expect(await first?.text()).toBe("WOFF2-CUT1");
    expect(sw.networkFetches).toBe(1);

    // Second fetch comes from cache without hitting the network.
    const cached = await sw.fetchUrl("/fonts/japanese/cut1/font.woff2");
    expect(await cached?.text()).toBe("WOFF2-CUT1");
    expect(sw.networkFetches).toBe(1);

    // Newer cut replaces the old cut in layerling-fonts.
    const second = await sw.fetchUrl("/fonts/japanese/cut2/font.woff2");
    expect(await second?.text()).toBe("WOFF2-CUT2");
    expect(sw.stores.get("layerling-fonts")?.has("/fonts/japanese/cut1/font.woff2")).toBe(false);
    expect(sw.stores.get("layerling-fonts")?.has("/fonts/japanese/cut2/font.woff2")).toBe(true);
  });
});
