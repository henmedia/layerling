import { webcrypto } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { contentHash, serviceWorkerSource } from "../../scripts/generate-service-worker.mjs";

const ORIGIN = "https://layerling.test";
type Handler = (event: Record<string, unknown>) => void;

function createSwHarness(server: Map<string, string>) {
  const stores = new Map<string, Map<string, string>>();
  const network: string[] = [];
  let mode: "ok" | "offline" | "hang" | number = "ok";

  const cacheFor = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      async match(key: string) {
        return store.has(key) ? new Response(store.get(key)) : undefined;
      },
      async put(key: string, response: Response) {
        store.set(key, await response.text());
      },
      async keys() {
        return [...store.keys()].map((key) => ({ url: ORIGIN + key }));
      },
      async delete(request: { url: string }) {
        return store.delete(request.url.slice(ORIGIN.length));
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
    network.push(path);
    if (mode === "offline") return Promise.reject(new TypeError("Failed to fetch"));
    if (mode === "hang") return new Promise<Response>(() => {});
    if (typeof mode === "number") return Promise.resolve(new Response(`err:${mode}`, { status: mode }));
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
    network,
    setMode(next: "ok" | "offline" | "hang" | number) {
      mode = next;
    },
    async install(version = "v1") {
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
      for (const step of ["install", "activate"]) {
        const waits: Promise<unknown>[] = [];
        handlers.get(step)?.({ waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
        await Promise.all(waits);
      }
    },
    request(path: string, requestMode = "no-cors") {
      let answer: Promise<Response> | undefined;
      handlers.get("fetch")?.({
        request: { method: "GET", url: ORIGIN + path, mode: requestMode },
        respondWith: (promise: Promise<Response>) => {
          answer = promise;
        },
      });
      return (answer ?? fetchFromServer(path)).then(async (res) => ({
        status: res.status,
        body: await res.text(),
      }));
    },
  };
}

describe("audit gp2-02: service worker networkFirst timeout and clean static page fallback", () => {
  it("falls back to stored subresources after NAVIGATION_TIMEOUT_MS on a stalled connection", async () => {
    const server = new Map([
      ["/", "<app>"],
      ["/manifold.wasm", "wasm-bytes"],
      ["/assets/theme/graphite-theme.css", "body{color:grey}"],
      ["/guide/search-index.json", "[1,2]"],
    ]);
    const harness = createSwHarness(server);
    await harness.install();

    vi.useFakeTimers();
    try {
      harness.setMode("hang");
      let wasmDone = false;
      void harness.request("/manifold.wasm").then(() => {
        wasmDone = true;
      });
      const themePromise = harness.request("/assets/theme/graphite-theme.css?v=1.201.0");
      const searchPromise = harness.request("/guide/search-index.json");

      await vi.advanceTimersByTimeAsync(4000);
      expect(await themePromise).toEqual({ status: 200, body: "body{color:grey}" });
      expect(await searchPromise).toEqual({ status: 200, body: "[1,2]" });
      // manifold.js and .wasm are a pair: a slow one waits for the server instead of taking a stored copy of another version.
      await vi.advanceTimersByTimeAsync(60000);
      expect(wasmDone).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not fire a second fetch when networkFirst gets a non-OK response and cache was cleared", async () => {
    const server = new Map([
      ["/", "<app>"],
      ["/manifold.wasm", "wasm-bytes"],
    ]);
    const harness = createSwHarness(server);
    await harness.install();
    harness.stores.clear();
    harness.network.length = 0;
    harness.setMode(503);

    expect(await harness.request("/manifold.wasm")).toEqual({ status: 503, body: "err:503" });
    expect(harness.network).toEqual(["/manifold.wasm"]);
  });

  it("serves precached static HTML pages when navigated without .html extension offline", async () => {
    const server = new Map([
      ["/", "<app>"],
      ["/support.html", "<support>"],
      ["/logos.html", "<logos>"],
    ]);
    const harness = createSwHarness(server);
    await harness.install();
    harness.setMode("offline");

    expect(await harness.request("/support", "navigate")).toEqual({ status: 200, body: "<support>" });
    expect(await harness.request("/support/", "navigate")).toEqual({ status: 200, body: "<support>" });
    expect(await harness.request("/logos", "navigate")).toEqual({ status: 200, body: "<logos>" });
    // Unknown app routes still fall back to the SPA root "/".
    expect(await harness.request("/editor", "navigate")).toEqual({ status: 200, body: "<app>" });
    // A download that is not stored offline fails as one instead of showing the start page.
    const missing = await harness.request("/assets/layerling/layerling-brand-kit.zip", "navigate").catch(() => null);
    expect(missing?.body).not.toBe("<app>");
  });
});
