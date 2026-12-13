import { webcrypto } from "node:crypto";
import { describe, expect, it } from "vitest";
import { contentHash, serviceWorkerSource } from "../../scripts/generate-service-worker.mjs";

const ORIGIN = "https://layerling.test";
type Handler = (event: Record<string, unknown>) => void;

describe("audit gp-02: service worker guide root without trailing slash", () => {
  it("serves guide index.html offline when navigating to /guide or /anleitung without trailing slash", async () => {
    const server = new Map([
      ["/", "<app>"],
      ["/guide/index.html", "<p>Guide EN</p>"],
      ["/anleitung/index.html", "<p>Anleitung DE</p>"],
    ]);
    const stores = new Map<string, Map<string, string>>();
    let online = true;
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
    const fetchFromServer = async (request: string | { url: string }) => {
      const url = typeof request === "string" ? request : request.url;
      const path = url.startsWith(ORIGIN) ? url.slice(ORIGIN.length) : url;
      if (!online) throw new TypeError("Failed to fetch");
      return server.has(path) ? new Response(server.get(path)) : new Response("missing", { status: 404 });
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
    const paths = [...server.keys()].sort();
    const hashes = Object.fromEntries(paths.map((p) => [p, contentHash(server.get(p)!)]));
    new Function("self", "caches", "fetch", "Request", "Response", "crypto", serviceWorkerSource("v1", paths, hashes))(
      self,
      caches,
      fetchFromServer,
      FakeRequest,
      Response,
      webcrypto,
    );
    for (const type of ["install", "activate"]) {
      const waits: Promise<unknown>[] = [];
      handlers.get(type)?.({ waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
      await Promise.all(waits);
    }

    online = false;
    const navigate = async (path: string) => {
      let answer: Promise<Response> | undefined;
      handlers.get("fetch")?.({
        request: { method: "GET", url: ORIGIN + path, mode: "navigate" },
        respondWith: (promise: Promise<Response>) => {
          answer = promise;
        },
      });
      const res = await answer!;
      return res.text();
    };

    expect(await navigate("/guide")).toBe("<p>Guide EN</p>");
    expect(await navigate("/anleitung")).toBe("<p>Anleitung DE</p>");
    expect(await navigate("/guide/")).toBe("<p>Guide EN</p>");
  });
});
