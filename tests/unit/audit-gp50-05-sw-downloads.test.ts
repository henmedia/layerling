import { webcrypto } from "node:crypto";
import { describe, expect, it } from "vitest";
import { contentHash, serviceWorkerSource } from "../../scripts/generate-service-worker.mjs";

const ORIGIN = "https://layerling.test";
type Handler = (event: Record<string, unknown>) => void;

describe("audit gp50-05: a file made at a release and read online", () => {
  it("does not show the start page under the shape catalogue's address when there is no connection or a slow one", async () => {
    const server = new Map([
      ["/", "<app>"],
      ["/guide/index.html", "<p>Guide EN</p>"],
      ["/guide/de/index.html", "<p>Anleitung DE</p>"],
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
      // Slower than the four seconds after which a stored page stands in.
      if (path.startsWith("/downloads/") && online) await new Promise((resolve) => setTimeout(resolve, 4300));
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

    server.set("/downloads/layerling-shapes.pdf", "%PDF");
    expect(await navigate("/downloads/layerling-shapes.pdf")).toBe("%PDF");
    online = false;
    await expect(navigate("/downloads/layerling-shapes.pdf")).rejects.toThrow("Failed to fetch");
    expect(await navigate("/")).toBe("<app>");
  });
});
